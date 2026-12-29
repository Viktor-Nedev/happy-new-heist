// The heist of the day: one new map for everybody, every calendar day. All of them are made and
// proven in advance by tools/daily.mjs, so the game only has to look up today's page.
import { pageOf } from './days.js';
import { dayKey } from './save.js';

let pages = null;

export async function loadDaily() {
  if (!pages) { try { pages = await (await fetch('./daily.json')).json(); } catch { /* offline: no heist today */ } }
  return pages;
}

export const daily = (key = dayKey()) => (pages ? pageOf(pages, key) : null);

export function untilTomorrow() {
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), s = Math.max(0, Math.floor((next - now) / 1000));
  return [s / 3600, (s / 60) % 60, s % 60].map((v) => String(Math.floor(v)).padStart(2, '0')).join(':');
}
