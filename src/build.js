// BUILD A HEIST: a workshop with everything the player has built, and the editor itself.
// The world keeps running while it is being built, so every guard shows what he will do.
import { LEVELS, WORLDS } from './levels.js';
import { compile, begin, idle, W, H as MAPH, TILE, COLS, ROWS, STEPS } from './sim.js';
import { Screen, menuMusic, stopMenu, drawHideout, ask, tell } from './base.js';
import { Scene } from './render/scene.js';
import { text, panel, pill, paragraph, INK, GOLD, CREAM, CORAL, TEAL, BODY } from './render/ui.js';
import { Sparks } from './render/fx.js';
import { sprite, fit, stamp } from './assets.js';
import { play } from './audio/engine.js';
import { save, store } from './save.js';
import { myName } from './net.js';
import { encode, decode, clean, problem, ready, silly, cellsOf, HOME, MAX } from './share.js';

export const SLOTS = 9;
export const author = () => save.author || (save.author = clean(myName().replace(/ \d+$/, ''), MAX.author));
const blank = () => ({ world: 0, pic: 0, name: '', guards: [], lasers: [], map: Array.from({ length: ROWS }, (_, r) => (r === 0 || r === ROWS - 1 ? '#'.repeat(COLS) : r === 2 ? '#......T......#' : r === ROWS - 3 ? '#......S......#' : r === 10 ? '####.......####' : `#${'.'.repeat(13)}#`)) });
const strip = (l) => ({ world: l.world, pic: l.pic ?? l.i ?? 0, name: '', map: [...l.map], guards: structuredClone(l.guards || []), lasers: structuredClone(l.lasers || []), ...(l.conga && { conga: structuredClone(l.conga) }) });

// a small picture of a heist, painted once by the game itself
const pics = new Map();
let painted = 0;
export function thumb(g, code, def, x, y, w, h) {
  let c = pics.get(code);
  if (!c && performance.now() - painted > 60) {
    const L = compile(ready(def)), s = begin(L), z = 0.42;
    c = Object.assign(document.createElement('canvas'), { width: W * z, height: MAPH * z });
    const q = c.getContext('2d'); q.scale(z, z);
    new Scene(L, 1).draw(q, { s, p: null, f: 0, time: 1, dir: [0, 1], moving: false, lights: 0.55 });
    if (pics.size > 40) pics.clear();
    pics.set(code, c); painted = performance.now();
  }
  g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2 - 5, y - h / 2 - 5, w + 10, h + 10, 14); g.fill();
  if (c) g.drawImage(c, x - w / 2, y - h / 2, w, h); else { g.fillStyle = '#26345e'; g.fillRect(x - w / 2, y - h / 2, w, h); }
}

export async function shareHeist(code, name, n) {
  return tell(`I built a heist: \u201c${name || 'THE NAMELESS JOB'}\u201d. I did it in ${(n / 60).toFixed(1)}s of the ten. Can you? ${HOME}#${code}`);
}
// opens whatever somebody pasted
export async function enterCode(app, said) {
  const str = await ask({ title: 'Paste a heist code or a link', ok: 'OPEN', long: true });
  if (!str) return;
  const d = decode(str);
  if (d) { play('treasure', { gain: 0.5 }); stopMenu(); app.go('challenge', { code: d.code }); } else { play('hide'); said?.('That is not a heist code. Copy the whole link.'); }
}

// ------------------------------------------------------------------ the workshop

