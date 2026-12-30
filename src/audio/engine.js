// Web Audio: one-shot samples, a scrub player that follows the finger and a band that plays along.
import { scoreFor, FINALE, worldKey } from './score.js';

const NAMES = ('bass vib harpsi celesta sax toybox pizz glass marimba accordion shaker surdo slide puff luck card fly keys trumpet ride brush snap kick tick timp crash riser coin gift treasure key plate shut ' +
  'clock tube lever cap pop crack whew medal hide unhide leave caught bark honk hoot zap late rewind click paper stamp star step launch boom crackle cheer hny ' +
  'say1 say2 say3 say4 say5 say6 say7 say8 say9 say10').split(' ');

let ctx = null, master, music, sfx, muffle;
const buf = {}, back = {};
let muted = false;
const live = new Set();

export async function loadAudio(tick) {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC({ latencyHint: 'interactive' });
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
  master = ctx.createGain(); music = ctx.createGain(); sfx = ctx.createGain();
  muffle = ctx.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 18000;
  music.gain.value = 0.6; sfx.gain.value = 0.75; master.gain.value = muted ? 0 : 0.9;
  music.connect(muffle).connect(comp); sfx.connect(comp); comp.connect(master).connect(ctx.destination);
  await Promise.all(NAMES.map(async (n) => {
    try {
      const data = await (await fetch(`./audio/${n}.wav`)).arrayBuffer();
      buf[n] = await new Promise((ok, no) => { const p = ctx.decodeAudioData(data, ok, no); if (p && p.catch) p.catch(no); });
    } catch { /* a missing sound must never stop the game */ }
    tick?.();
  }));
}

// everything that is heard, as a stream for the video clip
export function listen() {
  if (!ctx || !ctx.createMediaStreamDestination) return null;
  const out = ctx.createMediaStreamDestination();
  master.connect(out);
  return { stream: out.stream, stop() { master.disconnect(out); } };
}

export function unlock() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function setMuted(m) { muted = m; if (ctx) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.02); }
export function hush(on) { if (ctx) ctx[on ? 'suspend' : 'resume']().catch(() => {}); }
export function setMuffle(hz, time = 0.15) { if (ctx) muffle.frequency.setTargetAtTime(hz, ctx.currentTime, time); }

function reversed(n) {
  if (back[n]) return back[n];
  const b = buf[n], r = ctx.createBuffer(1, b.length, b.sampleRate);
  r.copyToChannel(b.getChannelData(0).slice().reverse(), 0);
  return (back[n] = r);
}

export function play(name, { gain = 1, rate = 1, at = 0, bus = sfx, loop = false, reverse = false } = {}) {
  if (!ctx || ctx.state !== 'running' || !buf[name]) return null;
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = reverse ? reversed(name) : buf[name];
  src.playbackRate.value = rate; src.loop = loop;
  g.gain.value = gain;
  src.connect(g).connect(bus);
  src.start(ctx.currentTime + Math.max(0, at));
  const v = { src, g, bus };
  live.add(v);
  src.onended = () => live.delete(v);
  return v;
}

const sfxFor = { coin: 'coin', gift: 'gift', treasure: 'treasure', key: 'key', plate: 'plate', shut: 'shut', clock: 'clock', hide: 'hide', unhide: 'unhide', exit: 'leave', late: 'late', tube: 'tube', lever: 'lever', cap: 'cap', uncap: 'unhide', pop: 'pop', pick: 'key', slide: 'slide', dance: 'pop', smoke: 'puff', luck: 'luck' };
export function events(ev, gain = 1) { for (const e of ev) if (sfxFor[e]) play(sfxFor[e], { gain }); }

// ------------------------------------------------------------------ time follows the finger

let lastHit = {};
export function scrubNotes(world, loot, from, to) {
  if (!ctx || from === to) return;
  const fwd = to > from, a = Math.min(from, to), b = Math.max(from, to), now = ctx.currentTime;
  for (const x of scoreFor(world)) {
    if (x.n < a || x.n >= b) continue;
    if (x.layer && !(loot & (1 << (x.layer - 1)))) continue;
    // a fast swipe crosses many notes at once: keep each instrument from machine-gunning
    if (now - (lastHit[x.inst] || 0) < 0.05 && x.inst !== 'keys') continue;
    lastHit[x.inst] = now;
    play(x.inst, { gain: x.gain * (fwd ? 0.8 : 0.5), rate: x.rate, bus: music, reverse: !fwd && x.inst !== 'tick' });
  }
}

let tape = null;
export function tapeNoise(level) {
  if (level > 0.01 && !tape) tape = play('rewind', { gain: 0, loop: true });
  if (!tape) return;
  tape.g.gain.setTargetAtTime(level * 0.35, ctx.currentTime, 0.03);
  tape.src.playbackRate.setTargetAtTime(0.7 + level * 0.8, ctx.currentTime, 0.05);
  if (level <= 0.01) { const t = tape; tape = null; t.src.stop(ctx.currentTime + 0.15); }
}

// ------------------------------------------------------------------ the band

// Plays the ten-second score against an external clock. `joined(layer, note)` decides who is playing.
export class Band {
  constructor(world, joined, { loop = false, gain = 1, voices = false } = {}) {
    Object.assign(this, { world, joined, loop, gain, voices, done: 0 });
    this.out = ctx ? ctx.createGain() : null;
    if (this.out) { this.out.gain.value = gain; this.out.connect(music); }
  }

  // call every frame with the current position in seconds; notes are booked slightly ahead for tight timing
  run(t) {
    if (!this.out || ctx.state !== 'running') { this.done = Math.max(this.done, t); return; }
    const until = t + 0.12;
    if (until <= this.done) return;
    const list = scoreFor(this.world);
    const first = Math.floor(this.done / 10), final = this.loop ? Math.floor(until / 10) : 0;
    for (let k = first; k <= final; k++) {
      for (const x of list) {
        const at = k * 10 + x.t;
        if (at < this.done || at >= until || !this.joined(x.layer, x, k)) continue;
        play(x.inst, { gain: x.gain, rate: x.rate, at: at - t, bus: this.out });
      }
    }
    if (this.voices) {
      for (let s = Math.ceil(this.done - 1e-9); s < until && s < 10; s++) if (s >= this.done) play(`say${10 - s}`, { gain: 0.4 + s * 0.05, at: s - t });
    }
    this.done = until;
  }

  stop(fade = 0.25) {
    if (!this.out) return;
    const g = this.out;
    g.gain.setTargetAtTime(0, ctx.currentTime, fade / 3);
    setTimeout(() => g.disconnect(), fade * 1000 + 200);
    this.out = null;
  }
}

export function midnight(world, gain = 1) {
  const k = worldKey(world);
  for (const [inst, s, v] of FINALE) play(inst, { gain: v * gain, rate: 2 ** ((s + (inst === 'crash' ? 0 : k)) / 12), bus: music });
  play('hny', { gain: 0.9 * gain });
  play('cheer', { gain: 0.55 * gain, at: 0.5 });
}
export const audioState = () => ({ state: ctx?.state, loaded: Object.keys(buf).length, wanted: NAMES.length, live: live.size });
