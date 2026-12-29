// How a drawn line travels to the ranking server and back.

// one or two lines, as signed bytes: tenths of a pixel moved per step
export function pack(lines) {
  let bin = '';
  for (const line of lines) {
    const n = line.length - 1;
    bin += String.fromCharCode(n & 255, n >> 8);
    let px = Math.round(line[0][0] * 10), py = Math.round(line[0][1] * 10);
    for (let i = 1; i <= n; i++) {
      const x = Math.round(line[i][0] * 10), y = Math.round(line[i][1] * 10);
      // a jump through a tube does not fit a byte: -128 announces full numbers
      if (Math.abs(x - px) > 127 || Math.abs(y - py) > 127) bin += String.fromCharCode(128, x & 255, x >> 8, y & 255, y >> 8);
      else bin += String.fromCharCode((x - px) & 255, (y - py) & 255);
      px = x; py = y;
    }
  }
  return btoa(bin);
}
export function unpackLines(text, start) {
  const bin = atob(text), b = (i) => bin.charCodeAt(i), s = (v) => (v > 127 ? v - 256 : v), lines = [];
  for (let i = 0; i + 1 < bin.length && lines.length < 2;) {
    const n = b(i) | (b(i + 1) << 8); i += 2;
    let x = Math.round(start.x * 10), y = Math.round(start.y * 10);
    const line = [[x / 10, y / 10]];
    for (let k = 0; k < n && i < bin.length; k++) {
      if (b(i) === 128) { x = b(i + 1) | (b(i + 2) << 8); y = b(i + 3) | (b(i + 4) << 8); i += 5; } else { x += s(b(i)); y += s(b(i + 1)); i += 2; }
      line.push([x / 10, y / 10]);
    }
    lines.push(line);
  }
  return lines;
}
