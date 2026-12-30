// What every screen outside the heist has in common.
import { drawCity } from './render/sky.js';
import { Buttons, CREAM } from './render/ui.js';
import { sprite } from './assets.js';
import { glow, vignette, quality } from './render/glow.js';
import { play, Band } from './audio/engine.js';
import { save } from './save.js';

// the band keeps playing quietly while walking between menus
let band = null, bandT = 0;
export function menuMusic(dt, world = 0, layers = 2) {
  if (band && band.world !== world) { band.stop(0.4); band = null; }
  if (!band) { band = new Band(world, (l) => l <= menuMusic.layers, { loop: true, gain: 0.8 }); bandT = 0; }
  menuMusic.layers = layers;
  bandT += dt;
  band.run(bandT);
}
export function stopMenu() { band?.stop(0.5); band = null; }

export class Screen {
  constructor(app) { this.app = app; this.t = 0; this.ui = new Buttons(); }
  down(x, y) { const b = this.ui.hit(x, y); this.held = b; if (b) { b.held = true; play('click'); } }
  up(x, y) { const b = this.held; this.held = null; if (!b) return; b.held = false; if (this.ui.hit(x, y) === b) b.on(); }
  update(dt) { this.t += dt; this.ui.update(dt); }
  key(code, on) { if (on && (code === 'Enter' || code === 'Space')) this.ui.list.find((b) => b.main)?.on(); }
  soundButton(y = 60) {
    return { x: 662, y, w: 66, h: 60, icon: save.muted ? 'ui.mute' : 'ui.sound', fill: CREAM, side: '#a9977a', on: () => { this.app.mute(); this.resize(); } };
  }
}

export function drawHideout(g, w, h, dim) {
  if (sprite('calendar-bg')) drawCity(g, w, h, 0.25, 'calendar-bg'); else drawCity(g, w, h, dim);
  if (!quality.low) { // dust that floats in the lamplight
    const t = performance.now() / 1000; g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) { const a = Math.sin(i * 91.7) * 43758.5, r = a - Math.floor(a), y = h - ((t * (9 + r * 16) + i * 71) % (h + 60)) + 30, x = r * w + Math.sin(t * 0.5 + i) * 26; glow(g, '255,205,130', x, y, 3 + r * 7, 0.35 + 0.3 * Math.sin(t * 1.3 + i * 2)); }
    g.restore();
  }
  vignette(g, -20, -20, w + 40, h + 40, 0.5);
}

// the clipboard is often closed inside a game frame; this old way still works there
export function copy(str) {
  const a = Object.assign(document.createElement('textarea'), { value: str });
  a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ }
  a.remove(); return ok;
}

// Asks for a line of text. A real input field: the browser's own prompt() is forbidden inside a game frame.
export function ask({ title, value = '', max = 0, ok = 'OK', long = false }) {
  return new Promise((done) => {
    const box = document.createElement('div'), make = (tag, css, props) => Object.assign(box.firstChild.appendChild(document.createElement(tag)), props, { style: css });
    box.style.cssText = 'position:fixed;inset:0;z-index:9;display:flex;align-items:flex-start;justify-content:center;padding-top:14vh;background:rgba(8,11,36,.82);font:600 20px "Fredoka Variable",sans-serif';
    const card = box.appendChild(document.createElement('form')); card.style.cssText = 'width:min(86vw,420px);box-sizing:border-box;padding:22px;border-radius:22px;border:5px solid #141b34;background:#fff3d6;color:#141b34;text-align:center';
    make('div', 'margin-bottom:14px;font:400 22px "Titan One"', { textContent: title });
    const field = make(long ? 'textarea' : 'input', 'width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:3px solid #141b34;background:#fff;color:#141b34;font:600 20px "Fredoka Variable",sans-serif;resize:none', { value, rows: 4, autocomplete: 'off', spellcheck: false });
    if (max) field.maxLength = max;
    const btn = 'margin:16px 6px 0;padding:12px 26px;border:3px solid #141b34;border-radius:14px;font:400 20px "Titan One";cursor:pointer;';
    make('button', `${btn}background:#fff;color:#141b34`, { type: 'button', textContent: 'CANCEL', onclick: () => end(null) });
    make('button', `${btn}background:#ff6b57;color:#fff3d6`, { type: 'submit', textContent: ok });
    const end = (v) => { box.remove(); done(v); };
    card.onsubmit = (e) => { e.preventDefault(); end(field.value); };
    box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') end(null); });
    box.addEventListener('keyup', (e) => e.stopPropagation());
    document.body.append(box); field.focus(); field.select();
  });
}

// Shares a few lines of text: the share sheet on a phone, the clipboard everywhere else. Tells what happened.
export async function tell(line) {
  try {
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { await navigator.share({ text: line }); return ''; }
    await navigator.clipboard.writeText(line); return 'COPIED!';
  } catch (e) { if (e.name === 'AbortError') return ''; if (copy(line)) return 'COPIED!'; }
  await ask({ title: 'Copy this and send it', value: line, ok: 'DONE', long: true }); return '';
}
