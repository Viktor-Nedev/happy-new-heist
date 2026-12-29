// Everything around the heist: loading, title, the calendar of years, the morning paper and the ending.
import { LEVELS } from './levels.js';
import { drawCity } from './render/sky.js';
import { Snow, Sparks, Fireworks } from './render/fx.js';
import { text, panel, paragraph, wrap, Buttons, INK, GOLD, CREAM, CORAL, TEAL, BODY, PRESS, MAST } from './render/ui.js';
import { sprite, fit, stamp } from './assets.js';
import { play, Band, setMuffle } from './audio/engine.js';
import { save, stars, unlocked, nextLevel, cashFor, total, allStars, money, record, store } from './save.js';

// the band keeps playing quietly while walking between menus
let band = null, bandT = 0;
function menuMusic(dt, world = 0, layers = 2) {
  if (band && band.world !== world) { band.stop(0.4); band = null; }
  if (!band) { band = new Band(world, (l) => l <= menuMusic.layers, { loop: true, gain: 0.8 }); bandT = 0; }
  menuMusic.layers = layers;
  bandT += dt;
  band.run(bandT);
}
function stopMenu() { band?.stop(0.5); band = null; }

class Screen {
  constructor(app) { this.app = app; this.t = 0; this.ui = new Buttons(); }
  down(x, y) { const b = this.ui.hit(x, y); this.held = b; if (b) { b.held = true; play('click'); } }
  up(x, y) { const b = this.held; this.held = null; if (!b) return; b.held = false; if (this.ui.hit(x, y) === b) b.on(); }
  update(dt) { this.t += dt; this.ui.update(dt); }
  key(code, on) { if (on && (code === 'Enter' || code === 'Space')) this.ui.list.find((b) => b.main)?.on(); }
  soundButton(y = 60) {
    return { x: 662, y, w: 66, h: 60, icon: save.muted ? 'ui.mute' : 'ui.sound', fill: CREAM, side: '#a9977a', on: () => { this.app.mute(); this.resize(); } };
  }
}

export class Loading extends Screen {
  constructor(app) { super(app); this.n = 0; this.of = 51; }
  expect(n) { this.of += n; }
  tick() { this.n++; }
  draw(g) {
    const { H } = this.app, q = Math.min(1, this.n / this.of);
    g.fillStyle = '#0a1030'; g.fillRect(0, 0, 720, H);
    text(g, String(10 - Math.floor(q * 10)), 360, H / 2 - 40, 200, { color: GOLD });
    g.fillStyle = '#26345e'; g.beginPath(); g.roundRect(160, H / 2 + 110, 400, 20, 10); g.fill();
    g.fillStyle = GOLD; g.beginPath(); g.roundRect(160, H / 2 + 110, Math.max(20, 400 * q), 20, 10); g.fill();
  }
}

export class Title extends Screen {
  constructor(app) {
    super(app);
    this.snow = new Snow(90);
    this.sky = new Fireworks(null, null);
    this.next = 0.6;
    setMuffle(18000);
    this.resize();
  }
  resize() {
    const { H } = this.app, started = Object.keys(save.loot).length > 0, y = H - 190;
    this.ui.set([
      { x: 360, y, w: 430, h: 112, label: started ? 'CONTINUE' : 'START', main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 58, on: () => this.start(started) },
      ...(started ? [{ x: 360, y: y + 112, w: 270, h: 60, label: 'ALL YEARS', fill: TEAL, side: '#2b7f78', size: 28, on: () => this.app.go('years') }] : []),
      this.soundButton(),
    ]);
  }
  start(started) { play('treasure', { gain: 0.5 }); stopMenu(); this.app.go('play', { level: started ? nextLevel() : 0 }); }
  update(dt) {
    super.update(dt);
    menuMusic(dt, 0, 2);
    this.next -= dt;
    if (this.next < 0) { this.sky.launch(60 + Math.random() * 600, this.app.H * 0.66, 90 + Math.random() * 330); this.next = 0.7 + Math.random() * 1.3; }
    this.sky.update(dt);
  }
  draw(g) {
    const { H } = this.app, t = this.app.time;
    drawCity(g, 720, H);
    this.sky.draw(g, 720, H);
    const e = 1 - (1 - Math.min(1, this.t / 0.5)) ** 3;
    const hy = H - 300;
    if (sprite('hero')) fit(g, 'hero', 360, hy - 190 + (1 - e) * 200 + Math.sin(t * 1.8) * 5, 520, 520, { rot: Math.sin(t * 1.1) * 0.012 });
    else stamp(g, 'raccoon', 360, hy + Math.sin(t * 1.8) * 5, 290);
    const ly = 230 + (H - 1280) / 4 - (1 - e) * 300;
    if (sprite('logo')) fit(g, 'logo', 360, ly, 640, 400, { rot: Math.sin(t * 0.9) * 0.012 });
    else {
      text(g, 'HAPPY NEW', 360, ly - 76, 92, { stroke: 24, color: GOLD });
      text(g, 'HEIST', 360, ly + 46, 176, { stroke: 32, color: CORAL });
    }
    this.snow.draw(g, 720, H, t);
    const y = H - 332;
    g.fillStyle = 'rgba(13,20,48,.82)'; g.beginPath(); g.roundRect(70, y - 6, 580, 72, 22); g.fill();
    text(g, 'Every New Year\u2019s Eve, for exactly ten', 360, y + 16, 25, { font: BODY, weight: 600 });
    text(g, 'seconds, nobody is watching.', 360, y + 45, 25, { font: BODY, weight: 600 });
    this.ui.draw(g, t);
  }
}

