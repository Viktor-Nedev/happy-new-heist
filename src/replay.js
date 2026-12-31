// The heist as it really happened: ten seconds, one take, with the band joining in, and then midnight.
import { compile, idle, danger, STEPS, W, H } from './sim.js';
import { Scene, heading } from './render/scene.js';
import { Sparks, Fireworks } from './render/fx.js';
import { drawCity, crowd, rays } from './render/sky.js';
import { bloom, vignette, rush, glow } from './render/glow.js';
import { text, digits, pill, GOLD, CREAM, CORAL, TEAL } from './render/ui.js';
import { Clip } from './clip.js';
import { play, events, midnight, Band } from './audio/engine.js';

// the moments when a guard almost had them: at most three, well apart
export function whews(L, hist) {
  const out = [];
  for (let n = 40; n < hist.length - 12 && out.length < 3; n++) if (danger(L, hist[n]) > 0.8 && !(n - out[out.length - 1] < 100)) out.push(n);
  return out;
}

// what the calendar does at midnight
export function midnightText(d) {
  if (d.built) return { a: 'HAPPY NEW', b: 'YEAR!', from: '2026', to: '2027', note: d.date[1] === 'YOU' ? '' : `${d.date[1]} is not amused.` };
  if (d.day) return { a: 'HEIST OF', b: 'THE DAY!', from: d.date[0], to: d.date[0] };
  if (d.year) return { a: 'HAPPY NEW', b: 'YEAR!', from: d.date[1], to: d.year < 2026 ? String(d.year + 1) : '2026', stuck: d.year === 2026, note: d.year === 2026 && '...wait, where is the ball?' };
  if (d.deliver) return { a: 'HAPPY NEW', b: 'YEAR!', from: '2026', to: '2027' };
  if (d.id === 'last') return { a: 'HAPPY NEW', b: '...HM?', from: '2026', to: '2026', stuck: true, note: 'Where are the last ten seconds?' };
  if (d.place) return { a: 'HAPPY NEW', b: 'YEAR!', from: '2026', to: '2027', note: `Midnight in ${d.place[0] + d.place.slice(1).toLowerCase()}. Next city, please!` };
  return { a: 'HAPPY NEW', b: 'YEAR?', from: d.date[0], to: `DEC ${+d.id.slice(1) + 1}`, note: 'No ball, no midnight, no January.' };
}

export class Replay {
  constructor(app, { def, live, hist, lines, rec, news, guest, duel }) {
    Object.assign(this, { app, def, live, lines, news, guest, duel, run: hist });
    this.L = compile(this.def);
    this.scene = new Scene(this.L, app.k * 1.5);
    this.out = hist.length - 1;
    this.mask = hist[this.out].loot;
    this.hist = hist.slice();
    this.close = whews(this.L, hist);
    this.words = midnightText(def);
    while (this.hist.length <= STEPS) this.hist.push(idle(this.L, this.hist[this.hist.length - 1]));
    // the step at which each instrument walks in
    const joins = [1, 2, 4].map((bit) => { const i = hist.findIndex((s) => s.loot & bit); return i < 0 ? 1e9 : i; });
    this.band = new Band(this.def.world, (layer, n) => !layer || n.n >= joins[layer - 1], { voices: true, gain: 1.1 });
    this.fx = new Sparks();
    this.sky = new Fireworks(() => play('launch', { gain: 0.16, rate: 0.85 + Math.random() * 0.4 }), (b) => { play('boom', { gain: 0.42 * b, rate: 0.85 + Math.random() * 0.4 }); if (Math.random() < 0.6) play('crackle', { gain: 0.3, at: 0.25 }); });
    this.t = -0.7; this.n = 0; this.party = 0;
    const s = this.hist[0];
    this.cam = { x: W / 2, y: H / 2, z: Math.max(1, app.H / H) };
    this.last = [s.x, s.y];
    this.photo = this.snap(joins[2]);
    play('riser', { gain: 0.35 });
    if (rec) this.clip = new Clip(app);
  }

  leave() { this.band.stop(0.5); this.clip?.cancel(); }

