// Proves every level can be won. A* over (tile, time, what is already stolen) with the real simulation,
// then the found path is replayed through simulate() as the final word.
//   node tests/solve.mjs              all levels, one worker per level
//   node tests/solve.mjs 2017 --show  one level, with the route drawn on the map
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import os from 'node:os';
import { LEVELS } from '../src/levels.js';
import { compile, begin, step, simulate, solidAt, canHop, centre, COLS, ROWS, TILE, STEP_LEN, STEPS } from '../src/sim.js';

const MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 0]];
const HOP = Math.round(TILE / STEP_LEN), DIAG = Math.ceil((TILE * Math.SQRT2) / STEP_LEN);
const cellOf = (p) => Math.floor(p.y / TILE) * COLS + Math.floor(p.x / TILE);

// Walking distance in steps from every tile to a target, doors open, guards ignored.
function field(L, target) {
  const s = { key: true, plate: 1e9, n: 0 };
  const d = new Float64Array(COLS * ROWS).fill(Infinity);
  const open = [[0, cellOf(target)]];
  d[cellOf(target)] = 0;
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [g, k] = open.pop();
    if (g > d[k]) continue;
    const c = k % COLS, r = (k / COLS) | 0;
    for (const [dc, dr] of MOVES.slice(0, 8)) {
      if (!canHop(L, s, c, r, dc, dr)) continue;
      const nk = (r + dr) * COLS + c + dc, ng = g + (dc && dr ? DIAG : HOP);
      if (ng < d[nk]) { d[nk] = ng; open.push([ng, nk]); }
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

export function solve(L, need, { blind = false, budget = 60000 } = {}) {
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
  const world = blind ? { ...L, guards: [], lasers: [] } : L;
  const s0 = begin(world);
  const heap = new Heap(), seen = new Set();
  heap.push(h(cellOf(s0), 0), { s: s0, prev: null, hop: null });
  let n = 0;
  while (heap.a.length && n++ < budget) {
    const node = heap.pop(), s = node.s;
    const c = Math.floor(s.x / TILE), r = Math.floor(s.y / TILE);
    for (const [dc, dr] of MOVES) {
      const waits = !dc && !dr;
      if (!waits && !canHop(world, s, c, r, dc, dr)) continue;
      const [tx, ty] = centre(c + dc, r + dr), len = dc && dr ? DIAG : HOP;
      let t = s;
      const hop = [];
      for (let i = 0; i < len && t.status === 'run'; i++) {
        const d = Math.hypot(tx - t.x, ty - t.y), m = Math.min(STEP_LEN, d);
        const x = d < 1e-9 ? tx : t.x + ((tx - t.x) / d) * m, y = d < 1e-9 ? ty : t.y + ((ty - t.y) / d) * m;
        hop.push([x, y]);
        t = step(world, t, x, y);
      }
      if (t.status === 'escaped') {
        if ((t.loot & need) !== need) continue;
        const path = [hop];
        for (let p = node; p.hop; p = p.prev) path.unshift(p.hop);
        return { steps: t.n, path: path.flat(), nodes: n };
      }
      if (t.status !== 'run') continue;
      const k = (r + dr) * COLS + c + dc, f = t.n + h(k, t.loot & need);
      if (f > STEPS + 8) continue;
      const id = `${k},${t.n},${t.loot},${t.key ? 1 : 0},${Math.max(0, t.plate - t.n)},${t.clock}`;
      if (seen.has(id)) continue;
      seen.add(id);
      heap.push(f, { s: t, prev: node, hop });
    }
  }
  return { steps: null, nodes: n };
}

function report(i) {
  const L = compile(LEVELS[i]);
  const t0 = Date.now();
  const full = solve(L, 7), quick = solve(L, 4), free = solve(L, 7, { blind: true });
  let ok = false;
  if (full.path) {
    const end = simulate(L, full.path).at(-1);
    ok = end.status === 'escaped' && end.loot === 7 && end.n === full.steps;
  }
  return { i, year: LEVELS[i].year, ok, full: full.steps, quick: quick.steps, free: free.steps, nodes: full.nodes, ms: Date.now() - t0, path: full.path };
}

function show(i, path) {
  const rows = LEVELS[i].map.map((r) => [...r]);
  path?.forEach(([x, y], k) => { if (k % 30 === 0) rows[Math.floor(y / TILE)][Math.floor(x / TILE)] = String.fromCharCode(97 + k / 30); });
  console.log(rows.map((r) => r.join('')).join('\n'));
}

if (!isMainThread) {
  if (workerData?.level !== undefined) parentPort.postMessage(report(workerData.level));
} else if (process.argv[1].endsWith('solve.mjs')) {
  const years = process.argv.slice(2).filter((a) => /^\d+$/.test(a)).map(Number);
  const todo = LEVELS.map((l, i) => i).filter((i) => !years.length || years.includes(LEVELS[i].year));
  const out = [];
  const run = (i) => new Promise((res, rej) => { const w = new Worker(new URL(import.meta.url), { workerData: { level: i } }); w.on('message', (m) => { out.push(m); res(); }); w.on('error', rej); });
  const queue = [...todo];
  const lanes = Math.max(1, Math.min(todo.length, os.cpus().length - 2));
  await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) await run(queue.shift()); }));
  out.sort((a, b) => a.i - b.i);
  const s = (n) => (n ? (n / 60).toFixed(2) + 's' : '  -  ');
  console.log('year   3 stars  treasure  no guards   nodes     ms');
  for (const r of out) {
    console.log(`${r.year}   ${s(r.full)}    ${s(r.quick)}     ${s(r.free)}   ${String(r.nodes).padStart(6)}  ${String(r.ms).padStart(5)}  ${r.ok ? 'ok' : 'FAIL'}`);
    if (process.argv.includes('--show')) show(r.i, r.path);
  }
  process.exitCode = out.every((r) => r.ok) ? 0 : 1;
}
