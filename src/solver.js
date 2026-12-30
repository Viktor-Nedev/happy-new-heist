// Finds a winning line with the real simulation: A* over (tile, time, what is already stolen).
// The tests prove every level with it, the daily heists are chosen with it and the hints come from it.
import { begin, step, stride, rest, canHop, beltAt, centre, COLS, ROWS, TILE, STEPS } from './sim.js';

export const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]];
const HOP = 10, DIAG = 15;
const cellOf = (p) => Math.floor(p.y / TILE) * COLS + Math.floor(p.x / TILE);

// Fewest steps for a move from tile a in direction (dx, dy) to tile b, belts included.
function cost(L, a, b, dx, dy) {
  const p = L.belt[a], q = L.belt[b], diag = dx && dy, STEP_LEN = L.stride;
  if (L.icy && (L.ice[a] || L.ice[b])) return diag ? 10 : 7;
  if (!p && !q) return L.mod.speed === 1 ? (diag ? DIAG : HOP) : Math.floor((diag ? DIAG : HOP) / L.mod.speed);
  const k = diag ? Math.SQRT1_2 : 1, half = (TILE / 2) / k, along = (v) => STEP_LEN + (v ? (v[0] * dx + v[1] * dy) * k : 0);
  return Math.floor(half / along(p) + half / along(q));
}

// Walking distance in steps from every tile to a target: doors open (or as given), guards ignored.
function field(L, target, small, s = { key: true, plate: 1e9, n: 0 }) {
  const d = new Float64Array(COLS * ROWS).fill(Infinity);
  const open = [[0, cellOf(target)]];
  d[cellOf(target)] = 0;
  const tubes = L.tubes.map(cellOf);
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [g, k] = open.pop();
    if (g > d[k]) continue;
    const c = k % COLS, r = (k / COLS) | 0;
    const reach = (nk, ng) => { if (ng < d[nk]) { d[nk] = ng; open.push([ng, nk]); } };
    const t = tubes.indexOf(k);
    if (t >= 0) reach(tubes[t ^ 1], g);
    for (const [dc, dr] of MOVES.slice(0, 8)) {
      if (!canHop(L, s, c, r, dc, dr, small)) continue;
      const from = (r + dr) * COLS + c + dc;
      reach(from, g + cost(L, from, k, -dc, -dr));
    }
  }
  return d;
}

class Heap {
  constructor() { this.a = []; }
  push(f, v) {
    const a = this.a; let i = a.length; a.push([f, v]);
    while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
  }
  pop() {
    const a = this.a, top = a[0], end = a.pop();
    if (a.length) {
      a[0] = end; let i = 0;
      for (;;) { let m = i; const l = 2 * i + 1, r = l + 1; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; }
    }
    return top && top[1];
  }
}

// One tile move played out step by step. `go(state, x, y)` advances the world.
export function hop(L, s, me, move, go, small) {
  const o = me(s), c = Math.floor(o.x / TILE), r = Math.floor(o.y / TILE), [dc, dr] = MOVES[move];
  const path = [];
  let t = s;
  const add = (p) => { path.push(p); t = go(t, p[0], p[1]); };
  if (!dc && !dr) {
    const n = beltAt(L, o.x, o.y) ? 20 : HOP;
    for (let i = 0; i < n && t.status === 'run'; i++) add(rest(L, t, me(t), small));
    return { s: t, path };
  }
  let [tx, ty] = centre(c + dc, r + dr), slid = false;
  for (let i = 0; i < (L.icy ? 190 : 44) && t.status === 'run'; i++) {
    const a = me(t);
    if (a.vx || a.vy) slid = true;
    else if (slid) {
      // off the ice again: stop on the middle of whatever tile this is, or right where he bumped into something
      const k = cellOf(a);
      if (L.ice[k]) break;
      [tx, ty] = centre(k % COLS, (k / COLS) | 0);
    }
    if (Math.abs(a.x - tx) < 0.06 && Math.abs(a.y - ty) < 0.06) break;
    const p = stride(L, t, a, tx, ty, small);
    if (!p) break;
    add(p);
    const b = me(t);
    if (Math.hypot(b.x - p[0], b.y - p[1]) > TILE) break; // through a tube
    if (b.x === a.x && b.y === a.y) break;
  }
  return { s: t, path };
}

const RACCOON = (s) => s, PIP = (s) => s.p;

// The world as the raccoon meets it, with Pip repeating his line.
const raccoonGo = (L, pip) => (pip
  ? (s, x, y) => { const b = pip[s.n] || rest(L, s, s.p, true); return step(L, s, x, y, b[0], b[1]); }
  : (s, x, y) => step(L, s, x, y));

