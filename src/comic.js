// The story between the chapters: four painted pictures, a slow camera and one line under each of them.
// A film of the same name is shown instead, and without either of them the game simply goes on.
import { Screen, menuMusic, stopMenu } from './base.js';
import { sprite } from './assets.js';
import { text, wrap, CREAM, GOLD, BODY } from './render/ui.js';
import { Snow } from './render/fx.js';
import { vignette, glow, bloom } from './render/glow.js';
import { play } from './audio/engine.js';

const STORY = {
  intro: { sheet: 'comic-1', world: 0, say: ['Every New Year\u2019s Eve, at 23:59:50, the whole world looks up.', 'For exactly ten seconds, nobody is watching.', 'Almost nobody.', 'Ten seconds are plenty.'], sound: ['boom', 'hide', 'clock', 'treasure'] },
  stolen: { sheet: 'comic-2', world: 2, say: ['Three. Two. One... and nothing fell.', 'No ball, no midnight. No midnight, no January.', 'Best night of my life!', 'Somebody is still waiting for the new year.'], sound: ['whew', 'clock', 'treasure', 'hide'] },
  returned: { sheet: 'comic-3', world: 2, say: ['One last job. This time in the other direction.', 'And then, at last, it was midnight.', 'Nobody saw who brought it back. Well. Nobody big.', 'But somewhere in the world it is still 23:59:50...'], sound: ['lever', 'boom', 'cheer', 'clock'] },
};
// where the camera starts and where it goes: x, y from the middle, zoom
const MOVES = [[[0, -0.5, 1.28], [0, 0.4, 1.1]], [[-0.4, 0.5, 1.34], [0.3, 0, 1.12]], [[0.3, 0.2, 1.1], [-0.2, -0.2, 1.36]], [[-0.5, -0.1, 1.3], [0.4, 0.1, 1.1]]];
const LONG = 3.6, CUT = 0.42;

export const hasComic = (name) => !!(STORY[name] && [0, 1, 2, 3].every((i) => sprite(`${STORY[name].sheet}.${i}`)));

export class Comic extends Screen {
  constructor(app, { name, then }) { super(app); this.story = STORY[name]; this.then = then; this.i = 0; this.at = 0; this.snow = new Snow(50); this.sound(); }
  sound() { play(this.story.sound[this.i], { gain: 0.4 }); if (this.i) play('paper', { gain: 0.5 }); }
  next() { if (this.over) return; if (this.i > 2) { this.over = true; stopMenu(); return this.then(); } this.i++; this.at = 0; this.sound(); }
  down(x, y) { if (this.t < 0.3) return; play('click', { gain: 0.5 }); if (x > 500 && y > this.app.H - 110) { this.i = 3; this.at = LONG; return this.next(); } if (this.at > 0.35) this.next(); }
  key(code, on) { if (!on) return; if (code === 'Escape') { this.i = 3; this.next(); } else if (code === 'Space' || code === 'Enter') this.next(); }
  update(dt) { super.update(dt); this.at += dt; menuMusic(dt, this.story.world, Math.min(3, this.i + 1)); if (this.at > LONG) this.next(); }

  // one picture, slowly passing by
  page(g, i, at, H) {
    const s = sprite(`${this.story.sheet}.${i}`), [a, b] = MOVES[i], q = Math.min(1, at / (LONG + 0.4)), e = q * (2 - q), v = (n) => a[n] + (b[n] - a[n]) * e, k = Math.max(720 / s.w, H / s.h) * v(2), w = s.w * k, h = s.h * k;
    g.drawImage(s.img, 360 - w / 2 - (v(0) * (w - 720)) / 2, H / 2 - h / 2 - (v(1) * (h - H)) / 2, w, h);
  }
  draw(g) {
    const { H } = this.app, t = this.app.time, { i, at } = this, c = this.i ? Math.min(1, at / CUT) : 1, e = 1 - (1 - c) ** 3, dir = i % 2 ? 1 : -1;
    if (c < 1) { g.save(); g.translate(-dir * e * 200, 0); this.page(g, i - 1, LONG, H); g.restore(); g.fillStyle = `rgba(6,8,28,${e * 0.6})`; g.fillRect(-20, -20, 760, H + 40); }
    // the new picture slides over the old one behind a slanted golden edge
    g.save(); const x = dir * (1 - e) * 860, edge = 120 * (1 - e);
    g.beginPath(); g.moveTo(x - 30 - edge, -20); g.lineTo(x + 750 - edge, -20); g.lineTo(x + 750 + edge, H + 20); g.lineTo(x - 30 + edge, H + 20); g.closePath();
    if (c < 1) { g.strokeStyle = '#ffd98a'; g.lineWidth = 16; g.stroke(); } g.clip(); g.translate(x * 0.35, 0); this.page(g, i, at, H); g.restore();
    glow(g, '255,190,90', 360, H * 0.4, 520, 0.08 + 0.04 * Math.sin(t * 2));
    bloom(g, 0.45); this.snow.draw(g, 720, H, t); vignette(g, -20, -20, 760, H + 40, 0.55);
    const bar = 70; g.fillStyle = '#070a1c'; g.fillRect(-20, -20, 760, bar + 20); g.fillRect(-20, H - bar - 90, 760, bar + 110); g.fillStyle = '#e0a13a'; g.fillRect(-20, bar - 2, 760, 3); g.fillRect(-20, H - bar - 91, 760, 3);
    // the words come one after the other
    const words = this.story.say[i], lines = wrap(g, words, 640, 33, BODY, 700), shown = Math.max(0, at - 0.25) * 34;
    let n = 0;
    lines.forEach((l, k) => { const part = l.slice(0, Math.max(0, Math.floor(shown - n))); n += l.length; g.save(); g.font = `700 33px ${BODY}`; const w = g.measureText(l).width; g.restore(); if (part) text(g, part, 360 - w / 2, H - 108 + (k - (lines.length - 1) / 2) * 42, 33, { font: BODY, weight: 700, align: 'left', color: CREAM }); });
    for (let k = 0; k < 4; k++) { g.fillStyle = k <= i ? GOLD : 'rgba(255,243,214,.25)'; g.beginPath(); g.arc(40 + k * 26, H - 34, 6, 0, 7); g.fill(); }
    text(g, 'SKIP \u25b8', 650, H - 34, 26, { color: GOLD, alpha: 0.8 });
  }
}
