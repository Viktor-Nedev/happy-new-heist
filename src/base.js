// What every screen outside the heist has in common.
import { drawCity } from './render/sky.js';
import { Buttons, CREAM } from './render/ui.js';
import { sprite } from './assets.js';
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
}

// the clipboard is often closed inside a game frame; this old way still works there
export function copy(str) {
  const a = Object.assign(document.createElement('textarea'), { value: str });
  a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand('copy'); } catch { /* no clipboard at all */ }
  a.remove(); return ok;
}

// Shares a few lines of text: the share sheet on a phone, the clipboard everywhere else. Tells what happened.
export async function tell(line) {
  try {
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { await navigator.share({ text: line }); return ''; }
    await navigator.clipboard.writeText(line); return 'COPIED!';
  } catch (e) { return e.name === 'AbortError' ? '' : copy(line) ? 'COPIED!' : 'SORRY'; }
}