export function solve(L, need, { blind = false, budget = 60000, pip = null } = {}) {
  const targets = L.loots.filter((l) => need & l.bit);
  const toExit = field(L, L.exit), to = targets.map((l) => field(L, l));
  // cheapest order of the remaining pickups, then the exit: never overestimates (pickup radius taken off)
  const memo = new Map();
  const h = (k, mask) => {
    const key = k * 8 + mask;
    if (memo.has(key)) return memo.get(key);
    let best = Infinity;
    const left = targets.map((t, i) => i).filter((i) => !(mask & targets[i].bit));
    if (!left.length) best = Math.max(0, toExit[k] - 5);
    else for (const i of left) best = Math.min(best, Math.max(0, to[i][k] - 7) + h(cellOf(targets[i]), mask | targets[i].bit) - 7);
    memo.set(key, best);
    return best;
  };
  // whoever stands in front of a locked gate has to visit the plate or the key first
  const locks = [[L.plates[0], { key: true, plate: 0, n: 0 }, (s) => s.plate > s.n], [L.keys[0], { key: false, plate: 1e9, n: 0 }, (s) => s.key]]
    .filter(([spot]) => spot && (need & 4) && !pip)
    .map(([spot, shut, open]) => ({ open, cell: cellOf(spot), way: field(L, spot), beyond: field(L, L.loots.find((l) => l.bit === 4), false, shut) }));
  const guess = (s, k) => {
    let best = h(k, s.loot & need);
    if (!(s.loot & 4)) for (const q of locks) if (!q.open(s) && q.beyond[k] === Infinity) best = Math.max(best, q.way[k] - 7 + h(q.cell, s.loot & need));
    return best;
  };
  const world = blind ? { ...L, guards: L.guards.map((g) => ({ ...g, type: 'none' })), lasers: [] } : L;
  const go = raccoonGo(world, pip);
  const s0 = begin(world), heap = new Heap(), seen = new Set();
  heap.push(h(cellOf(s0), 0), { s: s0, prev: null, hop: null, move: -1 });
  let n = 0;
  while (heap.a.length && n++ < budget) {
    const node = heap.pop(), s = node.s;
    if (s.out) continue;
    const c = Math.floor(s.x / TILE), r = Math.floor(s.y / TILE);
    for (let m = 0; m < 9; m++) {
      if (m < 8 && !canHop(world, s, c, r, ...MOVES[m])) continue;
      const e = hop(world, s, RACCOON, m, go, false), t = e.s;
      if (t.status === 'escaped' || (t.out && t.status === 'run')) {
        if ((t.loot & need) !== need) continue;
        const path = [e.path], moves = [m];
        for (let p = node; p.hop; p = p.prev) { path.unshift(p.hop); moves.unshift(p.move); }
        return { steps: t.n, path: path.flat(), moves: moves.join(''), nodes: n };
      }
      if (t.status !== 'run' || t === s) continue;
      const k = cellOf(t), f = t.n + guess(t, k);
      if (f > STEPS + 8) continue;
      const id = `${k},${t.n},${t.loot},${t.key ? 1 : 0},${Math.max(0, t.plate - t.n)},${t.clock},${t.cap},${t.lever ? 1 : 0},${t.tube ? 1 : 0},${t.slot}`;
      if (seen.has(id)) continue;
      seen.add(id);
      heap.push(f - t.n * 1e-4, { s: t, prev: node, hop: e.path, move: m }); // among equals, the one that got further
    }
  }
  return { steps: null, nodes: n };
}

// Pip's errands, one after another: [symbol, stay until this step]. The raccoon waits at the start meanwhile.
export function errands(L, list, budget = 30000) {
  const spots = { c: L.loots.find((l) => l.bit === 1), g: L.loots.find((l) => l.bit === 2), k: L.keys[0], P: L.plates[0], p: L.plates[1], L: L.levers[0], A: L.clocks[0], B: L.boxes[0], E: L.exit };
  // the raccoon is somewhere safe; only Pip can be seen
  const world = { ...L, start: L.start };
  const go = (s, x, y) => { const t = step(world, { ...s, out: true }, s.x, s.y, x, y); return t.status === 'escaped' ? { ...t, status: 'run' } : t; };
  let node = { s: { ...begin(world), out: true }, prev: null, hop: null, move: -1 };
  for (const [what, until = 0] of list) {
    const goal = spots[what], f = field(L, goal, true), heap = new Heap(), seen = new Set();
    const there = (s) => cellOf(s.p) === cellOf(goal) && s.n >= until && (what !== 'E' || s.p.safe);
    heap.push(node.s.n + f[cellOf(node.s.p)], node);
    let found = null, n = 0;
    while (heap.a.length && n++ < budget && !found) {
      const q = heap.pop(), s = q.s;
      if (there(s)) { found = q; break; }
      const c = Math.floor(s.p.x / TILE), r = Math.floor(s.p.y / TILE);
      for (let m = 0; m < 9; m++) {
        if (m < 8 && !canHop(world, s, c, r, ...MOVES[m], true)) continue;
        const e = hop(world, s, PIP, m, go, true), t = e.s;
        if (t.status !== 'run' || t === s) continue;
        const k = cellOf(t.p), id = `${k},${t.n},${t.p.tube ? 1 : 0}`;
        if (seen.has(id) || !Number.isFinite(f[k])) continue;
        seen.add(id);
        heap.push(Math.max(t.n + f[k], until), { s: t, prev: q, hop: e.path, move: m });
      }
    }
    if (!found) return { path: null, failed: what };
    node = found;
  }
  const path = [], moves = [];
  for (let p = node; p.hop; p = p.prev) { path.unshift(p.hop); moves.unshift(p.move); }
  return { path: path.flat(), moves: moves.join(''), steps: node.s.n };
}

// Unpacks a stored string of tile moves into one point per step.
export function unpack(L, moves, pipMoves) {
  const run = (str, me, go, small, s) => {
    const path = [];
    for (const m of str) { const e = hop(L, s, me, +m, go, small); path.push(...e.path); s = e.s; if (s.status !== 'run') break; }
    return path;
  };
  let pip = null;
  if (pipMoves) {
    const go = (s, x, y) => { const t = step(L, { ...s, out: true }, s.x, s.y, x, y); return t.status === 'escaped' ? { ...t, status: 'run' } : t; };
    pip = run(pipMoves, PIP, go, true, { ...begin(L), out: true });
  }
  return { path: run(moves, RACCOON, raccoonGo(L, pip), false, begin(L)), pip };
}
