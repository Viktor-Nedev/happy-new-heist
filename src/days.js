// Which heist belongs to which calendar day. Shared by the game and the ranking server.
import { WORLDS } from './levels.js';

const START = Date.UTC(2026, 11, 29);
const MONTH = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');
const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const HARD = [5, 1, 1, 2, 3, 3, 4]; // Sunday is brutal, Monday is kind

export function pageOf(pages, key) {
  const [y, m, d] = key.split('-').map(Number), n = Math.round((Date.UTC(y, m - 1, d) - START) / 864e5);
  const p = pages[((n % pages.length) + pages.length) % pages.length], wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return {
    id: `day-${key}`, day: key, weekday: DAY[wd], hard: HARD[wd], date: [`${MONTH[m - 1]} ${d}`, String(y)],
    world: p.world, low: WORLDS[p.world].low, map: p.map, guards: p.guards, lasers: p.lasers, route: { m: p.m }, best: p.best,
    loot: p.name, prize: p.prize, cash: 1000, headline: p.headline, sub: p.sub,
    tip: ['', 'An easy one. Go on, be greedy.', 'Somebody hired more guards.', 'Take a good look before you run.', 'Bring your best line.', 'Sunday special. Good luck.'][HARD[wd]],
  };
}
