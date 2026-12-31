// What a shared heist looks like from the other side: the dare, and who was faster in the end.
import { LEVELS } from './levels.js';
import { Screen, menuMusic, stopMenu, tell } from './base.js';
import { drawCity } from './render/sky.js';
import { text, panel, paragraph, pill, INK, GOLD, CREAM, CORAL, TEAL, BODY } from './render/ui.js';
import { Sparks } from './render/fx.js';
import { fit, stamp } from './assets.js';
import { play } from './audio/engine.js';
import { save, store, stars } from './save.js';
import { check, styleOf } from './feats.js';
import { raccoon } from './shop.js';
import { encode, decode, ready, ghostOf, HOME } from './share.js';
import { thumb, author, shareHeist, SLOTS } from './build.js';

const sec = (n) => `${(n / 60).toFixed(1)}s`;
// the heist inside a code, ready to play
export const defOf = (d) => (d.def ? ready(d.def, d.author, `code-${d.code.slice(0, 12)}`) : LEVELS[d.level]);
const titleOf = (d) => (d.def ? d.def.name || 'THE NAMELESS JOB' : `${LEVELS[d.level].loot.toUpperCase()}, ${LEVELS[d.level].date.join(' ')}`);

// somebody opened a link or typed a code
export class Challenge extends Screen {
  constructor(app, { code }) { super(app); this.d = decode(code); this.def = this.d && defOf(this.d); this.resize(); }
  resize() {
    const y = this.app.H - 100, own = !!this.d?.def;
    const leave = () => { stopMenu(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); this.app.go('title'); };
    this.ui.set([
      { x: 78, y, w: 100, h: 104, icon: 'ui.home', sub: 'HOME', fill: CREAM, side: '#a9977a', on: leave }, this.soundButton(),
      { x: own ? 236 : 0, y, w: 180, h: 104, label: 'REMIX', size: 36, fill: TEAL, side: '#2b7f78', hidden: !own || save.mine.length >= SLOTS, on: () => { save.mine.push({ c: encode({ def: this.d.def }) }); store(); stopMenu(); this.app.go('editor', { slot: save.mine.length - 1 }); } },
      { x: own ? 518 : 420, y, w: own ? 356 : 550, h: 112, label: 'I CAN DO IT', main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, size: 46, on: () => { stopMenu(); this.app.go('play', { def: this.def, duel: { mode: 'friend', code: this.d.code, rival: this.d.ghost && { ...this.d.ghost, name: this.d.author || 'SOMEBODY' } } }); } },
    ]);
  }
  key(code, on) { super.key(code, on); if (on && code === 'Escape') this.ui.list[0].on(); }
  update(dt) { super.update(dt); menuMusic(dt, this.def?.world || 0, 3); }
  draw(g) {
    const { H } = this.app, t = this.app.time, { d } = this, e = 1 - (1 - Math.min(1, this.t / 0.4)) ** 3, mid = H / 2 - 40;
    drawCity(g, 720, H, 0.55);
    const who = d.author || 'SOMEBODY';
    text(g, who, 360, 76, 62, { color: GOLD, stroke: 15, max: 560 }); text(g, d.def ? 'built a heist and dares you' : 'dares you', 360, 132, 30, { stroke: 8 });
    g.save(); g.translate(360, mid); g.rotate(-0.02); g.scale(0.7 + e * 0.3, 0.7 + e * 0.3); g.globalAlpha = e;
    panel(g, -230, -350, 460, 700, 30);
    if (d.def) thumb(g, d.code, d.def, 0, -36, 390, 546); else { fit(g, `loot.${this.def.id}`, 0, -60 + Math.sin(t * 2.4) * 6, 330, 330); paragraph(g, this.def.tip, 0, 170, 400, 28, { color: '#5b4636' }); }
    text(g, titleOf(d), 0, 296, 38, { color: INK, max: 420 });
    g.restore();
    if (d.ghost) {
      const y = H - 256; panel(g, 90, y - 48, 540, 96, 28, '#26345e', INK, 6);
      stamp(g, 'raccoon.run_r0', 146, y + 40, 92); text(g, `${who} did it in`, 196, y - 18, 25, { align: 'left', font: BODY, weight: 600, max: 250 }); for (let i = 0; i < 3; i++) fit(g, i < stars(d.ghost.loot) ? 'ui.star' : 'ui.star_empty', 212 + i * 38, y + 18, 34, 34);
      text(g, sec(d.ghost.n), 540, y + 2, 62, { color: GOLD, stroke: 13 });
    }
    this.ui.draw(g, t);
  }
}