export class Years extends Screen {
  constructor(app) { super(app); this.snow = new Snow(60); this.resize(); }
  resize() {
    const { H } = this.app, top = 262 + (H - 1280) / 3;
    this.cells = LEVELS.map((l, i) => ({ l, i, x: 130 + (i % 3) * 230, y: top + Math.floor(i / 3) * 238, open: unlocked(i) }));
    this.ui.set([
      { x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.app.go('title') },
      this.soundButton(),
    ]);
  }
  down(x, y) {
    super.down(x, y);
    if (this.held) return;
    const c = this.cells.find((q) => Math.abs(x - q.x) < 100 && Math.abs(y - q.y) < 105);
    if (!c) return;
    if (!c.open) { play('hide', { gain: 0.6 }); this.nope = c.i; this.nopeT = 0.35; return; }
    play('treasure', { gain: 0.4 }); stopMenu();
    this.app.go('play', { level: c.i });
  }
  key(code, on) { if (on && code === 'Escape') this.app.go('title'); }
  update(dt) { super.update(dt); this.nopeT = Math.max(0, (this.nopeT || 0) - dt); menuMusic(dt, 0, 2); }
  draw(g) {
    const { H } = this.app, t = this.app.time, now = nextLevel();
    drawCity(g, 720, H, 0.62);
    this.snow.draw(g, 720, H, t);
    text(g, 'ONE JOB A YEAR', 360, 60, 44, { color: GOLD, stroke: 12 });
    text(g, `${allStars()}/36`, 262, 112, 30, { align: 'right' }); fit(g, 'ui.star', 286, 110, 32, 32);
    text(g, `Haul ${money(total())}`, 330, 112, 30, { align: 'left' });
    for (const c of this.cells) {
      const e = 1 - (1 - Math.min(1, Math.max(0, this.t * 3.4 - c.i * 0.12))) ** 3, wob = this.nope === c.i && this.nopeT ? Math.sin(this.nopeT * 60) * 6 : 0;
      const mask = save.loot[c.l.year] || 0, cur = c.i === now && c.open && !mask;
      g.save(); g.translate(c.x + wob, c.y); g.scale(e * (cur ? 1 + Math.sin(t * 4) * 0.02 : 1), e);
      panel(g, -98, -104, 196, 204, 20, c.open ? CREAM : '#8fa0bd', cur ? GOLD : INK, cur ? 9 : 6);
      g.fillStyle = c.open ? CORAL : '#5d6f92'; g.beginPath(); g.roundRect(-94, -100, 188, 42, [17, 17, 0, 0]); g.fill();
      text(g, 'DEC 31', 0, -78, 23);
      g.fillStyle = INK; for (const x of [-52, 52]) { g.beginPath(); g.roundRect(x - 5, -114, 10, 24, 5); g.fill(); }
      text(g, String(c.l.year), 0, -28, 48, { color: c.open ? INK : '#4a5a7c' });
      if (c.open) {
        if (mask & 4) fit(g, `loot.${c.l.year}`, 0, 27, 66, 62);
        else text(g, '?', 0, 28, 58, { color: '#c9a877' });
        for (let i = 0; i < 3; i++) fit(g, i < stars(mask) ? 'ui.star' : 'ui.star_empty', -42 + i * 42, 76, 34, 34);
      } else fit(g, 'ui.lock', 0, 42, 66, 66);
      g.restore();
    }
    this.ui.draw(g, t);
  }
}