  // a security-camera picture of the very moment the treasure vanished
  snap(n) {
    const pw = 630, ph = 350, c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const g = c.getContext('2d'), s = this.hist[Math.max(0, n - 7)], z = 1.75;
    const vw = pw / z, vh = ph / z, x = Math.max(0, Math.min(W - vw, s.x - vw / 2)), y = Math.max(-30, Math.min(H - vh, s.y - vh / 2 - 16));
    g.save(); g.scale(z, z); g.translate(-x, -y);
    this.scene.draw(g, { s, p: null, f: 0, time: 1.3, dir: heading(this.hist, n - 7), pdir: heading(this.hist, n - 7, true), moving: true, lights: 0.55 });
    g.restore();
    g.globalCompositeOperation = 'saturation'; g.fillStyle = '#777'; g.fillRect(0, 0, pw, ph);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f0dcb4'; g.fillRect(0, 0, pw, ph);
    g.globalCompositeOperation = 'source-over';
    const v = g.createRadialGradient(pw / 2, ph / 2, 130, pw / 2, ph / 2, 370);
    v.addColorStop(0, 'rgba(20,14,8,0)'); v.addColorStop(1, 'rgba(20,14,8,.55)');
    g.fillStyle = v; g.fillRect(0, 0, pw, ph);
    g.fillStyle = 'rgba(20,14,8,.10)'; for (let i = 0; i < ph; i += 4) g.fillRect(0, i, pw, 1.5);
    return c;
  }

  down(x, y) {
    if (this.clip) return;
    if (this.party) { if (this.party > 0.9) this.finish(); return; }
    if (x > 520 && y > this.app.H - 130) this.finish();
  }
  key(code, on) { if (on && !this.clip && ['Space', 'Enter', 'Escape', 'ArrowRight'].includes(code)) this.finish(); }

  finish() {
    if (this.ended) return;
    this.ended = true;
    play('click');
    if (this.guest) return this.app.go('daily');
    if (this.duel) return this.app.go('duel', { def: this.def, duel: this.duel, hist: this.run });
    const go = (movie) => this.app.go('paper', { def: this.def, live: this.live, mask: this.mask, steps: this.out, photo: this.photo, hist: this.run, lines: this.lines, close: this.close.length, movie, news: this.news });
    if (this.clip) { const c = this.clip; this.clip = null; c.stop().then(go, () => go(null)); } else go(null);
  }

  update(dt) {
    this.fx.update(dt); this.sky.update(dt);
    this.gasp = Math.max(0, (this.gasp || 0) - dt); this.hit = Math.max(0, (this.hit || 0) - dt);
    if (this.party) return this.partyTime(dt);
    this.t += dt;
    if (this.t >= -0.1) this.band.run(Math.max(0, this.t));
    const n = Math.max(0, Math.min(STEPS, Math.floor(this.t * 60)));
    for (let i = this.n + 1; i <= n; i++) {
      const s = this.hist[i];
      events(s.ev, 0.55);
      if (this.close.includes(i)) { this.gasp = 0.9; play('whew', { gain: 0.9 }); this.app.shake = 0.35; }
      for (const e of s.ev) {
        if (e === 'treasure') { this.hit = 0.5; this.app.shake = 0.4; }
        if (['coin', 'gift', 'key', 'pick', 'cap', 'treasure'].includes(e)) { this.fx.burst(s.x, s.y - 16, e === 'treasure' ? 40 : 18, { speed: e === 'treasure' ? 340 : 230, life: 0.9 }); this.fx.ring(s.x, s.y - 10, '#fff3d6', e === 'treasure' ? 130 : 70); }
      }
      if (i % 12 === 0 && s.status === 'run' && !s.hidden) this.fx.puff(s.x, s.y + 12);
    }
    if (n >= this.out && !this.left) { this.left = true; const { exit } = this.scene.L; this.fx.dust(exit.x, exit.y + 6, 100, 0.34); this.fx.ring(exit.x, exit.y, '#ffd166', 120); }
    this.n = n;
    // camera: close behind the raccoon, then back out to see midnight
    const s = this.hist[n], gone = n >= this.out, full = Math.max(1, this.app.H / H);
    // two thieves: look at the middle, and closer at whoever is still inside
    const p = s.p && !s.p.home && !s.p.safe ? s.p : null;
    if (!gone) this.last = p ? (s.out ? [p.x, p.y] : [(s.x + p.x) / 2, (s.y + p.y) / 2]) : [s.x, s.y];
    const apart = p && !s.out ? Math.hypot(s.x - p.x, s.y - p.y) : 0;
    // closer still when a guard almost had him, and when the treasure changes hands
    const punch = Math.max(this.gasp > 0.35 ? 0.24 : 0, this.hit > 0 ? 0.3 : 0);
    const z = this.t < 0 ? full : gone ? full : Math.max(full, 1.62 - apart / 900) + punch, vh = this.app.H / this.cam.z, vw = W / this.cam.z;
    const e = 1 - Math.exp(-dt * (gone ? 1.6 : 3.2));
    this.cam.z += (z - this.cam.z) * e;
    const tx = Math.max(vw / 2, Math.min(W - vw / 2, this.last[0])), head = 330 / this.cam.z, ty = vh >= H ? H / 2 - (gone ? 0 : 60) : Math.max(vh / 2 - head, Math.min(H - vh / 2 + 110 / this.cam.z, this.last[1] - 70 / this.cam.z));
    const f = 1 - Math.exp(-dt * 7);
    this.cam.x += (tx - this.cam.x) * f; this.cam.y += (ty - this.cam.y) * f;
    if (this.t >= 10) this.strike();
  }

