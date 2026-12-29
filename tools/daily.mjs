// Makes the heists of the day: one map per calendar day, the same for everybody.
//   node tools/daily.mjs            all of them, on every core but two
//   node tools/daily.mjs 0 3        only days 0 to 2, printed
// Rooms are put together at random, then the solver has the last word: a map only stays when all the loot
// can be stolen in time AND the guards really are in the way of the shortest line.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { LEVELS, WORLDS } from '../src/levels.js';
import { compile, simulate, begin, step, solidAt, STEPS } from '../src/sim.js';
import { solve, unpack } from '../src/solver.js';

const START = Date.UTC(2026, 11, 29), DAYS = 368;
const HARD = [5, 1, 1, 2, 3, 3, 4];

const random = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// which furniture looks right in which size: learned from the missions made by hand
const SHAPES = WORLDS.map((w, i) => {
  const set = new Map();
  for (const l of LEVELS) if (l.world === i) for (const p of compile(l).props) if (p.w * p.h <= 6) set.set(`${p.kind}${p.w}${p.h}`, { k: p.kind, w: p.w, h: p.h });
  return [...set.values()];
});
const CREW = [['dog'], ['dog', 'owl'], ['dog', 'goose', 'owl'], ['dog', 'dog', 'goose'], ['nut', 'nut', 'dog'], ['dog', 'goose', 'owl']];

const PRIZES = {
  2015: ['Emergency Donut', 'Donut of Destiny', 'Day-Old Donut'], 2016: ['Birthday Cake', 'Somebody\u2019s Cake', 'Retirement Cake'], 2017: ['Holy Croissant', 'Golden Breakfast', 'Croissant No. 2'],
  2018: ['Summer Gingerbread', 'Gingerbread Condo', 'Cookie Cottage'], 2019: ['Grumpy Mask', 'Mask of Mondays', 'Golden Frown'], 2020: ['Suspicious Egg', 'Warm Dino Egg', 'Ticking Egg'],
  2021: ['Very Blue Diamond', 'Spare Diamond', 'Paperweight'], 2022: ['Angrier Pigeon', 'Pigeon\u2019s Cousin', 'Judging Pigeon'], 2023: ['Royal Fizz', 'Loud Bottle', 'Cork Launcher'],
  2024: ['Minute Hand', 'Second Hand', 'Lost Hour'], 2025: ['Sunday Hat', 'Magician\u2019s Hat', 'Spare Mayor Hat'], 2026: ['Disco Ball', 'Backup Ball', 'Shiny Planet'],
  d32: ['Good-Side Mugshot', 'Family Portrait'], d33: ['Spare Moustache', 'Fancy Moustache'], d34: ['Fancy Bracelets', 'Party Handcuffs'], d35: ['Patrol Car', 'Getaway Car'],
  d36: ['Mister Teddy', 'Very Soft Bear'], d37: ['Racing Horse', 'Dark Horse'], d38: ['Night Express', 'Tiny Train'], d39: ['Shopping List', 'Overdue Bill'],
  d40: ['Piggy Junior', 'Savings Pig'], d41: ['Free Time', 'Lunch Break'], d42: ['Fridge Door', 'Round Door'], d43: ['Love Letter', 'Tax Letter'],
};
const NEWS = [
  ['THIEF STRIKES AGAIN', 'Tenth second blamed as usual'], ['GONE IN TEN SECONDS', 'Security blinked, then blinked again'], ['WHO COULD IT BE?', 'Witness describes \u201cround, fluffy, striped\u201d'],
  ['POLICE BAFFLED DAILY', 'Officers now baffled on schedule'], ['LOCKS NOT ENOUGH', 'Owner considers second lock'], ['ANOTHER ONE GONE', 'Insurance company stops answering phone'],
  ['PAW PRINTS FOUND', 'Detective follows them back to own lunch'], ['NIGHT SHIFT REPLACED', 'New guards just as surprised as old ones'], ['MANHOLE SUSPECTED', 'Lid questioned, says nothing'],
  ['IT WAS RIGHT THERE', 'Museum of missing things opens downtown'], ['TEN SECONDS OF SHAME', 'Camera filmed everything, understood nothing'], ['RACCOON DENIES ALL', 'Speaks with mouth full'],
  ['CRIME PAYS, BRIEFLY', 'Economist confirms, checks pockets'], ['ALARM WORKS FINE', 'Nobody had switched it on'], ['CITY LOSES COUNT', 'Mayor asks thief to keep receipts'],
  ['SMOOTH OPERATOR', 'Floor also freshly waxed'], ['GUARD SAW NOTHING', 'Asks if there is a prize for that'], ['STRIPES ARE BACK', 'Fashion page and crime page merge'],
  ['QUIET NIGHT RUINED', 'Neighbours heard tiny footsteps and jazz'], ['THE USUAL SUSPECT', 'Has the usual alibi'], ['LOOT BAG FULL', 'Thief spotted buying second bag'],
];