export class Workshop extends Screen {
  constructor(app, { remix = false } = {}) { super(app); this.remix = remix; this.open = -1; this.list = save.mine.map((m) => decode(m.c, true)).map((d, i) => d && { ...save.mine[i], def: d.def, slot: i }); this.resize(); }
  resize() {
    const { H } = this.app, y = H - 84, full = save.mine.length >= SLOTS;
    this.jobs = LEVELS.filter((l) => save.loot[l.id] && !l.duo);
    const home = { x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => { if (this.remix) { this.remix = false; this.resize(); } else { stopMenu(); this.app.go('title'); } } };
    if (this.open >= 0) {
      const m = this.list[this.open], by = this.app.H / 2 + 262, done = !!m.g;
      return this.ui.set([
        { x: 230, y: by, w: 220, h: 78, label: 'EDIT', size: 34, fill: TEAL, side: '#2b7f78', on: () => this.edit(this.open) },
        { x: 490, y: by, w: 220, h: 78, label: done ? this.said || 'SHARE' : 'TEST', size: 34, fill: CORAL, side: '#a93d35', color: CREAM, main: true, pulse: true, on: () => (done ? this.share(m) : (stopMenu(), testRun(this.app, m.def, this.open))) },
        { x: 230, y: by + 100, w: 220, h: 62, label: this.sure ? 'REALLY?' : 'DELETE', size: 26, fill: CREAM, side: '#a9977a', on: () => this.remove() },
        { x: 490, y: by + 100, w: 220, h: 62, label: 'CLOSE', size: 26, fill: CREAM, side: '#a9977a', on: () => { this.open = -1; this.sure = false; this.said = ''; this.resize(); } },
      ]);
    }
    this.ui.set([home, this.soundButton(), ...(this.remix ? [] : [
      ...(save.mine.length ? [{ x: 360, y: 124, w: 330, h: 42, label: `SIGNED: ${author()}`, size: 20, fill: '#26345e', side: '#141b34', color: '#a9c3e6', on: async () => { const s = clean((await ask({ title: 'Sign your heists as', value: author(), max: MAX.author })) ?? '', MAX.author); if (s) { save.author = s; for (const m of save.mine) if (m.g) { const d = decode(m.g); m.g = encode({ ...d, author: s }); } store(); this.resize(); } } }] : []),
      { x: 132, y, w: 216, h: 96, label: 'NEW', size: 40, main: true, pulse: !save.mine.length, fill: CORAL, side: '#a93d35', color: CREAM, on: () => (full ? this.tell('The workshop is full. Delete something first.') : this.make(blank())) },
      { x: 360, y, w: 216, h: 96, label: 'REMIX', size: 40, fill: TEAL, side: '#2b7f78', on: () => { if (full) return this.tell('The workshop is full. Delete something first.'); this.remix = true; this.resize(); } },
      { x: 588, y, w: 216, h: 96, label: 'ENTER CODE', size: 30, fill: GOLD, on: () => enterCode(this.app, (s) => this.tell(s)) },
    ])]);
  }
  tell(str) { this.note = { str, t: 0 }; }
  make(def) { save.mine.push({ c: encode({ def }) }); store(); this.edit(save.mine.length - 1); }
  edit(slot) { stopMenu(); this.app.go('editor', { slot }); }
  async share(m) { this.said = (await shareHeist(m.g, m.def.name, m.n)) || 'SHARE'; this.resize(); setTimeout(() => { this.said = ''; if (this.app.screen === this) this.resize(); }, 1800); }
  remove() {
    if (!this.sure) { this.sure = true; return this.resize(); }
    save.mine.splice(this.open, 1); store(); play('crash', { gain: 0.5 });
    this.list = save.mine.map((m, i) => ({ ...m, def: decode(m.c, true)?.def, slot: i })).map((m) => m.def && m);
    this.open = -1; this.sure = false; this.resize();
  }
  spots() {
    if (this.remix) return this.jobs.map((l, i) => ({ l, i, x: 78 + (i % 5) * 141, y: 236 + Math.floor(i / 5) * 128, w: 124, h: 112 }));
    const ph = Math.min(340, (this.app.H - 320) / 3);
    return this.list.map((m, i) => ({ m, i, x: 128 + (i % 3) * 232, y: 158 + ph * (Math.floor(i / 3) + 0.5), w: 206, h: ph - 26 })).filter((s) => s.m);
  }
  down(x, y) {
    super.down(x, y);
    if (this.held || this.open >= 0) return;
    const s = this.spots().find((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(y - q.y) < q.h / 2);
    if (!s) return;
    play('click');
    if (this.remix) this.make(strip(s.l)); else { this.open = s.i; this.resize(); }
  }
  key(code, on) { if (on && code === 'Escape') this.ui.list[0].on(); }
  update(dt) { super.update(dt); if (this.note && (this.note.t += dt) > 3) this.note = null; menuMusic(dt, 4, 2); }
  draw(g) {
    const { H } = this.app, t = this.app.time;
    drawHideout(g, 720, H, 0.6); g.fillStyle = 'rgba(8,11,36,.45)'; g.fillRect(0, 0, 720, H);
    text(g, this.remix ? 'PICK A MISSION' : 'BUILD A HEIST', 360, 60, 52, { color: GOLD, stroke: 13, max: 470 });
    if (this.remix) {
      text(g, 'It opens in the editor. Change whatever you like.', 360, 136, 25, { font: BODY, weight: 600, stroke: 6 });
      for (const s of this.spots()) { panel(g, s.x - 62, s.y - 56, 124, 112, 18, CREAM, INK, 5); fit(g, `loot.${s.l.id}`, s.x, s.y - 10, 72, 72); text(g, s.l.year ? String(s.l.year) : s.l.place || s.l.date[0], s.x, s.y + 41, 18, { color: INK, max: 112 }); }
    } else if (!this.list.length) {
      const y = H / 2 - 60;
      stamp(g, 'raccoon.run_d0', 190, y + 130, 250); stamp(g, 'bulldog.run_r0', 540, y + 130, 230, { flip: true });
      for (let i = 0; i < 6; i++) { g.save(); g.setLineDash([4, 14]); g.lineDashOffset = -t * 30; g.strokeStyle = GOLD; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(200, y + 175); g.bezierCurveTo(300, y + 230, 420, y + 130, 520, y + 175); g.stroke(); g.restore(); }
      pill(g, 'Draw the walls, the guards and the lasers with your finger. Beat it once yourself, then dare your friends.', 360, y + 270, 28);
    } else for (const s of this.spots()) {
      const h = s.h - 44, w = h / 1.4, m = s.m;
      thumb(g, m.c, m.def, s.x, s.y - 20, w, h);
      text(g, m.def.name || 'NAMELESS', s.x, s.y + h / 2 + 4, 22, { stroke: 7, max: 210 });
      g.fillStyle = INK; g.beginPath(); g.arc(s.x + w / 2, s.y - 20 - h / 2 + 4, 22, 0, 7); g.fill(); g.fillStyle = m.g ? TEAL : '#5d6f92'; g.beginPath(); g.arc(s.x + w / 2, s.y - 20 - h / 2 + 4, 17, 0, 7); g.fill(); text(g, m.g ? '\u2713' : '?', s.x + w / 2, s.y - 20 - h / 2 + 5, 22);
    }
    if (this.open >= 0) {
      const m = this.list[this.open], cy = H / 2;
      g.fillStyle = 'rgba(8,11,36,.8)'; g.fillRect(-20, -20, 760, H + 40);
      panel(g, 80, cy - 440, 560, 870, 34);
      text(g, m.def.name || 'THE NAMELESS JOB', 360, cy - 386, 44, { color: INK, max: 500 });
      thumb(g, m.c, m.def, 360, cy - 88, 370, 518);
      text(g, m.g ? `You did it in ${(m.n / 60).toFixed(1)}s. Now dare somebody!` : 'Beat it yourself first, then you can share it.', 360, cy + 198, 24, { font: BODY, weight: 600, color: '#5b4636', max: 500 });
    }
    this.ui.draw(g, t);
    if (this.note) pill(g, this.note.str, 360, H - 170, 26, { alpha: Math.min(1, (3 - this.note.t) * 3) });
  }
}

export function testRun(app, def, slot) { app.go('play', { def: ready(def, '', `mine-${slot}`), duel: { mode: 'test', slot } }); }

// ------------------------------------------------------------------ the editor

const TABS = [
  ['ROOM', ['.', '#', '0', '1', '2', '3', '4', '5', '6', '7']],
  ['LOOT', ['S', 'T', 'c', 'g', 'E']],
  ['GUARDS', ['dog', 'goose', 'owl', 'nut', 'beam', 'conga']],
  ['TRAPS', ['laser', 'D', 'k', 'Q', 'P', '>', '~']],
  ['TRICKS', ['B', 'A', 'H', 'L', 'U', 'u']],
  ['PLACE', WORLDS.map((_, i) => `w${i}`)],
];
const HELP = {
  '.': 'Rub out anything: things, guards, lasers', '#': 'Drag to build walls',
  S: 'The manhole. He starts here and comes back here', T: 'What he came for. Tap the button again for another treasure', c: 'Coins, one star', g: 'The gift, one star', E: 'A second manhole: he gets out here instead',
  dog: 'Drag his round. A tap makes him stand still', goose: 'Fast and nosy. Drag her round', owl: 'Sits, sees far, looks around', nut: 'One tile on every beat. Drag his march', beam: 'Light from above. Walls do not stop it, parasols do', conga: 'Drag a closed round. Whoever dances is no thief',
  laser: 'Tap: from wall to wall. Or drag', D: 'A door. It needs a key', k: 'The key for the doors', Q: 'A gate. A plate opens it for three seconds', P: 'Step on it and the gate opens', '>': 'Drag a belt the way it should run', '~': 'Ice: he slides until something stops him',
  B: 'Stand still in it and he is a box', A: 'Wakes everybody up. They all come to look', H: 'For two and a half seconds he is a policeman', L: 'Switches every laser off', U: 'Two ends: in here, out there', u: 'No searchlight sees under it',
};
const ICON = { S: 'dev.manhole', E: 'dev.manhole', c: 'dev.coin', g: 'dev.gift', dog: 'bulldog.run_d0', goose: 'goose.run_d0', owl: 'owl.front', nut: 'nutcracker.run_d0', conga: 'dance.1_0', D: 'dev.door_shut', k: 'dev.key', P: 'dev.plate', B: 'dev.box', A: 'dev.clock', H: 'dev.cap', L: 'dev.lever_up', U: 'dev.tube', laser: 'dev.laser' };
const SPEED = { dog: [1.8, 2.6, 3.6], goose: [2.6, 3.8, 5], nut: [2, 2, 2], beam: [2.4, 3.6, 5], conga: [2, 3, 4] };
const LOOKS = [[[90, 0.7], [180, 0.7], [270, 0.7], [360, 0.7]], [[90, 1], [180, 1]], [[90, 1], [360, 1]], [[180, 0.9], [360, 0.9]], [[90, 1], [270, 1]], [[90, 9]], [[180, 9]], [[270, 9]], [[360, 9]]];
const BEATS = ['1100', '0011', '0110', '1'];
const STEPWISE = 'STcgEkHLAPUBu';
const next = (list, v) => list[(list.indexOf(v) + 1) % list.length];

// the size in which a piece of furniture usually comes
const sizes = {};
function sizeOf(world, kind) {
  if (!sizes[world]) {
    const n = {}; sizes[world] = {};
    for (const l of LEVELS) if (l.world === world) for (const p of compile(l).props) if (p.w * p.h <= 6) { const k = `${p.kind},${p.w},${p.h}`; n[k] = (n[k] || 0) + 1; }
    for (const [k, v] of Object.entries(n).sort((a, b) => a[1] - b[1])) { const [a, w, h] = k.split(',').map(Number); sizes[world][a] = [w, h]; }
  }
  return sizes[world][kind] || [1, 1];
}

export class Editor extends Screen {
  constructor(app, { slot }) {
    super(app);
    this.slot = slot; this.past = [];
    this.def = decode(save.mine[slot].c, true).def;
    this.tab = 0; this.tool = '#'; this.sel = null; this.fx = new Sparks();
    this.shown = save.mine[slot].c;
    this.build(); this.resize();
  }
  get code() { return encode({ def: this.def }); }

