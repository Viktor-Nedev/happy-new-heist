// Text, buttons and panels in the game's own look.
import { fit, sprite } from '../assets.js';
import { glow } from './glow.js';

export const INK = '#141b34', GOLD = '#ffc94d', CREAM = '#fff3d6', CORAL = '#ff6b57', TEAL = '#4fc4b4';
export const DISPLAY = '"Titan One"', BODY = '"Fredoka Variable","Fredoka",sans-serif', PRESS = '"Playfair Display",serif', MAST = '"UnifrakturCook",serif';

// big letters are painted: light on top, deep at the bottom
const PAINT = { [GOLD]: ['#fff3b8', '#ffc94d', '#f29a2e'], [CORAL]: ['#ffb09c', '#ff6b57', '#dd3f3c'], [TEAL]: ['#b8f5e6', '#4fc4b4', '#2b9c94'], [CREAM]: ['#ffffff', '#fff3d6', '#f0cf9a'] };
export const mix = (hex, to, k) => { const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16), c = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k); return `rgb(${c(16)},${c(8)},${c(0)})`; };

export function text(g, str, x, y, size, { font = DISPLAY, color = CREAM, stroke = 0, ink = INK, align = 'center', base = 'middle', weight = '', alpha = 1, max = 0 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.font = `${weight} ${size}px ${font}`;
  if (max) { const w = g.measureText(str).width; if (w > max) g.font = `${weight} ${(size * max) / w}px ${font}`; }
  g.textAlign = align; g.textBaseline = base; g.lineJoin = 'round';
  const big = stroke && size >= 34 && font === DISPLAY && PAINT[color];
  if (stroke) { g.lineWidth = stroke; g.strokeStyle = ink; if (big) { const d = Math.min(9, size * 0.07); g.strokeText(str, x, y + d); } g.strokeText(str, x, y); }
  if (big) { const top = y - size * 0.42, q = g.createLinearGradient(0, top, 0, y + size * 0.36); big.forEach((c, i) => q.addColorStop(i / 2, c)); g.fillStyle = q; } else g.fillStyle = color;
  g.fillText(str, x, y);
  g.restore();
}

export function wrap(g, str, width, size, font = BODY, weight = 600) {
  g.save(); g.font = `${weight} ${size}px ${font}`;
  const lines = []; let line = '';
  for (const w of str.split(' ')) { const t = line ? `${line} ${w}` : w; if (g.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t; }
  g.restore();
  return [...lines, line];
}

export function paragraph(g, str, x, y, width, size, opt = {}) {
  const lines = wrap(g, str, width, size, opt.font || BODY, opt.weight || 600), lh = size * (opt.lh || 1.22);
  lines.forEach((l, i) => text(g, l, x, y + i * lh, size, { font: BODY, weight: 600, ...opt }));
  return lines.length * lh;
}

// digits with a fixed pitch, so a running timer does not wobble
export function digits(g, str, x, y, size, opt = {}) {
  const w = (c) => size * (c === '.' || c === ':' ? 0.34 : 0.64);
  const total = [...str].reduce((a, c) => a + w(c), 0);
  let p = x - total / 2;
  for (const c of str) { text(g, c, p + w(c) / 2, y, size, opt); p += w(c); }
}

export function panel(g, x, y, w, h, r = 26, fill = CREAM, edge = INK, line = 7) {
  g.fillStyle = 'rgba(5,7,26,.24)'; g.beginPath(); g.roundRect(x - 5, y + 5, w + 10, h + 12, r + 5); g.fill();
  g.fillStyle = 'rgba(5,7,26,.42)'; g.beginPath(); g.roundRect(x, y + 9, w, h, r); g.fill();
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  // paper catches the light from above
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(0.35, 'rgba(255,255,255,0)'); q.addColorStop(1, 'rgba(120,70,30,.13)');
  g.fillStyle = q; g.fill();
  g.strokeStyle = edge; g.lineWidth = line; g.stroke();
  if (h > 70) { const o = line / 2 + 2.5; g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1.8; g.beginPath(); g.roundRect(x + o, y + o, w - o * 2, h - o * 2, Math.max(2, r - o)); g.stroke(); }
}

// golden corners with holly: big ones above, smaller ones below
export function corners(g, x, y, w, h, a, b = a) {
  const s = sprite('corner.gold');
  if (!s) return;
  for (const [i, size] of [a, a, b, b].entries()) { g.save(); g.translate(x + (i % 2 ? w + 7 : -7), y + (i > 1 ? h + 7 : -7)); g.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1); g.drawImage(s.img, 0, 0, size, size); g.restore(); }
}

// a wooden board on two chains with the name of the room; without the painting only the name
export function board(g, str, t, size = 46, w = 430, y = 60) {
  const s = sprite('sign.wood');
  g.save(); g.translate(360, y - 130); g.rotate(Math.sin(t * 1.1) * 0.012); g.translate(-360, 130 - y);
  if (s) {
    // the chains and the snow keep their shape, of the four planks two are enough
    const k = w / s.w, chain = s.h * 0.36, wood = s.h * 0.4, h = 104, top = y - h / 2 + 2;
    glow(g, '5,8,34', 360, y + h / 2, w * 0.56, 0.55, 40);
    g.drawImage(s.img, 0, s.h - wood, s.w, wood, 360 - w / 2, top + h * 0.12, w, h * 0.88);
    g.drawImage(s.img, 0, 0, s.w, chain + s.h * 0.2, 360 - w / 2, top - chain * k + 2, w, (chain + s.h * 0.2) * k);
  }
  text(g, str, 360, y + (s ? 6 : 0), size, { color: GOLD, stroke: 13, max: s ? w - 56 : 470 });
  g.restore();
}

// a red ribbon with something short written on it
export function banner(g, str, x, y, w, size, color = CREAM) {
  const s = sprite('sign.ribbon');
  if (s) g.drawImage(s.img, x - w / 2, y - w * 0.12, w, w * 0.26);
  text(g, str, x, y, size, { color, stroke: size * 0.26, max: w * 0.66 });
}

// where the mouse is, so that buttons can answer before they are pressed
export const pointer = { x: -1, y: -1 };

export class Buttons {
  constructor() { this.list = []; }
  // a button that was already there does not jump in again
  set(list) { const old = this.list; this.list = list.map((b, i) => { const o = old.find((q) => q.x === b.x && q.y === b.y && q.w === b.w); return { press: 0, hot: o ? o.hot : 0, age: o ? o.age : -0.05 - i * 0.045, ...b }; }); }
  hit(x, y) { return this.list.find((b) => !b.hidden && Math.abs(x - b.x) <= b.w / 2 + 10 && Math.abs(y - b.y) <= b.h / 2 + 10); }
  update(dt) {
    for (const b of this.list) {
      b.press += ((b.held ? 1 : 0) - b.press) * Math.min(1, dt * (b.held ? 26 : 13)); b.age += dt;
      const over = Math.abs(pointer.x - b.x) < b.w / 2 && Math.abs(pointer.y - b.y) < b.h / 2; b.hot += ((over ? 1 : 0) - b.hot) * Math.min(1, dt * 12);
    }
  }
  draw(g, time) { for (const b of this.list) if (!b.hidden) button(g, b, time); }
}

const SKIN = { [CORAL]: 'coral', [GOLD]: 'gold', [TEAL]: 'teal', [CREAM]: 'cream', '#8fa0bd': 'slate' };
// a painted button: both ends keep their shape, only the plain middle is stretched
function skin(g, s, w, h) {
  const k = h / s.h, end = Math.min(w / 2, s.h * 0.62 * k), cut = end / k;
  g.drawImage(s.img, 0, 0, cut, s.h, -w / 2, -h / 2, end, h);
  g.drawImage(s.img, s.w - cut, 0, cut, s.h, w / 2 - end, -h / 2, end, h);
  if (w > end * 2) g.drawImage(s.img, s.w * 0.4, 0, s.w * 0.2, s.h, -w / 2 + end - 0.5, -h / 2, w - end * 2 + 1, h);
}
// a little snow on the upper corners
function snowy(g, w, h, r) {
  g.fillStyle = '#c9dcf2';
  for (const lower of [1, 0]) {
    for (const m of [-1, 1]) {
      const n = Math.min(w * 0.3, h * 0.95), x = (m * w) / 2, at = (q) => x - m * q, y = -h / 2 + (lower ? 2.5 : 0);
      g.beginPath(); g.moveTo(at(-3), y + r * 0.72);
      g.quadraticCurveTo(at(-5), y - 6, at(r * 0.6), y - 8); g.quadraticCurveTo(at(n * 0.6), y - 11, at(n), y + 1);
      g.quadraticCurveTo(at(n * 0.8), y + 6, at(n * 0.62), y + 3); g.quadraticCurveTo(at(n * 0.5), y + 11, at(n * 0.36), y + 5);
      g.quadraticCurveTo(at(n * 0.24), y + 15, at(r * 0.34), y + 10); g.quadraticCurveTo(at(1), y + r * 0.95, at(-3), y + r * 0.72); g.fill();
    }
    g.fillStyle = '#ffffff';
  }
}
const back = (q) => 1 + 2.4 * (q - 1) ** 3 + 1.4 * (q - 1) ** 2; // a little too far, then back

export function button(g, b, time) {
  const pop = b.age === undefined ? 1 : back(Math.max(0, Math.min(1, b.age / 0.34)));
  if (pop <= 0) return;
  const hot = b.hot || 0, k = (b.pulse ? 1 + Math.sin(time * 5) * 0.025 : 1) * (1 + hot * 0.035) * pop, { w, h } = b, r = b.round ? Math.min(w, h) / 2 : Math.min(26, h * 0.4), lift = 9 * (1 - b.press);
  g.save(); g.translate(b.x, b.y); g.scale(k * (1 + b.press * 0.03), k * (1 - b.press * 0.05));
  const fill = b.fill || GOLD, side = b.side || '#b9762b', art = sprite(`btn.${SKIN[fill]}`);
  if (b.pulse) { g.globalCompositeOperation = 'lighter'; glow(g, '255,170,80', 0, 4, w * 0.62, 0.2 + Math.sin(time * 5) * 0.08, h * 0.95); g.globalCompositeOperation = 'source-over'; }
  if (art) {
    glow(g, '5,8,34', 0, h * 0.42, w * 0.58, 0.6, h * 0.4); g.translate(0, 9 - lift); skin(g, art, w + 10, h + 16);
    if (b.press > 0.05) { g.globalAlpha = b.press * 0.18; g.fillStyle = INK; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill(); g.globalAlpha = 1; }
  } else {
    g.fillStyle = 'rgba(5,8,34,.3)'; g.beginPath(); g.roundRect(-w / 2 - 8, -h / 2 + 4, w + 16, h + 18, r + 8); g.fill();
    g.fillStyle = INK; g.beginPath(); g.roundRect(-w / 2 - 5, -h / 2 - 5 + (9 - lift) * 0.6, w + 10, h + 19 - (9 - lift) * 0.6, r + 5); g.fill();
    g.fillStyle = side; g.beginPath(); g.roundRect(-w / 2, -h / 2 + 9, w, h, r); g.fill();
    g.fillStyle = 'rgba(8,10,40,.22)'; g.beginPath(); g.roundRect(-w / 2, h / 2 - 2, w, 11, r * 0.6); g.fill();
    g.translate(0, 9 - lift);
    const q = g.createLinearGradient(0, -h / 2, 0, h / 2); q.addColorStop(0, mix(fill, '#ffffff', 0.34)); q.addColorStop(0.45, fill); q.addColorStop(1, mix(fill, side, 0.42));
    g.fillStyle = q; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill();
    g.strokeStyle = fill === GOLD || fill === CREAM ? 'rgba(255,255,255,.65)' : 'rgba(255,226,150,.8)'; g.lineWidth = 2.6; g.beginPath(); g.roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, Math.max(2, r - 3)); g.stroke();
    const l = g.createLinearGradient(0, -h / 2 + 5, 0, -h / 2 + h * 0.5); l.addColorStop(0, 'rgba(255,255,255,.5)'); l.addColorStop(1, 'rgba(255,255,255,.05)');
    g.fillStyle = l; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 6, w - 16, h * 0.4, [r * 0.7, r * 0.7, h * 0.18, h * 0.18]); g.fill();
    if (w > 84 && h > 48) snowy(g, w, h, r);
  }
  if (hot > 0.02) { g.globalAlpha = hot * 0.16; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill(); g.globalAlpha = 1; }
  // a reflection runs over the button that matters most
  const run = (time * 0.42) % 1.6;
  if (b.main && run < 1) {
    g.save(); g.beginPath(); g.roundRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6, r); g.clip();
    const x = -w / 2 - h + (w + h * 2) * run, q = g.createLinearGradient(x - 30, 0, x + 30, 14); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q; g.fillRect(-w / 2, -h / 2, w, h); g.restore();
  }
  const color = b.color || INK, pen = color === INK ? {} : { stroke: Math.min(12, (b.size || h * 0.42) * 0.22), ink: mix(side, INK, 0.45) };
  if (b.icon && b.label) { fit(g, b.icon, -w / 2 + h * 0.52, 0, h * 0.62, h * 0.62); text(g, b.label, h * 0.26, 2, b.size || h * 0.42, { color, max: w - h * 1.25, ...pen }); }
  else if (b.icon) fit(g, b.icon, 0, b.sub ? -9 : 0, h * 0.62, h * 0.62, { rot: hot * Math.sin(time * 9) * 0.06 });
  else text(g, b.label, 0, 2, b.size || h * 0.42, { color, max: w - 30, ...pen });
  if (b.sub) text(g, b.sub, 0, h / 2 - 17, 17, { color, ...(color === INK ? {} : { stroke: 5, ink: mix(side, INK, 0.45) }) });
  g.restore();
}

export function pill(g, str, x, y, size = 25, { fill = 'rgba(20,27,52,.92)', color = CREAM, max = 640, alpha = 1 } = {}) {
  g.save(); g.globalAlpha = alpha;
  const lines = wrap(g, str, max - 50, size, BODY, 600);
  g.font = `600 ${size}px ${BODY}`;
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 50, h = lines.length * size * 1.22 + 24;
  g.fillStyle = fill; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, 24); g.fill();
  g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
  lines.forEach((l, i) => text(g, l, x, y + (i - (lines.length - 1) / 2) * size * 1.22 + 1, size, { font: BODY, weight: 600, color }));
  g.restore();
}

// the coloured strip along the top of a card
export function ribbon(g, x, y, w, h, r, color = CORAL, line = '#e0a13a') {
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, mix(color, '#ffffff', 0.2)); q.addColorStop(1, mix(color, '#5a1020', 0.16));
  g.fillStyle = q; g.beginPath(); g.roundRect(x, y, w, h, [r, r, 0, 0]); g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect(x + 6, y + 5, w - 12, h * 0.34, [Math.max(3, r - 6), Math.max(3, r - 6), 8, 8]); g.fill();
  g.fillStyle = line; g.fillRect(x, y + h - 1, w, 4);
}
