// The hideout: everything he ever stole on wooden shelves, and what he has to say about it.
import { LEVELS } from './levels.js';
import { CITIES } from './cities.js';
import { Screen, menuMusic, stopMenu, drawHideout } from './base.js';
import { text, wrap, INK, GOLD, CREAM, CORAL, TEAL, BODY, PRESS } from './render/ui.js';
import { Sparks } from './render/fx.js';
import { sprite, fit } from './assets.js';
import { play } from './audio/engine.js';
import { save, total, money, chapterOpen } from './save.js';
import { FEATS, points, rank, RANKS, badge } from './feats.js';
import { raccoon } from './shop.js';
import { bubble } from './chat.js';
import { keep } from './clip.js';
import { glint, sheen, shine, glow } from './render/glow.js';

const SAY = {
  2015: 'My first donut. I still have the crumbs.', 2016: 'It was not my birthday. It is now.', 2017: 'Real gold. Tastes terrible.', 2018: 'I live in it on weekends.', 2019: 'It looked at me first.', 2020: 'It moves sometimes. I do not ask.',
  2021: 'So blue. So heavy. So mine.', 2022: 'He judges me every morning.', 2023: 'For a special occasion. Like Tuesday.', 2024: 'Now I am always late in style.', 2025: 'The mayor wears a pot now.', 2026: 'I gave it back. This is a photo. Probably.',
  d32: 'My good side. Both of them.', d33: 'Nobody recognises me in it. Nobody.', d34: 'Fancy bracelets. No idea how they open.', d35: 'I cannot reach the pedals.', d36: 'He knows all my secrets.', d37: 'Fast, but only in circles.', d38: 'Tiny tickets, please!', d39: 'My name is on both sides.',
  d40: 'Pip says it is OUR pig.', d41: 'Finally, some time for myself.', d42: 'Now I need a wall for it.', d43: 'Dear Sir, about your taxes... no.', jan1: 'The best thing I ever gave back.',
  i1: 'Brain freeze, but royal.', i2: 'He is thawing. He looks happy.', i3: 'Anyone seen the right one?', i4: 'My new night lamp.', r1: 'He repeats everything I say. Everything I say.', r2: 'Shake it once and the police come.', r3: 'The neighbours moved out.', r4: 'Do they suit me? Be honest.',
  l1: 'I was the alarm all along.', l2: 'Points at me whichever way I turn.', l3: 'Do not open it. I opened it.', l4: 'I left a lamp in its place. Nobody noticed.', last: 'Ten whole seconds. What shall we do with them?',
};
const TRIPS = ['It thinks I am its mother.', 'Yes, Your Majesty.', 'I threw it away. Twice.', 'There is no sea here. Details.', 'It waves at me. I wave back.', 'It leaks. The rug has suffered.', 'He never forgets. I hope he forgives.', 'I did pay for parking.', 'Very shy. Do not stare.', 'He spits glitter.', 'It only flies when nobody looks.', 'Smells like grandma\u2019s kitchen.',
  'Smaller than on the postcard.', 'Tea at five. Always at five.', 'I only know one song.', 'Coolest guy in the room.', 'I dribbled past four dogs.', 'We respect each other\u2019s space.', 'One bite. Just one.', 'I sleep under it.', 'The right one is still dancing.', 'They always land on raccoon.', 'Extra soft. Extra moose.', 'He has better shades than me.'];

const PAGES = [
  ['2015 \u2013 2026', () => LEVELS.slice(0, 12)], ['LONG DECEMBER', () => LEVELS.slice(12, 25), () => chapterOpen(1)], ['THE WORLD', () => LEVELS.slice(25), () => chapterOpen(2)],
  ['SOUVENIRS', () => CITIES, () => Object.keys(save.sou).length > 0],
];