  // ---------------------------------------------------------------- the world being built
  build() {
    this.L = compile(ready(this.def)); this.scene = new Scene(this.L, Math.min(1, this.app.k)); this.w = { ...begin(this.L), x: -999, y: -999, status: 'gone' }; this.stale = false; this.age = 0;
  }
  // keeps what was there for the undo button and writes the change down
  commit() {
    const c = this.code; if (c === this.shown) return;
    this.past.push(this.shown); if (this.past.length > 60) this.past.shift();
    this.keep(c); this.stale = true;
  }
  keep(c) { this.shown = c; const m = save.mine[this.slot]; m.c = c; delete m.g; delete m.n; store(); }
  undo() { const c = this.past.pop(); if (!c) return play('hide'); this.def = decode(c, true)?.def || this.def; this.keep(c); this.sel = null; this.stale = true; play('rewind', { gain: 0.3 }); this.resize(); }

  at(c, r) { return this.def.map[r]?.[c] ?? '#'; }
  set(c, r, ch) { if (c < 1 || r < 1 || c > COLS - 2 || r > ROWS - 2) return false; const row = this.def.map[r]; if (row[c] === ch) return false; this.def.map[r] = row.slice(0, c) + ch + row.slice(c + 1); this.stale = true; return true; }
  // paints over anything except the two things a heist cannot be without
  paint(c, r, ch) { return !'ST'.includes(this.at(c, r)) && this.set(c, r, ch); }
  find(ch) { const out = []; this.def.map.forEach((row, r) => { for (let c = 0; c < COLS; c++) if (row[c] === ch) out.push([c, r]); }); return out; }

