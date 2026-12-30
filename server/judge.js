// Decides whether a heist really happened: the drawn line is played again with the game's own rules.
import { LEVELS } from '../src/levels.js';
import { pageOf } from '../src/days.js';
import { compile, simulate, beltAt, STEP_LEN, BELT, STEPS } from '../src/sim.js';
import { unpackLines } from '../src/wire.js';

const rooms = new Map();

export function levelOf(id, pages, now = Date.now()) {
  const m = /^day-(\d{4}-\d{2}-\d{2})$/.exec(id);
  if (!m) return LEVELS.find((l) => l.id === id) || null;
  // it is already tomorrow in Auckland and still yesterday in Honolulu
  const at = Date.parse(`${m[1]}T12:00:00Z`);
  return Math.abs(at - now) < 38 * 36e5 ? pageOf(pages, m[1]) : null;
}

// nobody runs faster than six tiles a second, belts aside
function fair(L, line, hist, pip) {
  for (let i = 1; i < line.length && i < hist.length; i++) {
    const a = pip ? hist[i - 1].p : hist[i - 1], [x, y] = line[i], d = Math.hypot(x - a.x, y - a.y);
    if (hist[i - 1].status === 'gone' || (pip ? a.safe : a.out) || a.vx || a.vy) continue; // the ice moves him by itself
    if (d > STEP_LEN + 0.25 + (L.belt.some(Boolean) && (beltAt(L, a.x, a.y) || beltAt(L, x, y)) ? BELT : 0)) return false;
  }
  return true;
}

export function judge(def, text) {
  if (typeof text !== 'string' || text.length > 9000) return null;
  let L = rooms.get(def.id);
  if (!L) { if (rooms.size > 40) rooms.clear(); rooms.set(def.id, (L = compile(def))); }
  let lines;
  try { lines = unpackLines(text, L.start); } catch { return null; }
  if (!lines.length || lines.some((l) => l.length > STEPS + 2) || (lines.length > 1) !== !!L.duo) return null;
  const hist = simulate(L, lines[0].slice(1), L.duo ? lines[1].slice(1) : undefined), end = hist[hist.length - 1];
  if (end.status !== 'escaped' || end.n > STEPS || !end.loot) return null;
  if (!fair(L, lines[0], hist, false) || (L.duo && !fair(L, lines[1], hist, true))) return null;
  return { loot: end.loot, stars: (end.loot & 1) + ((end.loot >> 1) & 1) + ((end.loot >> 2) & 1), steps: end.n };
}
