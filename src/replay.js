// The heist as it really happened: ten seconds, one take, with the band joining in, and then midnight.
import { compile, idle, STEPS, W, H } from './sim.js';
import { LEVELS } from './levels.js';
import { Scene, heading } from './render/scene.js';
import { Sparks, Fireworks } from './render/fx.js';
import { drawCity } from './render/sky.js';
import { text, digits, pill, GOLD, CREAM, CORAL } from './render/ui.js';
import { play, events, midnight, Band } from './audio/engine.js';

export class Replay {
  constructor(app, { level, hist }) {
    Object.assign(this, { app, level });
    this.def = LEVELS[level];
    this.L = compile(this.def);
    this.scene = new Scene(this.L, app.k * 1.5);
    this.out = hist.length - 1;
    this.mask = hist[this.out].loot;
    this.hist = hist.slice();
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
  }

  leave() { this.band.stop(0.5); }

  // a security-camera picture of the very moment the treasure vanished
  snap(n) {
    const pw = 630, ph = 350, c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const g = c.getContext('2d'), s = this.hist[Math.max(0, n - 7)], z = 1.75;
    const vw = pw / z, vh = ph / z, x = Math.max(0, Math.min(W - vw, s.x - vw / 2)), y = Math.max(-30, Math.min(H - vh, s.y - vh / 2 - 16));
    g.save(); g.scale(z, z); g.translate(-x, -y);
    this.scene.draw(g, { s, p: null, f: 0, time: 1.3, dir: heading(this.hist, n - 7), moving: true, lights: 0.55 });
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
    if (this.party) { if (this.party > 0.9) this.finish(); return; }
    if (x > 520 && y > this.app.H - 130) this.finish();
  }
  key(code, on) { if (on && ['Space', 'Enter', 'Escape', 'ArrowRight'].includes(code)) this.finish(); }

  finish() {
    if (this.ended) return;
    this.ended = true;
    play('click');
    this.app.go('paper', { level: this.level, mask: this.mask, steps: this.out, photo: this.photo });
  }

  update(dt) {
    this.fx.update(dt); this.sky.update(dt);
    if (this.party) return this.partyTime(dt);
    this.t += dt;
    if (this.t >= -0.1) this.band.run(Math.max(0, this.t));
    const n = Math.max(0, Math.min(STEPS, Math.floor(this.t * 60)));
    for (let i = this.n + 1; i <= n; i++) {
      const s = this.hist[i];
      events(s.ev, 0.55);
      for (const e of s.ev) {
        if (['coin', 'gift', 'key', 'treasure'].includes(e)) { this.fx.burst(s.x, s.y - 16, e === 'treasure' ? 40 : 18, { speed: e === 'treasure' ? 340 : 230, life: 0.9 }); this.fx.ring(s.x, s.y - 10, '#fff3d6', e === 'treasure' ? 130 : 70); }
      }
      if (i % 12 === 0 && s.status === 'run' && !s.hidden) this.fx.puff(s.x, s.y + 12);
    }
    this.n = n;
    // camera: close behind the raccoon, then back out to see midnight
    const s = this.hist[n], gone = n >= this.out, full = Math.max(1, this.app.H / H);
    if (!gone) this.last = [s.x, s.y];
    const z = this.t < 0 ? full : gone ? full : 1.62, vh = this.app.H / this.cam.z, vw = W / this.cam.z;
    const e = 1 - Math.exp(-dt * (gone ? 1.6 : 3.2));
    this.cam.z += (z - this.cam.z) * e;
    const tx = Math.max(vw / 2, Math.min(W - vw / 2, this.last[0])), head = 330 / this.cam.z, ty = vh >= H ? H / 2 - (gone ? 0 : 60) : Math.max(vh / 2 - head, Math.min(H - vh / 2 + 110 / this.cam.z, this.last[1] - 70 / this.cam.z));
    const f = 1 - Math.exp(-dt * 7);
    this.cam.x += (tx - this.cam.x) * f; this.cam.y += (ty - this.cam.y) * f;
    if (this.t >= 10) this.strike();
  }