  // ---------------------------------------------------------------- layout
  resize() {
    const { H } = this.app, z = (this.z = Math.min(0.93, (H - 100 - 282) / MAPH));
    this.bx = (720 - W * z) / 2; this.by = 98; this.base = H;
    const bottom = this.by + MAPH * z, room = H - bottom, tools = TABS[this.tab][1], tw = Math.min(room > 300 ? 98 : 84, 700 / tools.length), th = room > 300 ? 86 : 74;
    this.lineY = bottom + room * 0.15; this.toolY = bottom + room * 0.46; this.tabY = bottom + room * 0.81;
    this.ui.set([
      { x: 46, y: 50, w: 62, h: 58, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.app.go('build') },
      { x: 122, y: 50, w: 62, h: 58, icon: 'ui.rewind', fill: TEAL, side: '#2b7f78', on: () => this.undo() },
      { x: 340, y: 50, w: 340, h: 58, label: this.def.name || 'GIVE IT A NAME', size: 25, fill: '#26345e', side: '#141b34', color: this.def.name ? CREAM : '#a9c3e6', on: () => this.rename() },
      { x: 616, y: 50, w: 178, h: 58, label: 'TEST', size: 32, main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, on: () => this.test() },
      ...TABS.map(([name], i) => ({ x: 62 + i * 119.2, y: this.tabY, w: 110, h: room > 300 ? 66 : 54, label: name, size: 21, fill: i === this.tab ? GOLD : '#5d6f92', side: i === this.tab ? '#b9762b' : '#3b4a6b', on: () => { this.tab = i; this.sel = null; this.tool = TABS[i][1][0]; if (i === 5) this.tool = `w${this.def.world}`; this.resize(); } })),
      ...tools.map((id, i) => ({ x: 360 + (i - (tools.length - 1) / 2) * tw, y: this.toolY, w: tw - 9, h: th, label: '', tool: id, fill: id === this.tool ? GOLD : '#dfe8f7', side: id === this.tool ? '#b9762b' : '#8fa0bd', on: () => this.pick(id) })),
      ...this.chips(),
    ]);
  }
  // what can be changed about the chosen guard, laser or conga line
  chips() {
    const s = this.sel; if (!s) return [];
    const list = [], q = this.def[s.kind === 'conga' ? 'conga' : s.kind]?.[s.i] ?? this.def.conga, chip = (label, on, extra) => list.push({ label, on: () => { on(); play('click'); this.commit(); this.resize(); }, ...extra });
    if (s.kind === 'lasers') chip(q.beat === '1' ? 'ALWAYS ON' : `BLINK ${1 + BEATS.indexOf(q.beat)}`, () => { q.beat = next(BEATS, q.beat); });
    else if (q.type === 'owl') chip('LOOKS', () => { q.looks = structuredClone(LOOKS[(LOOKS.findIndex((l) => JSON.stringify(l) === JSON.stringify(q.looks)) + 1) % LOOKS.length]); });
    else {
      const type = s.kind === 'conga' ? 'conga' : q.type || 'dog', sp = SPEED[type], k = sp.reduce((a, v, i) => (Math.abs(v - (q.speed || 2.4)) < Math.abs(sp[a] - (q.speed || 2.4)) ? i : a), 0);
      if (q.path.length === 1) chip('TURN', () => { q.face = ((q.face || 90) % 360) + 90; });
      else { if (type !== 'nut') chip(['SLOW', 'NORMAL', 'FAST'][k], () => { q.speed = sp[(k + 1) % 3]; }); if (s.kind !== 'conga' && q.path.length > 2) chip(q.loop ? 'ROUND' : 'BACK', () => { q.loop = !q.loop; if (q.loop && String(q.path[0]) === String(q.path.at(-1))) q.path.pop(); }); }
      if (s.kind === 'conga') chip(`${q.n ?? 5} DANCERS`, () => { q.n = (q.n ?? 5) >= 7 ? 3 : (q.n ?? 5) + 1; });
      if (q.path.length > 1) chip(`LATER ${q.offset || 0}s`, () => { q.offset = ((q.offset || 0) + 0.5) % 4; if (!q.offset) delete q.offset; });
    }
    if (s.kind === 'guards' && q.type !== 'beam') chip(q.key ? 'KEY: YES' : 'KEY: NO', () => { if (q.key) delete q.key; else q.key = true; });
    chip('DELETE', () => { this.drop(s); }, { fill: CORAL, side: '#a93d35', color: CREAM });
    const w = Math.min(166, 700 / list.length);
    return list.map((b, i) => ({ fill: CREAM, side: '#a9977a', ...b, x: 360 + (i - (list.length - 1) / 2) * w, y: this.lineY, w: w - 12, h: 44, size: 21 }));
  }
  drop(s) { if (s.kind === 'conga') delete this.def.conga; else this.def[s.kind].splice(s.i, 1); this.sel = null; this.stale = true; play('hide'); }

