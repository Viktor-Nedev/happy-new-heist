// New Year's Eve over the city: the painted background when there is one, a drawn city until then.
import { sprite } from '../assets.js';
import { layer, glow, glint, soft, quality } from './glow.js';
import { WORLDS } from '../levels.js';

let city = null;
const rnd = (s) => { const v = Math.sin(s * 91.7) * 43758.5453; return v - Math.floor(v); };

function paint() {
  const W = 720, H = 1560, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1030'); sky.addColorStop(0.45, '#14305a'); sky.addColorStop(0.72, '#2f6a86'); sky.addColorStop(1, '#1a2c52');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(255,246,220,${0.2 + rnd(i) * 0.7})`; g.beginPath(); g.arc(rnd(i + 200) * W, rnd(i + 400) * H * 0.62, 0.7 + rnd(i + 600) * 1.6, 0, 7); g.fill(); }
  const row = (base, min, max, w, col, lit, seed) => {
    for (let x = -20, i = 0; x < W + 20; i++) {
      const bw = w * (0.7 + rnd(seed + i) * 0.7), h = min + rnd(seed + i + 50) * (max - min), y = base - h;
      g.fillStyle = col; g.fillRect(x, y, bw - 4, H - y);
      g.fillStyle = '#e8f1fb'; g.fillRect(x - 3, y - 5, bw + 2, 8);
      if (rnd(seed + i + 9) > 0.5) { g.fillStyle = col; g.fillRect(x + bw * 0.6, y - 34, 18, 34); g.fillStyle = '#e8f1fb'; g.fillRect(x + bw * 0.6 - 2, y - 38, 22, 6); }
      for (let wy = y + 24; wy < base + 60; wy += 34) for (let wx = x + 12; wx < x + bw - 22; wx += 26) if (rnd(wx * 3 + wy) < lit) { g.fillStyle = rnd(wx + wy) > 0.3 ? '#ffc766' : '#ffe3a3'; g.fillRect(wx, wy, 12, 17); }
      x += bw;
    }
  };
  row(1010, 60, 210, 92, '#1d3a63', 0.35, 1);
  // the clock tower, two minutes to go
  g.fillStyle = '#13244a'; g.fillRect(300, 620, 120, 520);
  g.beginPath(); g.moveTo(288, 622); g.lineTo(360, 490); g.lineTo(432, 622); g.fill();
  g.fillStyle = '#e8f1fb'; g.beginPath(); g.moveTo(330, 546); g.lineTo(360, 488); g.lineTo(390, 546); g.lineTo(360, 534); g.fill();
  const glow = g.createRadialGradient(360, 700, 10, 360, 700, 150);
  glow.addColorStop(0, 'rgba(255,214,120,.55)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
  g.fillStyle = glow; g.fillRect(200, 540, 320, 320);
  g.fillStyle = '#b98634'; g.beginPath(); g.arc(360, 700, 51, 0, 7); g.fill();
  g.fillStyle = '#fff0c4'; g.beginPath(); g.arc(360, 700, 43, 0, 7); g.fill();
  g.strokeStyle = '#13244a'; g.lineCap = 'round';
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = 4; g.beginPath(); g.moveTo(360 + Math.cos(a) * 36, 700 + Math.sin(a) * 36); g.lineTo(360 + Math.cos(a) * 40, 700 + Math.sin(a) * 40); g.stroke(); }
  g.lineWidth = 6; g.beginPath(); g.moveTo(360, 700); g.lineTo(355, 680); g.stroke();
  g.lineWidth = 4; g.beginPath(); g.moveTo(360, 700); g.lineTo(354, 668); g.stroke();
  row(1190, 70, 230, 128, '#132348', 0.42, 30);
  g.fillStyle = '#0d1734'; g.fillRect(0, 1290, W, H);
  g.fillStyle = '#dbe8f7'; g.beginPath(); g.moveTo(0, 1296);
  for (let x = 0; x <= W; x += 40) g.quadraticCurveTo(x + 20, 1262 + rnd(x) * 18, x + 40, 1288);
  g.lineTo(W, 1330); g.lineTo(0, 1330); g.fill();
  return c;
}

