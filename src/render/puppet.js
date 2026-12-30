// The big raccoon of the title: one painting, cut into parts that move. He breathes, blinks, wags his tail,
// and the watch in his paw really runs. All coordinates are pixels of the painting.
import { sprite, fit } from '../assets.js';
import { layer, glint, glow } from './glow.js';

const TAIL = [[497, 452], [508, 440], [520, 330], [640, 320], [675, 330], [675, 600], [600, 660], [520, 652], [494, 640], [499, 560]];
const EYES = [[263, 284, 29, 30], [385, 291, 32, 33]], WATCH = [117, 386, 25], PIVOT = [500, 618], HIP = 640;
let parts = null;

function cut(s) {
  const poly = (g) => { g.beginPath(); for (const [x, y] of TAIL) g.lineTo(x, y); g.closePath(); };
  const [body, b] = layer(s.w, s.h), [tail, t] = layer(s.w, s.h);
  b.drawImage(s.img, 0, 0); b.globalCompositeOperation = 'destination-out'; poly(b); b.fill();
  poly(t); t.save(); t.clip(); t.drawImage(s.img, 0, 0); t.restore();
  parts = { s, body, tail };
}

// poke: seconds since somebody touched him
export function hero(g, x, y, size, t, poke = 9) {
  const s = sprite('hero');
  if (!s) return false;
  if (s.w !== 675 || s.h !== 950) { fit(g, 'hero', x, y, size, size); return true; } // another painting: nothing to cut
  if (parts?.s !== s) cut(s);
  const k = Math.min(size / s.w, size / s.h), breath = 1 + Math.sin(t * 1.9) * 0.0085, hop = poke < 0.7 ? Math.sin((poke / 0.7) * Math.PI) * Math.exp(-poke * 2) : 0;
  g.save(); g.translate(x, y); g.scale(k * (1 - hop * 0.05), k * (1 + hop * 0.07)); g.translate(-s.w / 2, -s.h / 2);
  // the tail swings about its root, a little faster when he is pleased
  const wag = Math.sin(t * 1.5) * 0.055 + Math.sin(t * 0.53) * 0.03 + (poke < 1.6 ? Math.sin(poke * 17) * 0.09 * (1 - poke / 1.6) : 0);
  g.save(); g.translate(...PIVOT); g.rotate(wag); g.translate(-PIVOT[0], -PIVOT[1]); g.drawImage(parts.tail, 0, 0); g.restore();
  g.drawImage(parts.body, 0, HIP, s.w, s.h - HIP, 0, HIP, s.w, s.h - HIP);
  g.save(); g.translate(0, HIP); g.scale(1, breath); g.translate(0, -HIP);
  g.drawImage(parts.body, 0, 0, s.w, HIP + 1, 0, 0, s.w, HIP + 1);

  // two blinks close together, then a long look; when poked he winks
  const q = t % 4.7, shut = (a) => Math.max(0, 1 - Math.abs(q - a) / 0.085), wink = poke < 0.55 ? Math.min(1, Math.sin((poke / 0.55) * Math.PI) * 2.4) : 0, lid = Math.max(shut(0.3), q > 0.5 ? shut(0.62) * 0.9 : 0);
  EYES.forEach(([ex, ey, rx, ry], i) => {
    const c = Math.max(lid, i ? wink : 0);
    if (c < 0.05) return;
    g.save(); g.beginPath(); g.ellipse(ex, ey, rx, ry, 0, 0, 7); g.clip();
    g.fillStyle = '#403c41'; g.fillRect(ex - rx, ey - ry, rx * 2, ry * 2 * c); g.restore();
    g.strokeStyle = '#17151d'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.ellipse(ex, ey - ry + ry * 2 * c - 9, rx * 0.86, 9, 0, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke();
  });

  // ten seconds to midnight, again and again
  const [wx, wy, r] = WATCH, sec = 50 + (t % 10), hand = (turn, len, w, c) => { const a = turn * Math.PI * 2; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(wx - Math.sin(a) * len * 0.2, wy + Math.cos(a) * len * 0.2); g.lineTo(wx + Math.sin(a) * len, wy - Math.cos(a) * len); g.stroke(); };
  g.fillStyle = '#fbf0d2'; g.beginPath(); g.arc(wx, wy, r, 0, 7); g.fill();
  g.fillStyle = '#5a4030'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.beginPath(); g.arc(wx + Math.sin(a) * r * 0.8, wy - Math.cos(a) * r * 0.8, i % 3 ? 1.5 : 2.6, 0, 7); g.fill(); }
  g.lineCap = 'round'; hand((11 + sec / 3600 + 59 / 60) / 12, r * 0.5, 4.4, '#2a1d14'); hand((59 + sec / 60) / 60, r * 0.74, 3.2, '#2a1d14'); hand((Math.floor(sec) + Math.min(1, (sec % 1) * 6)) / 60, r * 0.8, 1.8, '#e8504a');
  g.restore();

  // gold wants to be looked at
  g.globalCompositeOperation = 'lighter'; glow(g, '255,190,80', 100, 640, 120, 0.16 + Math.sin(t * 2.3) * 0.06); glow(g, '255,215,130', wx, wy, 70, 0.2 + Math.sin(t * 3.1) * 0.08); g.globalCompositeOperation = 'source-over';
  for (const [gx, gy, p] of [[wx + 20, wy - 28, 0], [66, 640, 1.9], [104, 660, 3.6], [142, 634, 5.2], [70, 575, 7.1]]) glint(g, gx, gy, 24, Math.sin(t * 1.25 + p) * 4 - 3, t * 0.5);
  g.restore();
  return true;
}