  pick(id) {
    play('click', { gain: 0.6 }); this.sel = null;
    if (id[0] === 'w' && id.length > 1) { this.def.world = +id.slice(1); this.tool = id; this.commit(); this.build(); return this.resize(); }
    // a second tap on the treasure brings the next one
    if (id === 'T' && this.tool === 'T') { this.def.pic = ((this.def.pic || 0) + 1) % LEVELS.length; this.commit(); }
    this.tool = id; this.resize();
  }
  async rename() {
    const s = await ask({ title: 'What is this heist called?', value: this.def.name, max: MAX.name, ok: 'OK' });
    if (s === null) return;
    this.def.name = clean(s, MAX.name); this.commit(); this.resize();
  }
  test() {
    const why = problem(this.def); this.commit();
    if (why) { play('hide'); this.note = { str: why, t: 0 }; return; }
    stopMenu(); testRun(this.app, this.def, this.slot);
  }

  // ---------------------------------------------------------------- the finger
  cell(x, y) { return [Math.floor((x - this.bx) / this.z / TILE), Math.floor((y - this.by) / this.z / TILE)]; }
  inside([c, r]) { return [Math.max(1, Math.min(COLS - 2, c)), Math.max(1, Math.min(ROWS - 2, r))]; }

  down(x, y) {
    super.down(x, y);
    if (this.held) return;
    const p = this.cell(x, y);
    if (p[0] < 0 || p[1] < 0 || p[0] >= COLS || p[1] >= ROWS) { if (this.sel) { this.sel = null; this.resize(); } return; }
    const [c, r] = this.inside(p), t = this.tool, d = (this.drag = { from: [c, r], last: [c, r], path: [[c, r]] });
    // touching somebody who is already there means him, whatever is in the hand
    if (this.tab === 2 || this.tab === 3 || t === '.') {
      const hit = this.who((x - this.bx) / this.z, (y - this.by) / this.z);
      if (hit && (t === '.' || hit.kind !== 'lasers' || t === 'laser')) { this.drag = null; if (t === '.') { this.drop(hit); this.commit(); } else { this.sel = hit; play('click'); } return this.resize(); }
    }
    if (this.sel) { this.sel = null; this.resize(); }
    if (this.tab === 2 || t === 'laser') return;
    if (t >= '0' && t <= '7') { d.piece = true; return; }
    if (STEPWISE.includes(t)) return this.place(c, r, t);
    d.erase = t !== '.' && t !== '>' && this.at(c, r) === t; // starting on the same thing takes it away
    if (t === '>') { d.belt = true; return; }
    if (this.paint(c, r, d.erase ? '.' : t)) play('step', { gain: 0.6 });
  }

  move(x, y) {
    const d = this.drag; if (!d) return;
    const [c, r] = this.inside(this.cell(x, y)), [a, b] = d.last;
    if (c === a && r === b) return;
    const t = this.tool; d.last = [c, r]; d.moved = true;
    if (d.piece || t === 'laser' || t === 'owl') return;
    if (this.tab === 2) {
      // a round has square corners: go along the longer way first, then around the corner
      const path = d.path, back = path.findIndex((p, i) => i < path.length - 1 && p[0] === c && p[1] === r);
      let [pc, pr] = path[path.length - 1];
      if (back > 0) { path.length = back + 1; return; }
      if (pc !== c && pr !== r) { const q = path[path.length - 2], along = q && q[1] === pr ? [c, pr] : q && q[0] === pc ? [pc, r] : Math.abs(c - pc) > Math.abs(r - pr) ? [c, pr] : [pc, r]; this.extend(path, along); [pc, pr] = along; }
      this.extend(path, [c, r]);
      play('step', { gain: 0.4 });
      return;
    }
    if (STEPWISE.includes(t)) { if (d.held) this.place(c, r, t, true); return; }
    const n = Math.max(Math.abs(c - a), Math.abs(r - b)), dir = Math.abs(c - a) >= Math.abs(r - b) ? (c > a ? '>' : '<') : r > b ? 'v' : '^';
    let any = false;
    for (let i = d.belt ? 0 : 1; i <= n; i++) any = this.paint(Math.round(a + ((c - a) * i) / n), Math.round(b + ((r - b) * i) / n), d.belt ? dir : d.erase ? '.' : t) || any;
    if (any) play('step', { gain: 0.4, rate: 0.9 + Math.random() * 0.2 });
  }
  extend(path, p) {
    const q = path[path.length - 1], o = path[path.length - 2];
    if (q[0] === p[0] && q[1] === p[1]) return;
    if (o && ((o[0] === q[0] && q[0] === p[0]) || (o[1] === q[1] && q[1] === p[1]))) path.pop(); else if (path.length > 9) return;
    path.push(p);
    const e = path[path.length - 2]; if (e && e[0] === p[0] && e[1] === p[1]) path.pop();
  }

