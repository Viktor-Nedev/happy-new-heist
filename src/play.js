// Drawing the heist. The finger pulls the line, the line pulls time.
import { compile, STEPS, STEP_LEN, W, H, R, TILE } from './sim.js';
import { LEVELS } from './levels.js';
import { Plan } from './path.js';
import { Scene, drawLine, heading } from './render/scene.js';
import { Sparks } from './render/fx.js';
import { text, digits, panel, pill, paragraph, Buttons, INK, GOLD, CREAM, CORAL, TEAL } from './render/ui.js';
import { fit, stamp } from './assets.js';
import { play, events, scrubNotes, tapeNoise } from './audio/engine.js';
import { save } from './save.js';

const TOP = 116;
const STRIP = { x: 152, w: 416, h: 62 };
const ALARM = { dog: 'bark', goose: 'honk', owl: 'hoot' };
const seenTip = new Set();

export class Play {
  constructor(app, { level }) {
    Object.assign(this, { app, level });
    this.def = LEVELS[level];
    this.L = compile(this.def);
    this.scene = new Scene(this.L, app.k);
    this.plan = new Plan(this.L);
    this.fx = new Sparks();
    this.phase = seenTip.has(level) ? 'plan' : 'card';
    this.t = 0; this.still = 1; this.tape = 0; this.rush = 0; this.fails = 0;
    this.fingers = new Map();
    this.ui = new Buttons();
    this.resize();
  }

