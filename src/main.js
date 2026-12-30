import '@fontsource/titan-one';
import '@fontsource-variable/fredoka';
import '@fontsource/playfair-display/900.css';
import '@fontsource/playfair-display/700-italic.css';
import '@fontsource/unifrakturcook';
import { loadSprites, sprites } from './assets.js';
import { loadAudio, unlock, setMuted, hush, audioState } from './audio/engine.js';
import { save, store } from './save.js';
import { pointer } from './render/ui.js';
import { iris, quality } from './render/glow.js';
import { Loading, Title, Years, Paper, Daily, Shop, Movie, Ending, Finale, Epilogue } from './screens.js';
import { Play } from './play.js';
import { Replay } from './replay.js';
import { loadDaily, daily } from './daily.js';
import { loadMovies } from './movies.js';
import { Tour, loadTour } from './tour.js';
import { drawNews, check } from './feats.js';
import { Lair, Feats } from './lair.js';
import { Workshop, Editor } from './build.js';
import { Challenge, Duel } from './duel.js';
import { Comic } from './comic.js';
import { decode } from './share.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d', { alpha: false });

export const app = {
  g, W: 720, H: 1280, k: 1, time: 0, screen: null, fade: 0, shake: 0, cap: 2,
  screens: { title: Title, years: Years, play: Play, replay: Replay, paper: Paper, daily: Daily, shop: Shop, movie: Movie, comic: Comic, ending: Ending, finale: Finale, tour: Tour, lair: Lair, feats: Feats, epilogue: Epilogue, build: Workshop, editor: Editor, challenge: Challenge, duel: Duel },

  // the picture closes around the last touch and opens again around `focus`, or around the middle
  go(name, args = {}) {
    if (this.next) return;
    this.next = { name, args }; this.eye = [this.tx ?? 360, this.ty ?? this.H / 2];
  },
  mute() { save.muted = !save.muted; store(); setMuted(save.muted); },
};

function resize() {
  const vw = innerWidth, vh = innerHeight;
  // tall phones get extra height, everything else is letterboxed at 9:16
  app.H = Math.round(Math.max(1280, Math.min(1560, (720 * vh) / vw)));
  const css = Math.min(vw / app.W, vh / app.H);
  app.css = css;
  app.k = Math.min(css * Math.min(devicePixelRatio || 1, 2), app.cap);
  canvas.style.width = `${app.W * css}px`; canvas.style.height = `${app.H * css}px`;
  canvas.width = Math.round(app.W * app.k); canvas.height = Math.round(app.H * app.k);
  app.screen?.resize?.();
}
addEventListener('resize', resize);
addEventListener('orientationchange', resize);

const at = (e) => { const r = canvas.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * app.W, ((e.clientY - r.top) / r.height) * app.H]; };
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); unlock(); [app.tx, app.ty] = at(e); try { canvas.setPointerCapture(e.pointerId); } catch { /* synthetic */ } if (!app.next) app.screen?.down?.(...at(e), e.pointerId); });
canvas.addEventListener('pointermove', (e) => { const p = at(e); if (e.pointerType === 'mouse') [pointer.x, pointer.y] = p; app.screen?.move?.(...p, e.pointerId); });
canvas.addEventListener('pointerleave', () => { pointer.x = pointer.y = -1; });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => { unlock(); app.screen?.up?.(...at(e), e.pointerId, n === 'pointercancel'); });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.repeat && e.code !== 'ArrowLeft') return; unlock(); if (e.code === 'KeyM') return app.mute(); if (['Space', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); app.screen?.key?.(e.code, true); });
addEventListener('keyup', (e) => app.screen?.key?.(e.code, false));
document.addEventListener('visibilitychange', () => hush(document.hidden));

let last = 0, slow = 0, crawl = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000 || 0);
  last = now;
  tick(dt);
  // a phone that cannot keep up gets the same game with fewer lights
  if (!quality.low && dt > 0 && app.name) { slow = Math.max(0, slow + (dt > 0.027 && dt < 0.09 ? 1 : -0.7)); if (slow > 90) quality.low = true; }
  // still under 25 pictures a second after that: from the next screen on a smaller canvas
  if (quality.low && app.cap > 1 && dt > 0) { crawl = Math.max(0, crawl + (dt > 0.041 && dt < 0.1 ? 1 : -0.7)); if (crawl > 60) app.cap = 1; }
}

export function tick(dt) {
  app.time += dt;
  if (app.next) {
    app.fade = Math.min(1, app.fade + dt * 4.2);
    if (app.fade >= 1) {
      const { name, args } = app.next;
      app.screen?.leave?.();
      app.next = null; app.screen = null;
      if (app.k > app.cap) resize();
      app.screen = new app.screens[name](app, args);
      app.name = name; app.eye = app.screen.focus?.() || [360, app.H * 0.45];
    }
  } else app.fade = Math.max(0, app.fade - dt * 2.6);
  app.shake = Math.max(0, app.shake - dt * 2.4);
  app.screen.update(dt);
  const s = app.shake * app.shake * 16;
  g.setTransform(app.k, 0, 0, app.k, (Math.random() - 0.5) * s * app.k, (Math.random() - 0.5) * s * app.k);
  g.fillStyle = '#0a1030'; g.fillRect(-20, -20, app.W + 40, app.H + 40);
  app.screen.draw(g);
  drawNews(g, dt);
  if (app.fade > 0) iris(g, app.W, app.H, ...app.eye, app.next ? app.fade : app.fade ** 1.5);
}

resize();
app.screen = new Loading(app);
setMuted(save.muted);
requestAnimationFrame(frame);
if (import.meta.env.DEV) window.__heist = { app, tick, audioState, save, daily, sprites };

const load = app.screen;
Promise.all([
  loadSprites(() => load.tick(), (n) => load.expect(n)),
  loadAudio(() => load.tick()),
  loadDaily(), loadMovies(), loadTour(),
  ...['400 40px "Titan One"', '600 20px "Fredoka Variable"', '900 40px "Playfair Display"', 'italic 700 20px "Playfair Display"', '700 40px "UnifrakturCook"'].map((f) => document.fonts.load(f).catch(() => {})),
]).finally(() => { setMuted(save.muted); check({}, true); if (!dared()) app.go('title'); });

// a link with a heist in it opens that heist
function dared() { const d = location.hash.length > 8 && decode(location.hash); if (d) app.go('challenge', { code: d.code }); return !!d; }
addEventListener('hashchange', dared);