  strike() {
    this.party = 0.0001;
    this.app.shake = 1;
    this.band.stop(0.1);
    midnight(this.def.world);
    this.fx.confetti(720, 130);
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
      this.next = 0.13 + Math.random() * 0.24;
    }
    if (this.party > 6.4) this.finish();
  }

  draw(g) {
    const { app } = this, n = this.n, s = this.hist[n], q = this.party ? 0 : Math.max(0, Math.min(1, this.t * 60 - n));
    const nxt = this.hist[Math.min(STEPS, n + 1)], join = nxt.status !== 'gone' && s.status !== 'gone';
    const up = this.party ? Math.max(0, Math.min(1, (this.party - 0.85) / 0.9)) : 0, rise = up * up * (3 - 2 * up);
    if (rise < 1) {
      g.save();
      g.translate(360, app.H / 2 + rise * app.H); g.scale(this.cam.z, this.cam.z); g.translate(-this.cam.x, -this.cam.y);
      const lights = this.party ? Math.min(1, this.party * 8) : 0;
      this.scene.draw(g, { s: join ? nxt : s, p: join ? s : null, f: q, time: app.time, dir: heading(this.hist, Math.min(n, this.out)), moving: n > 0 && n < this.out, party: !!this.party, lights, hole: n >= this.out });
      this.fx.draw(g);
      g.restore();
    }

    if (this.party) {
      if (rise > 0) {
        g.save(); g.translate(0, (rise - 1) * app.H);
        g.beginPath(); g.rect(-20, 0, 760, app.H + 1); g.clip();
        drawCity(g, 720, app.H);
        g.restore();
        g.save(); g.globalAlpha = rise; this.sky.draw(g, 720, app.H); g.restore();
      }
      if (this.party < 0.35) { g.fillStyle = `rgba(255,248,225,${1 - this.party / 0.35})`; g.fillRect(-20, -20, 760, app.H + 40); }
      const k = Math.min(1, this.party / 0.28), z = 1.8 - 0.8 * k * (2 - k), y = app.H * 0.4;
      g.save(); g.translate(360, y); g.rotate(-0.04 + Math.sin(app.time * 2) * 0.012); g.scale(z, z);
      text(g, 'HAPPY NEW', 0, -96, 96, { color: CREAM, stroke: 24, max: 660 });
      text(g, 'YEAR!', 0, 4, 116, { color: GOLD, stroke: 26 });
      const roll = Math.max(0, Math.min(1, (this.party - 1.7) / 0.3)), stuck = this.def.year === 2026;
      text(g, String(this.def.year + (roll > 0.5 && !stuck ? 1 : 0)), Math.sin(app.time * 50) * (stuck && roll > 0 && roll < 1 ? 8 : 0), 128, 104 * (1 + Math.sin(roll * Math.PI) * 0.3), { color: CORAL, stroke: 24 });
      if (stuck && this.party > 2.4) text(g, '...wait, where is the ball?', 0, 226, 34, { color: CREAM, stroke: 10 });
      g.restore();
      return;
    }

    // cinema bars, a clock and the crowd counting down
    const bar = 96 * Math.min(1, (this.t + 0.7) / 0.4);
    g.fillStyle = '#070a1c'; g.fillRect(0, 0, 720, bar); g.fillRect(0, app.H - bar, 720, bar);
    const t = Math.max(0, this.t), left = 10 - Math.floor(t), frac = t % 1;
    if (this.t >= 0) {
      const pop = 1 + 0.55 * Math.exp(-frac * 9), a = Math.min(1, 1.25 - frac * 0.75);
      g.save(); g.translate(360, 218); g.scale(pop, pop);
      text(g, String(left), 0, 0, 190, { color: left <= 3 ? CORAL : GOLD, stroke: 30, alpha: a });
      g.restore();
    }
    const cs = Math.floor((t % 1) * 100);
    digits(g, `23:59:${String(50 + Math.min(9, Math.floor(t)))}.${String(cs).padStart(2, '0')}`, 190, app.H - bar / 2 + 1, 38, { color: CREAM });
    if (Math.floor(app.time * 2) % 2) { g.fillStyle = CORAL; g.beginPath(); g.arc(40, bar / 2, 10, 0, 7); g.fill(); }
    text(g, `HOW IT REALLY HAPPENED \u00b7 ${this.def.year}`, 64, bar / 2 + 1, 25, { align: 'left', color: '#a9c3e6' });
    text(g, 'SKIP \u25b8', 640, app.H - bar / 2 + 1, 30, { color: GOLD, alpha: 0.85 });
    if (n >= this.out && t < 9.7) pill(g, 'Down the hole. Nobody saw a thing.', 360, app.H - bar - 60, 26);
  }
}
