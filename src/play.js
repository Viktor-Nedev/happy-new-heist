// Drawing the heist. The finger pulls the line, the line pulls time.
// In a LIVE heist nothing waits for the finger: ten real seconds, one take.
import { compile, simulate, STEPS, STEP_LEN, W, H, R, TILE } from './sim.js';
import { LEVELS } from './levels.js';
import { Plan } from './path.js';
import { unpack } from './solver.js';
import routes from './routes.json';
import { Scene, drawLine, drawTrack, heading } from './render/scene.js';
import { Sparks } from './render/fx.js';
import { bloom, vignette, rush, glow, glint, shine } from './render/glow.js';
import { drawPlace, placeOf, rays } from './render/sky.js';
import { text, digits, panel, pill, paragraph, corners, Buttons, INK, GOLD, CREAM, CORAL, TEAL } from './render/ui.js';
import { fit, stamp, sprite } from './assets.js';
import { play, events, scrubNotes, tapeNoise } from './audio/engine.js';
import { save, store, chapterOf } from './save.js';
import { raccoon, canAct } from './shop.js';
import { hearts } from './tour.js';
import { line, bubble } from './chat.js';
import { styleOf } from './feats.js';

const TOP = 116;
const STRIP = { x: 152, w: 416, h: 62 };
const ALARM = { dog: 'bark', goose: 'honk', owl: 'hoot', nut: 'crack' };
const LOOT = { coin: 1, gift: 1, key: 1, pick: 1, cap: 1 };
const seenTip = new Set();
const p0 = (p) => p.tape - (p.end - p.cur) < 45;

export class Play {
  // def: one of LEVELS or a daily heist
  // mods, tape: what a world tour gives him, see tour.js
  constructor(app, { def, live = false, tour = null, duel = null }) {
    Object.assign(this, { app, def, live, tour, duel });
    this.first = def === LEVELS[0]; // the one that teaches the finger
    this.L = compile(def, tour?.mods);
    this.scene = new Scene(this.L, app.k);
    this.fresh();
    this.fx = new Sparks(); this.fly = []; this.pop = [9, 9, 9];
    this.phase = seenTip.has(def.id + live) ? 'plan' : 'card';
    this.quiet = 1.6; this.t = 0; this.still = 1; this.tape = 0; this.rush = 0; this.fails = 0; this.takes = 1;
    this.fingers = new Map();
    this.ui = new Buttons();
    this.resize();
  }

  fresh() {
    this.plan = new Plan(this.L);
    if (this.tour) this.plan.tape = this.tour.tape();
    if (this.L.duo) this.plan.swap(); // Pip opens the way, so he goes first
    this.going = false; this.acc = 0;
  }

  route() { return this.duel ? null : routes[this.def.id] || this.def.route; }

  resize() {
    const { app } = this;
    this.top = TOP + (app.H - 1280) / 2;
    this.barY = this.top + H + (app.H - this.top - H) / 2 - 2;
    this.ui.set([
      { id: 'home', x: 52, y: this.top - 58, w: 66, h: 60, icon: 'ui.home', fill: CREAM, side: '#a9977a' },
      { id: 'sound', x: 668, y: this.top - 58, w: 66, h: 60, icon: save.muted ? 'ui.mute' : 'ui.sound', fill: CREAM, side: '#a9977a' },
      { id: 'rewind', x: 76, y: this.barY, w: 108, h: 88, icon: 'ui.rewind', sub: this.live ? 'AGAIN' : 'REWIND', fill: TEAL, side: '#2b7f78' },
      { id: 'wait', x: 644, y: this.barY, w: 108, h: 88, icon: 'ui.wait', sub: 'WAIT', fill: GOLD, hidden: this.live },
      { id: 'swap', x: 142, y: this.top + H - 27, w: 236, h: 50, label: '', size: 25, hidden: !this.L.duo },
      { id: 'smoke', x: 612, y: this.top + H - 27, w: 180, h: 50, label: 'SMOKE', icon: 'perk.smoke', size: 26, fill: CREAM, side: '#a9977a', hidden: !this.L.mod.smoke },
      { id: 'hint', x: 640, y: this.top + H - 27, w: 124, h: 50, label: 'HINT', size: 26, fill: CREAM, side: '#a9977a', hidden: true },
    ]);
    this.labels();
  }

  labels() {
    const b = this.btn('swap'), pip = this.plan.who === 1;
    if (b) Object.assign(b, { label: pip ? 'DRAW RACCOON' : 'DRAW PIP', fill: pip ? GOLD : TEAL, side: pip ? '#b9762b' : '#2b7f78' });
    this.btn('hint').hidden = this.live || (this.duel ? !this.duel.rival || this.fails < 3 : !this.route() || (save.fails[this.def.id] || 0) < 3);
  }

  leave() { tapeNoise(0); if (this.tour && this.phase !== 'away' && !this.tour.run.over) this.tour.pause(this.plan.tape - (this.plan.end - this.plan.cur)); }
  back() { const d = this.duel; if (this.tour) this.app.go('tour'); else if (d) this.app.go(...(d.mode === 'test' ? ['editor', { slot: d.slot }] : ['challenge', { code: d.code }])); else this.app.go(this.def.day ? 'daily' : 'years', { chapter: chapterOf(this.def.i) }); }
  btn(id) { return this.ui.list.find((b) => b.id === id); }

