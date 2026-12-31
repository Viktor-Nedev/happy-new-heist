// Everything around the heist: loading, title, the calendar of years, the morning paper and the ending.
import { LEVELS, WORLDS } from './levels.js';
import { drawCity, rays, crowd, placeOf } from './render/sky.js';
import { hero } from './render/puppet.js';
import { bloom, vignette, glow, glint, shine, sheen } from './render/glow.js';
import { Snow, Sparks, Fireworks } from './render/fx.js';
import { pointer, ribbon, board, text, panel, paragraph, wrap, pill, INK, GOLD, CREAM, CORAL, TEAL, BODY, PRESS, MAST } from './render/ui.js';
import { sprite, fit, stamp } from './assets.js';
import { play, setMuffle } from './audio/engine.js';
import { Screen, menuMusic, stopMenu, drawHideout, tell } from './base.js';
import { save, store, stars, unlocked, nextLevel, cashFor, total, wallet, allStars, money, record, recordDaily, par, streak, dayKey, wins, isOpen, isNew, see, CHAPTERS, chapterOf, chapterOpen, STARS } from './save.js';
import { check, rumour, styleOf } from './feats.js';
import { hasTour } from './tour.js';
import { HATS, hatSprite, shopOpen, raccoon } from './shop.js';
import { daily, untilTomorrow } from './daily.js';
import { canFilm, keep } from './clip.js';
import { online, top, watch, submit, nameOf, myName } from './net.js';
import { unpackLines } from './wire.js';
import { compile, simulate } from './sim.js';
import { hasMovie, movieUrl } from './movies.js';
import { hasComic } from './comic.js';
import { encode, ghostOf, HOME } from './share.js';
import { author } from './build.js';

export class Loading extends Screen {
  constructor(app) { super(app); this.n = 0; this.of = 61; }
  expect(n) { this.of += n; }
  tick() { this.n++; }
  draw(g) {
    const { H } = this.app, q = Math.min(1, this.n / this.of);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#070b24'); sky.addColorStop(1, '#16336a'); g.fillStyle = sky; g.fillRect(-20, -20, 760, H + 40);
    // ten seconds on a dial
    const y = H / 2 - 20, a = q * Math.PI * 2; glow(g, '255,190,80', 360, y, 340, 0.35);
    g.lineCap = 'round'; g.lineWidth = 26; g.strokeStyle = '#0d1434'; g.beginPath(); g.arc(360, y, 170, 0, 7); g.stroke();
    g.lineWidth = 16; g.strokeStyle = '#2a3a70'; g.beginPath(); g.arc(360, y, 170, 0, 7); g.stroke();
    if (q) { g.strokeStyle = GOLD; g.beginPath(); g.arc(360, y, 170, -Math.PI / 2, -Math.PI / 2 + a); g.stroke(); const x = 360 + Math.sin(a) * 170, yy = y - Math.cos(a) * 170; glint(g, x, yy, 40, 1, this.app.time); }
    for (let i = 0; i < 10; i++) { const b = (i / 10) * Math.PI * 2; g.fillStyle = i / 10 <= q ? '#ffe9a8' : '#3b4c86'; g.beginPath(); g.arc(360 + Math.sin(b) * 132, y - Math.cos(b) * 132, 6, 0, 7); g.fill(); }
    text(g, String(10 - Math.floor(q * 10)), 360, y + 4, 170, { color: GOLD, stroke: 26 });
  }
}