  // the friend's ghost runs along, with his name over his head
  rival(g, n) {
    const { pts, n: end, name } = this.duel.rival; if (this.t < 0) return;
    const a = pts[Math.max(0, Math.min(end, n) - 3)], [x, y] = pts[Math.min(end, n)], home = n >= end, k = home ? Math.max(0, 1 - (n - end) / 50) : 1;
    if (!k) return;
    g.save(); g.globalAlpha = 0.55 * k;
    if (!home) this.scene.thief(g, 'raccoon', x, y, { s: { ...this.hist[0], n }, time: this.app.time, dir: [x - a[0], y - a[1]], moving: Math.hypot(x - a[0], y - a[1]) > 1 }, true);
    const v = W / 2 / this.cam.z - 90, tx = Math.max(this.cam.x - v, Math.min(this.cam.x + v, x));
    g.globalAlpha = k; text(g, home ? `${name} IS OUT!` : name, tx, y - 92 - (home ? (1 - k) * 40 : 0), home ? 30 : 23, { color: home ? CORAL : '#cfe3ff', stroke: 8 });
    g.restore();
  }

  runs(n, pip) {
    if (n < 1 || n >= this.out) return false;
    const a = this.hist[n - 1], b = this.hist[n];
    return pip ? !!b.p && !!a.p && (a.p.x !== b.p.x || a.p.y !== b.p.y) : a.x !== b.x || a.y !== b.y;
  }

  strike() {
    this.party = 0.0001;
    this.app.shake = 1;
    this.band.stop(0.1);
    midnight(this.def.world);
    this.fx.confetti(720, 200);
    play('boom', { gain: 0.6 });
    this.next = 1.0;
  }

  partyTime(dt) {
    this.party += dt;
    const full = Math.max(1, this.app.H / H), e = 1 - Math.exp(-dt * 6);
    this.cam.z += (full - this.cam.z) * e; this.cam.x += (W / 2 - this.cam.x) * e; this.cam.y += (H / 2 - this.cam.y) * e;
    this.next -= dt;
    // the crowd cheers downstairs for a moment, then the camera flies up over the roofs
    if (this.party > 1.0 && this.next <= 0 && this.party < 5.2) {
      this.sky.launch(60 + Math.random() * 600, this.app.H * 0.78, 90 + Math.random() * 430);
      this.next = 0.11 + Math.random() * 0.2;
    }
    if (this.party > (this.clip ? 4.2 : 6.4)) this.finish();
  }

  draw(g) { this.paint(g); this.clip?.frame(); }