  up(x, y) {
    super.up(x, y);
    const d = this.drag; this.drag = null; if (!d) return;
    const [c, r] = d.last, t = this.tool, { def } = this;
    if (d.piece) {
      const [w, h, x0, y0] = this.piece(c, r);
      if (this.at(c, r) === t && !d.moved) this.flood(c, r, t); // tapping a cupboard takes it away
      else for (let q = y0; q < y0 + h; q++) for (let p = x0; p < x0 + w; p++) this.paint(p, q, t);
      play('stamp', { gain: 0.4 });
    } else if (d.belt && !d.moved) this.paint(c, r, '>v<^'.includes(this.at(c, r)) ? next(['>', 'v', '<', '^'], this.at(c, r)) : '>');
    else if (t === 'laser') this.laser(d);
    else if (this.tab === 2) this.guard(d, t);
    if (this.tab === 2 || t === 'laser' || d.piece) play('stamp', { gain: 0.5 });
    if (def.guards.length > MAX.guards || def.lasers.length > MAX.lasers) { this.note = { str: 'That is enough of them. Nobody could get past more.', t: 0 }; def.guards.length = Math.min(def.guards.length, MAX.guards); def.lasers.length = Math.min(def.lasers.length, MAX.lasers); this.sel = null; }
    this.commit(); this.resize();
  }

  piece(c, r) { const [w, h] = sizeOf(this.def.world, +this.tool); return [w, h, Math.max(1, Math.min(COLS - 1 - w, c - ((w - 1) >> 1))), Math.max(1, Math.min(ROWS - 1 - h, r - ((h - 1) >> 1)))]; }
  flood(c, r, ch) { if (this.at(c, r) !== ch) return; this.set(c, r, '.'); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.flood(c + a, r + b, ch); }

  // things of which there are only a few: the finger carries the last one along
  place(c, r, ch, carry) {
    const d = this.drag, was = this.at(c, r);
    if (!carry && was === ch && !'ST'.includes(ch)) { this.set(c, r, '.'); play('hide', { gain: 0.6 }); return; }
    if ('ST'.includes(was) && was !== ch) return;
    if (carry) { this.set(...d.held, d.under); } else { const all = this.find(ch); if (all.length >= MAX[ch] && was !== ch) this.set(...all[0], '.'); }
    d.under = was === ch ? '.' : was; if ('#01234567'.includes(d.under)) d.under = d.under === '#' ? '#' : '.';
    d.held = [c, r]; this.set(c, r, ch);
    if (!carry) play('coin', { gain: 0.4 });
  }

  laser(d) {
    const solid = (c, r) => '#01234567DQ'.includes(this.at(c, r)), [c, r] = d.from, [a, b] = d.last, go = (dc, dr) => { let x = c, y = r; while (!solid(x, y)) { x += dc; y += dr; } return [x, y]; };
    let from, to;
    if (a !== c || b !== r) { const flat = Math.abs(a - c) >= Math.abs(b - r); from = [c, r]; to = flat ? [a, r] : [c, b]; if (String(from) === String(to)) return; const step = flat ? [Math.sign(a - c), 0] : [0, Math.sign(b - r)]; const o = [c - step[0], r - step[1]], e = [to[0] + step[0], to[1] + step[1]]; if (solid(...o)) from = o; if (solid(...e)) to = e; } else {
      if (solid(c, r)) return;
      const h = [go(-1, 0), go(1, 0)], v = [go(0, -1), go(0, 1)];
      [from, to] = h[1][0] - h[0][0] <= v[1][1] - v[0][1] ? h : v;
    }
    this.def.lasers.push({ from, to, beat: '1100' }); this.sel = { kind: 'lasers', i: this.def.lasers.length - 1 };
  }

  guard(d, t) {
    const { def } = this, path = d.path, [c, r] = path[0], end = path[path.length - 1];
    const round = path.length > 3 && (Math.abs(end[0] - c) + Math.abs(end[1] - r) <= 1);
    if (t === 'owl') def.guards.push({ type: 'owl', at: d.last, looks: structuredClone(LOOKS[0]) });
    else {
      if (path.length === 1 && t !== 'dog' && t !== 'goose') { const to = c > 7 ? c - 3 : c + 3; path.push([to, r]); }
      if (round) { if (String(end) === String([c, r])) path.pop(); else if (end[0] !== c && end[1] !== r) path.pop(); }
      if (t === 'conga') {
        if (path.length === 2) { const [a, b] = path; if (a[1] === b[1]) { const q = Math.min(ROWS - 2, a[1] + 2); path.push([b[0], q], [a[0], q]); } else { const q = Math.min(COLS - 2, a[0] + 2); path.push([q, b[1]], [q, a[1]]); } }
        if (path.length < 2) return;
        def.conga = { path, speed: 3, n: 5 }; this.sel = { kind: 'conga', i: 0 }; return;
      }
      def.guards.push({ type: t, path, speed: SPEED[t][1], ...(round && { loop: true }), ...(path.length === 1 && { face: 90 }) });
    }
    this.sel = { kind: 'guards', i: def.guards.length - 1 };
  }