  resize() {
    const { app } = this;
    this.top = TOP + (app.H - 1280) / 2;
    this.barY = this.top + H + (app.H - this.top - H) / 2 - 2;
    this.ui.set([
      { id: 'home', x: 52, y: this.top - 58, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a' },
      { id: 'sound', x: 668, y: this.top - 58, w: 66, h: 60, icon: save.muted ? 'ui.mute' : 'ui.sound', fill: CREAM, side: '#a9977a' },
      { id: 'rewind', x: 76, y: this.barY, w: 108, h: 88, icon: 'ui.rewind', sub: 'REWIND', fill: TEAL, side: '#2b7f78' },
      { id: 'wait', x: 644, y: this.barY, w: 108, h: 88, icon: 'ui.wait', sub: 'WAIT', fill: GOLD },
    ]);
  }

  leave() { tapeNoise(0); }
  btn(id) { return this.ui.list.find((b) => b.id === id); }

  // ---------------------------------------------------------------- input
  down(x, y, id) {
    if (this.phase === 'card') { if (this.t > 0.25) { seenTip.add(this.level); this.phase = 'plan'; this.t = 0; play('click'); } return; }
    const b = this.ui.hit(x, y);
    if (b) {
      b.held = true; this.fingers.set(id, { role: b.id, b });
      play('click', { gain: 0.6 });
      return;
    }
    if (this.phase !== 'plan') return;
    if (Math.abs(y - this.barY) < 62) { this.fingers.set(id, { role: 'strip' }); this.toStrip(x); return; }
    for (const [k, f] of this.fingers) if (f.role === 'draw') this.fingers.delete(k);
    const s = this.plan.now;
    this.fingers.set(id, { role: 'draw', x, y, hx: s.x, hy: s.y });
  }

  move(x, y, id) {
    const f = this.fingers.get(id);
    if (!f) return;
    if (f.role === 'strip') this.toStrip(x);
    if (f.role === 'draw' && this.phase === 'plan') {
      // the goal never leaves the building, so there is no dead zone after pushing against its walls
      const keep = (v, max) => Math.max(TILE + R, Math.min(max - TILE - R, v));
      const tx = f.hx + x - f.x, ty = f.hy + y - f.y;
      f.tx = keep(tx, W); f.ty = keep(ty, H);
      f.x += tx - f.tx; f.y += ty - f.ty;
      this.plan.aim(f.tx, f.ty);
    }
  }

  up(x, y, id, cancelled) {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    if (f.b) {
      f.b.held = false;
      if (cancelled || this.ui.hit(x, y) !== f.b) return;
      if (f.role === 'home') this.app.go('years');
      if (f.role === 'sound') { this.app.mute(); f.b.icon = save.muted ? 'ui.mute' : 'ui.sound'; }
    }
    if (f.role === 'draw') this.plan.queue.length = Math.min(this.plan.queue.length, 60);
    if (f.role === 'strip' && this.plan.stopped && this.phase === 'plan') this.trouble(true);
  }

  key(code, on) {
    if (this.phase === 'card' && on) return this.down(0, 0, -1);
    const b = code === 'Space' ? this.btn('wait') : code === 'ArrowLeft' || code === 'Backspace' ? this.btn('rewind') : null;
    if (b) b.held = on;
    if (code === 'Escape' && on) this.app.go('years');
  }

  toStrip(x) {
    if (this.phase !== 'plan') return;
    const n = Math.round(((x - STRIP.x) / STRIP.w) * STEPS);
    this.look(n);
  }

  // jump to another moment, with tape noise and notes running the right way
  look(n) {
    const a = this.plan.cur;
    this.plan.scrub(n);
    const d = this.plan.cur - a;
    if (!d) return;
    scrubNotes(this.def.world, this.plan.now.loot, a, this.plan.cur);
    this.tape = Math.min(1, this.tape + 0.25);
    this.dirty = true;
  }

  // ---------------------------------------------------------------- time
  update(dt) {
    this.t += dt;
    this.ui.update(dt);
    this.fx.update(dt);
    this.tape = Math.max(0, this.tape - dt * 5);
    const p = this.plan, from = p.cur;
    this.still += dt;

    if (this.phase === 'plan') {
      if (this.btn('rewind').held && p.cur > 0) {
        this.rush = Math.min(5, this.rush + dt * 5);
        this.look(p.cur - Math.max(1, Math.round((70 + this.rush * 70) * dt)));
      } else {
        this.rush = 0;
        if (this.btn('wait').held && !p.stopped) {
          this.acc = (this.acc || 0) + dt * 78;
          for (; this.acc >= 1; this.acc--) if (!p.wait()) break;
        } else if (p.queue.length && !p.stopped) {
          let rest = 0, a = p.now;
          for (const q of p.queue) { rest += Math.hypot(q.x - a.x, q.y - a.y); a = q; }
          const k = Math.max(1, Math.min(9, Math.ceil((rest / STEP_LEN) * 0.22)));
          p.follow(Math.max(1, Math.round(k * dt * 60)));
        }
      }
      this.advanced(from);
    } else if (this.phase === 'trouble' && this.t > (this.fails < 3 ? 1.25 : 0.8)) {
      this.phase = 'tape'; this.t = 0; this.tapeFrom = p.cur;
      this.tapeTo = Math.max(0, p.cur - (p.now.status === 'late' ? 150 : 72));
    } else if (this.phase === 'tape') {
      const q = Math.min(1, this.t / 0.7), e = q * q * (3 - 2 * q);
      this.look(this.tapeFrom + (this.tapeTo - this.tapeFrom) * e);
      this.tape = 1;
      if (q >= 1) { this.phase = 'plan'; this.t = 0; this.rewound = true; }
    } else if (this.phase === 'away' && this.t > 1.05) {
      this.app.go('replay', { level: this.level, hist: p.hist.slice(0, p.cur + 1) });
    }
    tapeNoise(this.tape);
  }

  advanced(from) {
    const p = this.plan;
    if (p.cur <= from) return;
    this.still = 0; this.drawn = true;
    scrubNotes(this.def.world, p.now.loot, from, p.cur);
    for (let i = from + 1; i <= p.cur; i++) {
      const s = p.hist[i];
      events(s.ev, 0.8);
      for (const e of s.ev) {
        if (e === 'coin' || e === 'gift' || e === 'key') { this.fx.burst(s.x, s.y - 16, 14); this.fx.ring(s.x, s.y - 10); }
        if (e === 'treasure') { this.fx.burst(s.x, s.y - 16, 36, { speed: 330, size: 7, life: 1 }); this.fx.ring(s.x, s.y - 10, '#fff3d6', 130); this.app.shake = Math.max(this.app.shake, 0.35); }
        if (e === 'clock' || e === 'plate') this.fx.ring(s.x, s.y, '#5fd6c4', 110);
      }
      if (i % 14 === 0 && !s.hidden) { play('step', { gain: 0.35, rate: 0.9 + (i % 3) * 0.1 }); this.fx.puff(s.x, s.y + 12); }
    }
    if (p.now.status === 'escaped') {
      this.phase = 'away'; this.t = 0; this.fingers.clear();
      this.fx.burst(p.now.x, p.now.y, 30, { speed: 300 });
    } else if (p.stopped) this.trouble();
  }

  trouble(quiet) {
    const s = this.plan.now;
    this.phase = 'trouble'; this.t = quiet ? 1 : 0; this.fails++;
    for (const f of this.fingers.values()) if (f.b) f.b.held = false;
    this.fingers.clear();
    if (quiet) return;
    this.app.shake = 0.9;
    if (s.status === 'caught') {
      play('caught', { gain: 0.8 });
      if (s.by.guard !== undefined) play(ALARM[this.L.guards[s.by.guard].type], { gain: 0.8, at: 0.12 });
      else play('zap', { gain: 0.8 });
    }
  }

  // ---------------------------------------------------------------- picture
  draw(g) {
    const { app, plan, L } = this, s = plan.now, time = app.time;
    g.save();
    g.translate(0, this.top);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    const moving = this.still < 0.09;
    this.scene.draw(g, {
      s, p: null, f: 0, time, hist: plan.hist, cur: plan.cur, dir: heading(plan.hist, plan.cur), moving,
      alarm: this.phase === 'trouble', hole: this.phase === 'away' && this.t > 0.3, lights: s.status === 'late' && this.phase === 'trouble' ? 1 : 0,
    });
    drawLine(g, plan.hist, plan.cur, time);
    this.fx.draw(g);
    if (this.phase === 'plan') this.guide(g, s, time);
    if (this.tape > 0.05) this.vhs(g, time);
    g.restore();

    this.hud(g, s, time);
    this.strip(g, time);
    this.ui.draw(g, time);
    if (this.phase === 'plan') this.hints(g, s);
    if (this.phase === 'trouble') this.shout(g, s.status === 'late' ? 'TIME\u2019S UP!' : s.by?.laser !== undefined ? 'ZAPPED!' : 'SPOTTED!', CORAL);
    if (this.phase === 'away') {
      const k = Math.min(1, Math.max(0, this.t - 0.12) / 0.3);
      if (k) stamp(g, 'raccoon.cheer', 360, this.top + 800 - Math.abs(Math.sin(this.t * 9)) * 16, 300 * k * (2 - k));
      this.shout(g, 'GOT AWAY!', GOLD);
    }
    if (this.phase === 'card') this.card(g, time);
  }

  shout(g, str, color) {
    const k = Math.min(1, this.t / 0.16), s = 1.7 - 0.7 * k * (2 - k);
    g.save(); g.translate(360, this.top + 420); g.rotate(-0.05); g.scale(s, s); g.globalAlpha = k;
    text(g, str, 0, 0, 104, { color, stroke: 24, max: 640 });
    g.restore();
  }

  guide(g, s, time) {
    // the finger is somewhere he cannot reach yet: show where it points
    for (const f of this.fingers.values()) {
      if (f.role !== 'draw' || f.tx === undefined || Math.hypot(f.tx - s.x, f.ty - s.y) < 44) continue;
      g.strokeStyle = 'rgba(255,243,214,.55)'; g.lineWidth = 4; g.setLineDash([4, 12]); g.lineCap = 'round';
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(f.tx, f.ty); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.arc(f.tx, f.ty, 13, 0, 7); g.stroke();
    }
    // time stands still: a slow pulse around the raccoon shows where the line continues
    if (this.still > 0.35 && !s.hidden) {
      const q = (time * 0.9) % 1;
      g.strokeStyle = `rgba(255,243,214,${0.75 * (1 - q)})`; g.lineWidth = 4;
      g.beginPath(); g.arc(s.x, s.y, 20 + q * 32, 0, 7); g.stroke();
    }
    if (this.level === 0 && !this.drawn && this.t > 0.4) {
      const c = this.L.loots[0], q = ((this.t - 0.4) * 0.55) % 1, e = Math.min(1, q * 1.35), k = e * e * (3 - 2 * e);
      const x = s.x + (c.x - s.x) * k, y = s.y + (c.y - s.y) * k;
      g.strokeStyle = 'rgba(255,201,77,.7)'; g.lineWidth = 8; g.lineCap = 'round'; g.setLineDash([2, 16]);
      g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
      stamp(g, 'ui.hand', x + 14, y + 74, 78, { alpha: q > 0.86 ? (1 - q) / 0.14 : 1 });
    }
  }

  vhs(g, time) {
    g.save();
    g.globalAlpha = Math.min(1, this.tape);
    g.fillStyle = 'rgba(90,190,255,.10)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(10,14,40,.16)';
    for (let y = (time * 200) % 8; y < H; y += 8) g.fillRect(0, y, W, 3);
    for (let i = 0; i < 4; i++) { const y = (((time * (0.9 + i * 0.37) + i * 0.31) % 1) + 0) * H; g.fillStyle = 'rgba(255,255,255,.13)'; g.fillRect(0, y, W, 8 + i * 7); }
    text(g, '◀◀', 92, 70, 48, { color: '#fff', stroke: 10 });
    g.restore();
  }

  hud(g, s, time) {
    const y = this.top - 58, left = Math.max(0, (STEPS - s.n) / 60), low = left < 3;
    const beat = low && this.still < 0.1 ? 1 + 0.08 * Math.max(0, Math.sin(time * 18)) : 1;
    text(g, `DEC 31`, 150, y - 15, 24, { color: '#a9c3e6' });
    text(g, String(this.def.year), 150, y + 13, 32, { color: CREAM });
    g.save(); g.translate(330, y); g.scale(beat, beat);
    digits(g, left.toFixed(1), 0, 2, 82, { color: low ? CORAL : GOLD, stroke: 14 });
    g.restore();
    this.L.loots.forEach((o, i) => {
      const x = 462 + i * 62, got = s.loot & o.bit;
      g.fillStyle = got ? GOLD : 'rgba(255,243,214,.12)'; g.beginPath(); g.arc(x, y, 28, 0, 7); g.fill();
      g.strokeStyle = got ? CREAM : 'rgba(255,243,214,.35)'; g.lineWidth = 4; g.stroke();
      fit(g, o.kind === 'treasure' ? `loot.${this.def.year}` : `dev.${o.kind}`, x, y, 42, 42, { alpha: got ? 1 : 0.42 });
    });
  }

  // the ten seconds as a strip of film
  strip(g, time) {
    const { x, w, h } = STRIP, y = this.barY - h / 2 - 2, p = this.plan, at = (n) => x + (n / STEPS) * w;
    g.fillStyle = INK; g.beginPath(); g.roundRect(x - 12, y - 14, w + 24, h + 28, 16); g.fill();
    g.fillStyle = 'rgba(255,243,214,.55)';
    for (let i = 0; i < 22; i++) { g.fillRect(x - 2 + i * 19.6, y - 9, 9, 5); g.fillRect(x - 2 + i * 19.6, y + h + 4, 9, 5); }
    g.fillStyle = '#26345e'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,201,77,.35)'; g.fillRect(x, y, at(p.end) - x, h);
    g.fillStyle = GOLD; g.fillRect(x, y, at(p.cur) - x, h);
    for (let i = 0; i < 10; i++) {
      const xx = at(i * 60);
      if (i) { g.fillStyle = 'rgba(20,27,52,.55)'; g.fillRect(xx - 1.5, y, 3, h); }
      text(g, String(10 - i), xx + w / 20, y + h / 2 + 1, 23, { color: p.cur > i * 60 + 30 ? INK : 'rgba(255,243,214,.55)' });
    }
    let mask = 0;
    for (const s of p.hist) if (s.loot !== mask) { g.fillStyle = CORAL; g.beginPath(); g.arc(at(s.n), y + 2, 7, 0, 7); g.fill(); g.strokeStyle = CREAM; g.lineWidth = 2.5; g.stroke(); mask = s.loot; }
    if (p.last.status === 'caught') text(g, '✕', at(p.end), y + h / 2, 32, { color: CORAL, stroke: 8 });
    const hx = at(p.cur), glow = this.rewound && this.t < 4 ? 1 + Math.sin(time * 9) * 0.16 : 1;
    g.fillStyle = INK; g.beginPath(); g.roundRect(hx - 9 * glow, y - 16, 18 * glow, h + 32, 9); g.fill();
    g.fillStyle = CREAM; g.beginPath(); g.roundRect(hx - 5 * glow, y - 12, 10 * glow, h + 24, 5); g.fill();
  }