export class Paper extends Screen {
  constructor(app, a) {
    super(app);
    Object.assign(this, a);
    this.def = LEVELS[a.level];
    this.before = save.loot[this.def.year] || 0;
    record(this.def, a.mask, a.steps);
    this.cash = cashFor(this.def, a.mask);
    this.fx = new Sparks(); this.hits = 0;
    play('paper');
    this.resize();
  }
  resize() {
    const { H } = this.app, y = H - 88, last = this.level === LEVELS.length - 1;
    this.ui.set([
      { x: 84, y, w: 104, h: 92, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.app.go('years') },
      { x: 212, y, w: 104, h: 92, icon: 'ui.rewind', fill: TEAL, side: '#2b7f78', on: () => this.go('play', this.level) },
      { x: 484, y, w: 390, h: 92, label: last ? 'THE END?' : `NEXT: ${this.def.year + 1}`, main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 44, on: () => (last ? this.app.go('ending') : this.go('play', this.level + 1)) },
    ]);
  }
  go(s, level) { stopMenu(); this.app.go(s, { level }); }
  down(x, y) { if (this.t < 1.1) return; super.down(x, y); }
  update(dt) {
    super.update(dt); this.fx.update(dt);
    menuMusic(dt, this.def.world, stars(this.mask));
    const due = [1.15, 1.5, 1.85];
    while (this.hits < 3 && this.t > due[this.hits]) {
      if (this.hits < stars(this.mask)) { play('stamp'); play('star', { gain: 0.6, rate: 1 + this.hits * 0.19 }); this.app.shake = 0.4; this.fx.burst(240 + this.hits * 120, this.app.H - 222, 22, { colors: ['#ffd166', '#fff3d6'] }); }
      this.hits++;
    }
  }
  draw(g) {
    const { H } = this.app, d = this.def, t = this.app.time;
    drawCity(g, 720, H, 0.55);
    const q = Math.min(1, this.t / 0.75), e = 1 - (1 - q) ** 3;
    g.save();
    g.translate(360, H * 0.5 - 128); g.rotate((1 - e) * -9 - 0.018); g.scale(0.05 + e * 0.95, 0.05 + e * 0.95);
    const w = 640, h = Math.min(860, H - 400);
    const art = sprite('newspaper');
    g.fillStyle = 'rgba(5,7,22,.5)'; g.beginPath(); g.roundRect(-w / 2 + 8, -h / 2 + 14, w, h, 8); g.fill();
    g.fillStyle = '#f3e6c8'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 5); g.fill();
    if (art) { g.save(); g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, 5); g.clip(); g.globalAlpha = 0.5; g.globalCompositeOperation = 'multiply'; g.drawImage(art.img, art.w * 0.1, art.h * 0.82, art.w * 0.8, art.h * 0.02, -w / 2, -h / 2, w, h); g.restore(); }
    const ink = '#2a1d14', y0 = -h / 2;
    text(g, 'The Midnight Times', 0, y0 + 54, 66, { font: MAST, color: ink, weight: 700, max: 590 });
    g.fillStyle = ink; g.fillRect(-w / 2 + 28, y0 + 94, w - 56, 3); g.fillRect(-w / 2 + 28, y0 + 126, w - 56, 2);
    const small = { font: PRESS, weight: 'italic 700', color: ink };
    text(g, `January 1, ${d.year + (d.year < 2026 ? 1 : 0)}`, -w / 2 + 34, y0 + 111, 20, { ...small, align: 'left' });
    text(g, d.year < 2026 ? 'Price: one donut' : 'Price: still last year\u2019s', w / 2 - 34, y0 + 111, 20, { ...small, align: 'right' });
    const two = wrap(g, d.headline, 590, 84, PRESS, 900), size = two.length > 1 ? 72 : 92;
    wrap(g, d.headline, 590, size, PRESS, 900).forEach((l, i, all) => text(g, l, 0, y0 + (all.length > 1 ? 172 + i * 70 : 190), size, { font: PRESS, weight: 900, color: ink, max: 590 }));
    const y1 = y0 + (two.length > 1 ? 296 : 256);
    text(g, d.sub, 0, y1, 27, { ...small, max: 585 });
    const ph = Math.min(400, h - (y1 - y0) - 150), pw = ph * 1.4;
    g.fillStyle = ink; g.fillRect(-pw / 2 - 5, y1 + 26, pw + 10, ph + 10);
    if (this.photo) g.drawImage(this.photo, -pw / 2, y1 + 31, pw, ph);
    text(g, `The ${d.loot.replace(/^The /, '')}, seconds before it left. Photo: security camera`, 0, y1 + ph + 54, 18, { ...small, max: 580 });
    g.fillStyle = 'rgba(42,29,20,.28)';
    for (let i = 0; i < 5; i++) { const yy = y1 + ph + 78 + i * 13; if (yy > h / 2 - 16) break; g.fillRect(-w / 2 + 34, yy, 276, 5); g.fillRect(10, yy, i === 4 ? 180 : 276, 5); }
    g.restore();

    if (this.t > 1) {
      const y = H - 222;
      for (let i = 0; i < 3; i++) {
        const got = i < stars(this.mask), k = Math.max(0, Math.min(1, (this.t - 1.15 - i * 0.35) / 0.16)), x = 240 + i * 120;
        fit(g, 'ui.star_empty', x, y, 92, 92, { alpha: 0.9 });
        if (got && k > 0) fit(g, 'ui.star', x, y, 104, 104, { scale: 2.2 - 1.2 * k, rot: (1 - k) * 0.6, alpha: k });
      }
      this.fx.draw(g);
      const c = Math.min(1, Math.max(0, (this.t - 1.2) / 0.9));
      text(g, `+${money(Math.round(this.cash * c))}`, 40, y - 74, 40, { align: 'left', color: GOLD, stroke: 10 });
      text(g, `${((600 - this.steps) / 60).toFixed(1)}s to spare`, 680, y - 74, 32, { align: 'right', color: CREAM, stroke: 10 });
      if (stars(this.mask) < 3 && this.t > 2.2) text(g, 'Some loot was left behind', 360, y + 66, 24, { font: BODY, weight: 600, stroke: 6 });
      this.ui.draw(g, t);
    }
  }
}

