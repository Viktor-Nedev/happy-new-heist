// Codes for heists that players build: they survive the trip, and nothing broken or hostile gets in.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { LEVELS, WORLDS } from '../src/levels.js';
import { compile, simulate } from '../src/sim.js';
import { unpack } from '../src/solver.js';
import { encode, decode, clean, problem, ready, ghostOf, cellsOf, silly, MAX } from '../src/share.js';

const routes = JSON.parse(fs.readFileSync(new URL('../src/routes.json', import.meta.url)));
let n = 0;
const test = (name, fn) => { fn(); n++; console.log(`ok   ${name}`); };
const plain = LEVELS.filter((l) => !l.duo);
const own = (l) => ({ world: l.world, pic: l.i, name: 'THE TEST JOB', map: l.map, guards: l.guards || [], lasers: l.lasers || [], ...(l.conga && { conga: l.conga }) });

test('every mission survives being turned into a code: same map, same guards, the same line still wins', () => {
  let longest = 0;
  for (const l of plain) {
    const L = compile(l), path = unpack(L, routes[l.id].m).path, hist = simulate(L, path), ghost = ghostOf(hist);
    assert.equal(problem(own(l)), null, l.id);
    const code = encode({ def: own(l), author: 'VIKTOR', ghost }), back = decode(code);
    assert.ok(back, l.id); assert.match(code, /^[\w-]+$/); longest = Math.max(longest, code.length);
    assert.deepEqual(back.def.map, l.map); assert.equal(back.author, 'VIKTOR'); assert.equal(back.def.name, 'THE TEST JOB');
    const again = simulate(compile(ready(back.def)), path).at(-1);
    assert.deepEqual([again.status, again.loot, again.n], ['escaped', hist.at(-1).loot, hist.at(-1).n], l.id);
    assert.equal(back.ghost.n, ghost.n); assert.equal(back.ghost.pts.length, ghost.n + 1);
    const off = Math.max(...back.ghost.pts.map(([x, y], i) => Math.hypot(x - ghost.pts[i][0], y - ghost.pts[i][1])).filter((d, i) => !hist.slice(Math.max(0, i - 6), i + 7).some((s) => s.ev.includes('tube'))));
    assert.ok(off < 20, `${l.id}: ghost is ${off.toFixed(1)} px off`);
    assert.equal(encode(back), code);
  }
  assert.ok(longest < 480, `longest code ${longest}`);
  console.log(`     longest code: ${longest} letters`);
});
test('a dare on one of the game\u2019s own missions', () => {
  for (const l of plain) { const L = compile(l), ghost = ghostOf(simulate(L, unpack(L, routes[l.id].m).path)), back = decode(encode({ level: l.i, author: 'PIP', ghost })); assert.equal(back.level, l.i); assert.equal(back.ghost.n, ghost.n); }
});
test('codes are found inside links and messages', () => {
  const code = encode({ def: own(LEVELS[3]) });
  for (const t of [code, ` ${code}\n`, `https://example.com/game/#${code}`, `I built a heist! Beat it: https://example.com/#${code} good luck`, `${code.slice(0, 40)}\n${code.slice(40)}`]) assert.equal(decode(t)?.code, code, t.slice(0, 30));
  for (const t of ['', null, undefined, 'hello', 'https://example.com/', '#', '#abc', {}]) assert.equal(decode(t), null);
});
test('one wrong letter is noticed, and so are cut and longer codes', () => {
  const l = LEVELS[8], code = encode({ def: own(l), author: 'ME', ghost: ghostOf(simulate(compile(l), unpack(compile(l), routes[l.id].m).path)) });
  let passed = 0;
  for (let i = 0; i < code.length; i++) for (const c of 'Az9_') if (c !== code[i] && decode(code.slice(0, i) + c + code.slice(i + 1))) passed++;
  assert.ok(passed <= 2, `${passed} damaged codes went through`);
  for (let i = 1; i < code.length; i++) assert.equal(decode(code.slice(0, i)), null);
  assert.equal(decode(`${code}AB`), null);
});
test('five thousand random codes: no crash, and whatever is let in can be played', () => {
  let s = 1; const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32;
  for (let k = 0; k < 5000; k++) {
    const t = Array.from({ length: 30 + rnd() * 300 }, () => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[rnd() * 64 | 0]).join(''), d = decode(t);
    if (d?.def) compile(ready(d.def));
  }
});
test('names: only letters the font has, never too long, Cyrillic becomes Latin', () => {
  assert.equal(clean('  the   cat job!! ', 22), 'THE CAT JOB!!'); assert.equal(clean('Обирът на Виктор', 22), 'OBIRAT NA VIKTOR'); assert.equal(clean('<script>alert(1)</script>', 22), 'SCRIPTALERT1SCRIPT'); assert.equal(clean('\u{1F98A}\u0000', 9), '');
  assert.equal(clean('x'.repeat(99), MAX.name).length, MAX.name);
});
test('a builder is told what is missing', () => {
  const base = own(LEVELS[0]), put = (from, to) => ({ ...base, map: base.map.map((r) => r.replace(from, to)) });
  assert.match(problem(put('T', '.')), /steal/); assert.match(problem(put('S', '.')), /start/); assert.match(problem(put('g', 'U')), /two ends/); assert.match(problem(put('g', 'D')), /key/); assert.match(problem(put('g', 'Q')), /plate/);
  assert.ok(silly(base, { type: 'dog', path: [[1, 7], [13, 7]] })); assert.ok(!silly(base, { type: 'beam', path: [[1, 7], [13, 7]] })); assert.ok(!silly(base, { type: 'dog', path: [[1, 8], [13, 8]] }));
  assert.equal(encode({ def: base }).length < 160, true);
  const half = encode({ def: put('g', 'U') }); assert.equal(decode(half), null); assert.ok(decode(half, true).def.map.join('').includes('U'));
  assert.deepEqual(cellsOf({ path: [[1, 1], [3, 1], [3, 2]], loop: true }).length, 6);
});
test('paths that would hang the game are refused', () => {
  const def = own(LEVELS[1]);
  for (const g of [{ type: 'dog', path: [[2, 7], [2, 7]], speed: 2 }, { type: 'nut', path: [[2, 7]], speed: 2 }, { type: 'dog', path: [[2, 7], [5, 7]], speed: 0.1 }]) assert.equal(decode(encode({ def: { ...def, guards: [g] } })), null);
  assert.equal(decode(encode({ def: { ...def, conga: { path: [[2, 7], [2, 7]], speed: 2, n: 3 } } })), null);
});
assert.equal(WORLDS.length <= 16 && LEVELS.length <= 64, true);
console.log(`${n} code tests`);