// everything on the title is a layer with its own depth
export class Title extends Screen {
  constructor(app) {
    super(app);
    this.snow = new Snow(90);
    this.sky = new Fireworks(null, null); this.fx = new Sparks(); this.poke = 9;
    this.next = 0.6;
    setMuffle(18000);
    this.resize();
  }
  resize() {
    const { H } = this.app, started = wins() > 0;
    const go = (name, args) => () => { see(name); stopMenu(); this.app.go(name === 'hats' ? 'shop' : name, args); };
    // the big doors on one row, the small ones under them; whatever is not open yet does not exist
    const rows = started ? [
      [{ label: 'CALENDAR', fill: TEAL, side: '#2b7f78', on: go('years') }, isOpen('tour') && hasTour() && { label: '24 MIDNIGHTS', what: 'tour', fill: GOLD, on: go('tour') }],
      [isOpen('daily') && daily() && { label: 'DAILY', what: 'daily', dot: !save.daily[dayKey()], on: go('daily') }, isOpen('build') && { label: 'BUILD', what: 'build', on: go('build') }, isOpen('hats') && shopOpen() && { label: 'HATS', what: 'hats', on: go('hats') }, isOpen('lair') && { label: 'HIDEOUT', what: 'lair', on: go('lair') }],
    ].map((r) => r.filter(Boolean)).filter((r) => r.length) : [];
    const y = (this.my = H - 96 - [44, 104, 180][rows.length]);
    this.ui.set([
      { x: 360, y, w: 430, h: 112, label: started ? 'CONTINUE' : 'START', main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 58, on: () => this.start(started) },
      ...rows.flatMap((r, k) => { const w = Math.min(320, (664 - (r.length - 1) * 16) / r.length); return r.map((b, i) => ({ fill: CREAM, side: '#a9977a', ...b, x: 360 + (i - (r.length - 1) / 2) * (w + 16), y: y + 106 + k * 80, w, h: 58, size: 27, fresh: b.what && isNew(b.what) })); }),
      this.soundButton(),
    ]);
  }
  start(started) {
    play('treasure', { gain: 0.5 }); stopMenu();
    const go = () => this.app.go('play', { def: LEVELS[started ? nextLevel() : 0] });
    if (started) go(); else movie(this.app, 'intro', go);
  }
  // he likes to be tickled
  down(x, y) {
    super.down(x, y);
    if (this.held || Math.abs(x - 350) > 150 || Math.abs(y - (this.my - 340)) > 190) return;
    this.poke = 0; play('coin', { gain: 0.6, rate: 0.9 + Math.random() * 0.3 }); this.fx.burst(x, y, 16, { colors: ['#ffd166', '#fff3d6'] }); this.fx.ring(x, y, '#ffd166', 60);
  }
  update(dt) {
    super.update(dt);
    menuMusic(dt, 0, 2);
    this.next -= dt; this.poke += dt; this.fx.update(dt);
    if (this.t > 0.5 && !this.landed) { this.landed = true; this.app.shake = Math.max(this.app.shake, 0.35); for (let i = 0; i < 26; i++) this.fx.puff(110 + i * 20, 300 + (this.app.H - 1280) / 4 + Math.random() * 60, 2.2); }
    if (this.next < 0) { this.sky.launch(60 + Math.random() * 600, this.app.H * 0.66, 90 + Math.random() * 330); this.next = 0.7 + Math.random() * 1.3; }
    this.sky.update(dt);
  }
  draw(g) {
    const { H } = this.app, t = this.app.time, mx = pointer.x < 0 ? 0 : (pointer.x - 360) / 360, sway = Math.sin(t * 0.21) * 10 - mx * 8;
    // the camera drifts: far things move less than near ones
    g.save(); g.translate(360 + sway, H / 2 + Math.sin(t * 0.17) * 6); g.scale(1.05, 1.05); g.translate(-360, -H / 2);
    drawCity(g, 720, H);
    g.restore();
    this.sky.draw(g, 720, H);
    const e = 1 - (1 - Math.min(1, this.t / 0.5)) ** 3;
    const hy = this.my - 110;
    if (!hero(g, 360 + sway * 1.9, hy - 222 + (1 - e) * 260, 520, t, this.poke)) stamp(g, 'raccoon', 360, hy + Math.sin(t * 1.8) * 5, 290);
    bloom(g, 0.4);
    vignette(g, -20, -20, 760, H + 40, 0.34);
    // the name falls from above, lands and shakes the snow off
    const f = Math.min(1, Math.max(0, this.t - 0.08) / 0.42), land = Math.max(0, this.t - 0.5), ly = 230 + (H - 1280) / 4 - (1 - f * f) * 560, squash = land > 0 && land < 0.9 ? Math.sin(land * 15) * Math.exp(-land * 5) * 0.09 : 0;
    if (sprite('logo')) {
      const o = { rot: Math.sin(t * 0.9) * 0.012 };
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, '255,170,80', 360, ly, 400, 0.2 + Math.sin(t * 1.4) * 0.05, 230); g.restore();
      g.save(); g.translate(360, ly + 120); g.scale(1 + squash, 1 - squash); g.translate(-360, -ly - 120);
      fit(g, 'logo', 360, ly, 640, 400, o); shine(g, 'logo', 360, ly, 640, 400, (this.t * 0.75 - 1) % 4.2, o);
      for (let i = 0; i < 6; i++) { const p = Math.floor(t * 0.45 + i * 0.37), q = (t * 0.45 + i * 0.37) % 1, r = (n) => { const v = Math.sin((p + i * 13) * n) * 43758.5; return v - Math.floor(v); }; glint(g, 130 + r(12.9) * 460, ly - 130 + r(78.2) * 260, 26, Math.sin(q * Math.PI) * 2.6 - 1.6, t * 0.5); }
      g.restore();
    } else {
      text(g, 'HAPPY NEW', 360, ly - 76, 92, { stroke: 24, color: GOLD });
      text(g, 'HEIST', 360, ly + 46, 176, { stroke: 32, color: CORAL });
    }
    this.snow.draw(g, 720, H, t); this.fx.draw(g);
    const y = this.my - 142, late = save.finished && !save.returned;
    const band = g.createLinearGradient(0, 0, 720, 0); band.addColorStop(0, 'rgba(9,14,40,0)'); band.addColorStop(0.2, 'rgba(9,14,40,.86)'); band.addColorStop(0.8, 'rgba(9,14,40,.86)'); band.addColorStop(1, 'rgba(9,14,40,0)');
    g.fillStyle = band; g.fillRect(0, y - 8, 720, 76);
    const thin = g.createLinearGradient(60, 0, 660, 0); thin.addColorStop(0, 'rgba(255,201,77,0)'); thin.addColorStop(0.5, 'rgba(255,201,77,.9)'); thin.addColorStop(1, 'rgba(255,201,77,0)'); g.fillStyle = thin; g.fillRect(60, y - 9, 600, 2); g.fillRect(60, y + 67, 600, 2);
    text(g, late ? 'Midnight never came. December goes on,' : 'Every New Year\u2019s Eve, for exactly ten', 360, y + 16, 25, { font: BODY, weight: 600 });
    text(g, late ? 'and so do the ten seconds.' : 'seconds, nobody is watching.', 360, y + 45, 25, { font: BODY, weight: 600 });
    this.ui.draw(g, t);
    for (const b of this.ui.list) if (b.fresh) { g.save(); g.translate(b.x + b.w / 2 - 34, b.y - 32); g.rotate(0.12); const k = 1 + Math.sin(t * 6) * 0.05; g.scale(k, k); g.fillStyle = INK; g.beginPath(); g.roundRect(-40, -18, 80, 36, 12); g.fill(); g.fillStyle = CORAL; g.beginPath(); g.roundRect(-36, -14, 72, 28, 9); g.fill(); text(g, 'NEW!', 0, 1, 21); g.restore(); } else if (b.dot) { g.fillStyle = CORAL; g.beginPath(); g.arc(b.x + b.w / 2 - 6, b.y - 28, 12 + Math.sin(t * 5) * 1.5, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); }
  }
}

// a small round medal: live = one take, fast = beat the clock
function medal(g, kind, x, y, r) {
  if (sprite(`dev.medal_${kind}`)) return fit(g, `dev.medal_${kind}`, x, y, r * 2.4, r * 2.4);
  g.fillStyle = INK; g.beginPath(); g.arc(x, y, r + 3, 0, 7); g.fill();
  g.fillStyle = kind === 'live' ? CORAL : GOLD; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = g.strokeStyle = kind === 'live' ? CREAM : INK; g.lineWidth = r * 0.2; g.lineCap = 'round';
  g.beginPath();
  if (kind === 'live') { for (const [a, b] of [[0.2, -0.75], [-0.45, 0.12], [-0.05, 0.12], [-0.2, 0.75], [0.45, -0.12], [0.05, -0.12]]) g.lineTo(x + a * r, y + b * r); g.fill(); } else { g.moveTo(x, y - r * 0.6); g.lineTo(x, y); g.lineTo(x + r * 0.42, y + r * 0.2); g.stroke(); }
}

