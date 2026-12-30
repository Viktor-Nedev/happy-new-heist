// The rules of the world tour, without any picture: which cards exist, what they do, what is offered.
import { WORLDS } from './levels.js';
import { CITIES, mirror } from './cities.js';

export const TAPE = 600; // ten seconds of film per city
export const LIVES = 3;

export const CARDS = [
  { id: 'speed', name: 'Winged Shoes', text: 'Run 12% faster', max: 3, w: 5 },
  { id: 'soft', name: 'Bunny Slippers', text: 'Guards see 15% less far', max: 3, w: 5 },
  { id: 'long', name: 'Long Glove', text: 'Grab things from further away', max: 3, w: 4 },
  { id: 'tape', name: 'Extra Film', text: '5 more seconds to rewind in every city', max: 6, w: 6 },
  { id: 'smoke', name: 'Smoke Bomb', text: 'One more in every city. Puff, gone!', max: 4, w: 5 },
  { id: 'cap', name: 'Borrowed Cap', text: 'Dogs salute you for the first 3 seconds', max: 2, w: 4 },
  { id: 'clover', name: 'Lucky Clover', text: 'The first guard to spot you says nothing', max: 1, w: 4 },
  { id: 'shades', name: 'Cool Shades', text: 'Lasers cannot hurt you', max: 1, w: 3 },
  { id: 'key', name: 'Skeleton Key', text: 'Every locked door is open', max: 1, w: 2 },
  { id: 'late', name: 'Big Firework', text: 'Guards stare at the sky for 1.5 seconds', max: 3, w: 5 },
  { id: 'life', name: 'Spare Heart', text: 'One more life', max: 9, w: 3 },
  { id: 'ball', name: 'Crystal Ball', text: 'See where every guard is going', max: 1, w: 4 },
];
export const cardOf = (id) => CARDS.find((c) => c.id === id);
export const count = (run, id) => run.cards.filter((c) => c === id).length;

// what all the cards together do to a heist
export function modsOf(run) {
  const n = (id) => count(run, id);
  return {
    speed: 1 + 0.12 * n('speed'), sight: Math.round(0.85 ** n('soft') * 1000) / 1000, pick: 1 + 0.35 * n('long'), late: 90 * n('late'), cap: 180 * n('cap'),
    smoke: n('smoke'), clover: !!n('clover'), shades: !!n('shades'), keyed: !!n('key'), ball: !!n('ball'),
  };
}
export const tapeOf = (run) => TAPE + 300 * count(run, 'tape') + (run.extra || 0);

export const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const newRun = (seed) => ({ seed, i: 0, lives: LIVES, cards: [], cash: 0, extra: 0, clean: 0, offer: null, over: false });

// three different cards, a fourth for the gift; a full set of one card is never offered again
export function offer(run, n) {
  const rnd = dice(run.seed * 31 + run.i * 977 + 5), left = CARDS.filter((c) => count(run, c.id) < c.max && !(c.id === 'life' && run.lives >= 5)), out = [];
  while (out.length < n && left.length) {
    let k = rnd() * left.reduce((s, c) => s + c.w, 0), i = 0;
    while (i < left.length - 1 && (k -= left[i].w) > 0) i++;
    out.push(left.splice(i, 1)[0].id);
  }
  return out;
}

const HINTS = [['~', 'Ice! Once you slide, you slide.'], ['Q', 'Somewhere there is a plate that opens the gate.'], ['D', 'The door is locked. Look for the key.'], ['U', 'What goes into one tube comes out of the other.'], ['B', 'Nobody looks inside a box.'], ['H', 'With that cap on, every dog salutes you.'], ['>', 'The belt carries you. Or away from you.'], ['<', 'The belt carries you. Or away from you.'], ['u', 'Searchlights shine over walls. Parasols are not for rain.']];
const CHAT = ['In, grab, out. You know how it goes.', 'Same ten seconds, new time zone.', 'They are all looking up. Go!', 'Midnight never waits. It moves west.', 'Different city, same raccoon.'];
const utc = (n) => (n ? `UTC ${n > 0 ? '+' : '\u2212'}${Math.abs(n)}` : 'UTC');

// the heist of one city: which of its maps, and whether in a mirror, depends only on the seed of the run
export function cityDef(pages, run, i = run.i) {
  const c = CITIES[i], rnd = dice(run.seed * 17 + i * 7907 + 1), list = pages[i], page = list[Math.floor(rnd() * list.length)], d = rnd() < 0.5 ? mirror(page) : page, all = d.map.join('');
  const hint = d.conga ? 'Nobody looks for a thief in a conga line. Step in and WAIT.' : HINTS.find(([ch]) => all.includes(ch))?.[1] || (d.lasers ? 'Lasers blink to the beat. Listen first.' : CHAT[Math.floor(rnd() * CHAT.length)]);
  return { ...d, id: `tour-${i}`, tour: true, world: c.world, low: WORLDS[c.world].low, date: [c.name.toUpperCase(), utc(c.utc)], loot: c.loot, prize: `sou.${i}`, cash: cashOf(i, 4), tip: hint, headline: '', sub: '' };
}

export const cashOf = (i, mask) => (mask & 1 ? 500 : 0) * (i + 1) + (mask & 4 ? 1000 : 0) * (i + 1);

// the heist worked: money, more film for a clean sweep, and the cards on the table
export function won(run, mask) {
  run.cash += cashOf(run.i, mask);
  run.extra = mask === 7 ? 180 : 0;
  if (mask === 7) run.clean++;
  run.last = { i: run.i, mask };
  run.i++;
  if (run.i >= CITIES.length) run.over = true;
  else run.offer = offer(run, mask & 2 ? 4 : 3);
  return run;
}
export function take(run, id) {
  if (!run.offer?.includes(id)) return false;
  run.cards.push(id);
  if (id === 'life') run.lives++;
  run.offer = null;
  return true;
}
export function hurt(run) { run.lives--; if (run.lives <= 0) run.over = true; return run; }