function draft(rnd, world, hard) {
  const pick = (a) => a[Math.floor(rnd() * a.length)], int = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const m = Array.from({ length: 21 }, (_, r) => Array.from({ length: 15 }, (_, c) => (r === 0 || r === 20 || c === 0 || c === 14 ? '#' : '.')));
  // rooms on top of each other, walls with gaps between them
  const cuts = pick([[[6, 7], [13, 14]], [[5, 6], [12, 13]], [[7, 8], [14, 14]], [[5, 10]], [[8, 13]], [[6, 6], [12, 13]], [[9, 11]]]);
  const gapsOf = [[[6, 8]], [[4, 10]], [[2, 3], [11, 12]], [[4, 6], [8, 10]], [[2, 4]], [[10, 12]], [[5, 9]]];
  const gaps = cuts.map(([a, b]) => {
    const g = pick(gapsOf);
    for (let r = a; r <= b; r++) for (let c = 1; c < 14; c++) if (!g.some(([x, y]) => c >= x && c <= y)) m[r][c] = '#';
    return { a, b, g };
  });
  const rooms = []; let from = 1;
  for (const [a, b] of cuts) { rooms.push([from, a - 1]); from = b + 1; }
  rooms.push([from, 19]);
  const free = (c, r, w = 1, h = 1, pad = 0) => { for (let y = r - pad; y < r + h + pad; y++) for (let x = c - pad; x < c + w + pad; x++) if (!m[y] || m[y][x] !== '.') return false; return true; };
  const near = (c, r, w, h) => gaps.some(({ a, b, g }) => (r + h === a || r === b + 1) && g.some(([x, y]) => c <= y && c + w - 1 >= x));

  const bottom = rooms.at(-1), top = rooms[0];
  const sx = pick([7, 7, 3, 11, 5, 9]);
  m[18][sx] = 'S';
  const tx = pick([7, 7, 2, 12, 4, 10]);
  m[pick([1, 1, 2])][tx] = 'T';

  // furniture comes in mirrored pairs, like people really put it
  for (const [a, b] of rooms) {
    const tries = Math.max(3, Math.round((b - a) * 1.4));
    for (let i = 0; i < tries; i++) {
      const s = pick(SHAPES[world]), c = int(1, 7 - s.w), r = int(a, b - s.h + 1), d = 14 - c - s.w + 1;
      if (r < a || !free(c, r, s.w, s.h) || !free(d, r, s.w, s.h) || near(c, r, s.w, s.h) || near(d, r, s.w, s.h) || (d - (c + s.w)) === 1) continue;
      // leave a way around everything that does not stand at a wall
      const ring = [];
      for (let y = r - 1; y <= r + s.h; y++) for (let x = c - 1; x <= c + s.w; x++) ring.push(m[y][x]);
      if (ring.some((q) => q >= '0' && q <= '7') || ring.includes('S') || ring.includes('T')) continue;
      for (const x0 of [c, d]) for (let y = r; y < r + s.h; y++) for (let x = x0; x < x0 + s.w; x++) m[y][x] = String(s.k);
    }
  }
  const spot = (rows, ok = () => true) => { for (let i = 0; i < 60; i++) { const [a, b] = pick(rows), c = int(1, 13), r = int(a, b); if (m[r][c] === '.' && ok(c, r)) return [c, r]; } return null; };
  const far = (c, r) => Math.hypot(c - sx, r - 18) > 3 && Math.hypot(c - tx, r - 1) > 2;
  const guards = [], lasers = [];

  // one special trick on some days
  const tricks = { 0: ['box', ''], 1: ['laser', 'key', 'box'], 2: ['gate', 'laser', 'box'], 3: ['cap', 'key', 'laser'], 4: ['belt', 'tube', 'gate'], 5: ['gate', 'key', 'laser'] }[world];
  const trick = hard > 1 || rnd() < 0.4 ? pick(tricks) : '';
  const wall = gaps[0];
  if (trick === 'gate' || trick === 'key') {
    if (wall.g.length > 1 || (trick === 'key' && wall.g[0][1] - wall.g[0][0] > 4)) return null;
    for (let c = wall.g[0][0]; c <= wall.g[0][1]; c++) m[wall.b][c] = trick === 'gate' ? 'Q' : 'D';
    const p = trick === 'gate' ? spot([rooms[1]], far) : spot(rooms.slice(1), far);
    if (!p) return null;
    m[p[1]][p[0]] = trick === 'gate' ? 'P' : 'k';
  }
  if (trick === 'belt') {
    const [a, b] = rooms.length > 2 ? rooms[1] : pick(rooms), r = int(a, b - 1);
    if (r <= 2 || r >= 16) return null;
    const ch = pick(['<', '>']);
    for (const y of [r, r + 1]) for (let c = 1; c < 14; c++) if (m[y][c] === '.' || (m[y][c] >= '0' && m[y][c] <= '7')) m[y][c] = ch;
  }
  if (trick === 'tube') { const a = spot([bottom], far), b = spot([rooms[1] === bottom ? top : rooms[1]], far); if (!a || !b) return null; m[a[1]][a[0]] = 'U'; m[b[1]][b[0]] = 'U'; }
  if (trick === 'box') { const p = spot(rooms, far); if (p) m[p[1]][p[0]] = 'B'; }
  if (trick === 'cap') { const p = spot(rooms.slice(1), far); if (p) m[p[1]][p[0]] = 'H'; }
  if (trick === 'laser' || hard === 5) for (const { a, b, g } of gaps.slice(0, hard > 3 ? 2 : 1)) for (const [x, y] of g) lasers.push({ from: [x - 1, a + ((b - a) >> 1)], to: [y + 1, a + ((b - a) >> 1)], beat: pick(['1100', '0110', '0011', '1000', '110']) });

  for (const ch of ['c', 'g']) { const p = spot(rooms, far); if (!p) return null; m[p[1]][p[0]] = ch; }

  // guards walk along free rows or around free rectangles, one room each to begin with
  const clear = (c0, c1, r) => { for (let c = Math.min(c0, c1); c <= Math.max(c0, c1); c++) if ('#01234567DQ'.includes(m[r][c])) return false; return true; };
  const clearV = (c, r0, r1) => { for (let r = r0; r <= r1; r++) if ('#01234567DQ'.includes(m[r][c])) return false; return true; };
  const want = [1, 1, 2, 2, 3, 3][hard] + (hard > 1 && rnd() < 0.35 ? 1 : 0), order = [...rooms].sort(() => rnd() - 0.5);
  for (let i = 0; guards.length < want && i < 30; i++) {
    const [a, b] = order[guards.length % order.length], type = pick(CREW[world]), offset = int(0, 7) / 2;
    if (type === 'owl') { const c = pick([5, 7, 9]), r = int(a, b); if (m[r][c] !== '.' || Math.hypot(c - sx, r - 18) < 6) continue; const looks = [90, 180, 270, 360]; const k = int(0, 3), dir = rnd() < 0.5 ? 1 : -1; guards.push({ type, at: [c, r], looks: [0, 1, 2, 3].map((q) => [looks[(k + dir * q + 8) % 4], pick([0.5, 0.7, 0.8])]) }); m[r][c] = 'o'; continue; }
    const speed = type === 'goose' ? pick([3.8, 4.2]) : pick([2.4, 2.6, 2.8]), r = int(a, b), c0 = pick([1, 2, 3]), c1 = pick([11, 12, 13]), flip = rnd() < 0.5;
    if (!clear(c0, c1, r)) continue;
    const r2 = r + int(2, 4);
    if (rnd() < 0.45 && r2 <= b && clear(c0, c1, r2) && clearV(c0, r, r2) && clearV(c1, r, r2)) { const p = [[c0, r], [c1, r], [c1, r2], [c0, r2]]; guards.push({ ...(type === 'dog' ? {} : { type }), path: flip ? p.reverse() : p, loop: true, speed, offset }); } else guards.push({ ...(type === 'dog' ? {} : { type }), path: flip ? [[c1, r], [c0, r]] : [[c0, r], [c1, r]], speed, offset });
  }
  if (guards.length < want) return null;
  return { world, map: m.map((r) => r.join('').replaceAll('o', '.')), guards, lasers, trick };
}

