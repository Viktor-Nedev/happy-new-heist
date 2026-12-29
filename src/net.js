// The shared ranking. Without a configured server, or when it does not answer, the game simply goes on without it.
import { save, store } from './save.js';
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

// ------------------------------------------------------------------ lines on the wire

// one or two lines, as signed bytes: tenths of a pixel moved per step
export function pack(lines) {
  let bin = '';
  for (const line of lines) {
    const n = line.length - 1;
    bin += String.fromCharCode(n & 255, n >> 8);
    let px = Math.round(line[0][0] * 10), py = Math.round(line[0][1] * 10);
    for (let i = 1; i <= n; i++) {
      const x = Math.round(line[i][0] * 10), y = Math.round(line[i][1] * 10);
      // a jump through a tube does not fit a byte: -128 announces full numbers
      if (Math.abs(x - px) > 127 || Math.abs(y - py) > 127) bin += String.fromCharCode(128, x & 255, x >> 8, y & 255, y >> 8);
      else bin += String.fromCharCode((x - px) & 255, (y - py) & 255);
      px = x; py = y;
    }
  }
  return btoa(bin);
}
export function unpackLines(text, start) {
  const bin = atob(text), b = (i) => bin.charCodeAt(i), s = (v) => (v > 127 ? v - 256 : v), lines = [];
  for (let i = 0; i + 1 < bin.length && lines.length < 2;) {
    const n = b(i) | (b(i + 1) << 8); i += 2;
    let x = Math.round(start.x * 10), y = Math.round(start.y * 10);
    const line = [[x / 10, y / 10]];
    for (let k = 0; k < n && i < bin.length; k++) {
      if (b(i) === 128) { x = b(i + 1) | (b(i + 2) << 8); y = b(i + 3) | (b(i + 4) << 8); i += 5; } else { x += s(b(i)); y += s(b(i + 1)); i += 2; }
      line.push([x / 10, y / 10]);
    }
    lines.push(line);
  }
  return lines;
}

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