export class Years extends Screen {
  constructor(app, { chapter } = {}) {
    super(app);
    this.snow = new Snow(60);
    this.chapter = chapter ?? chapterOf(nextLevel());
    this.resize();
  }
  resize() {
    const { H } = this.app, { from, to } = CHAPTERS[this.chapter], two = to - from > 12, more = (H - 1280) / 3;
    const topY = (two ? 240 : 262) + more, pitch = two ? 208 : 232, k = two ? 0.9 : 1;
    this.cells = LEVELS.slice(from, from + 12).map((l, i) => ({ l, i, k, x: 130 + (i % 3) * 230, y: topY + Math.floor(i / 3) * pitch, open: unlocked(l.i) }));
    if (two) this.cells.push({ l: LEVELS[to - 1], i: 12, wide: true, k: 1, x: 360, y: topY + 4 * pitch - 4, open: unlocked(to - 1) });
    // a chapter that is still a secret has no name yet; the third one is not even hinted at before the second
    const names = ['2015\u20132026', 'DEC 32\u201343', 'THE WORLD'].slice(0, chapterOpen(1) ? 3 : 2), w = names.length > 2 ? 214 : 316;
    const tab = (label, n) => ({ x: 360 + (n - (names.length - 1) / 2) * (w + 16), y: H - 62, w, h: 68, label: chapterOpen(n) ? label : '???', size: 26, fill: this.chapter === n ? GOLD : '#8fa0bd', side: this.chapter === n ? '#b9762b' : '#5d6f92', on: () => (chapterOpen(n) ? this.turn(n) : play('hide', { gain: 0.6 })) });
    this.ui.set([
      { x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.app.go('title') },
      this.soundButton(),
      ...names.map(tab),
    ]);
  }
  turn(n) { if (n === this.chapter) return; this.chapter = n; this.t = 0; play('paper', { gain: 0.5 }); this.resize(); }
  down(x, y) {
    super.down(x, y);
    if (this.held) return;
    const c = this.cells.find((q) => Math.abs(x - q.x) < (q.wide ? 325 : 100) && Math.abs(y - q.y) < (q.wide ? 74 : 105 * q.k));
    if (!c) return;
    if (!c.open) { play('hide', { gain: 0.6 }); this.nope = c.i; this.nopeT = 0.35; return; }
    play('treasure', { gain: 0.4 }); stopMenu();
    this.app.go('play', { def: c.l });
  }
  key(code, on) { if (on && code === 'Escape') this.app.go('title'); const to = this.chapter + (code === 'ArrowRight' ? 1 : code === 'ArrowLeft' ? -1 : 0); if (on && CHAPTERS[to] && chapterOpen(to)) this.turn(to); }
  update(dt) { super.update(dt); this.nopeT = Math.max(0, (this.nopeT || 0) - dt); menuMusic(dt, [0, 2, 7][this.chapter], 2); }
  draw(g) {
    const { H } = this.app, t = this.app.time, now = LEVELS[nextLevel()];
    drawHideout(g, 720, H, 0.62);
    if (!sprite('calendar-bg')) this.snow.draw(g, 720, H, t);
    board(g, ['ONE JOB A YEAR', 'DECEMBER GOES ON', 'STILL 23:59:50'][this.chapter], t, 42, 430, 46);
    text(g, `${allStars()}/${STARS}`, 262, 122, 30, { align: 'right', stroke: 7 }); fit(g, 'ui.star', 286, 120, 32, 32);
    text(g, `Haul ${money(total())}`, 330, 122, 30, { align: 'left', stroke: 7 });
    for (const c of this.cells) {
      const e = (1 - (1 - Math.min(1, Math.max(0, this.t * 3.4 - c.i * 0.12))) ** 3) * c.k, wob = this.nope === c.i && this.nopeT ? Math.sin(this.nopeT * 60) * 6 : 0;
      const mask = save.loot[c.l.id] || 0, cur = c.l === now && c.open && !mask;
      g.save(); g.translate(c.x + wob, c.y); if (cur) glow(g, '255,205,100', 0, 0, c.wide ? 400 : 175, 0.75 + Math.sin(t * 4) * 0.2, c.wide ? 130 : 175);
      const turn = Math.min(1, e / c.k); g.scale(Math.sin(turn * Math.PI / 2) * c.k * (cur ? 1 + Math.sin(t * 4) * 0.02 : 1), c.k * (0.8 + 0.2 * turn));
      if (c.wide) this.wide(g, c, mask, cur); else this.page(g, c, mask, cur);
      g.restore();
    }
    this.ui.draw(g, t);
  }
  page(g, c, mask, cur) {
    const full = stars(mask) > 2, t = this.app.time;
    panel(g, -98, -104, 196, 204, 20, c.open ? (full ? '#fff0c4' : CREAM) : '#8fa0bd', cur ? GOLD : full ? '#c98a2c' : INK, cur ? 9 : 6);
    ribbon(g, -94, -100, 188, 42, 17, c.open ? CORAL : '#5d6f92', c.open ? '#e0a13a' : '#4a5a7c');
    const day = !c.l.year;
    text(g, day ? c.l.date[1] : c.l.date[0], 0, -78, 23);
    g.fillStyle = INK; for (const x of [-52, 52]) { g.beginPath(); g.roundRect(x - 5, -114, 10, 24, 5); g.fill(); }
    text(g, day ? c.l.date[0] : c.l.date[1], 0, -28, day ? 42 : 48, { max: 172, color: c.open ? INK : '#4a5a7c' });
    if (!c.open) return fit(g, 'ui.lock', 0, 42, 66, 66);
    if (mask & 4) { glow(g, '255,190,80', 0, 27, 58, 0.55); fit(g, `loot.${c.l.id}`, 0, 27, 66, 62); }
    else text(g, '?', 0, 28, 58, { color: '#c9a877' });
    for (let i = 0; i < 3; i++) fit(g, i < stars(mask) ? 'ui.star' : 'ui.star_empty', -42 + i * 42, 76, 34, 34);
    if (save.live[c.l.id]) medal(g, 'live', -72, 22, 13);
    if (save.fast[c.l.id]) medal(g, 'fast', 72, 22, 13);
    // everything was stolen here: the page shines
    if (full) sheen(g, -96, -102, 192, 200, 18, (t * 0.55 - c.i * 0.09) % 2.6, 0.6);
  }
  wide(g, c, mask, cur) {
    panel(g, -326, -66, 652, 132, 24, c.open ? CREAM : '#8fa0bd', cur ? GOLD : INK, cur ? 9 : 6);
    if (!c.open) { fit(g, 'ui.lock', -262, 0, 72, 72); text(g, c.l.deliver ? 'JAN 1, 2027' : 'GREENWICH', 30, -16, 50, { color: '#4a5a7c' }); text(g, c.l.deliver ? 'Finish every December day first' : 'Rob the whole world first', 30, 30, 25, { font: BODY, weight: 600, color: '#4a5a7c' }); return; }
    fit(g, c.l.deliver ? 'loot.2026' : 'loot.last', -262, 0, 100, 100, { rot: Math.sin(this.app.time * 1.6) * 0.06 });
    text(g, c.l.deliver ? 'JAN 1, 2027' : 'GREENWICH', 10, -18, 54, { color: CORAL, stroke: 10 });
    text(g, c.l.deliver ? (mask ? 'Midnight is back where it belongs' : 'One last job: put it back') : mask ? 'Nobody noticed. Nobody was watching.' : 'Where all the time is kept', 6, 30, 27, { font: BODY, weight: 600, color: INK, max: 372 });
    for (let i = 0; i < 3; i++) fit(g, i < stars(mask) ? 'ui.star' : 'ui.star_empty', 238 + (i % 2) * 44, i === 2 ? 26 : -18, 38, 38);
  }
}