export class Lair extends Screen {
  constructor(app, { page = 0 } = {}) { super(app); this.fx = new Sparks(); this.page = page; this.talk = { str: Object.keys(save.loot).length > 1 ? 'Welcome to my collection. Touch gently.' : 'Lots of room on these shelves...', t: 0 }; this.resize(); }
  resize() {
    const { H } = this.app, y = H - 60, list = PAGES.map((p, i) => i).filter((i) => !PAGES[i][2] || PAGES[i][2]()), k = list.indexOf(this.page), step = (d) => () => { this.page = list[(k + d + list.length) % list.length]; this.t = 0; play('paper', { gain: 0.5 }); this.resize(); };
    const side = { y: 168, w: 74, h: 66, size: 40, fill: CREAM, side: '#a9977a', hidden: list.length < 2 };
    const f = Object.keys(save.feats).length;
    this.ui.set([
      { x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => { this.app.go('title'); } }, this.soundButton(),
      { ...side, x: 62, label: '<', on: step(-1) }, { ...side, x: 658, label: '>', on: step(1) },
      { x: 190, y, w: 320, h: 70, label: `FEATS ${f}/${FEATS.length}`, size: 28, fill: TEAL, side: '#2b7f78', on: () => this.app.go('feats') },
      { x: 530, y, w: 320, h: 70, label: 'WANTED POSTER', size: 28, fill: GOLD, on: () => this.poster() },
    ]);
    const items = PAGES[this.page][1](), trip = this.page === 3, cols = trip ? 6 : 4, rows = Math.ceil(items.length / cols), top = 250, room = H - 250 - top - 150, ph = Math.min(trip ? 178 : 196, room / rows + 20);
    this.items = items.map((o, i) => { const row = Math.floor(i / cols), n = Math.min(cols, items.length - row * cols), w = 640 / cols; return { o, i, id: trip ? i : o.id, name: trip ? `sou.${o.i}` : `loot.${o.id}`, got: trip ? save.sou[o.i] : save.loot[o.id] & 4, x: 360 + ((i % cols) - (n - 1) / 2) * w, y: top + ph * (row + 1) - 28, w, h: ph }; });
    this.rows = Array.from({ length: rows }, (_, r) => top + ph * (r + 1) - 28);
  }
  down(x, y) {
    super.down(x, y);
    if (this.held) return;
    if (this.shot) { if (y < this.app.H - 240) this.shot = null; this.resize(); return; }
    const c = this.items.find((q) => Math.abs(x - q.x) < q.w / 2 && y < q.y + 20 && y > q.y - q.h + 20);
    if (!c) return;
    this.wob = { i: c.i, t: 0 };
    if (!c.got) { play('hide', { gain: 0.6 }); this.talk = { str: this.page === 3 ? `Something from ${c.o.name}, one day.` : 'Not mine yet. YET.', t: 0 }; return; }
    play(this.page === 3 ? 'gift' : 'treasure', { gain: 0.4 }); this.fx.burst(c.x, c.y - 50, 16);
    this.talk = { str: this.page === 3 ? TRIPS[c.o.i] : SAY[c.o.id], t: 0, name: c.o.loot };
  }
  key(code, on) { super.key(code, on); if (on && code === 'Escape') { if (this.shot) { this.shot = null; this.resize(); } else this.app.go('title'); } }
  update(dt) { super.update(dt); this.fx.update(dt); if (this.talk) this.talk.t += dt; if (this.wob && (this.wob.t += dt) > 0.6) this.wob = null; menuMusic(dt, [0, 2, 7, 1][this.page], 3); }

