// Progress. itch.io runs games in a third-party frame where storage may be blocked, so every access can fail.
import { LEVELS } from './levels.js';
import routes from './routes.json';

const KEY = 'happy-new-heist' + (import.meta.env.DEV && location.search.includes('test') ? '-test' : '');
const data = {
  loot: {}, best: {}, live: {}, fast: {}, fails: {}, daily: {}, bonus: 0, spent: 0, hats: [0], hat: 0,
  muted: false, finished: false, returned: false, seen: {}, player: '', secret: '',
};
try { Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* play without saving */ }

export const save = data;
export function store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* same */ } }

export const FIRST = 12; // the years 2015 to 2026; everything after them happens because of 2026
export const STARS = LEVELS.length * 3;
const won = (l) => !!save.loot[l.id];

export const stars = (mask) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
// two missions are always open, so that one hard night never ends the game; the story still has its order
export function unlocked(i) {
  if (won(LEVELS[i])) return true;
  if (i >= FIRST && !won(LEVELS[FIRST - 1])) return false;
  const from = i >= FIRST ? FIRST : 0, open = LEVELS.slice(from, i).filter((l) => !won(l)).length;
  return LEVELS[i].deliver ? open === 0 : open < 2;
}
export const nextLevel = () => { const i = LEVELS.findIndex((l, k) => !won(l) && unlocked(k)); return i < 0 ? LEVELS.length - 1 : i; };
export const cashFor = (l, mask) => (mask & 4 ? l.cash : 0) + (mask & 1 ? Math.round(l.cash * 0.1) : 0) + (mask & 2 ? Math.round(l.cash * 0.25) : 0);
export const total = () => LEVELS.reduce((a, l) => a + cashFor(l, save.loot[l.id] || 0), 0) + save.bonus;
export const wallet = () => total() - save.spent;
export const allStars = () => LEVELS.reduce((a, l) => a + stars(save.loot[l.id] || 0), 0);
export const money = (n) => `$${Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ',')}`;

// the time to beat: about a second slower than the best line there is
export const par = (id) => (routes[id] ? Math.min(588, Math.ceil((routes[id].best + 54) / 30) * 30) : 0);

// Returns what was new about this run.
export function record(l, { mask, steps, live, whews = 0 }) {
  const y = l.id, news = {};
  const before = save.loot[y] || 0;
  save.loot[y] = before | mask;
  save.best[y] = Math.min(save.best[y] ?? 1e9, steps);
  delete save.fails[y];
  if (live && !save.live[y]) { save.live[y] = true; news.live = true; }
  if (mask === 7 && par(y) && steps <= par(y) && !save.fast[y]) { save.fast[y] = true; news.fast = true; }
  news.bonus = Math.round(l.cash * 0.05) * whews + (news.live ? Math.round(l.cash * 0.5) : 0) + (news.fast ? Math.round(l.cash * 0.25) : 0);
  save.bonus += news.bonus;
  store();
  return news;
}

// ------------------------------------------------------------------ the heist of the day

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dayBefore = (key) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d - 1)); };
export function streak(today = dayKey()) {
  let n = 0, k = save.daily[today] ? today : dayBefore(today);
  while (save.daily[k]) { n++; k = dayBefore(k); }
  return n;
}
export function recordDaily(key, { mask, steps }) {
  const old = save.daily[key], better = !old || stars(mask) > stars(old.loot) || (stars(mask) === stars(old.loot) && steps < old.steps);
  if (better) save.daily[key] = { loot: mask, steps };
  let bonus = 0;
  if (!old) { bonus = 2000 * Math.min(10, streak(key)); save.bonus += bonus; }
  store();
  return { better, bonus };
}