export class Paper extends Screen {
  // a: { def, live, mask, steps, photo, hist, lines, close, movie, news }
  constructor(app, a) {
    super(app);
    Object.assign(this, a);
    const d = this.def, again = !!a.news;
    if (!again) {
      this.news = d.day ? recordDaily(d.day, a) : record(d, { ...a, whews: a.close });
      this.style = styleOf(this.hist); check({ d, st: this.style, close: a.close, live: a.live });
      this.news.sent = submit(d.id, a.live, a.lines, d.duo).then((r) => { this.news.rank = r; });
    }
    this.cash = d.day ? 0 : cashFor(d, a.mask);
    this.fx = new Sparks(); this.hits = again ? 3 : 0;
    if (again) this.t = 3;
    this.story = rumour(this.style || styleOf(this.hist), { live: a.live, close: a.close, day: d.day });
    play('paper');
    this.resize();
  }
  resize() {
    const { H } = this.app, y = H - 88, d = this.def, next = LEVELS[d.i + 1];
    const label = d.day ? 'RESULT' : d.id === '2026' ? 'THE END?' : d.id === 'd43' || d.id === 'l4' ? 'LAST JOB' : d.deliver ? 'MIDNIGHT!' : next ? 'NEXT' : 'THE END?';
    const film = this.movie ? { icon: 'ui.play', sub: 'SAVE', pulse: true, fill: GOLD, on: () => keep(this.movie, `happy-new-heist-${d.id}`) } : { icon: 'ui.play', sub: 'CLIP', fill: GOLD, on: () => this.film() };
    const small = [
      { icon: 'ui.home', sub: 'HOME', fill: CREAM, side: '#a9977a', on: () => { if (d.day) { stopMenu(); this.app.go('daily'); } else this.app.go('years', { chapter: chapterOf(d.i) }); } },
      { icon: 'ui.rewind', sub: 'AGAIN', fill: TEAL, side: '#2b7f78', on: () => this.play(d, this.live) },
      ...(d.duo ? [] : [{ icon: 'ui.watch', sub: 'LIVE', fill: CORAL, side: '#a93d35', color: CREAM, pulse: !d.day && !save.live[d.id] && stars(this.mask) === 3, on: () => this.play(d, true) }]),
      ...(canFilm() && this.hist ? [film] : []),
    ].map((b, i) => ({ ...b, x: 66 + i * 104, y, w: 90, h: 92 }));
    const from = 66 + small.length * 104 - 40;
    // an advertisement in the paper: send this very mission to a friend, with your ghost in it
    const ad = d.i !== undefined && !d.duo && this.hist ? [{ x: 342, y: H * 0.5 - 128 + Math.min(905, H - 392) * 0.385, w: 330, h: 62, label: this.said || 'DARE A FRIEND', size: 28, fill: CREAM, side: '#a9977a', on: () => this.dare() }] : [];
    this.ui.set([...ad, ...small, { x: (from + 696) / 2, y, w: 696 - from, h: 92, label, main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 42, on: () => this.onward() }]);
  }
  async dare() {
    const d = this.def, code = encode({ level: d.i, author: author(), ghost: ghostOf(this.hist) });
    this.said = await tell(`${d.headline}! I stole ${d.loot.replace(/^(The|A) /, 'the ').replace(/^(?!the |His )/, 'the ')} in ${(this.steps / 60).toFixed(1)} seconds. Can you beat me? ${HOME}#${code}`);
    this.resize(); setTimeout(() => { this.said = ''; if (this.app.screen === this) this.resize(); }, 1800);
  }
  play(def, live) { stopMenu(); this.app.go('play', { def, live }); }
  film() { stopMenu(); this.app.go('replay', { def: this.def, live: this.live, hist: this.hist, lines: this.lines, rec: true, news: this.news }); }
  onward() {
    const d = this.def, { app } = this;
    if (d.day) { stopMenu(); return app.go('daily', { just: true }); }
    if (d.id === '2026') { stopMenu(); return movie(app, 'stolen', () => app.go('ending')); }
    if (d.deliver) { stopMenu(); return movie(app, 'returned', () => app.go('finale')); }
    if (d.id === 'last') { stopMenu(); return app.go('epilogue'); }
    const next = LEVELS[d.i + 1];
    if (unlocked(next.i)) this.play(next); else app.go('years', { chapter: chapterOf(d.i) });
  }
  down(x, y) { if (this.t < 1.1) return; super.down(x, y); }
  update(dt) {
    super.update(dt); this.fx.update(dt);
    menuMusic(dt, this.def.world, stars(this.mask));
    const due = [1.15, 1.5, 1.85];
    while (this.hits < 3 && this.t > due[this.hits]) {
      if (this.hits < stars(this.mask)) { play('stamp'); play('star', { gain: 0.6, rate: 1 + this.hits * 0.19 }); this.app.shake = 0.4; this.fx.burst(240 + this.hits * 120, this.app.H - 222, 22, { colors: ['#ffd166', '#fff3d6'] }); }
      this.hits++;
    }
    if ((this.news.live || this.news.fast) && !this.rang && this.t > 2.3 && this.t < 4) { this.rang = true; play('medal', { gain: 0.8 }); this.fx.burst(640, this.app.H - 226, 30); }
  }
  draw(g) {
    const { H } = this.app, d = this.def, t = this.app.time, { news } = this;
    drawCity(g, 720, H, 0.55);
    { const k = Math.min(1, this.t / 0.75); rays(g, 360, H * 0.5 - 128, 760, t, 0.3 * k); glow(g, '255,190,90', 360, H * 0.5 - 128, 520, 0.4 * k); }
    // photographers have found out
    for (let i = 0; i < 3; i++) { const p = Math.floor(t * 0.8 + i * 0.41), q = (t * 0.8 + i * 0.41) % 1, r = (n) => { const v = Math.sin((p * 3 + i) * n) * 43758.5; return v - Math.floor(v); }; if (q < 0.16) { const x = r(12.9) > 0.5 ? 20 + r(4.1) * 40 : 660 + r(4.1) * 40, y = 120 + r(78.2) * (H - 560); glow(g, '225,236,255', x, y, 170, 1 - q / 0.16); glint(g, x, y, 60, 1 - q / 0.16); } }
    const q = Math.min(1, this.t / 0.75), e = 1 - (1 - q) ** 3;
    g.save();
    g.translate(360, H * 0.5 - 128); g.rotate((1 - e) * -9 - 0.018); g.scale(0.05 + e * 0.95, 0.05 + e * 0.95);
    // the page is painted; the numbers below are where its empty areas are, as parts of its height
    const art = sprite('newspaper'), h = Math.min(905, H - 392), w = h * 0.708, u = h / 1605;
    const ink = '#2a1d14', at = (y) => -h / 2 + (y - 203) * u, half = 465 * u;
    g.fillStyle = 'rgba(5,7,22,.45)'; g.beginPath(); g.roundRect(-w / 2 + 10, -h / 2 + 18, w, h, 12); g.fill();
    if (art) g.drawImage(art.img, -w / 2, -h / 2, w, h);
    else { g.fillStyle = '#f3e6c8'; g.fillRect(-w / 2, -h / 2, w, h); }
    g.translate(-10 * u, 0); // the sheet behind sticks out on the right
    const small = { font: PRESS, weight: 'italic 700', color: ink };
    const date = d.day ? `${d.weekday}, ${d.date[0]}, ${d.date[1]}` : d.year ? `January 1, ${d.year + (d.year < 2026 ? 1 : 0)}` : d.deliver || d.place ? 'January 1, 2027' : `December ${+d.id.slice(1) + 1}, 2026`;
    text(g, date, -half, at(262), 19, { ...small, align: 'left' });
    text(g, d.day ? 'Special edition' : d.deliver ? 'Free today' : d.id === 'last' ? 'Price: ten seconds' : d.place ? 'World edition' : d.year < 2026 ? 'Price: one donut' : 'Price: still last year\u2019s', half, at(262), 19, { ...small, align: 'right' });
    text(g, 'The Midnight Times', 0, at(386), 62, { font: MAST, color: ink, weight: 700, max: half * 2 - 10 });
    const one = wrap(g, d.headline, half * 2, 62, PRESS, 900).length === 1, size = one ? 78 : 50;
    const lines = one ? [d.headline] : wrap(g, d.headline, half * 2, size, PRESS, 900);
    lines.forEach((l, i) => text(g, l, 0, at(one ? 566 : 530 + i * 88), size, { font: PRESS, weight: 900, color: ink, max: half * 2 }));
    text(g, d.sub, 0, at(one ? 676 : 698), 23, { ...small, max: half * 2 });
    if (this.photo) g.drawImage(this.photo, -half + 6, at(764), half * 2 - 12, 509 * u);
    text(g, d.deliver ? 'The ball, seconds after it came home. Photo: security camera' : this.story ? `${this.story}. Photo: security camera`.replace('\u201d.', '\u201d') : `${d.loot.replace(/^(The|A) /, 'The ').replace(/^(?!The |His )/, 'The ')}, seconds before it left. Photo: security camera`, 0, at(1321), 15.5, { ...small, max: half * 2 });
    g.restore();

    if (this.t > 1) {
      const y = H - 222;
      for (let i = 0; i < 3; i++) {
        const got = i < stars(this.mask), k = Math.max(0, Math.min(1, (this.t - 1.15 - i * 0.35) / 0.16)), x = 240 + i * 120;
        fit(g, 'ui.star_empty', x, y, 92, 92, { alpha: 0.9 });
        if (got && k > 0) {
          const s = 104, o = { scale: 2.2 - 1.2 * k, rot: (1 - k) * 0.6 + (k >= 1 ? Math.sin(t * 1.6 + i) * 0.05 : 0), alpha: k };
          g.save(); g.globalCompositeOperation = 'lighter'; glow(g, '255,200,90', x, y, 96, 0.55 * k); g.restore();
          fit(g, 'ui.star', x, y, s, s, o); shine(g, 'ui.star', x, y, s, s, (this.t * 0.7 - 1.2 - i * 0.16) % 2.4, { rot: o.rot });
          glint(g, x + 26, y - 30, 24, Math.sin(t * 1.9 + i * 1.3) * 3 - 1.9, t * 0.5);
        }
      }
      const c = Math.min(1, Math.max(0, (this.t - 1.2) / 0.9)), sum = this.cash + (news.bonus || 0);
      if (sum) text(g, `+${money(sum * c)}`, 40, y - 74, 40, { align: 'left', color: GOLD, stroke: 10 });
      text(g, `${((600 - this.steps) / 60).toFixed(1)}s to spare`, 680, y - 74, 32, { align: 'right', color: CREAM, stroke: 10 });
      if (this.t > 2.2) {
        const won = [news.live && ['live', 'ONE TAKE!'], news.fast && ['fast', 'SPEEDY!']].filter(Boolean);
        won.forEach(([m, label], i) => { const x = i ? 80 : 640; medal(g, m, x, y - 8, 30); text(g, label, x, y + 40, 21, { stroke: 7, color: GOLD }); });
        const note = stars(this.mask) < 3 ? 'Some loot was left behind'
          : this.close && news.bonus ? `${this.close} close call${this.close > 1 ? 's' : ''}! Danger money added`
            : par(d.id) && !save.fast[d.id] ? `All loot in ${(par(d.id) / 60).toFixed(1)}s earns a medal` : '';
        const rank = news.rank ? `${this.live ? 'Live rank' : 'World rank'} ${news.rank.rank} of ${news.rank.of}` : '';
        text(g, rank && note ? `${rank} \u00b7 ${note}` : rank || note, 360, y + 66, 24, { font: BODY, weight: 600, stroke: 6, max: 680 });
      }
      this.fx.draw(g);
      this.ui.draw(g, t);
    }
  }
}