  draw(g) {
    const { H } = this.app, t = this.app.time;
    drawHideout(g, 720, H, 0.6);
    g.fillStyle = 'rgba(24,14,20,.28)'; g.fillRect(0, 0, 720, H);
    text(g, 'THE HIDEOUT', 360, 60, 52, { color: GOLD, stroke: 13, max: 470 });
    text(g, PAGES[this.page][0], 360, 168, 38, { stroke: 10, max: 480 });
    for (const y of this.rows) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(26, y + 16, 668, 16);
      const w = g.createLinearGradient(0, y - 2, 0, y + 20); w.addColorStop(0, '#c98a4b'); w.addColorStop(0.4, '#a9692f'); w.addColorStop(1, '#7c481d');
      g.fillStyle = INK; g.beginPath(); g.roundRect(16, y - 6, 688, 30, 8); g.fill(); g.fillStyle = w; g.beginPath(); g.roundRect(21, y - 2, 678, 21, 5); g.fill();
      for (const x of [92, 628]) { g.fillStyle = INK; g.beginPath(); g.moveTo(x - 13, y + 24); g.lineTo(x + 13, y + 24); g.lineTo(x, y + 48); g.fill(); }
    }
    for (const c of this.items) {
      const e = Math.min(1, Math.max(0, this.t * 4 - c.i * 0.08)), k = e * (2 - e), on = this.wob?.i === c.i, rot = on ? Math.sin(this.wob.t * 22) * 0.14 * (1 - this.wob.t / 0.6) : 0, s = Math.min(c.w - 26, c.h - 58);
      if (c.got) {
        const gl = g.createRadialGradient(c.x, c.y - s * 0.5, 4, c.x, c.y - s * 0.5, s * 0.75); gl.addColorStop(0, 'rgba(255,205,110,.42)'); gl.addColorStop(1, 'rgba(255,205,110,0)');
        g.fillStyle = gl; g.fillRect(c.x - s, c.y - s * 1.3, s * 2, s * 1.4);
        const pic = sprite(c.name), h = pic ? Math.min(s, (s * pic.h) / pic.w * 1.05) : s;
        g.save(); g.translate(c.x, c.y - 4); g.rotate(rot); g.scale(k * (on ? 1.08 : 1), k * (on ? 1.08 : 1)); fit(g, c.name, 0, -h / 2, s * 1.05, h); shine(g, c.name, 0, -h / 2, s * 1.05, h, (t * 0.55 - c.i * 0.11) % 3.4, { a: 0.6 }); g.restore();
        glint(g, c.x + s * 0.3, c.y - h * 0.86, s * 0.24, Math.sin(t * 1.5 + c.i * 2.3) * 4 - 3, t * 0.4);
      } else { g.fillStyle = 'rgba(8,11,36,.5)'; g.beginPath(); g.ellipse(c.x, c.y - s * 0.42, s * 0.36, s * 0.42, 0, 0, 7); g.fill(); text(g, '?', c.x + rot * 60, c.y - s * 0.42, s * 0.5, { color: 'rgba(255,243,214,.4)' }); }
    }
    const y = H - 118, r = rank(), next = RANKS[r.i + 1], p = points();
    raccoon(g, 'run_d0', 100, y + 4 - Math.abs(Math.sin(t * 2.4)) * 4, 170);
    if (sprite(badge(r))) { glow(g, '255,200,100', 652, y - 90, 60, 0.5); fit(g, badge(r), 652, y - 90 + Math.sin(t * 2) * 2, 62, 62); }
    text(g, r.name.toUpperCase(), 196, y - 78, 31, { align: 'left', color: GOLD, stroke: 8, max: 418 });
    g.fillStyle = INK; g.beginPath(); g.roundRect(194, y - 54, 490, 28, 14); g.fill();
    { const w = Math.max(18, 480 * (next ? (p - r.need) / (next.need - r.need) : 1)), l = g.createLinearGradient(0, y - 49, 0, y - 31); l.addColorStop(0, '#ffa08e'); l.addColorStop(1, '#e8504a'); g.fillStyle = l; g.beginPath(); g.roundRect(199, y - 49, w, 18, 9); g.fill(); sheen(g, 199, y - 49, w, 18, 9, (t * 0.7) % 1.8, 0.7); glow(g, '255,150,120', 199 + w, y - 40, 24, 0.7 + Math.sin(t * 4) * 0.2); }
    text(g, next ? `${next.need - p} points to ${next.name}` : 'There is nothing above this.', 196, y - 8, 21, { align: 'left', font: BODY, weight: 600, stroke: 5, max: 490 });
    if (this.talk && this.talk.t < 5) bubble(g, this.talk.str, 100, y - 168, Math.min(this.talk.t, (5 - this.talk.t) * 1.4), { size: 25 });
    this.fx.draw(g);
    this.ui.draw(g, t);
    if (this.shot) this.show(g, H, t);
  }

  // ---------------------------------------------------------------- the poster
  poster() {
    this.shot = wanted(); this.shotT = this.app.time; play('stamp', { gain: 0.7 }); this.app.shake = 0.3;
    const y = this.app.H - 96;
    this.ui.set([
      { x: 200, y, w: 310, h: 92, label: 'BACK', size: 36, fill: CREAM, side: '#a9977a', on: () => { this.shot = null; this.resize(); } },
      { x: 530, y, w: 310, h: 92, label: 'SAVE IT', size: 38, main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, on: () => { const c = this.shot; c.toBlob((b) => b && keep(b, 'wanted-raccoon'), 'image/png'); } },
    ]);
  }
  show(g, H, t) {
    const q = Math.min(1, (t - this.shotT) / 0.25), s = 1.6 - 0.6 * q * (2 - q), h = Math.min(960, H - 250), w = h * 0.75;
    g.fillStyle = `rgba(8,11,36,${0.8 * q})`; g.fillRect(-20, -20, 760, H + 40);
    g.save(); g.globalAlpha = q; g.translate(360, (H - 170) / 2 + 10); g.rotate(-0.025); g.scale(s, s); g.drawImage(this.shot, -w / 2, -h / 2, w, h); g.restore();
    this.ui.draw(g, t);
  }
}

