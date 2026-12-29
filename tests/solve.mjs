// Proves every level can be won, then replays the found path through simulate() as the final word.
//   node tests/solve.mjs              all levels, one worker per level
//   node tests/solve.mjs 2017 --show  one level, with the route drawn on the map
//   node tests/solve.mjs --write      also store the routes for the hints and the par times
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { LEVELS } from '../src/levels.js';
import { compile, simulate, TILE } from '../src/sim.js';
import { solve, errands, unpack } from '../src/solver.js';

function report(i) {
  const def = LEVELS[i], L = compile(def), t0 = Date.now();
  let pip = null, why = '';
  if (def.duo) { pip = errands(L, def.pip); if (!pip.path) why = `Pip cannot reach ${pip.failed}`; }
  const full = solve(L, 7 & ~pipTakes(L, pip), { pip: pip?.path });
  const quick = solve(L, 4, { pip: pip?.path }), free = solve(L, 7 & ~pipTakes(L, pip), { blind: true, pip: pip?.path });
  let ok = false, end = null;
  if (full.path) {
    // what is stored must play back exactly
    const back = unpack(L, full.moves, pip?.moves);
    end = simulate(L, back.path, back.pip).at(-1);
    ok = end.status === 'escaped' && end.loot === 7;
    if (!ok) why = `replay ends with ${end.status} at ${end.n}, loot ${end.loot} ${JSON.stringify(end.by)}`;
  } else why = why || 'no way found';
  return { i, id: def.id, ok, why, full: end?.n, quick: quick.steps, free: free.steps, nodes: full.nodes, ms: Date.now() - t0, path: full.path, moves: full.moves, pip: pip?.path, pipMoves: pip?.moves };
}
function pipTakes(L, pip) {
  if (!pip?.path) return 0;
  return simulate(L, [], pip.path).at(-1).loot & 3;
}

function show(i, path, pip) {
  const rows = LEVELS[i].map.map((r) => [...r]);
  const put = (line, code) => line?.forEach(([x, y], k) => { if (k % 30 === 0) rows[Math.floor(y / TILE)][Math.floor(x / TILE)] = String.fromCharCode(code + k / 30); });
  put(path, 97); put(pip, 65);
  console.log(rows.map((r) => r.join('')).join('\n'));
}

if (!isMainThread) {
  if (workerData?.level !== undefined) parentPort.postMessage(report(workerData.level));
} else if (process.argv[1].endsWith('solve.mjs')) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const todo = LEVELS.map((l, i) => i).filter((i) => !only.length || only.includes(LEVELS[i].id));
  const out = [];
  const run = (i) => new Promise((res, rej) => { const w = new Worker(new URL(import.meta.url), { workerData: { level: i } }); w.on('message', (m) => { out.push(m); res(); }); w.on('error', rej); });
  const queue = [...todo];
  const lanes = Math.max(1, Math.min(todo.length, os.cpus().length - 2));
  await Promise.all(Array.from({ length: lanes }, async () => { while (queue.length) await run(queue.shift()); }));
  out.sort((a, b) => a.i - b.i);
  const s = (n) => (n ? (n / 60).toFixed(2) + 's' : '  -  ');
  console.log('level  3 stars  treasure  no guards   nodes     ms');
  for (const r of out) {
    console.log(`${r.id.padEnd(5)}  ${s(r.full)}    ${s(r.quick)}     ${s(r.free)}   ${String(r.nodes).padStart(6)}  ${String(r.ms).padStart(5)}  ${r.ok ? 'ok' : `FAIL ${r.why}`}`);
    if (process.argv.includes('--show')) show(r.i, r.path, r.pip);
  }
  const good = out.every((r) => r.ok);
  if (process.argv.includes('--write') && good) {
    const file = new URL('../src/routes.json', import.meta.url);
    const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
    for (const r of out) old[r.id] = { best: r.full, m: r.moves, ...(r.pipMoves ? { p: r.pipMoves } : {}) };
    fs.writeFileSync(file, `${JSON.stringify(old, null, 1)}\n`);
  }
  process.exitCode = good ? 0 : 1;
}