// ------------------------------------------------------------------ the heist of the day

export class Daily extends Screen {
  constructor(app) { super(app); this.snow = new Snow(60); this.def = daily(); this.resize(); if (this.def) top(this.def.id).then((r) => { this.board = r; }); }
  resize() {
    const { H } = this.app, done = this.def && save.daily[this.def.day], y = H - 96;
    this.ui.set([
      { x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => { stopMenu(); this.app.go('title'); } },
      this.soundButton(),
      ...(this.def ? [{ x: done ? 200 : 360, y, w: done ? 310 : 430, h: 104, label: done ? 'AGAIN' : 'STEAL IT', main: true, pulse: !done, fill: CORAL, side: '#a93d35', color: CREAM, size: done ? 44 : 54, on: () => { stopMenu(); this.app.go('play', { def: this.def }); } }] : []),
      ...(done ? [{ x: 530, y, w: 310, h: 104, label: this.said || 'SHARE', size: 44, on: () => this.share() }] : []),
    ]);
  }
  async share() {
    const d = this.def, r = save.daily[d.day], days = streak();
    const line = `Happy New Heist, ${d.date[0]}\n${r.loot & 1 ? '\ud83e\ude99' : '\u2b1b'}${r.loot & 2 ? '\ud83c\udf81' : '\u2b1b'}${r.loot & 4 ? '\ud83d\udc8e' : '\u2b1b'} ${((600 - r.steps) / 60).toFixed(1)}s to spare${this.board?.rank ? `, rank ${this.board.rank}` : ''}${days > 1 ? `\n\ud83d\udd25 ${days} days in a row` : ''}`;
    this.said = await tell(line);
    this.resize();
  }
  key(code, on) { super.key(code, on); if (on && code === 'Escape') { stopMenu(); this.app.go('title'); } }
  // after your own heist you may see how the others did it
  down(x, y) {
    super.down(x, y);
    const rows = this.board?.rows || [], i = Math.floor((y - this.rowsY + 22) / 44);
    if (this.held || !this.rowsY || i < 0 || i >= Math.min(7, rows.length) || x < 82 || x > 638) return;
    if (!save.daily[this.def.day]) { play('hide', { gain: 0.6 }); this.nope = 1.8; return; }
    this.spy(rows[i]);
  }
  async spy({ player }) {
    if (this.asking) return;
    this.asking = player; play('click');
    const got = await watch(this.def.id, player);
    this.asking = null;
    if (!got?.line || this.app.screen !== this) return;
    const L = compile(this.def), lines = unpackLines(got.line, L.start), hist = simulate(L, lines[0].slice(1));
    if (hist[hist.length - 1].status !== 'escaped') return;
    stopMenu(); this.app.go('replay', { def: this.def, hist, lines, guest: nameOf(player) });
  }
  update(dt) { super.update(dt); this.nope = Math.max(0, (this.nope || 0) - dt); menuMusic(dt, this.def ? this.def.world : 0, 3); }
  draw(g) {
    const { H } = this.app, t = this.app.time, d = this.def, dy = (H - 1280) / 3;
    drawHideout(g, 720, H, 0.6);
    if (!sprite('calendar-bg')) this.snow.draw(g, 720, H, t);
    board(g, 'HEIST OF THE DAY', t);
    if (!d) { text(g, 'Come back when you are online', 360, H / 2, 32, { font: BODY, weight: 600 }); this.ui.draw(g, t); return; }
    const e = 1 - (1 - Math.min(1, this.t / 0.4)) ** 3, res = save.daily[d.day];
    rays(g, 360, 330 + dy, 620, t, 0.3 * e);
    g.save(); g.translate(360, 330 + dy); g.scale(e, e);
    panel(g, -270, -200, 540, 400, 30);
    ribbon(g, -266, -196, 532, 78, 26);
    text(g, d.weekday.toUpperCase(), 0, -154, 44, { stroke: 10 });
    g.fillStyle = INK; for (const x of [-170, 170]) { g.beginPath(); g.roundRect(x - 8, -216, 16, 40, 8); g.fill(); }
    text(g, d.date[0], -112, -46, 76, { color: INK, max: 250 });
    text(g, WORLDS[d.world].name, -112, 14, 28, { font: BODY, weight: 600, color: '#5b4636' });
    for (let i = 0; i < 5; i++) { g.globalAlpha = i < d.hard ? 1 : 0.2; fit(g, 'ui.lock', -196 + i * 42, 66, 38, 38); } g.globalAlpha = 1;
    const gl = g.createRadialGradient(134, 6, 10, 134, 6, 130);
    gl.addColorStop(0, 'rgba(255,190,60,.7)'); gl.addColorStop(1, 'rgba(255,190,60,0)');
    g.fillStyle = gl; g.fillRect(4, -118, 260, 250);
    { const py = 2 + Math.sin(t * 2.4) * 5, o = { rot: Math.sin(t * 1.7) * 0.05 }; fit(g, d.prize, 134, py, 170, 170, o); shine(g, d.prize, 134, py, 170, 170, (t * 0.6) % 2.4, o); for (let i = 0; i < 3; i++) glint(g, 134 + Math.cos(i * 2.1 + 1) * 74, py + Math.sin(i * 2.1 + 1) * 58, 20, Math.sin(t * 1.7 + i * 2) * 3 - 1.9, t * 0.4); }
    text(g, d.loot, 134, 106, 28, { color: INK, max: 240 });
    if (res) { for (let i = 0; i < 3; i++) fit(g, i < stars(res.loot) ? 'ui.star' : 'ui.star_empty', -196 + i * 58, 144, 52, 52); text(g, `${((600 - res.steps) / 60).toFixed(1)}s left`, 104, 152, 34, { color: CORAL }); }
    else text(g, d.tip, 0, 156, 25, { font: BODY, weight: 600, color: '#5b4636', max: 490 });
    g.restore();
    const days = streak(), y = 590 + dy;
    text(g, days ? `${days} day${days > 1 ? 's' : ''} in a row` : 'Start a streak today', 360, y, 38, { color: days ? GOLD : CREAM, stroke: 10 });
    if (days) for (const x of [-1, 1]) flame(g, 360 + x * (150 + String(days).length * 14), y - 2, 26, t);
    if (online) this.ranks(g, 640 + dy, t); else this.week(g, 790 + dy, t);
    text(g, `Next one in ${untilTomorrow()}`, 360, H - 186, 28, { color: '#a9c3e6', stroke: 7 });
    this.ui.draw(g, t);
  }
  // without the ranking: this week at a glance
  week(g, y, t) {
    text(g, 'Everyone in the world gets the same map today', 360, y - 124, 27, { font: BODY, weight: 600, stroke: 6 });
    const [yy, m, d] = this.def.day.split('-').map(Number), now = new Date(yy, m - 1, d), mon = d - ((now.getDay() + 6) % 7);
    for (let i = 0; i < 7; i++) {
      const at = new Date(yy, m - 1, mon + i), key = dayKey(at), got = save.daily[key], today = key === this.def.day, later = at > now, x = 72 + i * 96;
      g.save(); g.translate(x, y + (today ? Math.sin(t * 3) * 3 : 0)); g.scale(today ? 1.1 : 1, today ? 1.1 : 1);
      panel(g, -41, -60, 82, 120, 14, got ? CREAM : today ? '#ffe3a3' : '#8fa0bd', today ? GOLD : INK, today ? 7 : 5);
      text(g, 'SMTWTFS'[at.getDay()], 0, -34, 26, { color: got || today ? CORAL : '#4a5a7c' });
      text(g, String(at.getDate()), 0, 0, 34, { color: got || today ? INK : '#4a5a7c' });
      if (later) fit(g, 'ui.lock', 0, 38, 30, 30); else for (let k = 0; k < 3; k++) fit(g, got && k < stars(got.loot) ? 'ui.star' : 'ui.star_empty', -22 + k * 22, 36, 21, 21);
      g.restore();
    }
  }
  ranks(g, y) {
    const b = this.board, rows = b?.rows || [];
    this.rowsY = y + 84;
    g.fillStyle = 'rgba(13,20,48,.84)'; g.beginPath(); g.roundRect(70, y, 580, 424, 26); g.fill();
    g.strokeStyle = GOLD; g.lineWidth = 3; g.stroke();
    text(g, this.nope > 0 ? 'STEAL IT YOURSELF FIRST' : save.daily[this.def.day] && rows.length ? 'TAP A THIEF TO WATCH' : 'BEST THIEVES TODAY', 360, y + 36, 28, { color: this.nope > 0 ? CORAL : GOLD });
    if (!rows.length) text(g, b === undefined ? 'Asking around...' : b ? 'Nobody yet. Be the first!' : 'No word from the others right now', 360, y + 210, 28, { font: BODY, weight: 600 });
    rows.slice(0, 7).forEach((r, i) => {
      const yy = y + 84 + i * 44, mine = r.player === save.player;
      if (mine) { g.fillStyle = 'rgba(255,201,77,.18)'; g.fillRect(82, yy - 21, 556, 42); }
      if (!i && r.player !== this.asking && sprite('dev.trophy')) fit(g, 'dev.trophy', 112, yy - 1, 38, 38);
      else text(g, r.player === this.asking ? '...' : String(i + 1), 112, yy, 27, { color: i < 3 ? GOLD : '#a9c3e6' });
      text(g, nameOf(r.player), 142, yy, 26, { font: BODY, weight: 600, align: 'left', color: mine ? GOLD : CREAM, max: 270 });
      for (let k = 0; k < stars(r.loot); k++) fit(g, 'ui.star', 440 + k * 28, yy - 1, 26, 26);
      text(g, `${((600 - r.steps) / 60).toFixed(2)}s`, 632, yy, 26, { align: 'right' });
    });
    if (b?.rank) text(g, `You are ${myName()}, number ${b.rank} of ${b.of}`, 360, y + 398, 24, { font: BODY, weight: 600, color: GOLD, max: 540 });
  }
}
function flame(g, x, y, r, t) {
  if (sprite('dev.flame')) return fit(g, 'dev.flame', x, y, r * 2, r * 2, { rot: Math.sin(t * 7 + x) * 0.08 });
  for (const [k, c] of [[1, CORAL], [0.62, GOLD]]) { const h = r * k * (1.5 + Math.sin(t * 9 + x) * 0.12); g.fillStyle = c; g.beginPath(); g.moveTo(x, y - h); g.quadraticCurveTo(x + r * k, y, x + r * k * 0.7, y + r * 0.5); g.arc(x, y + r * 0.5, r * k * 0.7, 0, Math.PI); g.quadraticCurveTo(x - r * k, y, x, y - h); g.fill(); }
}
// ------------------------------------------------------------------ hats