// the painting, scaled once to the exact size of the screen instead of on every frame
const ready = new Map();
function fitted(s, w, h, scale) {
  const pw = Math.round(w * scale), ph = Math.round(h * scale), old = ready.get(s);
  if (old && Math.abs(old.width - pw) < 2 && Math.abs(old.height - ph) < 2) return old;
  const c = document.createElement('canvas'), k = Math.max(pw / s.w, ph / s.h);
  c.width = pw; c.height = ph;
  const g = c.getContext('2d', { alpha: false });
  g.imageSmoothingQuality = 'high';
  g.drawImage(s.img, (pw - s.w * k) / 2, (ph - s.h * k) / 2, s.w * k, s.h * k);
  ready.set(s, c);
  return c;
}

// Where a painting has lamps, lit windows and bright stars: found once, by looking at a tiny copy of it.
const found = new Map();
function lamps(s) {
  let out = found.get(s);
  if (out) return out;
  out = { warm: [], stars: [] }; found.set(s, out);
  const W = 180, H = Math.round((W * s.h) / s.w), [c, g] = layer(W, H, 1, { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(s.img, 0, 0, W, H);
  let d; try { d = g.getImageData(0, 0, W, H).data; } catch { return out; }
  const lum = (x, y) => { const i = (y * W + x) * 4; return d[i] * 0.5 + d[i + 1] * 0.4 + d[i + 2] * 0.1; };
  const all = [];
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const i = (y * W + x) * 4, r = d[i], gr = d[i + 1], b = d[i + 2], l = lum(x, y);
    if (l < lum(x - 1, y) || l < lum(x + 1, y) || l < lum(x, y - 1) || l < lum(x, y + 1)) continue;
    if (r > 214 && gr > 140 && b < r * 0.66) all.push([l, x, y, 1]);
    else if (y < H * 0.45 && b > 150 && l > 120 && l > lum(x - 2, y) + 40 && l > lum(x + 2, y) + 40 && l > lum(x, y - 2) + 40) all.push([l, x, y, 0]);
  }
  all.sort((a, b) => b[0] - a[0]);
  for (const [, x, y, w] of all) { const list = w ? out.warm : out.stars; if (list.length < (w ? 42 : 26) && !list.some((q) => Math.hypot(q.x * W - x, q.y * H - y) < (w ? 7 : 5))) list.push({ x: x / W, y: y / H, p: rnd(x * 3 + y) * 40 }); }
  return out;
}

// the painting breathes: windows flicker, bulbs swell, stars twinkle, now and then one falls, and chimneys smoke
const SMOKE = { 'title-bg': [[0.262, 0.462], [0.835, 0.63]], ending: [[0.96, 0.9]] };
function breathe(g, s, w, h, name) {
  if (quality.low) return;
  const t = performance.now() / 1000, k = Math.max(w / s.w, h / s.h), ox = (w - s.w * k) / 2, oy = (h - s.h * k) / 2, { warm, stars } = lamps(s), at = (q) => [ox + q.x * s.w * k, oy + q.y * s.h * k];
  g.save();
  for (const [i, [px, py]] of (SMOKE[name] || []).entries()) for (let j = 0; j < 9; j++) {
    const q = ((t * 0.11 + j / 9 + i * 0.37) % 1), [x, y] = at({ x: px, y: py }), r = 12 + q * 58;
    g.globalAlpha = 0.2 * Math.sin(Math.min(1, q * 1.15) * Math.PI); g.drawImage(soft('214,226,246'), x - r + q * q * 120 + Math.sin(t * 0.8 + j) * 9 * q, y - r - q * 230, r * 2, r * 2);
  }
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1;
  for (const q of warm) { const [x, y] = at(q), a = 0.2 + 0.14 * Math.sin(t * (1.1 + (q.p % 1.7)) + q.p) + (Math.sin(t * 13 + q.p * 7) > 0.97 ? 0.12 : 0); glow(g, '255,176,84', x, y, 34, a); }
  for (const q of stars) { const [x, y] = at(q), a = Math.sin(t * (0.6 + (q.p % 1.1)) + q.p); if (a > 0) glint(g, x, y, 7 + a * 11, a * 0.85); }
  // a falling star every nine seconds
  const n = Math.floor(t / 9), q = (t - n * 9) / 0.9;
  if (q < 1) { const x = w * (0.15 + rnd(n) * 0.7), y = h * (0.04 + rnd(n + 9) * 0.14), dx = rnd(n + 4) > 0.5 ? 1 : -1, e = q * 330, l = g.createLinearGradient(x + dx * e, y + e * 0.42, x + dx * (e - 130), y + (e - 130) * 0.42); l.addColorStop(0, `rgba(255,250,230,${Math.sin(q * Math.PI)})`); l.addColorStop(1, 'rgba(255,250,230,0)'); g.strokeStyle = l; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + dx * e, y + e * 0.42); g.lineTo(x + dx * (e - 130), y + (e - 130) * 0.42); g.stroke(); }
  g.restore();
}

