import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { compile, begin, step, simulate, idle, STEPS, STEP_LEN, solidAt, TILE } from '../src/sim.js';
import { Plan } from '../src/path.js';
import { solve } from './solve.mjs';

const tests = {
  'every level has a start, a treasure, coins and a gift'() {
    assert.equal(LEVELS.length, 12);
    LEVELS.forEach((d, i) => {
      const L = compile(d);
      assert.equal(d.year, 2015 + i);
      assert.ok(L.start && L.exit, `${d.year} start`);
      assert.deepEqual(L.loots.map((l) => l.bit), [1, 2, 4], `${d.year} loot`);
    });
  },
  'nobody is caught standing still at the first second'() {
    for (const d of LEVELS) {
      const L = compile(d);
      const run = simulate(L, Array.from({ length: 60 }, () => [L.start.x, L.start.y]));
      assert.equal(run.at(-1).status, 'run', `${d.year}`);
    }
  },
  'the same line always gives the same heist'() {
    const L = compile(LEVELS[2]);
    const { path } = solve(L, 7);
    assert.deepEqual(simulate(L, path), simulate(L, path));
  },
  'step never changes the past'() {
    const L = compile(LEVELS[9]);
    let s = begin(L);
    for (let i = 0; i < 200; i++) {
      const frozen = JSON.stringify(s);
      const next = step(L, s, s.x, s.y);
      assert.equal(JSON.stringify(s), frozen);
      s = next;
    }
  },
  'rewinding and going forward again is lossless'() {
    const L = compile(LEVELS[1]);
    const p = new Plan(L);
    p.aim(L.start.x - 100, L.start.y - 60);
    p.follow(20);
    const before = JSON.stringify(p.now), n = p.cur;
    p.scrub(5);
    assert.equal(p.now.n, 5);
    p.scrub(n);
    assert.equal(JSON.stringify(p.now), before);
    p.scrub(5);
    p.wait();
    assert.equal(p.end, 6, 'drawing from the past cuts the old future');
  },
  'the line never enters a wall and never outruns ten seconds'() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const d of LEVELS) {
      const L = compile({ ...d, guards: [], lasers: [] });
      const p = new Plan(L);
      for (let k = 0; k < 400 && !p.stopped; k++) {
        p.aim(rnd() * 720, rnd() * 1008);
        p.follow(9);
        const s = p.now;
        assert.ok(!solidAt(L, s, Math.floor(s.x / TILE), Math.floor(s.y / TILE)), `${d.year} in a wall`);
        const q = p.hist[Math.max(0, p.cur - 1)];
        assert.ok(Math.hypot(s.x - q.x, s.y - q.y) <= STEP_LEN + 0.01);
      }
      assert.ok(p.end <= STEPS);
    }
  },
  'a finger dragged straight through furniture leads him around it'() {
    const L = compile({ ...LEVELS[1], guards: [] });
    const p = new Plan(L);
    for (let i = 1; i <= 14; i++) { p.aim(L.start.x - i * 10, L.start.y); p.follow(9); }
    for (let i = 1; i <= 40; i++) { p.aim(L.start.x - 140, L.start.y - i * 5); p.follow(9); }
    p.follow(200);
    assert.ok(Math.hypot(p.now.x - (L.start.x - 140), p.now.y - (L.start.y - 200)) < 30, `ended at ${p.now.x.toFixed()},${p.now.y.toFixed()}`);
  },
  'pushing against a wall costs no time'() {
    const L = compile(LEVELS[0]);
    const p = new Plan(L);
    p.scrub(0);
    for (let i = 0; i < 40; i++) { p.aim(L.start.x, 2000); p.follow(60); }
    assert.ok(p.cur < 60, `spent ${p.cur}`);
  },
  'time runs out after exactly ten seconds'() {
    const L = compile({ ...LEVELS[0] });
    const p = new Plan(L);
    while (p.wait());
    assert.equal(p.now.n, STEPS);
    assert.equal(p.now.status, 'late');
  },
  'the clock is the only way in 2024'() {
    const d = LEVELS[9];
    assert.equal(solve(compile({ ...d, map: d.map.map((r) => r.replace('A', '.')) }), 4, { budget: 30000 }).steps, null);
  },
  'the replay can run on without the raccoon'() {
    const L = compile(LEVELS[11]);
    let s = begin(L);
    while (s.n < STEPS) s = idle(L, s);
    assert.equal(s.status, 'gone');
  },
};

let bad = 0;
for (const [name, fn] of Object.entries(tests)) {
  const t = Date.now();
  try { fn(); console.log(`ok    ${name} (${Date.now() - t} ms)`); } catch (e) { bad++; console.log(`FAIL  ${name}\n      ${e.message}`); }
}
process.exitCode = bad ? 1 : 0;
