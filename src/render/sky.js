// New Year's Eve over the city: the painted background when there is one, a drawn city until then.
import { sprite } from '../assets.js';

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

export function drawCity(g, w, h, dim = 0, name = 'title-bg') {
  const s = sprite(name);
  if (s) {
    g.drawImage(fitted(s, w, h, g.getTransform().a), 0, 0, w, h);
  } else {
    city = city || paint();
    g.drawImage(city, 0, h - 1560, 720, 1560);
  }
  if (dim) { g.fillStyle = `rgba(10,14,40,${dim})`; g.fillRect(0, 0, w, h); }
}