function good(d, hard) {
  const L = compile({ ...d, id: 'day', low: WORLDS[d.world].low });
  // nobody may be caught before he has understood the map
  let s = begin(L);
  for (let i = 0; i < 100; i++) { s = step(L, s, s.x, s.y); if (s.status !== 'run') return null; }
  const blind = solve(L, 7, { blind: true, budget: 9000 });
  const [lo, hi] = [[0, 0], [260, 450], [300, 480], [330, 510], [350, 530], [370, 545]][hard];
  if (!blind.steps || blind.steps > hi || blind.steps < lo - 60) return null;
  if (simulate(L, blind.path).at(-1).status === 'escaped') return null; // the guards are only decoration
  const full = solve(L, 7, { budget: 9000 + hard * 2500 });
  if (!full.steps || full.steps < lo || full.steps > hi) return null;
  const { path } = unpack(L, full.moves), end = simulate(L, path).at(-1);
  if (end.status !== 'escaped' || end.loot !== 7 || end.n > STEPS - 30) return null;
  if (d.trick === 'belt' && !path.some(([x, y]) => L.belt[Math.floor(y / 48) * 15 + Math.floor(x / 48)])) return null;
  return { m: full.moves, best: end.n };
}

function make(n) {
  const day = new Date(START + n * 864e5), hard = HARD[day.getUTCDay()], rnd = random(n * 7919 + 2027);
  // every world comes round, never the same one two days running
  const world = [0, 3, 1, 4, 2, 5][n % 6];
  let tries = 0;
  for (;;) {
    tries++;
    const d = draft(rnd, world, tries > 400 ? Math.max(1, hard - 1) : hard);
    if (!d) continue;
    const g = good(d, hard);
    if (!g) { if (tries > 3000) throw new Error(`day ${n}: no luck`); continue; }
    const ids = Object.keys(PRIZES), prize = ids[(n * 7 + 3) % ids.length], names = PRIZES[prize], [headline, sub] = NEWS[(n * 5 + 2) % NEWS.length];
    return { n, tries, hard, trick: d.trick, page: { world, map: d.map, guards: d.guards, ...(d.lasers.length ? { lasers: d.lasers } : {}), ...g, prize: `loot.${prize}`, name: names[Math.floor(n / ids.length) % names.length], headline, sub } };
  }
}