export function drawCity(g, w, h, dim = 0, name = 'title-bg') {
  const s = sprite(name);
  if (s) {
    g.drawImage(fitted(s, w, h, g.getTransform().a), 0, 0, w, h);
    breathe(g, s, w, h, name);
  } else {
    city = city || paint();
    g.drawImage(city, 0, h - 1560, 720, 1560);
  }
  if (dim) { g.fillStyle = `rgba(10,14,40,${dim})`; g.fillRect(0, 0, w, h); }
}

// ---------------------------------------------------------------- big light behind important things

let fan = null;
export function rays(g, x, y, r, t, a = 0.4) {
  if (!fan) {
    let o; [fan, o] = layer(512, 512); o.translate(256, 256);
    const q = o.createRadialGradient(0, 0, 20, 0, 0, 256); q.addColorStop(0, 'rgba(255,226,150,.9)'); q.addColorStop(0.5, 'rgba(255,206,110,.32)'); q.addColorStop(1, 'rgba(255,190,90,0)');
    o.fillStyle = q; for (let i = 0; i < 14; i++) { o.rotate((Math.PI * 2) / 14); o.beginPath(); o.moveTo(0, 0); o.lineTo(256, i % 2 ? -18 : -32); o.lineTo(256, i % 2 ? 18 : 32); o.fill(); }
  }
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= a; g.translate(x, y); g.rotate(t * 0.12); g.drawImage(fan, -r, -r, r * 2, r * 2); g.rotate(t * -0.27); g.drawImage(fan, -r * 0.7, -r * 0.7, r * 1.4, r * 1.4); g.restore();
}

// ---------------------------------------------------------------- places

export const placeOf = (d) => sprite(d.tour ? `city.${d.prize.slice(4)}` : d.id === 'last' ? 'place.greenwich' : `place.${WORLDS[d.world].id}`);
// the picture of a place in a round frame; the camera moves slowly over it
export function drawPlace(g, s, x, y, w, h, r, t) {
  const k = Math.max(w / s.w, h / s.h) * (1.16 - Math.min(0.12, t * 0.012)), pw = s.w * k, ph = s.h * k;
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip();
  g.drawImage(s.img, x + (w - pw) / 2 + Math.sin(t * 0.4) * (pw - w) * 0.35, y + (h - ph) / 2, pw, ph);
  const q = g.createLinearGradient(0, y + h * 0.45, 0, y + h); q.addColorStop(0, 'rgba(8,12,40,0)'); q.addColorStop(1, 'rgba(8,12,40,.8)'); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.restore();
}

// ---------------------------------------------------------------- the crowd that is looking the other way