// WANTED: a picture to keep or to send to a friend
export function wanted() {
  const c = Object.assign(document.createElement('canvas'), { width: 900, height: 1200 }), g = c.getContext('2d'), ink = '#3a2415', rnd = (s) => { const v = Math.sin(s * 91.7) * 43758.5453; return v - Math.floor(v); };
  g.fillStyle = '#ecd6a4'; g.beginPath(); g.moveTo(14, 18);
  for (let i = 0; i <= 30; i++) g.lineTo(14 + (i / 30) * 872, 14 + rnd(i) * 12); for (let i = 0; i <= 40; i++) g.lineTo(886 - rnd(i + 50) * 12, 14 + (i / 40) * 1172);
  for (let i = 30; i >= 0; i--) g.lineTo(14 + (i / 30) * 872, 1186 - rnd(i + 99) * 12); for (let i = 40; i >= 0; i--) g.lineTo(14 + rnd(i + 150) * 12, 14 + (i / 40) * 1172);
  g.fill(); g.save(); g.clip();
  const v = g.createRadialGradient(450, 560, 260, 450, 600, 800); v.addColorStop(0, 'rgba(255,244,208,.7)'); v.addColorStop(1, 'rgba(140,84,30,.55)'); g.fillStyle = v; g.fillRect(0, 0, 900, 1200);
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(110,66,24,${rnd(i) * 0.12})`; g.beginPath(); g.arc(rnd(i + 9) * 900, rnd(i + 19) * 1200, 1 + rnd(i + 29) * 7, 0, 7); g.fill(); }
  g.restore();
  for (const [x, y] of [[60, 58], [840, 58]]) { g.fillStyle = '#7a4a22'; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.fillStyle = '#c98a4b'; g.beginPath(); g.arc(x - 3, y - 4, 6, 0, 7); g.fill(); }
  const serif = { font: PRESS, color: ink };
  text(g, 'WANTED', 450, 142, 172, { ...serif, weight: 900, max: 740 });
  text(g, 'by the Midnight Police, awake or asleep', 450, 246, 33, { ...serif, weight: 'italic 700' });
  g.fillStyle = '#4a6076'; g.fillRect(150, 286, 600, 470); const bg = g.createRadialGradient(450, 500, 40, 450, 520, 400); bg.addColorStop(0, 'rgba(255,220,150,.75)'); bg.addColorStop(1, 'rgba(20,27,52,.45)'); g.fillStyle = bg; g.fillRect(150, 286, 600, 470);
  // height lines behind the suspect, who does not reach any of them
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(150, 340 + i * 86); g.lineTo(750, 340 + i * 86); g.stroke(); text(g, `${200 - i * 40} cm`, 742, 326 + i * 86, 22, { font: BODY, weight: 600, align: 'right', color: 'rgba(255,255,255,.7)' }); }
  g.save(); g.beginPath(); g.rect(150, 286, 600, 470); g.clip(); raccoon(g, 'run_d0', 450, 770, 440); g.restore();
  g.strokeStyle = ink; g.lineWidth = 12; g.strokeRect(150, 286, 600, 470);
  text(g, rank().name.toUpperCase(), 450, 808, 50, { ...serif, weight: 900, max: 740 });
  const took = LEVELS.filter((l) => save.loot[l.id] & 4), best = took.slice(-3).reverse().map((l) => l.loot.replace(/^(The|A) /, (m) => m.toLowerCase())), more = took.length - best.length;
  const crime = took.length ? `For stealing ${best.join(', ')}${more > 0 ? ` and ${more} other thing${more > 1 ? 's' : ''}` : ''}, always in ten seconds.` : 'For looking at a donut in a suspicious way.';
  wrap(g, crime, 700, 29, PRESS, 'italic 700').slice(0, 3).forEach((l, i) => text(g, l, 450, 864 + i * 38, 29, { ...serif, weight: 'italic 700' }));
  text(g, 'REWARD', 450, 1002, 34, { ...serif, weight: 900 });
  text(g, money(Math.max(1, total())), 450, 1066, 88, { ...serif, weight: 900, max: 700, color: '#8f2f22' });
  text(g, 'HAPPY NEW HEIST', 450, 1144, 40, { color: '#8f2f22' });
  return c;
}

// ------------------------------------------------------------------ the list of feats

export class Feats extends Screen {
  constructor(app) { super(app); this.resize(); }
  resize() { this.ui.set([{ x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.app.go('lair') }, this.soundButton()]); }
  key(code, on) { if (on && code === 'Escape') this.app.go('lair'); }
  update(dt) { super.update(dt); menuMusic(dt, 0, 2); }
  draw(g) {
    const { H } = this.app, t = this.app.time, got = Object.keys(save.feats).length, ph = (H - 150) / 16;
    drawHideout(g, 720, H, 0.6); g.fillStyle = 'rgba(8,11,36,.5)'; g.fillRect(0, 0, 720, H);
    text(g, `FEATS ${got}/${FEATS.length}`, 360, 60, 50, { color: GOLD, stroke: 13, max: 470 });
    FEATS.forEach((f, i) => {
      const x = 18 + (i % 2) * 346, y = 122 + Math.floor(i / 2) * ph, on = save.feats[f.id], e = Math.min(1, Math.max(0, this.t * 5 - i * 0.05)), h = ph - 8;
      g.save(); g.globalAlpha = e; g.translate((1 - e) * (i % 2 ? 60 : -60), 0);
      g.fillStyle = INK; g.beginPath(); g.roundRect(x - 3, y - 3, 344, h + 6, 17); g.fill();
      g.fillStyle = on ? CREAM : '#5d6f92'; g.beginPath(); g.roundRect(x, y, 338, h, 14); g.fill();
      fit(g, on ? f.icon : 'ui.lock', x + 34, y + h / 2, 44, 44, { alpha: on ? 1 : 0.55 });
      text(g, f.name, x + 66, y + h * 0.32, 21, { align: 'left', color: on ? CORAL : '#dfe8f7', max: 266 });
      if (on) sheen(g, x, y, 338, h, 14, (t * 0.6 - i * 0.05) % 2.8, 0.5);
      text(g, f.what, x + 66, y + h * 0.7, 17.5, { align: 'left', font: BODY, weight: 600, color: on ? '#5b4636' : '#c4d0e4', max: 266 });
      g.restore();
    });
    this.ui.draw(g, t);
  }
}