export class Shop extends Screen {
  constructor(app) { super(app); this.fx = new Sparks(); this.resize(); }
  resize() {
    const topY = 480 + (this.app.H - 1280) / 3;
    this.cells = HATS.map((h, i) => ({ h, i, x: 130 + (i % 3) * 230, y: topY + Math.floor(i / 3) * 190 }));
    this.ui.set([{ x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.app.go('title') }, this.soundButton()]);
  }
  down(x, y) {
    super.down(x, y);
    if (this.held) return;
    const c = this.cells.find((q) => Math.abs(x - q.x) < 104 && Math.abs(y - q.y) < 88);
    if (!c) return;
    const own = save.hats.includes(c.i);
    if (!own && wallet() < c.h.price) { play('hide', { gain: 0.6 }); this.nope = c.i; this.nopeT = 0.35; return; }
    if (!own) { save.hats.push(c.i); save.spent += c.h.price; play('treasure', { gain: 0.6 }); this.fx.burst(c.x, c.y, 34); } else play('gift', { gain: 0.5 });
    save.hat = c.i; store(); this.glad = this.app.time;
  }
  key(code, on) { if (on && code === 'Escape') this.app.go('title'); }
  update(dt) { super.update(dt); this.fx.update(dt); this.nopeT = Math.max(0, (this.nopeT || 0) - dt); menuMusic(dt, 0, 3); }
  draw(g) {
    const { H } = this.app, t = this.app.time, mid = 290 + (H - 1280) / 4;
    drawHideout(g, 720, H, 0.6);
    board(g, 'HATS', t);
    text(g, 'TO SPEND', 580, mid - 34, 24, { color: GOLD, stroke: 7 });
    text(g, money(wallet()), 580, mid + 4, 38, { stroke: 10, max: 240 });
    const s = 230, bob = Math.abs(Math.sin(t * 3)) * 6, foot = mid + 92;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [x0, lean] of [[190, 1], [530, -1]]) { const x = 360 + Math.sin(t * 0.8 + lean) * 16, l = g.createLinearGradient(x0, mid - 260, x, foot); l.addColorStop(0, 'rgba(255,226,160,.34)'); l.addColorStop(1, 'rgba(255,214,130,.04)'); g.fillStyle = l; g.beginPath(); g.moveTo(x0 - 14, mid - 270); g.lineTo(x0 + 14, mid - 270); g.lineTo(x + 108, foot); g.lineTo(x - 108, foot); g.fill(); }
    glow(g, '255,200,110', 360, foot - 90, 210, 0.5); g.restore();
    for (const [dy, w, h, a, b] of [[16, 150, 32, '#7a4a22', '#4c2b12'], [2, 140, 29, '#f0b64c', '#b9762b'], [-3, 126, 24, '#d8504a', '#a93d35']]) { const q = g.createLinearGradient(360 - w, 0, 360 + w, 0); q.addColorStop(0, b); q.addColorStop(0.45, a); q.addColorStop(1, b); g.fillStyle = q; g.beginPath(); g.ellipse(360, foot + dy, w, h, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + t * 0.4; if (Math.sin(a) > -0.2) glow(g, '255,236,170', 360 + Math.cos(a) * 134, foot + 6 + Math.sin(a) * 28, 13, (i + Math.floor(t * 3)) % 2 ? 1 : 0.35); }
    const glad = t - (this.glad ?? -9) < 1.6; if (sprite('fx.2')) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5; g.drawImage(sprite('fx.2').img, 160, mid - 230, 400, 400); g.restore(); }
    raccoon(g, glad ? `dance_${Math.floor(t * 3.4) % 2 ? 'a' : 'b'}` : 'run_d0', 360, mid + 92 - (glad ? Math.abs(Math.sin(t * 3.4 * Math.PI)) * 16 : bob), s);
    for (const c of this.cells) {
      const own = save.hats.includes(c.i), on = save.hat === c.i, rich = own || wallet() >= c.h.price, wob = this.nope === c.i && this.nopeT ? Math.sin(this.nopeT * 60) * 6 : 0;
      g.save(); g.translate(c.x + wob, c.y);
      panel(g, -102, -84, 204, 168, 20, own ? CREAM : rich ? '#ffe3a3' : '#8fa0bd', on ? GOLD : INK, on ? 9 : 6);
      if (on) glow(g, '255,200,90', 0, -20, 92, 0.6);
      fit(g, hatSprite(c.i), 0, -20 - (on ? Math.abs(Math.sin(t * 3)) * 5 : 0), 130, 92, { alpha: rich ? 1 : 0.55, rot: on ? Math.sin(t * 2) * 0.06 : 0 });
      if (own) sheen(g, -100, -82, 200, 164, 18, (t * 0.5 - c.i * 0.13) % 3.2, 0.45);
      text(g, own ? c.h.name : money(c.h.price), 0, 54, own ? 22 : 28, { color: INK, max: 184 });
      g.restore();
    }
    this.fx.draw(g);
    this.ui.draw(g, t);
  }
}

