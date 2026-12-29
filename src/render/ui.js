// Text, buttons and panels in the game's own look.
import { fit } from '../assets.js';

export const INK = '#141b34', GOLD = '#ffc94d', CREAM = '#fff3d6', CORAL = '#ff6b57', TEAL = '#4fc4b4';
export const DISPLAY = '"Titan One"', BODY = '"Fredoka Variable","Fredoka",sans-serif', PRESS = '"Playfair Display",serif', MAST = '"UnifrakturCook",serif';

export function text(g, str, x, y, size, { font = DISPLAY, color = CREAM, stroke = 0, ink = INK, align = 'center', base = 'middle', weight = '', alpha = 1, max = 0 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  g.font = `${weight} ${size}px ${font}`;
  if (max) { const w = g.measureText(str).width; if (w > max) g.font = `${weight} ${(size * max) / w}px ${font}`; }
  g.textAlign = align; g.textBaseline = base; g.lineJoin = 'round';
  if (stroke) { g.lineWidth = stroke; g.strokeStyle = ink; g.strokeText(str, x, y); }
  g.fillStyle = color; g.fillText(str, x, y);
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
  g.fillStyle = 'rgba(8,10,30,.4)'; g.beginPath(); g.roundRect(x, y + 9, w, h, r); g.fill();
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  g.strokeStyle = edge; g.lineWidth = line; g.stroke();
}

export class Buttons {
  constructor() { this.list = []; }
  set(list) { this.list = list.map((b) => ({ press: 0, ...b })); }
  hit(x, y) { return this.list.find((b) => !b.hidden && Math.abs(x - b.x) <= b.w / 2 + 10 && Math.abs(y - b.y) <= b.h / 2 + 10); }
  update(dt) { for (const b of this.list) b.press += ((b.held ? 1 : 0) - b.press) * Math.min(1, dt * 22); }
  draw(g, time) { for (const b of this.list) if (!b.hidden) button(g, b, time); }
}

export function button(g, b, time) {
  const k = (b.pulse ? 1 + Math.sin(time * 5) * 0.03 : 1) * (1 - b.press * 0.06);
  g.save(); g.translate(b.x, b.y); g.scale(k, k);
  const { w, h } = b, r = b.round ? Math.min(w, h) / 2 : 26, lift = 9 * (1 - b.press);
  const fill = b.fill || GOLD, side = b.side || '#b9762b';
  g.fillStyle = INK; g.beginPath(); g.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 19, r + 5); g.fill();
  g.fillStyle = side; g.beginPath(); g.roundRect(-w / 2, -h / 2 + 9, w, h, r); g.fill();
  g.translate(0, 9 - lift);
  g.fillStyle = fill; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.fill();
  g.fillStyle = 'rgba(255,255,255,.32)'; g.beginPath(); g.roundRect(-w / 2 + 9, -h / 2 + 6, w - 18, h * 0.24, r * 0.6); g.fill();
  if (b.icon && b.label) { fit(g, b.icon, -w / 2 + h * 0.52, 0, h * 0.62, h * 0.62); text(g, b.label, h * 0.26, 2, b.size || h * 0.42, { color: b.color || INK, max: w - h * 1.25 }); }
  else if (b.icon) fit(g, b.icon, 0, b.sub ? -9 : 0, h * 0.62, h * 0.62);
  else text(g, b.label, 0, 2, b.size || h * 0.42, { color: b.color || INK, max: w - 30 });
  if (b.sub) text(g, b.sub, 0, h / 2 - 17, 17, { color: b.color || INK });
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