  paint(g) {
    const { app } = this, n = this.n, s = this.hist[n], q = this.party ? 0 : Math.max(0, Math.min(1, this.t * 60 - n));
    const nxt = this.hist[Math.min(STEPS, n + 1)], join = nxt.status !== 'gone' && s.status !== 'gone';
    const up = this.party ? Math.max(0, Math.min(1, (this.party - 0.85) / 0.9)) : 0, rise = up * up * (3 - 2 * up);
    if (rise < 1) {
      g.save();
      // a camera in somebody's hands
      g.translate(360 + Math.sin(app.time * 1.1) * 3, app.H / 2 + rise * app.H + Math.sin(app.time * 0.9) * 3); g.rotate(Math.sin(app.time * 0.7) * 0.004); g.scale(this.cam.z, this.cam.z); g.translate(-this.cam.x, -this.cam.y);
      const trail = this.hist[Math.max(0, n - 5)];
      const lights = this.party ? Math.min(1, this.party * 8) : 0;
      this.scene.draw(g, { s: join ? nxt : s, p: join ? s : null, f: q, time: app.time, dir: heading(this.hist, Math.min(n, this.out)), pdir: heading(this.hist, Math.min(n, this.out), true), moving: this.runs(n, 0), pmoving: this.runs(n, 1), party: !!this.party, lights, hole: n >= this.out, dive: !this.party && this.t * 60 > this.out ? (this.t * 60 - this.out) / 28 : 0, diver: this.hist[this.out - 1]?.out ? 'ferret' : 'raccoon' });
      if (this.duel?.rival && !this.party) this.rival(g, n);
      // two pale copies stay behind him when he runs
      if (!this.party && s.status === 'run' && !s.hidden && !s.out && Math.hypot(s.x - trail.x, s.y - trail.y) > 14) for (const [back, a] of [[9, 0.1], [5, 0.17]]) { const o = this.hist[Math.max(0, n - back)]; if (Math.hypot(o.x - s.x, o.y - s.y) < 90) { g.globalAlpha = a; this.scene.thief(g, 'raccoon', o.x, o.y, { s: o, time: app.time, dir: heading(this.hist, Math.max(0, n - back)), moving: true }, true); g.globalAlpha = 1; } }
      this.fx.draw(g);
      if (this.gasp > 0 && s.status !== 'gone') {
        const k = 1 - this.gasp / 0.9, z = Math.min(1, k * 7);
        g.save(); g.globalAlpha = Math.min(1, this.gasp * 4); g.translate(s.x, s.y - 92 - k * 26); g.rotate(-0.08); g.scale(z, z);
        text(g, 'WHEW!', 0, 0, 40, { color: TEAL, stroke: 11 });
        g.restore();
      }
      g.restore();
      bloom(g, 0.45);
      vignette(g, -20, -20, 760, app.H + 40, 0.5 * (1 - rise));
      if (this.gasp > 0.3) { vignette(g, -20, -20, 760, app.H + 40, (this.gasp - 0.3) * 0.9, '20,120,110'); rush(g, 0, 0, 720, app.H, (this.gasp - 0.3) * 0.45, Math.floor(app.time * 20)); }
      if (this.hit > 0) rush(g, 0, 0, 720, app.H, this.hit * 0.8, Math.floor(app.time * 20), '255,214,120');
    }

    if (this.party) {
      if (rise > 0) {
        g.save(); g.translate(0, (rise - 1) * app.H);
        g.beginPath(); g.rect(-20, 0, 760, app.H + 1); g.clip();
        drawCity(g, 720, app.H);
        g.restore();
        g.save(); g.globalAlpha = rise; this.sky.draw(g, 720, app.H); g.restore();
        crowd(g, 720, app.H, app.time, Math.min(1, Math.max(0, (this.party - 1.25) / 0.5)));
        this.fx.draw(g); bloom(g, 0.42);
      }
      if (this.party < 0.35) { g.fillStyle = `rgba(255,248,225,${1 - this.party / 0.35})`; g.fillRect(-20, -20, 760, app.H + 40); }
      const k = Math.min(1, this.party / 0.28), z = 1.8 - 0.8 * k * (2 - k), y = app.H * 0.4;
      g.save(); g.translate(360, y); g.rotate(-0.04 + Math.sin(app.time * 2) * 0.012); g.scale(z, z);
      const m = this.words;
      rays(g, 0, 20, 620, app.time, 0.3 * k); glow(g, '255,170,80', 0, 20, 420, 0.25 * k);
      text(g, m.a, 0, -96, 96, { color: CREAM, stroke: 24, max: 660 });
      text(g, m.b, 0, 4, 116, { color: GOLD, stroke: 26, max: 640 });
      const roll = Math.max(0, Math.min(1, (this.party - 1.7) / 0.3)), stuck = m.stuck;
      text(g, roll > 0.5 ? m.to : m.from, Math.sin(app.time * 50) * (stuck && roll > 0 && roll < 1 ? 8 : 0), 128, 104 * (1 + Math.sin(roll * Math.PI) * 0.3), { color: CORAL, stroke: 24 });
      if (m.note && this.party > 2.4) text(g, m.note, 0, 226, 34, { color: CREAM, stroke: 10 });
      g.restore();
      return;
    }

    // cinema bars, a clock and the crowd counting down
    const bar = 96 * Math.min(1, (this.t + 0.7) / 0.4);
    // the crowd outside counts the last seconds
    if (this.t > 6.6) crowd(g, 720, app.H - bar - 14, app.time, 0.62 * Math.min(1, (this.t - 6.6) / 0.6), 0.45);
    g.fillStyle = '#070a1c'; g.fillRect(-20, -20, 760, bar + 20); g.fillRect(-20, app.H - bar, 760, bar + 20);
    g.fillStyle = 'rgba(224,161,58,.75)'; g.fillRect(-20, bar - 2, 760, 3); g.fillRect(-20, app.H - bar - 1, 760, 3);
    const t = Math.max(0, this.t), left = 10 - Math.floor(t), frac = t % 1;
    if (this.t >= 0) {
      const pop = 1 + 0.55 * Math.exp(-frac * 9), a = Math.min(1, 1.25 - frac * 0.75);
      const hot = left <= 3 ? '255,90,70' : '255,190,80';
      g.save(); g.translate(360, 218); g.save(); g.globalCompositeOperation = 'lighter'; glow(g, hot, 0, 0, 210, 0.5 * a); g.globalAlpha = Math.max(0, 1 - frac * 2); g.strokeStyle = `rgb(${hot})`; g.lineWidth = 9 * (1 - Math.min(1, frac * 2)); g.beginPath(); g.arc(0, 0, 90 + frac * 260, 0, 7); g.stroke(); g.restore(); g.scale(pop, pop);
      text(g, String(left), 0, 0, 190, { color: left <= 3 ? CORAL : GOLD, stroke: 30, alpha: a });
      g.restore();
    }
    const cs = Math.floor((t % 1) * 100);
    digits(g, `23:59:${String(50 + Math.min(9, Math.floor(t)))}.${String(cs).padStart(2, '0')}`, 190, app.H - bar / 2 + 1, 38, { color: CREAM });
    if (Math.floor(app.time * 2) % 2) { g.fillStyle = CORAL; g.beginPath(); g.arc(40, bar / 2, 10, 0, 7); g.fill(); }
    text(g, this.duel?.rival ? `YOU AGAINST ${this.duel.rival.name}` : `${this.guest ? `HOW ${this.guest.toUpperCase()} DID IT` : this.live ? 'LIVE, ONE TAKE' : 'HOW IT REALLY HAPPENED'} \u00b7 ${this.guest ? this.def.date[0] : this.def.date.join(', ')}`, 64, bar / 2 + 1, 25, { align: 'left', color: '#a9c3e6' });
    if (this.clip) text(g, 'HAPPY NEW HEIST', 530, app.H - bar / 2 + 1, 32, { color: GOLD });
    else text(g, 'SKIP \u25b8', 640, app.H - bar / 2 + 1, 30, { color: GOLD, alpha: 0.85 });
    if (n >= this.out && t < 9.7) pill(g, this.def.deliver ? 'It is back where it belongs.' : 'Down the hole. Nobody saw a thing.', 360, app.H - bar - 176, 26);
  }
}