// ------------------------------------------------------------------ films between the chapters

function movie(app, name, then) { if (hasMovie(name)) app.go('movie', { name, then }); else if (hasComic(name)) app.go('comic', { name, then }); else then(); }

export class Movie extends Screen {
  constructor(app, { name, then }) {
    super(app);
    this.then = then;
    const v = (this.v = document.createElement('video'));
    v.src = movieUrl(name); v.playsInline = true; v.muted = save.muted; v.volume = 0.8;
    v.onended = v.onerror = () => this.end();
    v.play().catch(() => { v.muted = true; v.play().catch(() => this.end()); });
  }
  end() { if (this.over) return; this.over = true; this.then(); }
  leave() { this.v.onended = this.v.onerror = null; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); }
  down(x, y) { if (this.t > 0.6 && x > 480 && y > this.app.H - 150) { play('click'); this.end(); } }
  key(code, on) { if (on && ['Space', 'Enter', 'Escape'].includes(code)) this.end(); }
  update(dt) { super.update(dt); if (this.t > 5 && !this.v.currentTime) this.end(); if (this.t > 16) this.end(); }
  draw(g) {
    const { H } = this.app, v = this.v;
    g.fillStyle = '#070a1c'; g.fillRect(0, 0, 720, H);
    if (v.readyState >= 2 && v.videoWidth) { const k = Math.max(720 / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k; g.drawImage(v, (720 - w) / 2, (H - h) / 2, w, h); }
    if (this.t > 0.6) text(g, 'SKIP \u25b8', 640, H - 60, 32, { color: GOLD, stroke: 9 });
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
    this.ui.set([
      { x: 360, y: this.app.H - 108, w: 470, h: 108, label: 'DECEMBER 32?', main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 48, on: () => { stopMenu(); this.app.go('play', { def: LEVELS[12] }); } },
    ]);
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
    this.snow.draw(g, 720, H, t); bloom(g, 0.35); vignette(g, -20, -20, 760, H + 40, 0.4);
    const a = (s) => Math.max(0, Math.min(1, (this.t - s) / 0.6));
    text(g, '2027 CANCELLED', 360, 110, 74, { color: GOLD, stroke: 20, max: 660, alpha: a(0.3) });
    g.save(); g.globalAlpha = a(1.3);
    paragraph(g, 'With the ball gone, midnight never came. Tomorrow is December 32. It is New Year\u2019s Eve again, and nobody is watching. Again.', 360, 186, 620, 30, { stroke: 8 });
    g.restore();
    text(g, `Total haul ${money(total())}`, 360, 336, 46, { color: CREAM, stroke: 12, alpha: a(2.2) });
    this.ui.draw(g, t);
  }
}