  // who or what is under the finger (map pixels)
  who(x, y) {
    let best = null, d = 40;
    this.def.guards.forEach((q, i) => { const g = this.w.g[i]; for (const [a, b] of [...(g ? [[g.x, g.y]] : []), [(((q.path || [q.at])[0][0]) + 0.5) * TILE, (((q.path || [q.at])[0][1]) + 0.5) * TILE]]) { const k = Math.hypot(a - x, b - y); if (k < d) { d = k; best = { kind: 'guards', i }; } } });
    if (best) return best;
    if (this.def.conga && this.L.conga) for (const [a, b] of this.L.conga[Math.min(this.w.n, STEPS)]) if (Math.hypot(a - x, b - y) < 30) return { kind: 'conga', i: 0 };
    const c = Math.floor(x / TILE), r = Math.floor(y / TILE);
    const i = this.def.lasers.findIndex(({ from: [a, b], to: [e, f] }) => c >= Math.min(a, e) && c <= Math.max(a, e) && r >= Math.min(b, f) && r <= Math.max(b, f));
    return i < 0 ? null : { kind: 'lasers', i };
  }

  key(code, on) {
    if (!on) return;
    if (code === 'Escape') this.app.go('build');
    if (code === 'Enter') this.test();
    if (code === 'KeyZ' || code === 'Backspace') this.undo();
    if (code === 'Delete' && this.sel) { this.drop(this.sel); this.commit(); this.resize(); }
  }

  update(dt) {
    super.update(dt); this.fx.update(dt); menuMusic(dt, this.def.world, 2);
    this.age += dt;
    if (this.stale && this.age > 0.09) this.build();
    if (this.note && (this.note.t += dt) > 3) this.note = null;
    this.acc = (this.acc || 0) + dt * 60;
    for (; this.acc >= 1; this.acc--) this.w = this.w.n >= STEPS ? { ...begin(this.L), x: -999, y: -999, status: 'gone' } : idle(this.L, this.w);
  }

  // ---------------------------------------------------------------- picture
  draw(g) {
    const { H } = this.app, t = this.app.time, { z, def, sel } = this, { start } = this.L;
    g.fillStyle = '#101a3e'; g.fillRect(-20, -20, 760, H + 40);
    g.save(); g.translate(this.bx, this.by); g.scale(z, z);
    g.save(); g.beginPath(); g.rect(0, 0, W, MAPH); g.clip();
    this.scene.draw(g, { s: { ...this.w, x: start.x, y: start.y, status: 'run', out: false }, p: null, f: 0, time: t, dir: [0, 1], moving: false, lights: 0.45 });
    // the grid helps while something is being drawn
    if (this.drag) { g.strokeStyle = 'rgba(255,243,214,.16)'; g.lineWidth = 1.5; g.beginPath(); for (let i = 1; i < COLS; i++) { g.moveTo(i * TILE, 0); g.lineTo(i * TILE, MAPH); } for (let i = 1; i < ROWS; i++) { g.moveTo(0, i * TILE); g.lineTo(W, i * TILE); } g.stroke(); }
    if (this.tab === 2 || sel) def.guards.forEach((q, i) => { const on = sel?.kind === 'guards' && sel.i === i; this.route(g, q, on ? GOLD : silly(def, q) ? CORAL : '#ffffff', on ? 1 : 0.55, t); });
    if (def.conga && (this.tab === 2 || sel?.kind === 'conga')) this.route(g, { ...def.conga, loop: true }, sel?.kind === 'conga' ? GOLD : '#7fe3d0', sel?.kind === 'conga' ? 1 : 0.55, t);
    if (this.tab === 3) def.lasers.forEach((l, i) => { const on = sel?.kind === 'lasers' && sel.i === i; g.strokeStyle = on ? GOLD : 'rgba(255,107,87,.7)'; g.lineWidth = on ? 6 : 3; g.setLineDash([10, 10]); g.beginPath(); g.moveTo((l.from[0] + 0.5) * TILE, (l.from[1] + 0.5) * TILE - 14); g.lineTo((l.to[0] + 0.5) * TILE, (l.to[1] + 0.5) * TILE - 14); g.stroke(); g.setLineDash([]); });
    const d = this.drag;
    if (d) {
      const [c, r] = d.last;
      if (d.piece) { const [w, h, x, y] = this.piece(c, r); g.fillStyle = 'rgba(255,201,77,.35)'; g.fillRect(x * TILE, y * TILE, w * TILE, h * TILE); fit(g, `${WORLDS[def.world].id}.${this.tool}`, (x + w / 2) * TILE, (y + h / 2) * TILE - 8, w * TILE * 1.1, h * TILE * 1.3, { alpha: 0.85 }); } else if (this.tab === 2 && this.tool !== 'owl') { this.route(g, { path: d.path }, GOLD, 1, t); } else if (this.tool === 'laser' && d.moved) { const [a, b] = d.from, flat = Math.abs(c - a) >= Math.abs(r - b); g.strokeStyle = CORAL; g.lineWidth = 7; g.beginPath(); g.moveTo((a + 0.5) * TILE, (b + 0.5) * TILE); g.lineTo(((flat ? c : a) + 0.5) * TILE, ((flat ? b : r) + 0.5) * TILE); g.stroke(); }
      g.strokeStyle = GOLD; g.lineWidth = 5; g.strokeRect(c * TILE + 2, r * TILE + 2, TILE - 4, TILE - 4);
    }
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 8; g.strokeRect(-3, -3, W + 6, MAPH + 6);
    g.restore();
    this.ui.draw(g, t);
    for (const b of this.ui.list) if (b.tool) this.icon(g, b, t);
    if (!sel) text(g, this.tab === 5 ? WORLDS[def.world].name : HELP[this.tool] || (this.tool >= '0' && this.tool <= '7' ? `${this.def.world && WORLDS[def.world].low.includes(this.tool) ? 'Low: guards see over it. ' : 'Hides him from guards. '}Tap it again to remove it` : ''), 360, this.lineY + 2, 23, { font: BODY, weight: 600, max: 690 });
    this.fx.draw(g);
    if (this.note) pill(g, this.note.str, 360, this.by + MAPH * z - 60, 27, { alpha: Math.min(1, (3 - this.note.t) * 3) });
  }