let people = null;
function silhouettes() {
  people = [0, 1].map((row) => {
    const [c, g] = layer(900, 260, 1), all = [];
    for (let i = 0; i < 10; i++) all.push([42 + i * 91 + rnd(i * 7 + row * 31) * 16, 0.9 + rnd(i + row * 9) * 0.34, (i * 3 + row * 2 + Math.floor(rnd(i + row) * 2)) % 5, rnd(i * 5 + row * 3)]);
    // first a warm edge of light around everybody, then the dark figures themselves
    const figure = ([x, big, kind, v], grow, col) => {
      g.save(); g.translate(x, 260 - 104 * big); g.scale(big, big); g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; g.lineWidth = grow * 2;
      const blob = (...e) => { g.beginPath(); g.ellipse(...e, 0, 7); g.fill(); if (grow) g.stroke(); };
      blob(0, 86, 38, 56, 0); blob(0, 8, 31, 28, 0);
      for (const m of [-1, 1]) {
        if (kind === 0) blob(m * 23, -15, 10, 10, 0); // a bear
        else if (kind === 1) blob(m * 12, -38, 7, 25, m * 0.14); // a rabbit
        else if (kind < 4) { g.beginPath(); g.moveTo(m * 7, -17); g.lineTo(m * 26, -40); g.lineTo(m * 30, -4); g.closePath(); g.fill(); if (grow) g.stroke(); } // a fox, a cat
        const up = 62 + v * 22; g.lineWidth = 13 + grow * 2; g.beginPath(); g.moveTo(m * 28, 58); g.quadraticCurveTo(m * 47, 30, m * (40 + v * 6), 36 - up); g.stroke(); g.lineWidth = grow * 2; blob(m * (40 + v * 6), 34 - up, 8.5, 9.5, 0);
      }
      if (kind === 4) { g.beginPath(); g.ellipse(0, -8, 32, 17, 0, Math.PI, 0); g.fill(); if (grow) g.stroke(); blob(0, -27, 8, 8, 0); } // a woolly hat
      if (kind === 3) { if (!grow) g.fillStyle = '#c98a2c'; g.beginPath(); g.moveTo(-13, -17); g.lineTo(13, -17); g.lineTo(0, -54); g.closePath(); g.fill(); if (grow) g.stroke(); }
      if (v > 0.6 && !grow) { g.strokeStyle = '#ffe9a8'; g.lineWidth = 3; const y = -30 - v * 22; for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.283; g.beginPath(); g.moveTo(46 + Math.cos(a) * 4, y - 14 + Math.sin(a) * 4); g.lineTo(46 + Math.cos(a) * 13, y - 14 + Math.sin(a) * 13); g.stroke(); } }
      g.restore();
    };
    for (const p of all) { figure(p, 3.2, row ? '#c9803a' : '#ffc36a'); figure(p, 0, row ? '#152354' : '#0c1438'); }
    return c;
  });
}
// up: 0 out of the picture, 1 all of them; jump: how wild they are
export function crowd(g, w, h, t, up, jump = 1) {
  if (up <= 0) return;
  if (!people && !sprite('crowd.0')) silhouettes();
  for (const row of [1, 0]) {
    const s = sprite(`crowd.${row}`), img = s ? s.img : people[row], iw = s ? s.w : 900, ih = s ? s.h : 260, pw = w * (s ? (row ? 1.42 : 1.66) : row ? 1.12 : 1.24), ph = Math.min(330, (pw * ih) / iw);
    // three pieces of the row jump at different moments, so it never looks like one board
    for (let i = 0; i < 3; i++) {
      const a = Math.abs(Math.sin(t * (4.6 + i * 0.37) + i * 1.9 + row)) * 26 * jump, x = (w - pw) / 2 + (pw * i) / 3;
      g.drawImage(img, (iw * i) / 3, 0, iw / 3, ih, x - (i ? 6 : 0), h + 26 - ph * up * (row ? 1.18 : 0.94) - a, pw / 3 + 7, ph);
    }
  }
}
