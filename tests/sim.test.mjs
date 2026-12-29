import assert from 'node:assert/strict';
import { LEVELS } from '../src/levels.js';
import { compile, begin, step, rest, simulate, idle, centre, STEPS, STEP_LEN, BELT, solidAt, TILE } from '../src/sim.js';
import { Plan } from '../src/path.js';
import { solve, unpack } from '../src/solver.js';
import routes from '../src/routes.json' with { type: 'json' };

const by = (id) => LEVELS.find((l) => l.id === id);
// a bare room with whatever is painted into it
const room = (rows, more = {}) => compile({ id: 'room', world: 0, low: '', ...more, map: Array.from({ length: 21 }, (_, r) => (r === 0 || r === 20 ? '#'.repeat(15) : rows[r] || `#${'.'.repeat(13)}#`)) });
const basic = { 1: '#T...........c#', 2: '#............g#', 18: '#......S......#' };
const wait = (L, n, s = begin(L)) => { for (let i = 0; i < n; i++) { const [x, y] = rest(L, s, s); s = step(L, s, x, y); } return s; };

const tests = {
  'every level has a start, a treasure, coins and a gift'() {
    assert.equal(LEVELS.length, 25);
    assert.equal(new Set(LEVELS.map((l) => l.id)).size, 25);
    LEVELS.forEach((d, i) => {
      const L = compile(d);
      if (i < 12) assert.equal(d.id, String(2015 + i), 'old records are kept under the year');
      assert.ok(L.start && L.exit, `${d.id} start`);
      assert.deepEqual(L.loots.map((l) => l.bit), [1, 2, 4], `${d.id} loot`);
      assert.ok(L.tubes.length === 0 || L.tubes.length === 2, `${d.id} tubes`);
    });
  },
  'nobody is caught standing still at the first second'() {
    for (const d of LEVELS) {
      const L = compile(d);
      const run = simulate(L, Array.from({ length: 60 }, () => [L.start.x, L.start.y]));
      assert.equal(run.at(-1).status, 'run', `${d.id}`);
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
        assert.ok(!solidAt(L, s, Math.floor(s.x / TILE), Math.floor(s.y / TILE)), `${d.id} in a wall`);
        const q = p.hist[Math.max(0, p.cur - 1)];
        assert.ok(Math.hypot(s.x - q.x, s.y - q.y) <= STEP_LEN + BELT + 0.15 || L.tubes.length, 'too fast');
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
  'every stored route still wins with all the loot'() {
    for (const d of LEVELS) {
      const L = compile(d), r = routes[d.id], { path, pip } = unpack(L, r.m, r.p), end = simulate(L, path, pip).at(-1);
      assert.deepEqual([end.status, end.loot, end.n], ['escaped', 7, r.best], d.id);
    }
  },
  'every point of a line sits on the 0.1 px grid'() {
    const L = compile(by('d36')), p = new Plan(L);
    for (let k = 0; k < 60; k++) { p.aim(L.start.x + Math.sin(k) * 200, L.start.y - k * 9); p.follow(9); }
    for (const s of p.hist) assert.ok(Math.abs(s.x * 10 - Math.round(s.x * 10)) < 1e-9 && Math.abs(s.y * 10 - Math.round(s.y * 10)) < 1e-9);
  },
  'a belt carries whoever stands on it'() {
    const L = room({ ...basic, 18: '#.....>S>>....#'.replace('S>', 'S>') }), s0 = { ...begin(L), x: centre(8, 18)[0], y: centre(8, 18)[1] };
    const s = wait(L, 10, s0);
    assert.ok(Math.abs(s.x - s0.x - 24) < 0.01, `${s.x - s0.x}`);
  },
  'a tube leads to its other end and does not throw him back'() {
    const L = room({ ...basic, 16: '#U.....U......#' }), p = new Plan(L);
    p.aim(...centre(7, 16)); p.follow(60);
    assert.ok(Math.hypot(p.me.x - centre(1, 16)[0], p.me.y - centre(1, 16)[1]) < 1, 'came out');
    for (let i = 0; i < 20; i++) p.wait();
    assert.ok(p.me.x < 100, 'stays out');
  },
  'dogs respect the cap, the goose does not'() {
    for (const [type, status] of [['dog', 'run'], ['goose', 'caught']]) {
      const L = room({ ...basic, 18: '#......SH.....#' }, { guards: [{ type, path: [[7, 16]], face: 90 }] });
      let s = { ...begin(L), x: L.caps[0].x, y: L.caps[0].y };
      s = step(L, s, s.x, s.y);
      assert.ok(s.cap > s.n);
      s = step(L, { ...s, status: 'run', x: L.start.x, y: L.start.y }, L.start.x, L.start.y);
      assert.equal(s.status, status, type);
      if (type === 'dog') assert.equal(wait(L, 151, s).status, 'caught', 'the disguise wears off');
    }
  },
  'keys can be taken from a belt, but only from behind'() {
    const L = room({ ...basic, 3: '#......D......#' }, { guards: [{ path: [[7, 10]], face: 270, key: true }] });
    let s = { ...begin(L), x: centre(7, 10)[0], y: centre(7, 10)[1] + 44 };
    s = step(L, s, s.x, s.y);
    assert.deepEqual([s.key, s.status], [true, 'run']);
    s = { ...begin(L), x: centre(7, 10)[0], y: centre(7, 10)[1] - 44 };
    assert.equal(step(L, s, s.x, s.y).status, 'caught');
  },
  'the lever kills the lasers for good'() {
    const L = room({ ...basic, 18: '#......SL.....#' }, { lasers: [{ from: [0, 16], to: [14, 16], beat: '1' }] });
    const at = { ...begin(L), x: L.start.x, y: centre(7, 16)[1] };
    assert.equal(step(L, at, at.x, at.y).status, 'caught');
    const pulled = step(L, { ...begin(L), x: L.levers[0].x, y: L.levers[0].y }, L.levers[0].x, L.levers[0].y);
    assert.ok(pulled.lever);
    assert.equal(step(L, { ...pulled, ...{ x: at.x, y: at.y } }, at.x, at.y).status, 'run');
  },
  'nutcrackers stand on a tile at the end of every beat'() {
    for (const d of LEVELS) compile(d).guards.filter((g) => g.type === 'nut').forEach((g) => {
      for (let n = 29; n < STEPS; n += 30) { const [x, y] = g.track[n]; assert.ok(Math.abs((x / TILE) % 1 - 0.5) < 1e-6 && Math.abs((y / TILE) % 1 - 0.5) < 1e-6, `${d.id} step ${n}`); }
    });
  },
  'two thieves share the same ten seconds'() {
    const L = compile(by('d40')), r = routes.d40, { path, pip } = unpack(L, r.m, r.p), p = new Plan(L);
    for (const [x, y] of path) if (!p.add(x, y)) break;
    assert.notEqual(p.now.status, 'escaped', 'the raccoon alone cannot pass the gate');
    p.swap();
    assert.equal(p.cur, 0, 'Pip starts at the first second');
    for (const [x, y] of pip) if (!p.add(x, y)) break;
    assert.equal(p.now.status === 'escaped' || p.now.out || p.now.p.safe, true);
    if (p.now.status === 'run') p.swap();
    while (p.now.status === 'run' && p.wait());
    assert.deepEqual([p.now.status, p.now.loot], ['escaped', 7]);
    assert.deepEqual(simulate(L, p.lines[0].slice(1), p.lines[1].slice(1)).at(-1), p.now, 'both lines alone tell the whole story');
  },
  'only Pip fits through a vent'() {
    const L = compile(by('d40')), v = L.vents[0], s = begin(L);
    assert.equal(solidAt(L, s, v.c, v.r), true);
    assert.equal(solidAt(L, s, v.c, v.r, true), false);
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