// a: { def, duel, hist } for a heist that has just been finished
export class Duel extends Screen {
  constructor(app, { def, duel, hist }) {
    super(app); Object.assign(this, { def, duel, hist });
    this.me = { n: hist.length - 1, loot: hist[hist.length - 1].loot }; this.fx = new Sparks();
    const r = duel.rival, a = stars(this.me.loot), b = r && stars(r.loot);
    // more loot beats a better time
    this.won = !r || a > b || (a === b && this.me.n < r.n); this.even = r && a === b && this.me.n === r.n;
    if (duel.mode === 'test') {
      const m = save.mine[duel.slot], d = decode(m.c); // the best run is the one that travels with the code
      if (!m.g || a > stars(m.loot || 0) || (a === stars(m.loot || 0) && this.me.n < m.n)) { m.n = this.me.n; m.loot = this.me.loot; m.g = encode({ def: d.def, author: author(), ghost: ghostOf(hist) }); this.better = true; }
      if (!save.built) { save.built = 1; } else if (!m.counted) save.built++;
      m.counted = 1; store(); check();
    } else { check({ d: {}, st: styleOf(hist) }); }
    this.resize();
  }
  resize() {
    const y = this.app.H - 92, test = this.duel.mode === 'test', small = { w: 100, h: 100 };
    this.ui.set([
      { ...small, x: 66, y, icon: 'ui.home', sub: test ? 'EDIT' : 'HOME', fill: CREAM, side: '#a9977a', on: () => { stopMenu(); if (test) this.app.go('editor', { slot: this.duel.slot }); else { if (location.hash) history.replaceState(null, '', location.pathname + location.search); this.app.go('title'); } } },
      { ...small, x: 180, y, icon: 'ui.rewind', sub: 'AGAIN', fill: TEAL, side: '#2b7f78', on: () => { stopMenu(); this.app.go('play', { def: this.def, duel: this.duel }); } },
      { ...small, x: 294, y, icon: 'ui.play', sub: 'WATCH', fill: GOLD, on: () => { stopMenu(); this.app.go('replay', { def: this.def, hist: this.hist, duel: this.duel }); } },
      { x: 532, y, w: 336, h: 104, label: this.said || (test ? 'SHARE IT' : 'DARE BACK'), size: 42, main: true, pulse: true, fill: CORAL, side: '#a93d35', color: CREAM, on: () => this.share() },
    ]);
  }
  async share() {
    if (this.duel.mode === 'test') { const m = save.mine[this.duel.slot]; this.said = await shareHeist(m.g, this.def.headline, m.n); } else {
      const d = decode(this.duel.code), code = encode({ def: d.def, level: d.level, author: author(), ghost: ghostOf(this.hist) }), r = this.duel.rival;
      this.said = await tell(`${titleOf(d)}: I did it in ${sec(this.me.n)}${r && this.won && !this.even ? `, faster than ${r.name}` : ''}. Your turn! ${HOME}#${code}`);
    }
    this.resize(); setTimeout(() => { this.said = ''; if (this.app.screen === this) this.resize(); }, 1800);
  }
  key(code, on) { super.key(code, on); if (on && code === 'Escape') this.ui.list[0].on(); }
  update(dt) {
    super.update(dt); this.fx.update(dt); menuMusic(dt, this.def.world, this.won ? 3 : 1);
    if (!this.hit && this.t > 0.7) { this.hit = true; play(this.won ? 'star' : 'crash', { gain: 0.7 }); this.app.shake = 0.5; if (this.won) this.fx.confetti(720, 90); }
  }
  draw(g) {
    const { H } = this.app, t = this.app.time, { me, duel, won } = this, r = duel.rival, k = Math.min(1, Math.max(0, (this.t - 0.6) / 0.2)), y = H * 0.44;
    drawCity(g, 720, H, 0.55);
    text(g, duel.mode === 'test' ? 'IT CAN BE DONE!' : !r ? 'GOT AWAY!' : this.even ? 'DEAD HEAT!' : won ? (stars(me.loot) > stars(r.loot) ? 'RICHER!' : 'FASTER!') : stars(me.loot) < stars(r.loot) ? 'NOT ENOUGH' : 'STILL SLOWER', 360, 150, 92, { color: won || this.even ? GOLD : CORAL, stroke: 22, max: 640, alpha: k });
    text(g, duel.mode === 'test' ? this.def.headline : duel.code ? titleOf(decode(duel.code)) : this.def.loot, 360, 232, 34, { stroke: 9, max: 640 });
    const step = `dance_${Math.floor((t * 6) / Math.PI) % 2 ? 'a' : 'b'}`;
    const side = (x, name, q, best, pose, hat) => {
      panel(g, x - 150, y - 190, 300, 480, 30, best ? CREAM : '#8fa0bd', best ? GOLD : INK, best ? 9 : 6);
      raccoon(g, pose, x, y + 70 - (best ? Math.abs(Math.sin(t * 6)) * 14 : 0), 230, {}, hat === undefined ? undefined : { hat });
      text(g, name, x, y + 112, 32, { color: INK, max: 260 }); text(g, sec(q.n), x, y + 172, 70, { color: best ? CORAL : '#4a5878' });
      for (let i = 0; i < 3; i++) fit(g, i < stars(q.loot) ? 'ui.star' : 'ui.star_empty', x - 56 + i * 56, y + 240, 50, 50);
    };
    if (r) { side(190, 'YOU', me, won || this.even, won || this.even ? step : 'panic'); side(530, r.name, r, !won || this.even, won && !this.even ? 'sweat' : step, 0); text(g, 'VS', 360, y + 30, 58, { color: CORAL, stroke: 15 }); } else side(360, 'YOU', me, true, step);
    const gap = r ? Math.abs(me.n - r.n) : 0;
    pill(g, duel.mode === 'test' ? 'Your ghost travels with the code. Send it to somebody who thinks he is fast.' : !r ? 'Send it on!' : this.even ? 'The very same step. Who copied whom?' : stars(me.loot) !== stars(r.loot) ? (won ? 'More loot wins!' : `${r.name} took more loot.`) : won ? `${sec(gap)} faster. Rub it in!` : `Only ${sec(gap)} behind. Again?`, 360, y + 350, 28);
    this.fx.draw(g); this.ui.draw(g, t);
  }
}
