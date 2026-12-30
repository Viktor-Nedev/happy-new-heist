// The world tour: every map can be won in both mirrors, and the cards do what they promise.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { WORLDS } from '../src/levels.js';
import { CITIES, mirror } from '../src/cities.js';
import { CARDS, LIVES, TAPE, newRun, offer, won, take, hurt, modsOf, tapeOf, cityDef, count } from '../src/cards.js';
import { compile, simulate } from '../src/sim.js';
import { unpack } from '../src/solver.js';
import { Plan } from '../src/path.js';

const pages = JSON.parse(fs.readFileSync(new URL('../public/tour.json', import.meta.url)));
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok   ${name}`); };

test('24 cities, one per hour, always west, ten maps each', () => {
  assert.equal(CITIES.length, 24);
  CITIES.forEach((c, i) => { if (i) assert.equal(c.utc, CITIES[i - 1].utc - 1); assert.ok(WORLDS[c.world]); assert.equal(pages[i].length, 10, c.name); });
  assert.equal(new Set(pages.flat().map((p) => p.map.join())).size, 240);
});
test('all 240 maps are proven, and so are their mirror images', () => {
  pages.forEach((list, i) => list.forEach((p, k) => {
    const d = { ...p, id: 'tour', world: CITIES[i].world, low: WORLDS[CITIES[i].world].low };
    for (const e of [d, mirror(d)]) { const L = compile(e), s = simulate(L, unpack(L, e.m).path).at(-1); assert.deepEqual([s.status, s.loot], ['escaped', 7], `${CITIES[i].name} ${k}`); assert.ok(s.n <= 570); }
    assert.deepEqual(mirror(mirror(d)).map, d.map);
  }));
});
test('the same seed is the same night, another seed is another one', () => {
  const a = newRun(7), b = newRun(7), c = newRun(8);
  assert.deepEqual(CITIES.map((_, i) => cityDef(pages, a, i).map), CITIES.map((_, i) => cityDef(pages, b, i).map));
  assert.notDeepEqual(CITIES.map((_, i) => cityDef(pages, a, i).map), CITIES.map((_, i) => cityDef(pages, c, i).map));
});
test('a whole night: offers are different cards, never beyond their limit, and stack', () => {
  for (let seed = 1; seed < 200; seed++) {
    const run = newRun(seed);
    for (let i = 0; i < 24; i++) {
      won(run, i % 3 ? 7 : 4);
      if (i === 23) { assert.ok(run.over); assert.equal(run.offer, null); break; }
      assert.equal(new Set(run.offer).size, run.offer.length); assert.ok(run.offer.length >= 2 && run.offer.length <= (i % 3 ? 4 : 3), String(run.offer.length));
      assert.equal(take(run, 'nonsense'), false);
      assert.ok(take(run, run.offer[seed % run.offer.length]));
      for (const c of CARDS) assert.ok(count(run, c.id) <= c.max, c.id);
      assert.ok(run.lives <= 5);
      const m = modsOf(run); assert.ok(m.speed <= 1.37 && m.sight > 0.6 && tapeOf(run) >= TAPE);
    }
    assert.equal(run.i, 24);
  }
});
test('three lives, then the night is over', () => { const run = newRun(1); for (let i = 0; i < LIVES; i++) { assert.ok(!run.over); hurt(run); } assert.ok(run.over); });
test('the film runs out: erased steps are paid for once, looking back is free', () => {
  const p = new Plan(compile({ ...cityDef(pages, newRun(3)), guards: [], lasers: [] }));
  p.tape = 100;
  for (let i = 0; i < 200; i++) p.wait();
  assert.equal(p.floor, 100); p.scrub(0); assert.equal(p.cur, 100); p.scrub(150); p.scrub(200); assert.equal(p.tape, 100);
  p.scrub(140); p.wait(); assert.equal(p.tape, 40); assert.equal(p.end, 141); assert.equal(p.floor, 101);
  p.scrub(0); p.wait(); assert.equal(p.tape, 0); p.scrub(0); assert.equal(p.cur, p.end);
});
test('every map can still be won with every card in the pocket', () => {
  // cards only ever help: the proven line, walked at the old speed, must not get him caught
  const all = { speed: 1, sight: 0.61, pick: 1.7, cap: 360, smoke: 3, clover: true, shades: true, keyed: true, ball: true };
  pages.forEach((list, i) => list.forEach((p, k) => { const d = { ...p, id: 'tour', low: WORLDS[CITIES[i].world].low }, L = compile(d, all), base = compile(d), s = simulate(L, unpack(base, d.m).path).at(-1); assert.equal(s.status, 'escaped', `${CITIES[i].name} ${k}`); }));
});
console.log(`${n} tour tests`);