if (!isMainThread) {
  for (const n of workerData) parentPort.postMessage(make(n));
} else {
  const [a, b] = process.argv.slice(2).map(Number), few = Number.isFinite(b);
  const todo = Array.from({ length: few ? b - a : DAYS }, (_, i) => i + (few ? a : 0)), lanes = Math.min(todo.length, os.cpus().length - 2), out = [], t0 = Date.now();
  await Promise.all(Array.from({ length: lanes }, (_, k) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: todo.filter((_, i) => i % lanes === k) });
    w.on('message', (m) => out.push(m)); w.on('error', no); w.on('exit', ok);
  })));
  out.sort((x, y) => x.n - y.n);
  if (few) for (const r of out) console.log(`day ${r.n} hard ${r.hard} ${WORLDS[r.page.world].id} ${r.trick || '-'} best ${r.page.best} tries ${r.tries} guards ${r.page.guards.length}\n${r.page.map.join('\n')}`);
  const count = (f) => JSON.stringify(out.reduce((o, r) => { const k = f(r); o[k] = (o[k] || 0) + 1; return o; }, {}));
  console.log(`${out.length} days in ${((Date.now() - t0) / 1000).toFixed(0)}s, tricks ${count((r) => r.trick || 'none')}, tries ${out.reduce((s, r) => s + r.tries, 0)}`);
  if (!few) { fs.writeFileSync(new URL('../public/daily.json', import.meta.url), JSON.stringify(out.map((r) => r.page))); console.log(`${(fs.statSync(new URL('../public/daily.json', import.meta.url)).size / 1024).toFixed(0)} KB`); }
}
