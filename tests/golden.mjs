// A fingerprint of how the first 25 missions and every heist of the day play out. Records, medals and the
// ranking depend on it, so a change to the rules must never change these numbers.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { LEVELS, WORLDS } from '../src/levels.js';
import { compile, simulate, idle, STEPS } from '../src/sim.js';
import { unpack } from '../src/solver.js';

export function golden() {
  const routes = JSON.parse(fs.readFileSync(new URL('../src/routes.json', import.meta.url)));
  const pages = JSON.parse(fs.readFileSync(new URL('../public/daily.json', import.meta.url)));
  const h = createHash('sha256');
  const add = (def, m, p) => {
    const L = compile(def), { path, pip } = unpack(L, m, p), hist = simulate(L, path, pip);
    while (hist.length <= STEPS) hist.push(idle(L, hist.at(-1)));
    for (const s of hist) h.update(JSON.stringify([s.n, s.x, s.y, s.loot, s.key, s.plate, s.clock, s.cap, s.lever, s.hidden, s.out, s.status, s.p && [s.p.x, s.p.y, s.p.safe], s.g.map((g) => [g.x, g.y, g.a, g.walk])]));
  };
  for (const l of LEVELS.slice(0, 25)) add(l, routes[l.id].m, routes[l.id].p);
  pages.forEach((q, i) => add({ ...q, id: `day${i}`, low: WORLDS[q.world].low }, q.m));
  return h.digest('hex').slice(0, 16);
}
if (process.argv[1]?.endsWith('golden.mjs')) console.log(golden());