  // ---------------------------------------------------------------- input
  down(x, y, id) {
    if (this.phase === 'card') { if (this.t > 0.25) { seenTip.add(this.def.id + this.live); this.phase = 'plan'; this.t = 0; play('click'); } return; }
    const b = this.ui.hit(x, y);
    if (b) {
      b.held = true; this.fingers.set(id, { role: b.id, b });
      play('click', { gain: 0.6 });
      return;
    }
    if (this.phase !== 'plan') return;
    if (Math.abs(y - this.barY) < 62) {
      if (this.live) return;
      this.fingers.set(id, { role: 'strip' }); this.toStrip(x); return; }
    for (const [k, f] of this.fingers) if (f.role === 'draw') this.fingers.delete(k);
    const s = this.plan.me;
    if (this.plan.done && !this.plan.stopped) { this.nudge = 1.2; play('hide', { gain: 0.5 }); return; }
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
      this.going = true;
    }
  }

  up(x, y, id, cancelled) {
    const f = this.fingers.get(id);
    if (!f) return;
    this.fingers.delete(id);
    if (f.b) {
      f.b.held = false;
      if (cancelled || this.ui.hit(x, y) !== f.b) return;
      if (f.role === 'home') this.back();
      if (f.role === 'smoke') this.smoke();
      if (f.role === 'swap') this.swap();
      if (f.role === 'hint') this.hint();
      if (f.role === 'rewind' && this.live) this.retake();
      if (f.role === 'sound') { this.app.mute(); f.b.icon = save.muted ? 'ui.mute' : 'ui.sound'; }
    }
    if (f.role === 'draw') this.plan.queue.length = Math.min(this.plan.queue.length, 60);
    if (f.role === 'strip' && this.plan.stopped && this.phase === 'plan') this.trouble(true);
  }

  swap() {
    if (this.phase !== 'plan') return;
    const a = this.plan.cur;
    this.plan.swap();
    this.fingers.clear();
    this.labels();
    this.tape = 1; this.still = 1; this.swapped = 0;
    play('tube', { gain: 0.5, rate: this.plan.who ? 1.3 : 0.9 });
    scrubNotes(this.def.world, this.plan.now.loot, a, this.plan.cur);
    if (this.plan.stopped) this.settle();
  }

  // somebody has something to say: guards while the world stands still, and whoever has just been unlucky
  say(who, set, kind, long = 2.6) { const str = line(set, kind); if (str) this.talk = { who, str, t: 0, long, loud: set === 'catch' }; }
  chatter(dt) {
    const k = this.talk, busy = this.phase !== 'plan' || this.still < 0.25;
    if (k && ((k.t += dt * (busy && k.who !== 'me' && !k.loud ? 5 : 1)) > k.long)) this.talk = null;
    if (busy || this.talk || this.L.guards.length === 0) return;
    this.quiet -= dt;
    if (this.quiet > 0) return;
    this.quiet = 7 + Math.random() * 6;
    const n = (Math.random() * this.L.guards.length) | 0, g = this.plan.now.g[n], s = this.plan.me;
    if (Math.hypot(g.x - s.x, g.y - s.y) > 120) this.say(n, 'look', this.L.guards[n].type);
  }

  smoke() {
    const from = this.plan.cur;
    if (this.phase !== 'plan' || !this.plan.drop()) return play('hide', { gain: 0.5 });
    this.advanced(from);
  }

  // a ghost runs the next seconds of a line that works
  hint() {
    if (!this.ghost && this.duel) { const s = this.plan.hist[0]; this.ghost = this.duel.rival.pts.map(([x, y], n) => ({ ...s, n, x, y })); }
    if (!this.ghost) {
      const q = this.route(), { path, pip } = unpack(this.L, q.m, q.p);
      this.ghost = simulate(this.L, path, pip);
    }
    const who = this.plan.who, from = Math.min(this.plan.cur, this.ghost.length - 40);
    this.show = { from: Math.max(0, from), to: Math.min(this.ghost.length - 1, from + 160), t: 0, who };
    play('hoot', { gain: 0.3, rate: 1.6 });
  }

  retake() {
    this.fresh(); this.fingers.clear(); this.takes++;
    this.phase = 'plan'; this.t = 0; this.still = 1; this.tape = 1;
    play('rewind', { gain: 0.3 });
  }

  key(code, on) {
    if (this.phase === 'card' && on) return this.down(0, 0, -1);
    const b = code === 'Space' ? this.btn('wait') : code === 'ArrowLeft' || code === 'Backspace' ? this.btn('rewind') : null;
    if (b) b.held = on;
    if (code === 'Escape' && on) this.back();
    if (code === 'KeyS' && on) this.smoke();
    if (code === 'Tab' && on && this.L.duo) this.swap();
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
    for (const f of this.fly) if ((f.t += dt * 1.7) >= 1) { this.pop[f.i] = 0; f.done = true; }
    this.fly = this.fly.filter((f) => !f.done); this.pop = this.pop.map((v) => v + dt);
    this.tape = Math.max(0, this.tape - dt * 5);
    const p = this.plan, from = p.cur;
    this.still += dt;
    this.swapped = (this.swapped ?? 9) + dt;
    this.nudge = Math.max(0, (this.nudge || 0) - dt);
    this.chatter(dt);
    if (this.cry && (this.cry.t += dt) > 1.3) this.cry = null;
    if (this.show && (this.show.t += dt) > 5.4) this.show = null;

    if (this.phase === 'plan' && this.live) {
      if (this.going) {
        this.acc += dt * 60;
        for (; this.acc >= 1 && !p.stopped; this.acc--) if (!p.follow(1)) { const q = p.queue.slice(); p.wait(); p.queue = q; }
      }
      this.advanced(from);
    } else if (this.phase === 'plan') {
      if (this.btn('rewind').held && p.cur > 0) {
        this.rush = Math.min(5, this.rush + dt * 5);
        this.look(p.cur - Math.max(1, Math.round((70 + this.rush * 70) * dt)));
      } else {
        this.rush = 0;
        if (this.btn('wait').held && !p.stopped) {
          this.acc = (this.acc || 0) + dt * 78;
          for (; this.acc >= 1; this.acc--) if (!p.wait()) break;
        } else if (p.queue.length && !p.stopped) {
          let rest = 0, a = p.me;
          for (const q of p.queue) { rest += Math.hypot(q.x - a.x, q.y - a.y); a = q; }
          const k = Math.max(1, Math.min(9, Math.ceil((rest / STEP_LEN) * 0.22)));
          p.follow(Math.max(1, Math.round(k * dt * 60)));
        }
      }
      this.advanced(from);
    } else if (this.phase === 'trouble' && this.live) {
      if (this.t > 1.1) this.retake();
    } else if (this.phase === 'trouble' && this.t > (this.fails < 3 ? 1.25 : 0.8)) {
      // on tour the film can run out, and then it costs a life
      if (this.tour && p.cur - p.floor < 45) return this.fall();
      this.phase = 'tape'; this.t = 0; this.tapeFrom = p.cur;
      this.tapeTo = Math.max(p.floor, p.cur - (p.now.status === 'late' ? 150 : 72));
    } else if (this.phase === 'tape') {
      const q = Math.min(1, this.t / 0.7), e = q * q * (3 - 2 * q);
      this.look(this.tapeFrom + (this.tapeTo - this.tapeFrom) * e);
      this.tape = 1;
      if (q >= 1) { this.phase = 'plan'; this.t = 0; this.rewound = true; this.labels(); }
    } else if (this.phase === 'away' && this.t > 1.45) {
      if (this.tour) this.app.go('tour', { won: { mask: p.now.loot, st: styleOf(p.hist.slice(0, p.cur + 1)) } });
      else if (this.duel?.mode === 'test') this.app.go('duel', { def: this.def, duel: this.duel, hist: p.hist.slice(0, p.cur + 1) });
      else this.app.go('replay', { def: this.def, duel: this.duel, live: this.live, hist: p.hist.slice(0, p.cur + 1), lines: p.lines });
    }
    tapeNoise(this.tape);
  }

  fall() {
    const left = this.tour.hurt();
    if (left <= 0) { this.phase = 'lost'; return this.app.go('tour'); }
    this.fresh(); this.phase = 'plan'; this.t = 0; this.still = 1; this.rewound = false;
    this.cry = { str: left > 1 ? `${left} LIVES LEFT` : 'LAST LIFE!', color: CORAL, t: 0 }; this.app.shake = 0.8;
    play('crash', { gain: 0.5 }); this.fx.burst(60 + left * 45, H - 24, 24, { colors: [CORAL, '#ffb3a6'] });
  }

  advanced(from) {
    const p = this.plan;
    if (p.cur <= from) return;
    this.still = 0; this.drawn = true;
    scrubNotes(this.def.world, p.now.loot, from, p.cur);
    for (let i = from + 1; i <= p.cur; i++) {
      const st = p.hist[i], s = p.who ? st.p : st;
      events(st.ev, 0.8);
      if (p.landed) {
        // off the ice: from here on the finger pulls him again, from wherever it is now
        for (const f of this.fingers.values()) if (f.role === 'draw') { f.x += (f.tx ?? f.hx) - f.hx; f.y += (f.ty ?? f.hy) - f.hy; f.hx = p.me.x; f.hy = p.me.y; f.tx = f.ty = undefined; }
        p.landed = false;
      }
      if (p.jumped) {
        // the finger keeps its distance to him when he comes out of the other end of a tube
        for (const f of this.fingers.values()) if (f.role === 'draw') { f.hx += p.jumped[0]; f.hy += p.jumped[1]; f.tx = f.ty = undefined; }
        p.jumped = null; this.app.shake = 0.3; this.fx.dust(s.x, s.y + 8, 72);
      }
      for (const e of st.ev) {
        if (e === 'lever' || e === 'tube' || e === 'pop') this.fx.ring(s.x, s.y, '#5fd6c4', 110);
        // what he takes flies up to its place in the bar
        const got = this.L.loots.findIndex((o) => o.kind === e); if (got >= 0) this.fly.push({ i: got, x: s.x, y: this.top + s.y - 20, t: 0 });
        if (LOOT[e]) { this.fx.burst(s.x, s.y - 16, 14); this.fx.ring(s.x, s.y - 10); }
        if (e === 'treasure' && Math.random() < 0.7) this.say('me', 'self', 'loot', 1.1);
        if (e === 'treasure') { this.fx.burst(s.x, s.y - 16, 36, { speed: 330, size: 7, life: 1 }); this.fx.ring(s.x, s.y - 10, '#fff3d6', 130); this.app.shake = Math.max(this.app.shake, 0.35); }
        if (e === 'clock' || e === 'plate') this.fx.ring(s.x, s.y, '#5fd6c4', 110);
      }
      if (i % 3 === 0 && !s.hidden && !p.done) this.fx.twinkle(s.x, s.y, p.who ? '#8ff0dc' : '#ffd98a');
      if (i % 14 === 0 && !s.hidden && !p.done) { play('step', { gain: 0.35, rate: 0.9 + (i % 3) * 0.1 }); this.fx.puff(s.x, s.y + 12); }
    }
    if (p.stopped) this.settle();
    else if (p.done) { this.fingers.clear(); this.nudge = 1.2; }
  }

  settle() {
    const s = this.plan.now;
    if (s.status !== 'escaped') return this.trouble();
    this.phase = 'away'; this.t = 0; this.fingers.clear();
    this.fx.burst(this.L.exit.x, this.L.exit.y, 30, { speed: 300 }); this.fx.ring(this.L.exit.x, this.L.exit.y, '#ffd166', 170); this.fx.dust(this.L.exit.x, this.L.exit.y + 6, 96, 0.36); this.fx.confetti(W, 70);
  }

  trouble(quiet) {
    const s = this.plan.now;
    this.phase = 'trouble'; this.t = quiet ? 1 : 0; this.fails++; if (!quiet) save.oops++;
    if (!quiet && !this.live && this.def.i !== undefined) { save.fails[this.def.id] = (save.fails[this.def.id] || 0) + 1; store(); }
    for (const f of this.fingers.values()) if (f.b) f.b.held = false;
    this.fingers.clear();
    if (quiet) return;
    this.app.shake = 0.9;
    const by = s.by?.guard, type = by !== undefined && this.L.guards[by].type;
    if (s.status === 'late') this.say('me', 'self', 'late'); else if (!type || type === 'beam') this.say(s.by.pip ? 'pip' : 'me', 'self', type || 'laser'); else this.say(by, 'catch', type);
    if (s.status === 'caught') {
      play('caught', { gain: 0.8 });
      if (s.by.guard !== undefined) play(ALARM[this.L.guards[s.by.guard].type], { gain: 0.8, at: 0.12 });
      else play('zap', { gain: 0.8 });
    }
  }

  // ---------------------------------------------------------------- picture
  draw(g) {
    const { app, plan, L } = this, s = plan.now, time = app.time, pip = plan.who === 1;
    g.save();
    g.translate(0, this.top);
    g.beginPath(); g.rect(0, 0, W, H); g.clip();
    const moving = this.still < 0.09 || (this.tape > 0.05 && this.phase !== 'trouble'), bad = this.phase === 'trouble';
    // caught: the camera jumps closer to the two who just met
    if (bad) {
      const by = s.by?.guard !== undefined ? s.g[s.by.guard] : s, k = Math.min(1, this.t / 0.12), z = 1 + 0.16 * k * (2 - k) + Math.min(0.05, this.t * 0.03), who = s.by?.pip ? s.p : s;
      const cx = (who.x + by.x) / 2, cy = (who.y + by.y) / 2; g.translate(cx, cy); g.rotate(Math.sin(k * 3) * 0.012); g.scale(z, z); g.translate(-cx, -cy);
    }
    this.scene.draw(g, {
      s, p: null, f: 0, time, dir: heading(plan.hist, plan.cur), moving: moving && !(pip && !this.moved(0)),
      pdir: L.duo ? heading(plan.hist, plan.cur, true) : null, pmoving: moving && (pip || this.moved(1)),
      alarm: this.phase === 'trouble', hole: this.phase === 'away' && (canAct() || this.t > 0.3), dive: this.phase === 'away' ? this.t / 0.5 : 0, diver: plan.who ? 'ferret' : 'raccoon', lights: s.status === 'late' && this.phase === 'trouble' ? 1 : 0,
    });
    if (bad && s.by?.laser !== undefined && sprite('fx.11')) { const z = s.by.pip ? s.p : s, k = Math.floor(this.t * 16); g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.max(0, 1 - this.t * 0.7); g.translate(z.x, z.y - 26); glow(g, '140,190,255', 0, 0, 120, 0.8); g.rotate((k * Math.PI) / 2 + (k % 3) * 0.3); g.scale(k % 2 ? 1 : -1, 1); g.drawImage(sprite('fx.11').img, -84, -84, 168, 168); g.restore(); }
    if (L.duo) drawTrack(g, plan.lines[1 - plan.who], plan.who ? '#ffc94d' : '#5fd6c4', plan.cur);
    drawLine(g, plan.hist, plan.cur, time, pip);
    if (this.show) this.drawHint(g, time);
    this.fx.draw(g);
    if (this.phase === 'plan') this.guide(g, s, time);
    if (this.talk && this.phase !== 'card') { const k = this.talk, o = k.who === 'me' ? s : k.who === 'pip' ? s.p : s.g[k.who]; if (o) bubble(g, k.str, o.x, o.y - 66, Math.min(k.t, (k.long - k.t) * 1.4), { loud: k.loud }); }
    g.restore();
    bloom(g, 0.4);
    g.save(); g.translate(0, this.top); g.beginPath(); g.rect(0, 0, W, H); g.clip();
    vignette(g, -20, -20, W + 40, H + 40, 0.42);
    const low = this.phase === 'plan' && s.n > 420 ? (s.n - 420) / 180 : 0;
    if (low) vignette(g, -20, -20, W + 40, H + 40, low * (0.3 + 0.2 * Math.sin(time * 7)), '190,20,20');
    if (bad) { vignette(g, -20, -20, W + 40, H + 40, 0.75 * Math.min(1, this.t * 8), '200,16,20'); rush(g, 0, 0, W, H, 0.5 * Math.max(0, 1 - this.t * 1.1), Math.floor(this.t * 22)); if (this.t < 0.1) { g.fillStyle = `rgba(255,250,235,${0.8 - this.t * 8})`; g.fillRect(0, 0, W, H); } }
    if (this.tape > 0.05) this.vhs(g, time);
    g.restore();
    this.frame(g);

    if (this.tour) this.gauges();
    this.hud(g, s, time);
    this.strip(g, time);
    this.ui.draw(g, time);
    this.flying(g, time);
    if (this.tour) hearts(g, 44, this.top + H - 25, this.tour.run.lives, 38, 0);
    if (this.phase === 'plan') {
      this.hints(g, s);
      if (this.swapped < 1.1 && !this.live) { g.save(); g.globalAlpha = Math.min(1, (1.1 - this.swapped) * 3); this.shout(g, pip ? 'PIP\u2019S TURN' : 'RACCOON\u2019S TURN', pip ? TEAL : GOLD, this.swapped); g.restore(); }
      if (this.live && !this.going) this.shout(g, 'LIVE!', CORAL);
      if (this.cry) { g.save(); g.globalAlpha = Math.min(1, (1.3 - this.cry.t) * 3); this.shout(g, this.cry.str, this.cry.color, this.cry.t); g.restore(); }
    }
    if (this.phase === 'trouble' && this.t < 0.5 && sprite('fx.10')) { const k = this.t / 0.5, z = 420 + 620 * (1 - (1 - k) ** 3); g.save(); g.globalAlpha = 0.6 * (1 - k); g.translate(360, this.top + 420); g.rotate(-0.1 + k * 0.12); g.drawImage(sprite('fx.10').img, -z / 2, -z / 2, z, z); g.restore(); }
    if (this.phase === 'trouble') this.shout(g, s.status === 'late' ? 'TIME\u2019S UP!' : s.by?.laser !== undefined ? 'ZAPPED!' : s.by?.pip ? 'PIP SPOTTED!' : 'SPOTTED!', CORAL);
    if (this.phase === 'away') {
      const k = Math.min(1, Math.max(0, this.t - 0.42) / 0.26);
      if (k) { g.save(); g.globalAlpha = k; rays(g, 360, this.top + 660, 620, time, 0.5); glow(g, '255,205,110', 360, this.top + 660, 330, 0.6); g.restore(); }
      if (k && L.duo) stamp(g, sprite('ferret.thumb') ? 'ferret.thumb' : 'ferret.cheer', 540, this.top + 806 - Math.abs(Math.sin(this.t * 9 + 1)) * 20, 220 * k * (2 - k));
      if (k) raccoon(g, `dance_${Math.floor((this.t * 9) / Math.PI) % 2 ? 'a' : 'b'}`, L.duo ? 290 : 360, this.top + 806 - Math.abs(Math.sin(this.t * 9)) * 26, 290 * k * (2 - k));
      this.shout(g, 'GOT AWAY!', GOLD);
    }
    if (this.phase === 'card') this.card(g, time);
  }

  // how much film and smoke is left
  gauges() {
    const { plan: p } = this, left = Math.max(0, p.tape - (p.end - p.cur)) / 60, b = this.btn('smoke'), r = this.btn('rewind');
    r.sub = `${left.toFixed(1)}s`; r.fill = left < 2 ? CORAL : TEAL; r.side = left < 2 ? '#a93d35' : '#2b7f78';
    if (!b.hidden) { b.label = `SMOKE ${p.now.bombs}`; b.fill = p.now.bombs ? CREAM : '#8fa0bd'; }
  }

  // the two bars around the room: dark lacquer with a golden edge
  frame(g) {
    const bar = (y, h, up) => {
      if (h < 4) return;
      const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(up ? 0 : 1, '#090d28'); q.addColorStop(up ? 1 : 0, '#182250');
      g.fillStyle = q; g.fillRect(-20, up ? -20 : y, 760, up ? y + h + 20 : h + 20);
      const e = up ? y + h : y; g.fillStyle = 'rgba(4,6,24,.55)'; g.fillRect(-20, up ? e : e - 7, 760, 7);
      const l = g.createLinearGradient(0, e - 3, 0, e + 3); l.addColorStop(0, '#ffe9a8'); l.addColorStop(0.5, '#e0a13a'); l.addColorStop(1, '#8a5a1e');
      g.fillStyle = l; g.fillRect(-20, up ? e - 5 : e, 760, 5);
    };
    bar(0, this.top, true); bar(this.top + H, this.app.H - this.top - H, false);
  }

  flying(g, time) {
    for (const f of this.fly) {
      const o = this.L.loots[f.i], q = f.t * f.t * (3 - 2 * f.t), tx = 462 + f.i * 62, ty = this.top - 58, x = f.x + (tx - f.x) * q, y = f.y + (ty - f.y) * q - Math.sin(q * Math.PI) * 110, big = o.kind === 'treasure', s = (big ? 84 : 56) * (1 + Math.sin(q * Math.PI) * 0.7) * (1 - q * 0.35);
      g.save(); g.globalCompositeOperation = 'lighter'; glow(g, '255,205,110', x, y, s * 1.2, 0.8); g.restore();
      fit(g, big ? this.scene.prize : `dev.${o.kind}`, x, y, s, s, { rot: Math.sin(q * 9) * 0.3 });
      if (Math.random() < 0.7) this.fx.twinkle(x, y - this.top);
    }
  }

  // did the other thief move just now?
  moved(who) {
    const { hist, cur } = this.plan, a = hist[Math.max(0, cur - 1)], b = hist[cur];
    return who ? b.p && (a.p.x !== b.p.x || a.p.y !== b.p.y) : a.x !== b.x || a.y !== b.y;
  }

  drawHint(g, time) {
    const { from, to, t, who } = this.show, at = (n) => (who ? this.ghost[n].p : this.ghost[n]);
    const n = Math.min(to, from + Math.floor((t % 2.7) * 64)), a = Math.min(1, t * 4, (5.4 - t) * 2);
    g.save(); g.globalAlpha = a;
    drawTrack(g, this.ghost.slice(from, to + 1).map((s) => (who ? [s.p.x, s.p.y] : [s.x, s.y])), '#ffffff', 0);
    const p = at(n);
    g.globalAlpha = a * 0.75;
    this.scene.thief(g, who ? 'ferret' : 'raccoon', p.x, p.y, { s: this.ghost[n], time, dir: heading(this.ghost, n, !!who), moving: true }, true);
    g.restore();
  }

  shout(g, str, color, t = this.t) {
    const k = Math.min(1, t / 0.16), s = 1.7 - 0.7 * k * (2 - k);
    g.save(); g.translate(360, this.top + 420); g.rotate(-0.05); g.scale(s, s); g.globalAlpha *= k;
    text(g, str, 0, 0, 104, { color, stroke: 24, max: 640 });
    g.restore();
  }

  guide(g, now, time) {
    const s = this.plan.me;
    if (this.plan.done) return;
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
    if (this.first && !this.live && !this.drawn && this.t > 0.4) {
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
    // the clock jumps a little with every second that is gone
    const sec = Math.ceil(left); if (sec !== this.sec) { this.sec = sec; this.secT = time; }
    const beat = (low && this.still < 0.1 ? 1 + 0.08 * Math.max(0, Math.sin(time * 18)) : 1) * (1 + 0.16 * Math.exp(-(time - this.secT) * 9));
    glow(g, low ? '255,70,50' : '255,180,70', 330, y, 150, low ? 0.4 : 0.16, 62);
    text(g, this.live ? `TAKE ${this.takes}` : this.def.date[0], 154, y - 15, 24, { color: this.live ? CORAL : '#a9c3e6', max: 104 });
    text(g, this.def.date[1], 154, y + 13, 32, { color: CREAM, max: 108 });
    g.save(); g.translate(330, y); g.scale(beat, beat);
    digits(g, left.toFixed(1), 0, 2, left > 9.94 ? 74 : 82, { color: low ? CORAL : GOLD, stroke: 14 });
    g.restore();
    this.L.loots.forEach((o, i) => {
      const x = 462 + i * 62, got = s.loot & o.bit && !this.fly.some((f) => f.i === i);
      const p = this.pop[i], k = 1 + (p < 0.5 ? Math.sin((p / 0.5) * Math.PI) * 0.42 : 0);
      if (p < 0.6) glow(g, '255,215,130', x, y, 74, 1 - p / 0.6);
      g.save(); g.translate(x, y); g.scale(k, k);
      const q = g.createRadialGradient(-6, -9, 3, 0, 0, 29); q.addColorStop(0, got ? '#fff2b4' : '#2c396e'); q.addColorStop(1, got ? '#f0a02e' : '#121a40');
      g.fillStyle = '#080c26'; g.beginPath(); g.arc(0, 1.5, 32, 0, 7); g.fill();
      g.fillStyle = q; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill();
      const l = g.createLinearGradient(0, -29, 0, 29); l.addColorStop(0, got ? '#fffbe0' : '#e9c677'); l.addColorStop(1, got ? '#e0922c' : '#7a5220'); g.strokeStyle = l; g.lineWidth = 4; g.stroke();
      if (sprite('ring.brass')) fit(g, 'ring.brass', 0, 0, 66, 66, { alpha: got ? 1 : 0.72 });
      fit(g, o.kind === 'treasure' ? this.scene.prize : `dev.${o.kind}`, 0, 0, 42, 42, { alpha: got ? 1 : 0.4 });
      g.restore();
      if (got) glint(g, x + 14, y - 15, 13, Math.sin(time * 1.6 + i * 1.7) * 3 - 2);
    });
  }

  // the ten seconds as a strip of film
  strip(g, time) {
    const { x, w, h } = STRIP, y = this.barY - h / 2 - 2, p = this.plan, at = (n) => x + (n / STEPS) * w;
    g.fillStyle = 'rgba(4,6,24,.6)'; g.beginPath(); g.roundRect(x - 16, y - 13, w + 32, h + 34, 18); g.fill();
    const rim = g.createLinearGradient(0, y - 18, 0, y + h + 18); rim.addColorStop(0, '#f6d38a'); rim.addColorStop(1, '#8a5a1e');
    g.fillStyle = rim; g.beginPath(); g.roundRect(x - 15, y - 17, w + 30, h + 34, 18); g.fill();
    g.fillStyle = '#0d1230'; g.beginPath(); g.roundRect(x - 12, y - 14, w + 24, h + 28, 15); g.fill();
    // the holes of the film run on together with the time
    const roll = (p.cur * 0.7) % 19.6;
    g.save(); g.beginPath(); g.rect(x - 8, y - 14, w + 16, h + 28); g.clip(); g.fillStyle = 'rgba(255,243,214,.6)';
    for (let i = -1; i < 23; i++) for (const yy of [y - 10, y + h + 4]) { g.beginPath(); g.roundRect(x - 2 + i * 19.6 + roll, yy, 9, 6, 2); g.fill(); }
    g.restore();
    const cold = g.createLinearGradient(0, y, 0, y + h); cold.addColorStop(0, '#34457c'); cold.addColorStop(1, '#1b2650'); g.fillStyle = cold; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,201,77,.35)'; g.fillRect(x, y, at(p.end) - x, h);
    const warm = g.createLinearGradient(0, y, 0, y + h); warm.addColorStop(0, '#fff0b0'); warm.addColorStop(0.3, '#ffcf5a'); warm.addColorStop(1, '#ef9a2c'); g.fillStyle = warm; g.fillRect(x, y, at(p.cur) - x, h);
    g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y + 2, w, 9);
    for (let i = 0; i < 10; i++) {
      const xx = at(i * 60);
      if (i) { g.fillStyle = 'rgba(20,27,52,.55)'; g.fillRect(xx - 1.5, y, 3, h); }
      text(g, String(10 - i), xx + w / 20, y + h / 2 + 1, 23, { color: p.cur > i * 60 + 30 ? INK : 'rgba(255,243,214,.55)' });
    }
    if (p.floor) { // the film does not reach back this far any more
      g.fillStyle = 'rgba(20,27,52,.78)'; g.fillRect(x, y, at(p.floor) - x, h);
      g.fillStyle = CORAL; g.fillRect(at(p.floor) - 2, y - 6, 4, h + 12);
    }
    let mask = 0;
    for (const s of p.hist) if (s.loot !== mask) { g.fillStyle = CORAL; g.beginPath(); g.arc(at(s.n), y + 2, 7, 0, 7); g.fill(); g.strokeStyle = CREAM; g.lineWidth = 2.5; g.stroke(); mask = s.loot; }
    if (p.last.status === 'caught') text(g, '✕', at(p.end), y + h / 2, 32, { color: CORAL, stroke: 8 });
    const hx = at(p.cur), big = this.rewound && this.t < 4 ? 1 + Math.sin(time * 9) * 0.16 : 1, run = this.still < 0.12;
    g.save(); g.globalCompositeOperation = 'lighter'; glow(g, '255,200,110', hx, y + h / 2, run ? 74 : 46, run ? 0.75 : 0.4, 62); g.restore();
    g.fillStyle = INK; g.beginPath(); g.roundRect(hx - 9 * big, y - 18, 18 * big, h + 36, 9); g.fill();
    const head = g.createLinearGradient(hx - 6, 0, hx + 6, 0); head.addColorStop(0, '#ffffff'); head.addColorStop(1, '#f2cf8f');
    g.fillStyle = head; g.beginPath(); g.roundRect(hx - 5 * big, y - 14, 10 * big, h + 28, 5); g.fill();
  }

  hints(g, s) {
    let h = null;
    const { plan, live } = this, id = this.def.id, swap = this.btn('swap');
    if (this.first && !live) h = !this.drawn ? 'Drag anywhere. Time only moves while you draw.' : s.loot & 4 ? 'Now back down the manhole before the clock hits zero!' : this.t < 9 && this.still > 0.6 ? 'Lift your finger and the whole world waits. Grab the donut!' : null;
    if (live && !this.going) h = 'Ten real seconds. No waiting, no rewinding. Drag to start!';
    if (this.rewound && this.fails === 1 && this.t < 5) h = 'Time rewound. Drag the film strip to go back even further.';
    if (id === '2018' && !this.rewound && s.hidden && this.still > 0.5) h = 'You are a box now. Hold WAIT until the guard walks past.';
    this.btn('wait').pulse = id === '2018' && s.hidden;
    if (this.L.duo && !live) {
      const other = plan.who ? s.out : s.p.safe || s.p.home;
      swap.pulse = plan.done || (!!plan.who && s.plate > s.n && this.still > 0.8);
      if (id === 'd40' && plan.who && !plan.lines[0][1]) {
        if (s.p.home) h = 'Pip first! He is tiny: lead him through the vent in the wall.';
        else if (s.plate > s.n) h = 'The gate is open. Now draw the raccoon: he gets the same ten seconds!';
      } else if (id === 'd40' && !plan.who && plan.cur < 30 && this.still > 0.5) h = 'Watch Pip repeat everything while you draw.';
      if (plan.done && !other) h = plan.who ? 'Pip is safe. Now the raccoon!' : 'The raccoon is out. Bring Pip home too!';
      if (this.nudge) h = plan.who ? 'Pip is already down the hole. Draw the raccoon.' : 'He is already down the hole. Draw Pip.';
    }
    if (this.tour) h = this.tour.run.i === 0 && !this.drawn && this.t > 0.6 ? 'On tour you have only ten seconds of film to rewind per city.' : p0(plan) ? 'No film left! Get caught now and it costs a life.' : null;
    if (this.duel?.mode === 'friend' && this.duel.rival && !this.drawn && this.t > 0.6) h = `${this.duel.rival.name} needed ${(this.duel.rival.n / 60).toFixed(1)}s. Be faster!`;
    if (this.show) h = 'This way works. Follow the ghost!';
    if (h) pill(g, h, 360, this.top + H - (this.L.duo || this.tour || !this.btn('hint').hidden ? 92 : 24), 25);
  }

  // the same card once the place itself is painted: the camera arrives, the name lands on it, the loot jumps out
  scenic(g, d, art, y, time) {
    drawPlace(g, art, 98, y + 8, 524, 316, 26, this.t);
    g.fillStyle = '#e0a13a'; g.fillRect(94, y + 322, 532, 6);
    const n = Math.min(1, Math.max(0, this.t - 0.12) / 0.2), z = 1.8 - 0.8 * n * (2 - n);
    g.save(); g.globalAlpha *= n; g.translate(360, y + 246); g.scale(z, z); text(g, d.date.join(d.built ? ' ' : ', '), 0, 0, 58, { stroke: 15, max: 480 }); g.restore();
    text(g, this.live ? 'LIVE HEIST' : '23:59:50', 360, y + 296, 32, { color: this.live ? CORAL : GOLD, stroke: 9 });
    const b = Math.max(0, Math.min(1, (this.t - 0.3) / 0.34)), back = 1 + 2.6 * (b - 1) ** 3 + 1.6 * (b - 1) ** 2, yy = y + 404 + Math.sin(time * 2.4) * 5;
    glow(g, '255,190,70', 360, yy, 130, 0.8);
    if (b) { fit(g, this.scene.prize, 360, yy, 142, 142, { scale: back, rot: Math.sin(time * 1.7) * 0.05 }); shine(g, this.scene.prize, 360, yy, 142, 142, (this.t * 0.6 - 0.4) % 1.8); }
    text(g, d.loot, 360, y + 496, 40, { color: INK, max: 490 });
    paragraph(g, this.live ? 'Ten real seconds, one take. Just the treasure is enough.' : d.tip, 360, y + 538, 460, 25, { color: '#5b4636' });
    corners(g, 90, y, 540, 660, 122, 84);
    text(g, 'TAP TO START', 360, y + 624, 32, { color: CORAL, alpha: 0.65 + 0.35 * Math.sin(time * 5) });
  }

  card(g, time) {
    const q = Math.min(1, this.t / 0.35), e = 1 - (1 - q) ** 3, d = this.def, y = this.app.H / 2 - 330 + (1 - e) * 500;
    g.fillStyle = `rgba(6,9,32,${0.78 * e})`; g.fillRect(-20, -20, 760, this.app.H + 40);
    if (this.t < 0.02 && this.shone !== this.def.id) { this.shone = this.def.id; play('paper', { gain: 0.4 }); }
    g.save(); g.globalAlpha = e; rays(g, 360, y + 290, 760, time, 0.28); g.restore();
    panel(g, 90, y, 540, 660, 34);
    const art = placeOf(d);
    if (art) return this.scenic(g, d, art, y, time);
    const top = g.createLinearGradient(0, y + 4, 0, y + 108); top.addColorStop(0, '#ff8a74'); top.addColorStop(1, '#e8504a');
    g.fillStyle = top; g.beginPath(); g.roundRect(94, y + 4, 532, 104, [30, 30, 0, 0]); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(102, y + 10, 516, 34, [24, 24, 12, 12]); g.fill();
    g.fillStyle = '#e0a13a'; g.fillRect(94, y + 106, 532, 5);
    text(g, d.date.join(d.built ? ' ' : ', '), 360, y + 58, 56, { stroke: 12, max: 490 });
    text(g, this.live ? 'LIVE HEIST' : '23:59:50', 360, y + 146, 34, { color: this.live ? CORAL : '#8a6a4a' });
    const gl = g.createRadialGradient(360, y + 290, 10, 360, y + 290, 170);
    gl.addColorStop(0, 'rgba(255,190,60,.75)'); gl.addColorStop(1, 'rgba(255,190,60,0)');
    g.fillStyle = gl; g.fillRect(180, y + 130, 360, 320);
    const bk = Math.max(0, Math.min(1, (this.t - 0.18) / 0.34)), back = 1 + 2.6 * (bk - 1) ** 3 + 1.6 * (bk - 1) ** 2;
    if (bk) { const yy = y + 288 + Math.sin(time * 2.4) * 6, o = { rot: Math.sin(time * 1.7) * 0.05, scale: back }; fit(g, this.scene.prize, 360, yy, 210, 210, o); shine(g, this.scene.prize, 360, yy, 210, 210, (this.t * 0.6 - 0.3) % 1.8, { rot: o.rot }); for (let i = 0; i < 4; i++) glint(g, 360 + Math.cos(i * 2.4) * 92, yy + Math.sin(i * 2.4) * 74, 24, Math.sin(time * 1.8 + i * 1.6) * 3 - 1.8, time * 0.4); }
    text(g, d.loot, 360, y + 436, 46, { color: INK, max: 480 });
    paragraph(g, this.live ? 'Ten real seconds, one take. Just the treasure is enough.' : d.tip, 360, y + 496, 440, 28, { color: '#5b4636' });
    text(g, 'TAP TO START', 360, y + 606, 34, { color: CORAL, alpha: 0.65 + 0.35 * Math.sin(time * 5) });
  }
}
