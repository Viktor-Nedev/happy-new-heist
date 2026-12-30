// The night side of the world.
// Everything west of the line is still last year; everything east of it has had its fireworks.
import { sprite } from '../assets.js';

export const EW = 1600, EH = 900;
export const spot = ({ x, y }) => [x, y];

// Draws the world inside the current transform, EW by EH; `line` is the x of midnight.
export function drawEarth(g, line, time) {
  const s = sprite('world-map');
  if (s) g.drawImage(s.img, 0, 0, EW, EH); else { g.fillStyle = '#12305c'; g.fillRect(0, 0, EW, EH); }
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
