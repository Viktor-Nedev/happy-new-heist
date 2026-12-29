// The heist of the day: one new map for everybody, every calendar day. All of them are made and
// proven in advance by tools/daily.mjs, so the game only has to look up today's page.
import { WORLDS } from './levels.js';
import { dayKey } from './save.js';

const START = Date.UTC(2026, 11, 29);
const MONTH = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const HARD = [5, 1, 1, 2, 3, 3, 4]; // Sunday is brutal, Monday is kind
let pages = null;

export async function loadDaily() {
  if (!pages) { try { pages = await (await fetch('./daily.json')).json(); } catch { /* offline: no heist today */ } }
  return pages;
}

export function daily(key = dayKey()) {
  if (!pages) return null;
  const [y, m, d] = key.split('-').map(Number), n = Math.round((Date.UTC(y, m - 1, d) - START) / 864e5);
  const p = pages[((n % pages.length) + pages.length) % pages.length], wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return {
    id: `day-${key}`, day: key, weekday: DAY[wd], hard: HARD[wd], date: [`${MONTH[m - 1]} ${d}`, String(y)],
    world: p.world, low: WORLDS[p.world].low, map: p.map, guards: p.guards, lasers: p.lasers, route: { m: p.m }, best: p.best,
    loot: p.name, prize: p.prize, cash: 1000, headline: p.headline, sub: p.sub,
    tip: ['', 'An easy one to start the week.', 'Somebody hired more guards.', 'Take a good look before you run.', 'Bring your best line.', 'Sunday special. Good luck.'][HARD[wd]],
  };
}

export function untilTomorrow() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), s = Math.max(0, Math.floor((next - now) / 1000));
  return [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
}