  hints(g, s) {
    let h = null;
    if (this.level === 0) h = !this.drawn ? 'Drag anywhere. Time only moves while you draw.' : s.loot & 4 ? 'Now back down the manhole before the clock hits zero!' : this.t < 9 && this.still > 0.6 ? 'Lift your finger and the whole world waits. Grab the donut!' : null;
    if (this.rewound && this.fails === 1 && this.t < 5) h = 'Time rewound. Drag the film strip to go back even further.';
    if (this.level === 3 && !this.rewound && s.hidden && this.still > 0.5) h = 'You are a box now. Hold WAIT until the guard walks past.';
    this.btn('wait').pulse = this.level === 3 && s.hidden;
    if (h) pill(g, h, 360, this.top + H - 24, 25);
  }

  card(g, time) {
    const q = Math.min(1, this.t / 0.35), e = 1 - (1 - q) ** 3, d = this.def, y = this.app.H / 2 - 330 + (1 - e) * 500;
    g.fillStyle = `rgba(8,11,36,${0.72 * e})`; g.fillRect(0, 0, 720, this.app.H);
    panel(g, 90, y, 540, 660, 34);
    g.fillStyle = CORAL; g.beginPath(); g.roundRect(94, y + 4, 532, 104, [30, 30, 0, 0]); g.fill();
    text(g, `DEC 31, ${d.year}`, 360, y + 58, 56, { stroke: 12 });
    text(g, '23:59:50', 360, y + 146, 34, { color: '#8a6a4a' });
    const gl = g.createRadialGradient(360, y + 290, 10, 360, y + 290, 170);
    gl.addColorStop(0, 'rgba(255,190,60,.75)'); gl.addColorStop(1, 'rgba(255,190,60,0)');
    g.fillStyle = gl; g.fillRect(180, y + 130, 360, 320);
    fit(g, `loot.${d.year}`, 360, y + 288 + Math.sin(time * 2.4) * 6, 210, 210, { rot: Math.sin(time * 1.7) * 0.05 });
    text(g, d.loot, 360, y + 436, 46, { color: INK, max: 480 });
    paragraph(g, d.tip, 360, y + 496, 440, 28, { color: '#5b4636' });
    text(g, 'TAP TO START', 360, y + 606, 34, { color: CORAL, alpha: 0.65 + 0.35 * Math.sin(time * 5) });
  }
}