export class Ending extends Screen {
  constructor(app) {
    super(app);
    save.finished = true; store();
    this.snow = new Snow(80);
    this.sky = new Fireworks(null, () => play('boom', { gain: 0.12 }));
    this.next = 1;
    play('treasure');
    this.resize();
  }
  resize() {
    this.ui.set([{ x: 360, y: this.app.H - 96, w: 430, h: 96, label: allStars() === 36 ? 'TITLE' : `FIND ALL 36`, main: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 44, on: () => this.app.go(allStars() === 36 ? 'title' : 'years') }]);
  }
  update(dt) {
    super.update(dt); this.sky.update(dt); menuMusic(dt, 2, 3);
    this.next -= dt;
    if (this.next < 0 && !sprite('ending')) { this.sky.launch(60 + Math.random() * 600, this.app.H * 0.7, 100 + Math.random() * 300); this.next = 0.8 + Math.random(); }
  }
  draw(g) {
    const { H } = this.app, t = this.app.time;
    drawCity(g, 720, H, sprite('ending') ? 0 : 0.25, sprite('ending') ? 'ending' : 'title-bg');
    this.sky.draw(g, 720, H);
    if (!sprite('ending')) { fit(g, 'loot.2026', 360, H * 0.56, 300, 300, { rot: Math.sin(t) * 0.04 }); stamp(g, 'raccoon', 360, H * 0.8, 230); }
    this.snow.draw(g, 720, H, t);
    const a = (s) => Math.max(0, Math.min(1, (this.t - s) / 0.6));
    text(g, '2027 CANCELLED', 360, 110, 74, { color: GOLD, stroke: 20, max: 660, alpha: a(0.3) });
    g.save(); g.globalAlpha = a(1.3);
    paragraph(g, 'With the ball gone, midnight never came. It is still 2026, and nobody has to keep their resolutions.', 360, 186, 600, 30, { stroke: 8 });
    g.restore();
    text(g, `Total haul ${money(total())}`, 360, H - 214, 42, { color: CREAM, stroke: 12, alpha: a(2.2) });
    this.ui.draw(g, t);
  }
}
