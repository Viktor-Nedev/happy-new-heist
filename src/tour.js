// 24 MIDNIGHTS: around the world in one night, always ten seconds ahead of the fireworks.
import { CITIES } from './cities.js';
import { CARDS, LIVES, cardOf, count, modsOf, tapeOf, newRun, cityDef, cashOf, won, take, hurt } from './cards.js';
import { EW, EH, spot, drawEarth } from './render/earth.js';
import { Screen, menuMusic, stopMenu, tell } from './base.js';
import { Sparks, Fireworks } from './render/fx.js';
import { text, panel, paragraph, banner, INK, GOLD, CREAM, CORAL, TEAL, BODY } from './render/ui.js';
import { fit, stamp, sprite } from './assets.js';
import { play } from './audio/engine.js';
import { save, store, money } from './save.js';
import { raccoon } from './shop.js';
import { check } from './feats.js';
import { rays } from './render/sky.js';
import { bloom, vignette, glow, glint, sheen, shine } from './render/glow.js';

let pages = null;
export async function loadTour() {
  if (!pages) { try { pages = await (await fetch('./tour.json')).json(); } catch { /* no tour then */ } }
  return pages;
}
export const hasTour = () => !!pages;

// what the heist itself needs to know about the journey
export function cityOf(run) {
  return { run, mods: modsOf(run), tape: () => run.film ?? tapeOf(run), hurt() { hurt(run); run.film = null; close(run); store(); return run.lives; }, pause(film) { run.film = film; store(); } };
}
function close(run) {
  if (!run.over || run.done) return;
  run.done = true; run.record = run.i > (save.tourBest || 0);
  save.tourBest = Math.max(save.tourBest || 0, run.i);
  check();
}
// midnight stands on the edge of a time zone
// where midnight stands once `i` cities are done: on its meridian, but never west of the next city or east of the last one
const LINE = Array.from({ length: 25 }, (_, i) => (i === 0 ? EW : i === 24 ? -40 : Math.max(CITIES[i].x + 10, Math.min(1644 - 66 * i, CITIES[i - 1].x - 14))));
const lineAt = (i) => { const a = Math.max(0, Math.min(24, Math.floor(i))); return LINE[a] + (LINE[Math.min(24, a + 1)] - LINE[a]) * Math.max(0, Math.min(1, i - a)); };
const ease = (q) => q * q * (3 - 2 * q), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export class Tour extends Screen {
  constructor(app, { won: w } = {}) {
    super(app);
    this.fx = new Sparks(); this.sky = new Fireworks(() => play('launch', { gain: 0.1 }), () => play('boom', { gain: 0.14 })); this.next = 0.2;
    const run = save.tour;
    if (w && run) {
      save.bonus += cashOf(run.i, w.mask); save.sou[run.i] = (save.sou[run.i] || 0) + 1;
      won(run, w.mask); run.film = null; close(run); check({ st: w.st }); store();
    }
    this.phase = run?.over ? 'over' : run?.offer ? 'pick' : 'home';
    if (this.phase === 'over' && (run.record || run.i > 23)) { this.fx.confetti(720, 120); play('cheer', { gain: 0.4 }); }
    else if (this.phase === 'pick') play('hny', { gain: 0.4 });
    this.resize();
  }

  resize() {
    const { H } = this.app, run = save.tour, y = H - 96, going = run && !run.over && (run.i > 0 || run.film != null || run.lives < LIVES);
    const home = { x: 52, y: 60, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a', on: () => this.quit() };
    const big = (o) => ({ y, h: 104, main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 46, ...o });
    if (this.phase === 'home') this.ui.set([home, this.soundButton(),
      ...(going ? [big({ x: 254, w: 400, label: 'CONTINUE', on: () => this.leaveFor() }), { x: 584, y, w: 210, h: 104, label: 'NEW TOUR', size: 30, fill: CREAM, side: '#a9977a', on: () => this.begin() }] : [big({ x: 360, w: 470, label: 'CHASE MIDNIGHT', on: () => this.begin() })])]);
    else if (this.phase === 'over') this.ui.set([
      { x: 100, y, w: 130, h: 104, icon: 'ui.home', sub: 'HOME', fill: CREAM, side: '#a9977a', on: () => this.quit() },
      { x: 270, y, w: 170, h: 104, label: this.said || 'SHARE', size: 34, fill: GOLD, on: () => this.share() },
      big({ x: 538, w: 320, label: 'AGAIN', on: () => this.begin() })]);
    else this.ui.set(this.phase === 'pick' ? [home, this.soundButton()] : []);
    if (this.phase === 'pick') this.deal();
  }

  quit() { if (save.tour?.over) { save.tour = null; store(); } stopMenu(); this.app.go('title'); }
  begin() { save.tour = newRun((Math.random() * 2 ** 31) | 0); save.tours = (save.tours || 0) + 1; store(); this.leaveFor(); }
  leaveFor() { this.phase = 'fly'; this.t = 0; play('fly', { gain: 0.6 }); this.resize(); }
  go() { if (this.left) return; this.left = true; stopMenu(); this.app.go('play', { def: cityDef(pages, save.tour), tour: cityOf(save.tour) }); }
  async share() {
    const run = save.tour, bar = Array.from({ length: 24 }, (_, i) => (i < run.i ? '\ud83c\udf86' : '\u2b1b') + (i % 8 === 7 ? '\n' : '')).join('');
    this.said = await tell(`HAPPY NEW HEIST: 24 Midnights\nStole ${run.i} of 24 midnights${run.i > 23 ? '. All of them.' : `, caught in ${CITIES[run.i].name}`}\n${bar}`);
    this.resize();
  }

  // ---------------------------------------------------------------- the cards on the table
  deal() {
    const ids = save.tour.offer, dy = (this.app.H - 1280) / 3, two = ids.length > 3;
    this.cards = ids.map((id, i) => ({ ...cardOf(id), i, w: two ? 312 : 214, h: two ? 226 : 346, x: two ? 194 + (i % 2) * 332 : 130 + i * 230, y: (two ? 684 + (i >> 1) * 246 : 800) + dy }));
  }
  down(x, y) {
    super.down(x, y);
    if (this.held) return;
    if (this.phase === 'fly' && this.t > 0.5) return this.go();
    if (this.phase === 'pick' && !this.taken && this.t > 0.7) {
      const c = this.cards.find((q) => Math.abs(x - q.x) < q.w / 2 && Math.abs(y - q.y) < q.h / 2);
      if (!c) return;
      this.taken = c; this.takenT = 0; take(save.tour, c.id); store();
      play('card', { gain: 0.9 }); play('treasure', { gain: 0.35 }); this.fx.burst(c.x, c.y, 40, { speed: 340 });
    }
  }
  key(code, on) { super.key(code, on); if (on && code === 'Escape') this.quit(); if (on && this.phase === 'fly' && this.t > 0.5 && (code === 'Space' || code === 'Enter')) this.go(); }

  update(dt) {
    super.update(dt); this.fx.update(dt); this.sky.update(dt);
    const run = save.tour;
    if (this.phase !== 'fly') menuMusic(dt, this.phase === 'home' ? 0 : CITIES[Math.min(23, Math.max(0, (run?.i || 1) - 1))].world, this.phase === 'over' ? 1 : 3);
    if (this.phase === 'fly' && this.t > 2.5) this.go();
    if (this.taken && (this.takenT += dt) > 0.75) { this.taken = null; this.leaveFor(); }
    const party = this.phase === 'pick' || (this.phase === 'over' && run.i > 23);
    if (party && (this.next -= dt) < 0) { this.sky.launch(60 + Math.random() * 600, 420, 60 + Math.random() * 240); this.next = 0.5 + Math.random() * 0.8; }
    if (this.phase === 'pick') { const due = Math.floor((this.t - 0.25) / 0.13); if (due > (this.dealt ?? -1) && due < this.cards.length) { this.dealt = due; play('card', { gain: 0.6, rate: 1 + due * 0.08 }); } }
  }

  // ---------------------------------------------------------------- pictures
  draw(g) {
    const { H } = this.app, t = this.app.time;
    g.fillStyle = '#0a1030'; g.fillRect(-20, -20, 760, H + 40);
    this[this.phase](g, H, t);
    this.fx.draw(g);
    this.ui.draw(g, t);
  }

  // the world, seen through a window: x, y is what is in the middle of it
  earth(g, H, x, y, z, line, t) {
    g.save(); g.translate(360, H / 2); g.scale(z, z);
    const half = 360 / z, low = H / 2 / z;
    g.translate(-x, -clamp(y, low, Math.max(low, EH + 170 - low)));
    g.fillStyle = '#0c1a3e'; g.fillRect(x - half - 9, -9, half * 2 + 18, EH + 400);
    // the world is round: behind New Zealand comes America again
    if (x + half > EW) { g.save(); g.translate(EW, 0); drawEarth(g, EW * 2, t); g.restore(); }
    if (x - half < 0) {
      g.save(); g.translate(-EW, 0); drawEarth(g, EW * 2, t); g.restore();
      const far = g.createLinearGradient(-420, 0, 0, 0); far.addColorStop(0, 'rgba(255,170,70,.2)'); far.addColorStop(1, 'rgba(255,170,70,0)');
      g.fillStyle = far; g.fillRect(-EW, 0, EW, EH);
    }
    drawEarth(g, line, t);
    // the south pole is only dark sea
    const deep = g.createLinearGradient(0, EH - 170, 0, EH - 4); deep.addColorStop(0, 'rgba(12,26,62,0)'); deep.addColorStop(1, '#0c1a3e');
    g.fillStyle = deep; g.fillRect(x - half - 9, EH - 170, half * 2 + 18, 175);
  }

  home(g, H, t) {
    const dy = (H - 1280) / 4, z = 720 / EW, top = 172 + dy, run = save.tour, best = save.tourBest || 0;
    // the night sky behind the map
    { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, '#0a1030'); q.addColorStop(0.55, '#14265a'); q.addColorStop(1, '#0a1030'); g.fillStyle = q; g.fillRect(-20, -20, 760, H + 40); }
    for (let k = 0; k < 46; k++) { const a = Math.sin(k * 12.9) * 43758.5, b = Math.sin(k * 78.2) * 12543.1, sx = (a - Math.floor(a)) * 720, sy = (b - Math.floor(b)) * H, on = Math.sin(t * (0.7 + (k % 5) * 0.23) + k * 2.1); glow(g, '205,222,255', sx, sy, 5, 0.55 + on * 0.3); if (k % 6 === 0) glint(g, sx, sy, 17, on, 0); }
    text(g, '24 MIDNIGHTS', 360, 60, 54, { color: GOLD, stroke: 13, max: 480 });
    text(g, 'Midnight comes 24 times a night. Steal all of them.', 360, 122, 26, { font: BODY, weight: 600, max: 660 });
    g.save(); g.beginPath(); g.roundRect(16, top, 688, EH * z, 22); g.clip(); g.translate(0, top); g.scale(z, z);
    const at = run && !run.over ? run.i : ((t * 0.7) % 25) | 0;
    drawEarth(g, lineAt(run && !run.over ? run.i : (t * 0.7) % 25), t);
    CITIES.forEach((c, i) => { const [x, y] = spot(c); dot(g, x, y, i < at ? GOLD : CREAM, i === at ? 17 + Math.sin(t * 6) * 4 : 11); });
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 13; g.beginPath(); g.roundRect(16, top, 688, EH * z, 22); g.stroke(); { const l = g.createLinearGradient(0, top, 0, top + EH * z); l.addColorStop(0, '#ffe9a8'); l.addColorStop(0.5, '#d9982f'); l.addColorStop(1, '#8a5a1e'); g.strokeStyle = l; g.lineWidth = 6; g.stroke(); }
    vignette(g, 20, top + 4, 680, EH * z - 8, 0.4);
    const y0 = top + EH * z + 46, n = Object.keys(save.sou).length;
    text(g, best ? `Best night: ${best} of 24` : 'Ten seconds each. Three lives. One night.', 360, y0, 32, { color: best ? GOLD : CREAM, stroke: 8, max: 660 });
    CITIES.forEach((c, i) => {
      const x = 72 + (i % 6) * 115, y = y0 + 84 + Math.floor(i / 6) * (112 + dy / 3), got = save.sou[i];
      g.fillStyle = got ? 'rgba(255,201,77,.2)' : 'rgba(255,243,214,.07)'; g.beginPath(); g.roundRect(x - 52, y - 50, 104, 100, 18); g.fill();
      if (got) { glow(g, '255,200,100', x, y - 10, 54, 0.6); fit(g, `sou.${i}`, x, y - 10 + Math.sin(t * 1.8 + i) * 2, 74, 68); sheen(g, x - 52, y - 50, 104, 100, 18, (t * 0.5 - i * 0.07) % 3, 0.35); } else text(g, '?', x, y - 10, 46, { color: 'rgba(255,243,214,.25)' });
      text(g, c.name, x, y + 36, 16, { font: BODY, weight: 600, color: got ? CREAM : 'rgba(255,243,214,.45)', max: 98 });
    });
    if (n) text(g, `${n}/24 souvenirs`, 690, y0 + 2 - 42 - EH * z + 24, 20, { align: 'right', stroke: 6, color: GOLD });
  }

  fly(g, H, t) {
    const run = save.tour, i = run.i, c = CITIES[i], b = spot(c), a = i ? spot(CITIES[i - 1]) : [EW + 60, b[1] - 120], q = ease(clamp((this.t - 0.1) / 1.25)), up = Math.sin(q * Math.PI);
    const x = a[0] + (b[0] - a[0]) * q, y = a[1] + (b[1] - a[1]) * q, z = H / EH * (1.5 - up * 0.35);
    this.earth(g, H, x, y + 60, z, lineAt(i - 1) + (lineAt(i) - lineAt(i - 1)) * q + (i ? 0 : 40 * (1 - q)), t);
    CITIES.forEach((p, k) => { const [px, py] = spot(p); dot(g, px, py, k < i ? GOLD : k === i ? CORAL : 'rgba(255,243,214,.55)', k === i ? 9 + Math.sin(t * 7) * 2 : 5); if (Math.abs(k - i) === 1) text(g, p.name, px, py + 18, 13, { font: BODY, weight: 600, stroke: 4 }); });
    const hop = up * Math.min(130, 40 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.35);
    g.strokeStyle = 'rgba(255,243,214,.8)'; g.lineWidth = 3; g.setLineDash([2, 9]); g.lineCap = 'round'; g.beginPath(); g.moveTo(a[0], a[1]);
    for (let k = 0.05; k <= q; k += 0.05) g.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * Math.min(130, 40 + Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.35));
    g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(5,8,26,.35)'; g.beginPath(); g.ellipse(x, y, 18, 6, 0, 0, 7); g.fill();
    raccoon(g, q >= 1 ? 'lift' : 'dive', x, y - hop, 84, { flip: b[0] < a[0], rot: q < 1 ? (b[0] < a[0] ? 1 : -1) * (0.5 - q) * -0.5 : 0 });
    g.restore();
    const e = clamp((this.t - 0.9) / 0.35), k = e * (2 - e);
    g.fillStyle = `rgba(8,11,36,${0.82 * k})`; g.fillRect(0, H - 330 * k, 720, 330);
    g.save(); g.globalAlpha = k; g.translate(0, (1 - k) * 120);
    text(g, `MIDNIGHT ${i + 1} OF 24`, 360, H - 276, 30, { color: '#a9c3e6' });
    text(g, c.name.toUpperCase(), 360, H - 210, 84, { color: GOLD, stroke: 18, max: 660 });
    text(g, '23:59:50', 360, H - 140, 36, { color: CORAL });
    hearts(g, 360, H - 82, run.lives, 40);
    g.restore();
    // a postcard from there falls onto the map
    const s = sprite(`city.${i}`), p = clamp((this.t - 1.05) / 0.3);
    if (s && p) {
      const w = 470, h = (w * s.h) / s.w, z2 = 1.7 - 0.7 * p * (2 - p); g.save(); g.globalAlpha = p; g.translate(360, 90 + h / 2 + (H - 1280) / 4); g.rotate(-0.05 + Math.sin(t) * 0.006); g.scale(z2, z2);
      g.fillStyle = 'rgba(5,8,26,.45)'; g.fillRect(-w / 2 - 6, -h / 2 + 2, w + 28, h + 30); g.fillStyle = '#fbf1d8'; g.fillRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 28); g.drawImage(s.img, -w / 2, -h / 2, w, h); sheen(g, -w / 2, -h / 2, w, h, 2, (this.t - 1.3) / 0.8, 0.5); g.restore();
    }
  }

  pick(g, H, t) {
    const run = save.tour, { i, mask } = run.last, c = CITIES[i], dy = (H - 1280) / 3, [x, y] = spot(c);
    this.earth(g, H, x, y + 190, (H / EH) * 1.5, lineAt(run.i), t); g.restore();
    g.fillStyle = 'rgba(8,11,36,.6)'; g.fillRect(-20, -20, 760, H + 40);
    this.sky.draw(g, 720, H);
    const e = clamp(this.t / 0.4), k = e * (2 - e);
    text(g, 'HAPPY NEW YEAR,', 360, 60, 34, { color: CREAM, stroke: 9, max: 470 });
    text(g, `${c.name.toUpperCase()}!`, 360, 126 + dy * 0.3, 74, { color: GOLD, stroke: 18, max: 640 });
    const gl = g.createRadialGradient(360, 300 + dy, 10, 360, 300 + dy, 210); gl.addColorStop(0, 'rgba(255,200,90,.6)'); gl.addColorStop(1, 'rgba(255,200,90,0)');
    rays(g, 360, 300 + dy, 420, t, 0.7 * k); if (sprite('fx.8')) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6 * k; g.translate(360, 296 + dy); g.rotate(t * 0.35); g.drawImage(sprite('fx.8').img, -230, -230, 460, 460); g.restore(); } g.fillStyle = gl; g.fillRect(150, 90 + dy, 420, 420);
    { const yy = 292 + dy + Math.sin(t * 2.2) * 5, o = { scale: k, rot: Math.sin(t * 1.6) * 0.05 }; fit(g, `sou.${i}`, 360, yy, 210, 210, o); shine(g, `sou.${i}`, 360, yy, 210, 210, (this.t * 0.6 - 0.4) % 2, o); for (let j = 0; j < 5; j++) glint(g, 360 + Math.cos(j * 1.9) * 106, yy + Math.sin(j * 1.9) * 88, 26, Math.sin(t * 1.8 + j * 1.4) * 3 - 1.8, t * 0.4); }
    banner(g, c.loot, 360, 422 + dy, 500, 33);
    text(g, `+${money(cashOf(i, mask))}`, 360, 478 + dy, 32, { color: GOLD, stroke: 8 });
    if (mask === 7) { g.save(); g.translate(600, 214 + dy); g.rotate(0.14); text(g, 'CLEAN SWEEP', 0, 0, 30, { color: TEAL, stroke: 9 }); text(g, '+3s of film', 0, 32, 23, { stroke: 7 }); g.restore(); }
    if (mask & 2) { g.save(); g.translate(120, 214 + dy); g.rotate(-0.14); fit(g, 'dev.gift', 0, -32, 58, 58); text(g, 'EXTRA CARD', 0, 14, 26, { color: CORAL, stroke: 8 }); g.restore(); }
    text(g, this.taken ? this.taken.name.toUpperCase() : 'PICK A CARD', 360, 534 + dy, 40, { color: CREAM, stroke: 11 });
    for (const q of this.cards) this.card(g, q, t);
    if (this.taken) this.card(g, this.taken, t);
    this.pocket(g, H, run);
  }

  card(g, c, t) {
    const e = clamp((this.t - 0.2 - c.i * 0.13) / 0.4), k = 1 - (1 - e) ** 3, on = this.taken === c, q = on ? clamp(this.takenT / 0.3) : 0;
    if (this.taken && !on && this.takenT > 0.25) return;
    g.save();
    g.translate(c.x + (360 - c.x) * ease(q), c.y + (1 - k) * 700 + (this.app.H * 0.55 - c.y) * ease(q)); g.rotate((1 - k) * (c.i - 1) * 0.6 + Math.sin(t * 1.4 + c.i * 2) * 0.012);
    const s = 1 + ease(q) * 0.25 + (on ? 0 : Math.sin(t * 2.4 + c.i) * 0.006); g.scale(s, s);
    if (this.taken && !on) g.globalAlpha = 1 - clamp(this.takenT / 0.25);
    if (on && this.takenT > 0.5) g.globalAlpha = 1 - clamp((this.takenT - 0.5) / 0.25);
    const { w, h } = c, wide = w > h, n = count(save.tour, c.id) - (on ? 1 : 0);
    // it flies in face down and turns over on the way
    const f = clamp((e - 0.45) / 0.55), side = Math.cos(f * Math.PI);
    g.scale(Math.max(0.02, Math.abs(side)), 1);
    if (side > 0) { this.back(g, w, h); g.restore(); return; }
    if (on) glow(g, '255,205,100', 0, 0, h * 0.95, 0.9);
    panel(g, -w / 2, -h / 2, w, h, 24, CREAM, on ? GOLD : INK, on ? 11 : 7);
    const pic = wide ? 104 : 158, py = -h / 2 + 12, q2 = g.createRadialGradient(0, py + pic / 2, 6, 0, py + pic / 2, w * 0.62); q2.addColorStop(0, '#54699f'); q2.addColorStop(1, '#1b2650');
    g.fillStyle = q2; g.beginPath(); g.roundRect(-w / 2 + 12, py, w - 24, pic, 16); g.fill(); g.strokeStyle = '#e0a13a'; g.lineWidth = 3; g.stroke();
    g.save(); g.clip(); rays(g, 0, py + pic / 2, w * 0.7, t + c.i, 0.5); g.restore();
    fit(g, `perk.${c.id}`, 0, -h / 2 + (wide ? 64 : 91), wide ? 170 : 150, wide ? 98 : 132, { rot: Math.sin(t * 1.9 + c.i) * 0.06 });
    if (n) text(g, `\u00d7${n + 1}`, w / 2 - 42, -h / 2 + (wide ? 96 : 146), 26, { color: GOLD, stroke: 8 });
    text(g, c.name, 0, wide ? 24 : 38, wide ? 29 : 27, { color: CORAL, max: w - 26 });
    paragraph(g, c.text, 0, wide ? 58 : 78, w - 30, wide ? 21 : 22, { color: '#5b4636' });
    sheen(g, -w / 2 + 3, -h / 2 + 3, w - 6, h - 6, 21, (this.t * 0.8 - 0.9 - c.i * 0.18) % 3, 0.55);
    g.restore();
  }
  back(g, w, h) {
    panel(g, -w / 2, -h / 2, w, h, 24, '#1d2a5c', INK, 7);
    if (sprite('card.back')) { g.save(); g.beginPath(); g.roundRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 20); g.clip(); const s = sprite('card.back'), k = Math.max(w / s.w, h / s.h); g.drawImage(s.img, (-s.w * k) / 2, (-s.h * k) / 2, s.w * k, s.h * k); g.restore(); return; }
    g.strokeStyle = '#e0a13a'; g.lineWidth = 4; g.beginPath(); g.roundRect(-w / 2 + 14, -h / 2 + 14, w - 28, h - 28, 16); g.stroke();
    g.fillStyle = 'rgba(255,201,77,.16)'; for (let y = -h / 2 + 34; y < h / 2 - 20; y += 26) for (let x = -w / 2 + 34 + (Math.round(y / 26) % 2 ? 13 : 0); x < w / 2 - 20; x += 26) { g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 6, y); g.lineTo(x, y + 6); g.lineTo(x - 6, y); g.fill(); }
    g.fillStyle = '#1d2a5c'; g.beginPath(); g.arc(0, 0, 56, 0, 7); g.fill(); g.strokeStyle = '#ffc94d'; g.lineWidth = 5; g.stroke(); fit(g, 'raccoon.cheer', 0, 0, 84, 84);
  }

  // hearts and everything picked so far
  pocket(g, H, run) {
    hearts(g, 360, H - 128, run.lives, 40);
    const own = CARDS.filter((c) => c.id !== 'life' && count(run, c.id)), w = Math.min(62, 640 / Math.max(1, own.length));
    own.forEach((c, i) => { const x = 360 + (i - (own.length - 1) / 2) * w, n = count(run, c.id); fit(g, `perk.${c.id}`, x, H - 66, 50, 50); if (n > 1) text(g, `\u00d7${n}`, x + 18, H - 46, 20, { color: GOLD, stroke: 6 }); });
  }

  over(g, H, t) {
    const run = save.tour, all = run.i > 23, dy = (H - 1280) / 4, c = CITIES[Math.min(23, run.i)], [x, y] = spot(c), q = clamp((this.t - 0.4) / 1.1), n = Math.round(run.i * ease(q));
    this.earth(g, H, all ? EW / 2 : x, y + 60, (H / EH) * 1.2, lineAt(run.i), t);
    CITIES.forEach((p, k) => { const [px, py] = spot(p); dot(g, px, py, k < run.i ? GOLD : 'rgba(255,243,214,.5)', k < run.i ? 8 : 5); }); g.restore();
    g.fillStyle = 'rgba(8,11,36,.66)'; g.fillRect(-20, -20, 760, H + 40);
    this.sky.draw(g, 720, H);
    text(g, all ? 'WHAT A NIGHT!' : `CAUGHT IN ${c.name.toUpperCase()}`, 360, 74, 56, { color: all ? GOLD : CORAL, stroke: 15, max: 660 });
    rays(g, 360, 218 + dy, 520, t, all ? 0.7 : 0.35); glow(g, '255,190,80', 360, 218 + dy, 300, 0.5);
    text(g, String(n), 360, 218 + dy, 190, { color: GOLD, stroke: 34 });
    text(g, `of 24 midnights stolen`, 360, 336 + dy, 38, { stroke: 10 });
    text(g, run.record && run.i ? 'NEW BEST!' : `Best night: ${save.tourBest || 0}`, 360, 388 + dy, 30, { color: run.record && run.i ? TEAL : '#a9c3e6', stroke: 8 });
    raccoon(g, all ? `dance_${Math.floor((t * 6) / Math.PI) % 2 ? 'a' : 'b'}` : 'panic', all ? 132 : 150, 690 + dy * 2 - Math.abs(Math.sin(t * (all ? 6 : 2))) * (all ? 18 : 3), 230);
    if (!all) stamp(g, 'bulldog.alert', 585, 690 + dy * 2, 215, { flip: true }); else stamp(g, sprite('ferret.dance_a') ? `ferret.dance_${Math.floor((t * 6 + 1) / Math.PI) % 2 ? 'b' : 'a'}` : 'ferret.cheer', 585, 690 + dy * 2 - Math.abs(Math.sin(t * 6 + 1)) * 18, 190);
    if (run.cash) text(g, `+${money(run.cash)}`, 360, 560 + dy * 2, 46, { color: GOLD, stroke: 12, max: 216 }); if (run.cash) text(g, 'for hats', 360, 604 + dy * 2, 24, { font: BODY, weight: 600, stroke: 6 });
    const per = 8, y0 = 780 + dy * 3;
    for (let k = 0; k < 24; k++) {
      const cx = 72 + (k % per) * 82, cy = y0 + Math.floor(k / per) * 88, got = k < run.i, a = clamp((this.t - 0.5 - k * 0.05) / 0.2);
      g.fillStyle = got ? 'rgba(255,201,77,.22)' : 'rgba(255,243,214,.07)'; g.beginPath(); g.roundRect(cx - 37, cy - 38, 74, 76, 14); g.fill();
      if (got) fit(g, `sou.${k}`, cx, cy, 60, 60, { scale: a * (2 - a) }); else text(g, k === run.i ? '\u2715' : '?', cx, cy, 32, { color: k === run.i ? CORAL : 'rgba(255,243,214,.2)' });
    }
  }
}

function dot(g, x, y, c, r) { g.fillStyle = 'rgba(10,16,48,.8)'; g.beginPath(); g.arc(x, y, r + r * 0.35, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
export function hearts(g, x, y, n, size, align = 0.5) { for (let i = 0; i < n; i++) fit(g, 'perk.life', x + (i - (n - 1) * align) * size * 1.12, y, size, size); }
