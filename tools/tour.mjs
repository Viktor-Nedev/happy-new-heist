// Makes the maps of the world tour: ten for every city, each one proven the way it is and in a mirror.
//   node tools/tour.mjs            all of them, on every core but two
//   node tools/tour.mjs 15 2       only two maps for city 15, printed
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { WORLDS } from '../src/levels.js';
import { CITIES, mirror } from '../src/cities.js';
import { compile, simulate } from '../src/sim.js';
import { unpack } from '../src/solver.js';
import { random, draft, good } from './mapmaker.mjs';

const EACH = 10;

function proven(d) {
  const L = compile({ ...d, id: 'tour', low: WORLDS[d.world].low }), end = simulate(L, unpack(L, d.m).path).at(-1);
  return end.status === 'escaped' && end.loot === 7;
}

function make(i, k) {
  const { world, hard } = CITIES[i], rnd = random(i * 104729 + k * 7919 + 2027);
  for (let tries = 1; tries < 30000; tries++) {
    const d = draft(rnd, world, tries > 500 ? Math.max(1, hard - 1) : hard, world === 7 && k % 3 < 2 ? 'conga' : '');
    if (!d) continue;
    const g = good(d, hard);
    if (!g) continue;
    const page = { map: d.map, guards: d.guards, ...(d.lasers.length ? { lasers: d.lasers } : {}), ...(d.conga ? { conga: d.conga } : {}), ...g };
    if (!proven({ ...page, world }) || !proven(mirror({ ...page, world }))) continue;
    return { i, k, tries, trick: d.trick, page };
  }
  throw new Error(`city ${i}: no luck`);
}

if (!isMainThread) {
  for (const [i, k] of workerData) parentPort.postMessage(make(i, k));
} else {
  const [city, n] = process.argv.slice(2).map(Number), few = Number.isFinite(city);
  const todo = few ? Array.from({ length: n || 1 }, (_, k) => [city, k]) : Array.from({ length: CITIES.length * EACH }, (_, q) => [q % CITIES.length, Math.floor(q / CITIES.length)]);
  const lanes = Math.min(todo.length, os.cpus().length - 2), out = [], t0 = Date.now();
  await Promise.all(Array.from({ length: lanes }, (_, w0) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: todo.filter((_, q) => q % lanes === w0) });
    w.on('message', (m) => out.push(m)); w.on('error', no); w.on('exit', ok);
  })));
  out.sort((a, b) => a.i - b.i || a.k - b.k);
  if (few) for (const r of out) console.log(`${CITIES[r.i].name} ${WORLDS[CITIES[r.i].world].id} ${r.trick || '-'} best ${r.page.best} tries ${r.tries} guards ${JSON.stringify(r.page.guards)}\n${r.page.map.join('\n')}`);
  const count = (f) => JSON.stringify(out.reduce((o, r) => { const k = f(r); o[k] = (o[k] || 0) + 1; return o; }, {}));
  console.log(`${out.length} maps in ${((Date.now() - t0) / 1000).toFixed(0)}s, tricks ${count((r) => r.trick || 'none')}, tries ${out.reduce((s, r) => s + r.tries, 0)}`);
  if (!few) {
    const file = new URL('../public/tour.json', import.meta.url);
    fs.writeFileSync(file, JSON.stringify(CITIES.map((c) => out.filter((r) => r.i === c.i).map((r) => r.page))));
    console.log(`${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
  }
}
