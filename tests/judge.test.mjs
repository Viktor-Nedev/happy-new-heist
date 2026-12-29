// The ranking server must believe real heists and nothing else.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { compile } from '../src/sim.js';
import { unpack } from '../src/solver.js';
import { Plan } from '../src/path.js';
import { pack } from '../src/wire.js';
import { judge, levelOf } from '../server/judge.js';

const routes = JSON.parse(fs.readFileSync(new URL('../src/routes.json', import.meta.url)));
const file = new URL('../public/daily.json', import.meta.url), pages = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : null;

// draws a solved line exactly like a player would and returns what the game sends
function played(def) {
  const L = compile(def), r = routes[def.id] || def.route, q = unpack(L, r.m, r.p), p = new Plan(L);
  if (q.pip) { p.swap(); for (const [x, y] of q.pip) if (!p.add(x, y)) break; p.swap(); p.scrub(0); }
  for (const [x, y] of q.path) if (!p.add(x, y)) break;
  while (p.now.status === 'run' && p.wait());
  assert.equal(p.now.status, 'escaped', def.id);
  return { p, lines: L.duo ? p.lines : p.lines.slice(0, 1) };
}
let n = 0;
for (const def of LEVELS) {
  const { p, lines } = played(def), v = judge(def, pack(lines));
  assert.ok(v, `${def.id} refused`);
  assert.deepEqual([v.loot, v.steps], [p.now.loot, p.now.n], def.id);
  n++;
}
const def = LEVELS[0], { lines } = played(def), good = lines[0];
const no = (name, made, d = def) => { assert.equal(judge(d, made), null, name); n++; };
no('empty', ''); no('nonsense', 'AAAA????'); no('huge', 'A'.repeat(20000)); no('number', 5);
no('through the walls', pack([[good[0], good[good.length - 1]]]));
no('stops half way', pack([good.slice(0, 200)]));
no('too fast', pack([good.filter((_, i) => i % 2 === 0)]));
no('slightly too fast', pack([good.filter((_, i) => i % 10 !== 5)]));
no('line of another heist', pack(lines), LEVELS[3]);
no('two thieves where there is one', pack([good, good]));
const duo = LEVELS.find((l) => l.duo); no('one thief where there are two', pack(played(duo).lines.slice(0, 1)), duo);
if (pages) {
  const noon = (k) => Date.parse(`${k}T12:00:00Z`);
  assert.equal(levelOf('day-2027-01-05', pages, noon('2027-01-03')), null); assert.equal(levelOf('day-2027-01-05', pages, noon('2027-01-09')), null);
  assert.equal(levelOf('nowhere', pages), null); n += 3;
  for (let i = 0; i < pages.length; i++) {
    const key = new Date(Date.UTC(2026, 11, 29) + i * 864e5).toISOString().slice(0, 10), d = levelOf(`day-${key}`, pages, noon(key));
    const v = judge(d, pack(played(d).lines));
    assert.ok(v && v.loot === 7 && v.steps === d.best, `${key} ${JSON.stringify(v)} ${d.best}`); n++;
  }
}
console.log(`judge: ${n} checks ok${pages ? '' : ' (no daily.json yet)'}`);
