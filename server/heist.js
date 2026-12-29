// The ranking server: a Supabase Edge Function. It keeps no names, no addresses and nothing else about a person,
// only a random player number made by the game.
import { levelOf, judge } from './judge.js';
import pages from '../public/daily.json';

const env = (k) => Deno.env.get(k), URL_ = env('SUPABASE_URL'), KEY = env('SUPABASE_SERVICE_ROLE_KEY');
const HEAD = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS', 'content-type': 'application/json' };
const say = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: HEAD });

async function rpc(name, args) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers: { apikey: KEY, authorization: `Bearer ${KEY}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  if (!r.ok) throw new Error(`${name} ${r.status} ${await r.text()}`);
  return r.json();
}
const hash = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

// a gentle brake, kept in memory only
const seen = new Map();
function busy(who) {
  const now = Date.now(), t = (seen.get(who) || []).filter((x) => now - x < 60000);
  t.push(now); seen.set(who, t);
  if (seen.size > 5000) seen.clear();
  return t.length > 60;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: HEAD });
  if (req.method !== 'POST') return say({ error: 'post only' }, 405);
  if (busy((req.headers.get('x-forwarded-for') || '').split(',')[0])) return say({ error: 'slow down' }, 429);
  let q;
  try { const raw = await req.text(); if (raw.length > 12000) return say({ error: 'too long' }, 413); q = JSON.parse(raw); } catch { return say({ error: 'bad request' }, 400); }
  try {
    if (q.do === 'ping') return say(await rpc('heist_ping', {}));
    const def = levelOf(String(q.level), pages);
    if (!def) return say({ error: 'no such heist' }, 404);
    const player = /^[0-9a-f]{16}$/.test(q.player) ? q.player : null;
    if (q.do === 'top') return say(await rpc('heist_top', { p_level: def.id, p_player: player }));
    if (q.do === 'watch' && player) return say(await rpc('heist_watch', { p_level: def.id, p_player: player }));
    if (q.do === 'submit' && player && /^[0-9a-f]{32}$/.test(q.secret)) {
      const run = judge(def, q.line);
      if (!run) return say({ error: 'that never happened' }, 422);
      return say(await rpc('heist_submit', { p_level: def.id, p_live: !!q.live, p_player: player, p_secret: await hash(q.secret), p_stars: run.stars, p_loot: run.loot, p_steps: run.steps, p_line: q.line }));
    }
    return say({ error: 'bad request' }, 400);
  } catch (e) { console.error(e); return say({ error: 'try later' }, 500); }
});
