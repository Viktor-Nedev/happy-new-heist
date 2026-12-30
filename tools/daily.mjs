// Makes the heists of the day: one map per calendar day, the same for everybody.
//   node tools/daily.mjs            all of them, on every core but two
//   node tools/daily.mjs 0 3        only days 0 to 2, printed
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import fs from 'node:fs';
import os from 'node:os';
import { WORLDS } from '../src/levels.js';
import { random, draft, good } from './mapmaker.mjs';

const START = Date.UTC(2026, 11, 29), DAYS = 368;
const HARD = [5, 1, 1, 2, 3, 3, 4];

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
