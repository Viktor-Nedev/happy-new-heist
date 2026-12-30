// A whole heist, its author's time and his ghost in one short code that fits into a link.
// Codes come from strangers, so nothing in them is trusted: every number is checked before the game sees it.
import { LEVELS, WORLDS } from './levels.js';
import { compile, begin, idle, COLS, ROWS, STEPS, TILE } from './sim.js';

export const HOME = 'https://viktor-nedev.github.io/happy-new-heist/';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const LETTERS = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?.,'&-+:";
const CELLS = '#01234567STcgkDPQBAHL><^vU~uE'; // a vent is only good for Pip, and Pip does not take part here
const TYPES = ['dog', 'goose', 'owl', 'nut', 'beam'];
// how many of each thing one heist may have
export const MAX = { S: 1, T: 1, c: 1, g: 1, E: 1, k: 2, H: 1, L: 1, A: 2, P: 2, U: 2, B: 5, u: 8, guards: 8, lasers: 10, name: 22, author: 16 };

// Names keep to the letters the game's own font has; Cyrillic is written with Latin ones.
const LATIN = { А: 'A', Б: 'B', В: 'V', Г: 'G', Д: 'D', Е: 'E', Ж: 'ZH', З: 'Z', И: 'I', Й: 'Y', К: 'K', Л: 'L', М: 'M', Н: 'N', О: 'O', П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U', Ф: 'F', Х: 'H', Ц: 'TS', Ч: 'CH', Ш: 'SH', Щ: 'SHT', Ъ: 'A', Ь: 'Y', Ю: 'YU', Я: 'YA' };
export const clean = (str, max) => [...String(str ?? '').toUpperCase().normalize('NFKC')].map((c) => LATIN[c] ?? c).join('').replace(/[\u2018\u2019]/g, "'").split('').filter((c) => LETTERS.includes(c)).join('').replace(/ +/g, ' ').trim().slice(0, max).trim();

class Out {
  constructor() { this.bits = []; }
  put(v, n) { if (!Number.isInteger(v) || v < 0 || v >= 2 ** n) throw new Error(`does not fit: ${v} in ${n} bits`); for (let i = n - 1; i >= 0; i--) this.bits.push((v >> i) & 1); }
  str(s, n) { this.put(s.length, n); for (const c of s) this.put(LETTERS.indexOf(c), 6); }
}
class In {
  constructor(bits) { this.bits = bits; this.at = 0; }
  get(n) { if (this.at + n > this.bits.length) throw new Error('too short'); let v = 0; for (let i = 0; i < n; i++) v = v * 2 + this.bits[this.at++]; return v; }
  str(n) { let s = ''; for (let i = this.get(n); i > 0; i--) s += LETTERS[this.get(6)] ?? ''; return clean(s, 30); }
}
const sum = (bits) => { let h = 5381; for (const b of bits) h = (Math.imul(h, 33) ^ (b + 7)) >>> 0; return (h ^ (h >>> 15)) & 4095; };
const ten = (v, d) => Math.round((v ?? d) * 10);

function putMap(o, map) {
  let last = '.';
  for (let r = 1; r < ROWS - 1; r++) for (let c = 1; c < COLS - 1; c++) {
    const ch = map[r][c];
    if (ch === '.') o.put(0, 1); else if (ch === last) o.put(2, 2); else if (r > 1 && ch === map[r - 1][c]) o.put(6, 3);
    else { const k = CELLS.indexOf(ch); if (k < 0) throw new Error(`no such thing: ${ch}`); o.put(7, 3); o.put(k, 5); }
    last = ch;
  }
}
function getMap(i) {
  const rows = ['#'.repeat(COLS)]; let last = '.';
  for (let r = 1; r < ROWS - 1; r++) {
    let row = '#';
    for (let c = 1; c < COLS - 1; c++) { const ch = !i.get(1) ? '.' : !i.get(1) ? last : !i.get(1) ? rows[r - 1][c] : CELLS[i.get(5)]; if (!ch) throw new Error('bad cell'); row += ch; last = ch; }
    rows.push(`${row}#`);
  }
  return [...rows, '#'.repeat(COLS)];
}
const putCell = (o, [c, r]) => { o.put(c, 4); o.put(r, 5); };
const getCell = (i) => { const c = i.get(4), r = i.get(5); if (c >= COLS || r >= ROWS) throw new Error('outside'); return [c, r]; };
const putPath = (o, path) => { o.put(path.length, 4); path.forEach((p) => putCell(o, p)); };
function getPath(i, min) {
  const path = Array.from({ length: i.get(4) }, () => getCell(i));
  if (path.length < min || path.some((p, k) => k && p[0] === path[k - 1][0] && p[1] === path[k - 1][1])) throw new Error('bad path');
  return path;
}

// ghost: { n: steps, loot, pts: a position for every step }
const EVERY = 6, GRID = 4;
function putGhost(o, { n, loot, pts }) {
  o.put(n, 10); o.put(loot, 3);
  let x = Math.round(pts[0][0] / GRID), y = Math.round(pts[0][1] / GRID), px = 0, py = 0;
  o.put(x, 8); o.put(y, 8);
  for (let k = EVERY; k < n + EVERY; k += EVERY) {
    const [a, b] = pts[Math.min(n, k)], nx = Math.round(a / GRID), ny = Math.round(b / GRID), dx = nx - x, dy = ny - y;
    if (dx === px && dy === py) o.put(0, 1);
    else if (Math.abs(dx) < 16 && Math.abs(dy) < 16) { o.put(1, 1); o.put(dx + 16, 5); o.put(dy + 16, 5); px = dx; py = dy; } else { o.put(1, 1); o.put(0, 5); o.put(nx, 8); o.put(ny, 8); px = py = 0; } // through a tube
    x = nx; y = ny;
  }
}
function getGhost(i) {
  const n = i.get(10), loot = i.get(3);
  if (!n || n > STEPS || !(loot & 4)) throw new Error('bad ghost');
  let x = i.get(8), y = i.get(8), dx = 0, dy = 0;
  const pts = [[x * GRID, y * GRID]];
  for (let k = EVERY; k < n + EVERY; k += EVERY) {
    const a = pts[pts.length - 1]; let jump = false;
    if (i.get(1)) { const v = i.get(5); if (v) { dx = v - 16; dy = i.get(5) - 16; } else { x = i.get(8); y = i.get(8); dx = dy = 0; jump = true; } }
    if (!jump) { x += dx; y += dy; }
    const to = Math.min(n, k), from = pts.length - 1;
    for (let s = from + 1; s <= to; s++) { const q = jump ? 1 : (s - from) / (to - from); pts.push([a[0] + (x * GRID - a[0]) * q, a[1] + (y * GRID - a[1]) * q]); }
  }
  return { n, loot, pts };
}

// what: { def } for a heist somebody built, or { level: index } for one of the game's own; author and ghost are optional
export function encode({ def, level, author = '', ghost = null }) {
  const o = new Out();
  o.put(def ? 0 : 1, 2);
  if (def) {
    o.put(def.world, 4); o.put(def.pic ?? 0, 6); o.str(clean(def.name, MAX.name), 5);
    putMap(o, def.map);
    o.put(def.guards.length, 4);
    for (const q of def.guards) {
      const type = TYPES.indexOf(q.type || 'dog');
      o.put(type, 3); o.put(q.key ? 1 : 0, 1); o.put(ten(q.offset, 0), 7);
      if (q.type === 'owl') { putCell(o, q.at); o.put(q.looks.length, 3); for (const [deg, sec] of q.looks) { o.put(Math.round(deg / 10), 6); o.put(ten(sec), 7); } } else { putPath(o, q.path); o.put(q.loop ? 1 : 0, 1); o.put(ten(q.speed, 2.4), 6); o.put(ten(q.pause, 0), 5); o.put(Math.round((q.face || 90) / 45) & 7, 3); }
    }
    o.put(def.lasers.length, 4);
    for (const l of def.lasers) { putCell(o, l.from); putCell(o, l.to); o.put(l.beat.length - 1, 3); for (const b of l.beat) o.put(+b, 1); }
    o.put(def.conga ? 1 : 0, 1);
    if (def.conga) { putPath(o, def.conga.path); o.put(ten(def.conga.speed, 2), 6); o.put(def.conga.n ?? 5, 3); o.put(ten(def.conga.offset, 0), 7); }
  } else o.put(level, 6);
  o.str(clean(author, MAX.author), 5);
  o.put(ghost ? 1 : 0, 1);
  if (ghost) putGhost(o, ghost);
  const head = new Out(); head.put(1, 2); head.put(sum(o.bits), 12);
  const bits = [...head.bits, ...o.bits]; let code = '';
  for (let i = 0; i < bits.length; i += 6) code += ABC[[0, 1, 2, 3, 4, 5].reduce((v, k) => v * 2 + (bits[i + k] || 0), 0)];
  return code;
}

// Everything the game needs to open somebody's code, or null. Accepts a bare code or a whole link, with whatever text is around it.
// `draft`: the player's own unfinished work, which may still miss a key or the other end of a tube.
export function decode(text, draft = false) {
  try {
    const m = /#([\w-]{8,1200})/.exec(text) || /([\w-]{24,1200})/.exec(String(text).replace(/\s+/g, ''));
    if (!m) return null;
    const bits = []; for (const c of m[1]) { const v = ABC.indexOf(c); for (let i = 5; i >= 0; i--) bits.push((v >> i) & 1); }
    const h = new In(bits); if (h.get(2) !== 1) return null;
    const check = h.get(12), i = new In(bits.slice(14)), kind = i.get(2), out = { code: m[1] };
    if (kind === 0) out.def = getDef(i);
    else if (kind === 1) { out.level = i.get(6); if (!LEVELS[out.level]) return null; } else return null;
    out.author = i.str(5); out.ghost = i.get(1) ? getGhost(i) : null;
    if (sum(bits.slice(14, 14 + i.at)) !== check || bits.slice(14 + i.at).some(Boolean) || bits.length - 14 - i.at > 5) return null;
    if (out.def && !draft && problem(out.def)) return null;
    return out;
  } catch { return null; }
}
function getDef(i) {
  const world = i.get(4), pic = i.get(6), name = i.str(5);
  if (!WORLDS[world] || !LEVELS[pic]) throw new Error('bad world');
  const map = getMap(i);
  const guards = Array.from({ length: i.get(4) }, () => {
    const type = TYPES[i.get(3)], key = i.get(1), offset = i.get(7) / 10;
    if (!type) throw new Error('bad guard');
    const q = { type, ...(key && { key: true }), ...(offset && { offset }) };
    if (type === 'owl') { q.at = getCell(i); q.looks = Array.from({ length: i.get(3) }, () => [i.get(6) * 10, i.get(7) / 10]); if (!q.looks.length || q.looks.some(([d, s]) => d > 360 || s < 0.1)) throw new Error('bad owl'); return q; }
    q.path = getPath(i, type === 'nut' ? 2 : 1);
    if (i.get(1)) q.loop = true;
    q.speed = i.get(6) / 10; const pause = i.get(5) / 10, face = i.get(3) * 45 || 360;
    if (q.speed < 0.5) throw new Error('bad speed');
    if (pause) q.pause = pause; if (q.path.length === 1) q.face = face;
    return q;
  });
  const lasers = Array.from({ length: i.get(4) }, () => { const from = getCell(i), to = getCell(i); return { from, to, beat: Array.from({ length: i.get(3) + 1 }, () => i.get(1)).join('') }; });
  const def = { world, pic, name, map, guards, lasers };
  if (i.get(1)) { const path = getPath(i, 2), speed = i.get(6) / 10, n = i.get(3), offset = i.get(7) / 10; if (speed < 0.5 || n < 1) throw new Error('bad dance'); def.conga = { path, speed, n, ...(offset && { offset }) }; }
  return def;
}

// Why a heist cannot be played, in words for its author; null when all is well.
export function problem(def) {
  const all = def.map.join(''), n = (ch) => all.split(ch).length - 1;
  if (def.map.length !== ROWS || def.map.some((r, i) => r.length !== COLS || r[0] !== '#' || r[COLS - 1] !== '#' || ((!i || i === ROWS - 1) && r !== '#'.repeat(COLS)))) return 'The outer wall has a hole.';
  if (n('S') !== 1) return 'He has nowhere to start.';
  if (n('T') !== 1) return 'There is nothing to steal.';
  for (const ch of 'cgEkHLAPUBu') if (n(ch) > MAX[ch]) return 'Too many things of one kind.';
  if (n('U') === 1) return 'A tube needs two ends.';
  if (n('D') && !n('k') && !def.guards.some((g) => g.key)) return 'The door needs a key somewhere.';
  if (n('Q') && !n('P')) return 'The gate needs a plate to step on.';
  if (def.guards.length > MAX.guards || def.lasers.length > MAX.lasers) return 'Too many guards.';
  try { const L = compile(ready(def)); let s = begin(L); for (let i = 0; i < 30; i++) s = idle(L, s); } catch { return 'Something is wrong with this map.'; }
  return null;
}

// walking through walls works, but it looks silly: the editor paints such a route red
export const silly = (def, g) => g.type !== 'beam' && cellsOf(g).some(([c, r]) => '#01234567'.includes(def.map[r][c]));

// every tile a guard walks over
export function cellsOf(g) {
  if (g.type === 'owl') return [];
  const out = [], pts = g.loop && g.path.length > 2 ? [...g.path, g.path[0]] : g.path;
  pts.forEach(([c, r], i) => { const [a, b] = pts[i - 1] || [c, r], k = Math.max(Math.abs(c - a), Math.abs(r - b), 1); for (let q = i ? 1 : 0; q <= (i ? k : 0); q++) out.push([Math.round(a + ((c - a) * q) / k), Math.round(b + ((r - b) * q) / k)]); });
  return out;
}

// the level as the rest of the game wants it
export function ready(def, author = '', id = 'mine') {
  const name = def.name || 'THE NAMELESS JOB';
  return {
    ...def, id, built: true, low: WORLDS[def.world].low, prize: `loot.${LEVELS[def.pic ?? 0].id}`, loot: name, date: ['BUILT BY', author || 'YOU'], cash: 0,
    headline: name, sub: author ? `Designed by ${author}, robbed by you` : 'An inside job', tip: 'Drag to draw his path. Time only moves while you draw.',
  };
}

// a heist's recorded steps, as the ghost that a friend will race
export const ghostOf = (hist) => { const n = hist.length - 1; return { n, loot: hist[n].loot, pts: hist.map((s) => [Math.max(0, Math.min(COLS * TILE - 1, s.x)), Math.max(0, Math.min(ROWS * TILE - 1, s.y))]) }; };