  route(g, q, color, alpha, t) {
    if (!q.path) { const [c, r] = q.at; g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.arc((c + 0.5) * TILE, (r + 0.5) * TILE, 30, 0, 7); g.stroke(); g.restore(); return; }
    const pts = q.path.map(([c, r]) => [(c + 0.5) * TILE, (r + 0.5) * TILE]);
    g.save(); g.globalAlpha = alpha; g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 6; g.lineCap = g.lineJoin = 'round'; g.setLineDash([2, 14]); g.lineDashOffset = -t * 40;
    g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); if (q.loop) g.closePath(); g.stroke(); g.setLineDash([]);
    pts.forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, i ? 7 : 12, 0, 7); g.fill(); });
    if (pts.length === 1) { g.beginPath(); g.arc(...pts[0], 30, 0, 7); g.stroke(); }
    g.restore();
  }

  // the picture on a tool button
  icon(g, b, t) {
    const { x, tool: id } = b, y = b.y - 2, s = Math.min(b.w - 8, 58), world = WORLDS[this.def.world].id;
    g.save(); g.lineCap = 'round';
    if (id === '.') { g.save(); g.translate(x, y); g.rotate(-0.5); g.fillStyle = CORAL; g.beginPath(); g.roundRect(-22, -12, 44, 26, 6); g.fill(); g.fillStyle = CREAM; g.fillRect(-22, -12, 16, 26); g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.roundRect(-22, -12, 44, 26, 6); g.stroke(); g.restore(); } else if (id === '#') { g.fillStyle = this.scene.th.face; g.strokeStyle = INK; g.lineWidth = 3; for (let i = 0; i < 6; i++) { g.beginPath(); g.rect(x - 24 + (i % 2) * 24 - (i > 1 && i < 4 ? 0 : 0), y - 21 + (i >> 1) * 15, 24, 15); g.fill(); g.stroke(); } } else if (id >= '0' && id <= '7' && id.length === 1) fit(g, `${world}.${id}`, x, y, s, 60); else if (id === 'T') fit(g, `loot.${LEVELS[this.def.pic || 0].id}`, x, y, 58, 58);
    else if (id[0] === 'w' && id.length > 1) { const w = WORLDS[+id.slice(1)].id; fit(g, `${w}.${{ bakery: 3, museum: 0, tower: 2, police: 2, factory: 1, bank: 1, ice: 7, carnival: 0, roof: 0 }[w]}`, x, y, s, 58); } else if (id === 'beam') { const q = g.createRadialGradient(x, y, 4, x, y, 30); q.addColorStop(0, '#fff3b0'); q.addColorStop(1, '#ffc94d'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 26, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); } else if (id === '~') { g.fillStyle = '#a9e2f5'; g.beginPath(); g.roundRect(x - 26, y - 26, 52, 52, 8); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x - 14, y + 14); g.lineTo(x + 2, y - 14); g.moveTo(x + 4, y + 16); g.lineTo(x + 14, y); g.stroke(); } else if (id === '>') { g.fillStyle = '#3a4258'; g.beginPath(); g.roundRect(x - 28, y - 18, 56, 36, 6); g.fill(); text(g, '\u00bb', x + ((t * 20) % 10) - 5, y - 4, 46, { color: GOLD }); } else if (id === 'Q') { g.fillStyle = '#3a2a1c'; g.fillRect(x - 27, y - 22, 54, 46); g.fillStyle = '#e9b65a'; for (let i = 0; i < 4; i++) g.fillRect(x - 22 + i * 13, y - 22, 6, 46); g.fillRect(x - 27, y - 14, 54, 6); g.fillRect(x - 27, y + 10, 54, 6); } else if (id === 'u') fit(g, sprite('dev.parasol') ? 'dev.parasol' : 'sou.8', x, y, 58, 58);
    else if (id === 'D' && !sprite('dev.door_shut')) text(g, 'DOOR', x, y, 20, { color: INK });
    else fit(g, ICON[id], x, y, s, 58);
    if (id === 'u' && !sprite('dev.parasol')) { g.fillStyle = CREAM; g.beginPath(); g.arc(x, y, 30, 0, 7); g.fill(); g.fillStyle = CORAL; g.beginPath(); g.arc(x, y + 4, 28, Math.PI, 0); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); g.beginPath(); g.moveTo(x, y + 4); g.lineTo(x, y + 28); g.stroke(); }
    if (id === 'E') text(g, 'OUT', x, y + 22, 20, { color: CREAM, stroke: 6 });
    if (id === 'S') text(g, 'IN', x, y + 22, 20, { color: CREAM, stroke: 6 });
    g.restore();
  }
}
