// The night side of the world: the painted map when there is one, a drawn one until then.
// Everything west of the line is still last year; everything east of it has had its fireworks.
import { sprite } from '../assets.js';

const LAND = [
  [-168, 66, -156, 71, -128, 70, -110, 68, -95, 72, -82, 68, -86, 64, -94, 60, -92, 57, -82, 55, -79, 52, -78, 60, -70, 62, -64, 58, -56, 52, -66, 49, -62, 46, -70, 42, -74, 40, -76, 35, -81, 31, -80, 25, -83, 29, -90, 30, -97, 27, -97, 21, -91, 19, -87, 21, -88, 16, -83, 14, -82, 9, -78, 8, -85, 11, -94, 16, -105, 20, -110, 24, -114, 31, -118, 34, -124, 40, -124, 48, -134, 57, -150, 60, -162, 55, -160, 60, -166, 62],
  [-78, 8, -72, 12, -62, 10, -51, 4, -44, -2, -35, -6, -39, -15, -41, -22, -48, -27, -54, -34, -62, -39, -65, -45, -69, -54, -75, -50, -73, -40, -70, -20, -76, -14, -81, -5, -78, 2],
  [-55, 81, -30, 82, -20, 75, -24, 70, -40, 65, -44, 60, -52, 65, -55, 70, -68, 77],
  [-9, 37, -9, 43, -2, 44, -4, 48, 2, 51, 8, 54, 10, 58, 5, 59, 6, 62, 15, 68, 25, 71, 40, 67, 45, 68, 60, 69, 70, 73, 90, 76, 105, 78, 115, 74, 140, 73, 160, 70, 180, 69, 178, 64, 163, 60, 157, 51, 155, 59, 142, 59, 135, 54, 141, 52, 132, 43, 127, 39, 129, 35, 126, 35, 124, 40, 119, 39, 122, 37, 119, 35, 122, 30, 117, 23, 108, 21, 109, 12, 105, 9, 100, 13, 104, 1, 100, 6, 98, 16, 94, 17, 90, 22, 86, 20, 80, 13, 77, 8, 73, 19, 67, 25, 57, 26, 50, 30, 52, 25, 59, 22, 52, 16, 44, 13, 35, 28, 35, 36, 27, 37, 29, 41, 23, 37, 19, 42, 13, 45, 18, 40, 16, 38, 10, 44, 3, 43, -1, 37],
  [-6, 36, 10, 37, 11, 33, 20, 31, 33, 31, 37, 21, 43, 12, 51, 12, 42, -1, 40, -11, 35, -20, 32, -28, 27, -34, 18, -34, 12, -17, 13, -6, 9, 1, 9, 5, -4, 5, -8, 4, -14, 10, -17, 15, -16, 23, -10, 30],
  [-5, 50, 1, 51, 0, 53, -2, 56, -2, 58, -5, 58, -5, 55, -3, 54, -5, 52], [-10, 52, -6, 52, -6, 55, -10, 54], [-24, 65, -14, 64, -15, 66, -22, 66],
  [49, -12, 50, -16, 47, -25, 44, -24, 44, -17], [130, 32, 135, 34, 140, 35, 142, 40, 145, 44, 141, 45, 139, 38, 133, 36],
  [95, 5, 100, 2, 106, -5, 102, -4, 97, 2], [105, -6, 114, -7, 114, -9, 106, -7.5], [109, 1, 117, 7, 118, 1, 115, -4, 110, -3], [131, -1, 141, -3, 150, -10, 142, -9, 138, -8, 132, -4], [120, 18, 122, 14, 126, 7, 122, 8, 120, 13],
  [114, -22, 122, -18, 130, -12, 137, -12, 136, -16, 140, -17, 142, -11, 146, -19, 153, -26, 150, -37, 140, -38, 131, -32, 116, -35], [173, -35, 178, -38, 174, -41, 167, -46, 171, -42],
];
export const EW = 1600, EH = 900;
// where a place is on the painting, 0..1 both ways
export const spot = ({ lon, lat }) => [((lon + 180) / 360) * EW, ((84 - lat) / 142) * EH];

let made = null;
function paint() {
  const c = document.createElement('canvas'); c.width = EW; c.height = EH;
  const g = c.getContext('2d'), sea = g.createLinearGradient(0, 0, 0, EH), rnd = (s) => { const v = Math.sin(s * 91.7) * 43758.5453; return v - Math.floor(v); };
  sea.addColorStop(0, '#0d1d44'); sea.addColorStop(0.5, '#12305c'); sea.addColorStop(1, '#0c1a3e');
  g.fillStyle = sea; g.fillRect(0, 0, EW, EH);
  g.strokeStyle = 'rgba(160,205,240,.10)'; g.lineWidth = 2;
  for (let i = 1; i < 24; i++) { g.beginPath(); g.moveTo((i * EW) / 24, 0); g.lineTo((i * EW) / 24, EH); g.stroke(); }
  const shape = (p) => {
    const q = []; for (let i = 0; i < p.length; i += 2) q.push(spot({ lon: p[i], lat: p[i + 1] }));
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let m = mid(q[q.length - 1], q[0]);
    g.beginPath(); g.moveTo(...m); q.forEach((a, i) => { m = mid(a, q[(i + 1) % q.length]); g.quadraticCurveTo(a[0], a[1], m[0], m[1]); }); g.closePath();
  };
  g.lineJoin = 'round';
  for (const p of LAND) { shape(p); g.strokeStyle = 'rgba(120,190,225,.28)'; g.lineWidth = 16; g.stroke(); }
  for (const p of LAND) { shape(p); g.fillStyle = '#2f5f86'; g.fill(); g.strokeStyle = '#5b93b8'; g.lineWidth = 3; g.stroke(); }
  g.save(); g.beginPath(); for (const p of LAND) { const q = []; for (let i = 0; i < p.length; i += 2) q.push(spot({ lon: p[i], lat: p[i + 1] })); q.forEach((a, i) => (i ? g.lineTo(...a) : g.moveTo(...a))); g.closePath(); } g.clip();
  for (let i = 0; i < 900; i++) { const x = rnd(i) * EW, y = rnd(i + 999) * EH * 0.86, r = 1 + rnd(i + 77) * 1.8; g.fillStyle = `rgba(255,${200 + rnd(i + 5) * 40},130,${0.25 + rnd(i + 31) * 0.55})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  g.restore();
  return c;
}

// Draws the world inside the current transform, EW by EH; `line` is the x of midnight.
export function drawEarth(g, line, time) {
  const s = sprite('world-map');
  g.drawImage(s ? s.img : (made = made || paint()), 0, 0, EW, EH);
  if (line > EW + 60) return;
  const x = Math.max(0, line), old = g.createLinearGradient(x, 0, Math.min(EW, x + 340), 0);
  old.addColorStop(0, 'rgba(255,190,80,.42)'); old.addColorStop(1, 'rgba(255,170,70,.16)');
  g.fillStyle = old; g.fillRect(x, 0, EW - x, EH);
  g.save(); g.globalCompositeOperation = 'lighter';
  const beam = g.createLinearGradient(x - 26, 0, x + 26, 0), a = 0.55 + Math.sin(time * 3) * 0.12;
  beam.addColorStop(0, 'rgba(255,220,140,0)'); beam.addColorStop(0.5, `rgba(255,232,170,${a})`); beam.addColorStop(1, 'rgba(255,220,140,0)');
  g.fillStyle = beam; g.fillRect(x - 26, 0, 52, EH);
  g.restore();
}
