// Progress. itch.io runs games in a third-party frame where storage may be blocked, so every access can fail.
import { LEVELS } from './levels.js';
const KEY = 'happy-new-heist' + (import.meta.env.DEV && location.search.includes('test') ? '-test' : '');
const data = { loot: {}, best: {}, muted: false, finished: false };
try { Object.assign(data, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { /* play without saving */ }

export const save = data;
export function store() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* same */ } }

export const stars = (mask) => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
export const unlocked = (i) => i === 0 || !!save.loot[LEVELS[i - 1].year];
export const nextLevel = () => { const i = LEVELS.findIndex((l) => !save.loot[l.year]); return i < 0 ? LEVELS.length - 1 : i; };
export const cashFor = (l, mask) => (mask & 4 ? l.cash : 0) + (mask & 1 ? Math.round(l.cash * 0.1) : 0) + (mask & 2 ? Math.round(l.cash * 0.25) : 0);
export const total = () => LEVELS.reduce((a, l) => a + cashFor(l, save.loot[l.year] || 0), 0);
export const allStars = () => LEVELS.reduce((a, l) => a + stars(save.loot[l.year] || 0), 0);
export const money = (n) => `$${n.toString().replace(/\B(?=(\d{3})+$)/g, ',')}`;

export function record(level, mask, steps) {
  const y = level.year;
  save.loot[y] = (save.loot[y] || 0) | mask;
  save.best[y] = Math.min(save.best[y] ?? 1e9, steps);
  store();
}
