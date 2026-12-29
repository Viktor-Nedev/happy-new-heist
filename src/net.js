// The shared ranking. Without a configured server, or when it does not answer, the game simply goes on without it.
import { save, store } from './save.js';
import { pack } from './wire.js';
import SERVER from './server.json';

export const online = !!SERVER.url;
const cache = new Map();

async function call(body, ms = 6000) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), ms);
  try {
    const res = await fetch(SERVER.url, { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json', apikey: SERVER.key, authorization: `Bearer ${SERVER.key}` }, body: JSON.stringify(body) });
    return res.ok ? await res.json() : null;
  } catch { return null; } finally { clearTimeout(timer); }
}

// ------------------------------------------------------------------ who is playing
// Names are put together by the game: nobody types anything, so there is nothing private and nothing to moderate.
const FIRST = 'Sneaky Silent Sleepy Sticky Fluffy Shady Speedy Lucky Grumpy Midnight Velvet Frosty Tiny Dizzy Fancy Crafty Muddy Jolly Hungry Rusty'.split(' ');
const SECOND = 'Donut Paw Whisker Pigeon Muffin Lantern Biscuit Pickle Noodle Goose Button Pretzel Waffle Sock Teapot Turnip Marble Mitten Pudding Radish'.split(' ');
export const nameOf = (id) => {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return `${FIRST[h % 20]} ${SECOND[(h >>> 8) % 20]} ${(h >>> 16) % 90 + 10}`;
};
function me() {
  if (!save.player) {
    const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
    save.player = hex(8); save.secret = hex(16); store();
  }
  return save.player;
}
export const myName = () => nameOf(me());

// ------------------------------------------------------------------ the ranking itself

export async function submit(id, live, lines, duo) {
  if (!online) return null;
  me();
  const news = await call({ do: 'submit', level: id, live: !!live, line: pack(duo ? lines : lines.slice(0, 1)), player: save.player, secret: save.secret });
  if (news) cache.delete(id);
  return news; // { rank, of }
}
export async function top(id) {
  if (!online) return null;
  const old = cache.get(id);
  if (old && Date.now() - old.at < 30000) return old.list;
  const news = await call({ do: 'top', level: id, player: me() });
  if (news) cache.set(id, { at: Date.now(), list: news });
  return news; // { rows: [{ player, loot, steps }], rank, of }
}
export const watch = (id, player) => (online ? call({ do: 'watch', level: id, player }) : null); // { line }
