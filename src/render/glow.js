// Light: soft glows, bloom, vignette, cast shadows, a shine that runs over gold. Everything slow is painted once.
import { sprite } from '../assets.js';

const TAU = Math.PI * 2;
// `low` is switched on by main.js when frames take too long: the extras go, the game stays
export const quality = { low: false };

export function layer(w, h, k = 1, opt) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w * k)); c.height = Math.max(1, Math.ceil(h * k));
  const g = c.getContext('2d', opt);
  g.scale(k, k);
  return [c, g];
}

const lights = new Map();
// a round light that fades like a real one: bright in the middle, a long soft tail
export function soft(rgb) {
  let c = lights.get(rgb);
  if (!c) {
    let g; [c, g] = layer(128, 128);
    const q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.12, 0.82], [0.28, 0.5], [0.5, 0.2], [0.75, 0.05], [1, 0]]) q.addColorStop(at, `rgba(${rgb},${a})`);
    g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    lights.set(rgb, c);
  }
  return c;
}
export function glow(g, rgb, x, y, r, a = 1, ry = r) {
  if (a <= 0) return;
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, a);
  g.drawImage(soft(rgb), x - r, y - ry, r * 2, ry * 2);
  g.globalAlpha = old;
}

// a thin four-point glint
export function glint(g, x, y, r, a = 1, rot = 0) {
  if (a <= 0 || r <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= Math.min(1, a);
  g.translate(x, y); g.drawImage(soft('255,236,180'), -r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
  if (rot) g.rotate(rot);
  const s = sprite('fx.1');
  if (s) { g.drawImage(s.img, -r * 1.25, -r * 1.25, r * 2.5, r * 2.5); g.restore(); return; }
  g.fillStyle = '#fffbe8'; g.beginPath();
  for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.12 : i % 4 ? r * 0.72 : r; g.lineTo(Math.cos((i / 8) * TAU) * q, Math.sin((i / 8) * TAU) * q); }
  g.fill(); g.restore();
}

// ---------------------------------------------------------------- shadows

const shapes = new Map();
function shape(name) {
  let c = shapes.get(name);
  if (c === undefined) {
    const s = sprite(name);
    if (!s) return null;
    const k = 72 / Math.max(s.w, s.h);
    let g; [c, g] = layer(s.w * k + 8, s.h * k + 8);
    g.imageSmoothingQuality = 'high';
    g.drawImage(s.img, 4, 4, s.w * k, s.h * k);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#050822'; g.fillRect(0, 0, c.width, c.height);
    c.k = k; shapes.set(name, c);
  }
  return c;
}
// the shadow of a standing sprite, thrown over the floor; dx, dy say how far one pixel of height reaches
export function shadow(g, name, x, y, h, dx, dy, a = 0.34, flip = false) {
  const s = sprite(name), c = shape(name);
  if (!c) return;
  const k = h / (s.u || s.h) / c.k, ax = (s.ax ?? 0.5) * s.w * c.k + 4;
  g.save(); g.globalAlpha *= a;
  g.transform(flip ? -k : k, 0, -dx * k, -dy * k, x, y);
  g.drawImage(c, -ax, 4 - c.height);
  g.restore();
}

// ---------------------------------------------------------------- a shine that runs over a sprite

const shines = new Map();
export function shine(g, name, x, y, w, h, q, { rot = 0, scale = 1, a = 0.75 } = {}) {
  const s = sprite(name);
  if (!s || q <= 0 || q >= 1) return;
  const k = Math.min(w / s.w, h / s.h), pw = Math.ceil(s.w * k), ph = Math.ceil(s.h * k), key = `${name}${pw}`;
  let l = shines.get(key);
  if (!l) { if (shines.size > 24) shines.clear(); l = layer(pw, ph); shines.set(key, l); }
  const [c, o] = l, at = -ph * 0.5 + (pw + ph) * q;
  o.globalCompositeOperation = 'copy'; o.drawImage(s.img, 0, 0, pw, ph);
  o.globalCompositeOperation = 'source-in';
  const b = o.createLinearGradient(at - 34, 0, at + 34, 22);
  b.addColorStop(0, 'rgba(255,250,225,0)'); b.addColorStop(0.5, `rgba(255,250,225,${a})`); b.addColorStop(1, 'rgba(255,250,225,0)');
  o.fillStyle = b; o.fillRect(0, 0, pw, ph);
  g.save(); g.globalCompositeOperation = 'lighter'; g.translate(x, y); if (rot) g.rotate(rot); g.scale(scale, scale);
  g.drawImage(c, -pw / 2, -ph / 2); g.restore();
}

// ---------------------------------------------------------------- the whole picture

let one = null, two = null;
// bright things spill light over their neighbours; works on whatever is on the canvas already
export function bloom(g, k = 0.5) {
  if (quality.low || k <= 0) return;
  const src = g.canvas, w = Math.ceil(src.width / 8), h = Math.ceil(src.height / 8);
  if (!one || one[0].width !== w || one[0].height !== h) { one = layer(w, h, 1, { alpha: false }); two = layer(w / 4, h / 4, 1, { alpha: false }); one[1].imageSmoothingQuality = 'medium'; }
  const [a, ga] = one, [b, gb] = two;
  ga.globalCompositeOperation = 'source-over'; ga.drawImage(src, 0, 0, w, h);
  // squared twice: only what is really bright survives
  ga.globalCompositeOperation = 'multiply'; ga.drawImage(a, 0, 0); ga.drawImage(a, 0, 0);
  gb.drawImage(a, 0, 0, b.width, b.height);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'screen';
  g.globalAlpha = k * 0.55; g.drawImage(a, 0, 0, src.width, src.height);
  g.globalAlpha = k * 0.75; g.drawImage(b, 0, 0, src.width, src.height);
  g.restore();
}

const edges = new Map();
// darker corners pull the eye to the middle; `rgb` can be red when somebody is caught
export function vignette(g, x, y, w, h, a = 0.5, rgb = '4,7,28') {
  if (a <= 0) return;
  let c = edges.get(rgb);
  if (!c) {
    let o; [c, o] = layer(96, 128);
    o.setTransform(96, 0, 0, 128, 48, 64);
    const q = o.createRadialGradient(0, 0, 0.3, 0, 0, 0.74);
    q.addColorStop(0, `rgba(${rgb},0)`); q.addColorStop(0.55, `rgba(${rgb},.3)`); q.addColorStop(1, `rgba(${rgb},1)`);
    o.fillStyle = q; o.fillRect(-1, -1, 2, 2);
    edges.set(rgb, c);
  }
  const old = g.globalAlpha;
  g.globalAlpha = old * Math.min(1, a); g.drawImage(c, x, y, w, h); g.globalAlpha = old;
}

// lines that rush towards the middle of the picture
export function rush(g, x, y, w, h, a, seed, rgb = '255,246,220') {
  if (a <= 0) return;
  const cx = x + w / 2, cy = y + h / 2, far = Math.hypot(w, h) / 2 + 20;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = `rgba(${rgb},${a})`;
  for (let i = 0; i < 46; i++) {
    const r = Math.abs(Math.sin((i + seed) * 91.7) * 43758.5) % 1, b = (i / 46) * TAU + r * 0.1, from = far * (0.62 + r * 0.3), wd = 0.006 + r * 0.012;
    g.beginPath(); g.moveTo(cx + Math.cos(b) * from, cy + Math.sin(b) * from);
    g.lineTo(cx + Math.cos(b - wd) * far, cy + Math.sin(b - wd) * far); g.lineTo(cx + Math.cos(b + wd) * far, cy + Math.sin(b + wd) * far); g.fill();
  }
  g.restore();
}

// The classic end of a cartoon: the picture closes into a circle. q: 0 open, 1 shut.
export function iris(g, w, h, x, y, q) {
  const far = Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) + 30, r = Math.max(0, far * (1 - q) ** 1.6);
  g.fillStyle = '#070a1c';
  g.beginPath(); g.rect(-30, -30, w + 60, h + 60);
  if (r > 0.5) g.arc(x, y, r, 0, TAU, true);
  g.fill();
  if (r > 4) { g.strokeStyle = '#ffc94d'; g.lineWidth = Math.min(9, 2 + r * 0.05); g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
}

// a band of light that runs over a card; q: 0 left of it, 1 right of it, outside of that nothing
export function sheen(g, x, y, w, h, r, q, a = 0.5) {
  if (q <= 0 || q >= 1) return;
  const lean = h * 0.35, b = Math.max(26, w * 0.16), m = x - lean - b + (w + lean * 2 + b * 2) * q;
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.transform(1, 0, -lean / h, 1, (lean / h) * (y + h / 2), 0);
  const l = g.createLinearGradient(m - b, 0, m + b, 0); l.addColorStop(0, 'rgba(255,252,235,0)'); l.addColorStop(0.5, `rgba(255,252,235,${a})`); l.addColorStop(1, 'rgba(255,252,235,0)');
  g.fillStyle = l; g.fillRect(m - b, y, b * 2, h); g.restore();
}