// the ball is back: midnight at last
export class Finale extends Screen {
  constructor(app) {
    super(app);
    save.returned = true; store();
    this.snow = new Snow(70); this.fx = new Sparks(); this.fx.confetti(720, 160);
    this.sky = new Fireworks(() => play('launch', { gain: 0.1 }), () => play('boom', { gain: 0.16 }));
    this.next = 0.3;
    play('cheer', { gain: 0.5 }); play('hny', { gain: 0.7 });
    this.resize();
  }
  resize() {
    const more = !save.loot.last;
    this.ui.set([
      { x: 360, y: this.app.H - 170, w: 500, h: 100, label: more ? 'WAIT, WHAT?' : 'CALENDAR', main: true, pulse: more, fill: CORAL, side: '#a93d35', color: CREAM, size: 46, on: () => { if (more) stopMenu(); this.app.go('years', { chapter: 2 }); } },
      { x: 360, y: this.app.H - 62, w: 300, h: 66, label: 'TITLE', size: 28, on: () => this.app.go('title') },
    ]);
  }
  update(dt) {
    super.update(dt); this.sky.update(dt); this.fx.update(dt); menuMusic(dt, 2, 3);
    this.next -= dt;
    if (this.next < 0) { this.sky.launch(60 + Math.random() * 600, this.app.H * 0.6, 120 + Math.random() * 330); this.next = 0.35 + Math.random() * 0.6; }
  }
  draw(g) {
    const { H } = this.app, t = this.app.time, art = sprite('ending-2');
    drawCity(g, 720, H, 0, art ? 'ending-2' : 'title-bg');
    this.sky.draw(g, 720, H);
    if (!art) { fit(g, 'loot.2026', 360, H * 0.46, 240, 240, { rot: Math.sin(t) * 0.04 }); raccoon(g, 'cheer', 300, H * 0.76, 260); stamp(g, 'ferret.cheer', 500, H * 0.76, 190); }
    if (!art) crowd(g, 720, H, t, Math.min(0.55, this.t * 0.6), 0.8);
    this.snow.draw(g, 720, H, t); this.fx.draw(g); bloom(g, 0.4); vignette(g, -20, -20, 760, H + 40, 0.35);
    const a = (s) => Math.max(0, Math.min(1, (this.t - s) / 0.6));
    text(g, 'HAPPY NEW YEAR', 360, 78, 80, { color: GOLD, stroke: 22, max: 670, alpha: a(0.2) });
    text(g, '2027', 360, 166, 104, { color: CORAL, stroke: 26, alpha: a(0.9) });
    g.save(); g.globalAlpha = a(1.6);
    paragraph(g, 'The best thing he ever stole was a year. The best thing he ever did was give it back.', 360, 240, 600, 28, { stroke: 8 });
    g.restore();
    text(g, `${allStars()}/${STARS} stars \u00b7 ${money(total())}`, 360, 322, 32, { color: CREAM, stroke: 10, alpha: a(2.3) });
    if (!save.loot.last) pill(g, 'But in Lapland, Rio and London it is still 23:59:50...', 360, this.app.H - 262, 26, { alpha: a(3.2) });
    this.ui.draw(g, t);
  }
}

// the very last ten seconds of the year are gone, and nobody will ever know
export class Epilogue extends Screen {
  constructor(app) { super(app); this.snow = new Snow(70); this.sky = new Fireworks(null, () => play('boom', { gain: 0.12 })); this.next = 0.5; play('treasure'); this.resize(); }
  resize() {
    const all = allStars() >= STARS, { H } = this.app;
    this.ui.set([
      { x: 360, y: H - 170, w: 500, h: 100, label: all ? 'TITLE' : `FIND ALL ${STARS} STARS`, main: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 40, on: () => this.app.go(all ? 'title' : 'years', { chapter: 0 }) },
      ...(hasTour() ? [{ x: 360, y: H - 62, w: 340, h: 66, label: '24 MIDNIGHTS', size: 28, on: () => { stopMenu(); this.app.go('tour'); } }] : []),
    ]);
  }
  update(dt) { super.update(dt); this.sky.update(dt); menuMusic(dt, 8, 3); this.next -= dt; if (this.next < 0) { this.sky.launch(60 + Math.random() * 600, this.app.H * 0.5, 100 + Math.random() * 260); this.next = 1 + Math.random(); } }
  draw(g) {
    const { H } = this.app, t = this.app.time, art = sprite('ending-3');
    drawCity(g, 720, H, art ? 0 : 0.25, art ? 'ending-3' : 'title-bg');
    this.sky.draw(g, 720, H);
    if (!art) { fit(g, 'loot.last', 360, H * 0.53, 250, 250, { rot: Math.sin(t * 1.2) * 0.06 }); raccoon(g, 'cheer', 250, H * 0.8, 270); stamp(g, 'ferret.cheer', 480, H * 0.8, 200); }
    this.snow.draw(g, 720, H, t); bloom(g, 0.35); vignette(g, -20, -20, 760, H + 40, 0.4);
    const a = (s) => Math.max(0, Math.min(1, (this.t - s) / 0.6)), left = Math.max(0, 10 - this.t * 1.4);
    text(g, 'TEN SECONDS MISSING', 360, 84, 62, { color: GOLD, stroke: 17, max: 670, alpha: a(0.2) });
    text(g, `23:59:${left > 0 ? (60 - left).toFixed(1).padStart(4, '0') : '50.0'}`, 360, 160, 50, { color: CORAL, stroke: 13, alpha: a(0.7) });
    g.save(); g.globalAlpha = a(1.4);
    paragraph(g, 'The last ten seconds of 2026 were never found. If you feel that this year ended a little too soon, now you know who has them.', 360, 230, 620, 29, { stroke: 8 });
    g.restore();
    text(g, `${allStars()}/${STARS} stars \u00b7 ${money(total())}`, 360, 356, 32, { color: CREAM, stroke: 10, alpha: a(2.3) });
    this.ui.draw(g, t);
  }
}
