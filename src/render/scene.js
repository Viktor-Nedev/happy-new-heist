// Draws one level at any moment of its ten seconds: floor, walls, furniture, crew, flashlights, darkness.
import { TILE, COLS, ROWS, W, H, WATCHERS, SMOKE_STEPS, raycast, laserOn, laserSoon, sees, capLeft } from '../sim.js';
import { WORLDS } from '../levels.js';
import { sprite, stamp, fit } from '../assets.js';
import { raccoon } from '../shop.js';

const RISE = 28; // how tall walls look
const TAU = Math.PI * 2;

const THEME = [
  { tile: 384, a: '#dcc9a4', b: '#7fa3a0', top: '#5b3b31', edge: '#7d5443', face: '#c9774f', face2: '#b9653f', trim: '#f2d08b', dark: '#2b1a1c' },
  { tile: 576, a: '#a9b8b8', b: '#93a5a8', top: '#24405a', edge: '#37607f', face: '#3f7f8a', face2: '#34707b', trim: '#e2bf6b', dark: '#101f33' },
  { tile: 576, a: '#6b4733', b: '#5d3c2b', top: '#2e2a45', edge: '#4a4468', face: '#7a4a3a', face2: '#6b3e31', trim: '#e9b65a', dark: '#171426' },
  { tile: 576, a: '#7d8aa0', b: '#717e94', top: '#25324c', edge: '#3c5072', face: '#4a6f8c', face2: '#416280', trim: '#d9c08a', dark: '#141d30' },
  { tile: 576, a: '#9a5f4a', b: '#8d5543', top: '#6b2f2b', edge: '#93463b', face: '#d9a441', face2: '#c78f33', trim: '#fff0c8', dark: '#2a1417' },
  { tile: 576, a: '#4f6f60', b: '#456455', top: '#1f3a35', edge: '#35594f', face: '#d8c9a3', face2: '#c6b58c', trim: '#e2bf6b', dark: '#10211f' },
  { tile: 576, a: '#6f8ea6', b: '#658399', top: '#1d3557', edge: '#3b6a94', face: '#9fd4e6', face2: '#86c1d8', trim: '#ffffff', dark: '#14263f' },
  { tile: 576, a: '#b99a6d', b: '#a98c62', top: '#14424a', edge: '#1f6670', face: '#e8743b', face2: '#d8622d', trim: '#ffd166', dark: '#122a30' },
  { tile: 576, a: '#5c6b85', b: '#526079', top: '#2b2a3c', edge: '#4c4a63', face: '#8c4a3c', face2: '#7a3e32', trim: '#c9b48f', dark: '#171624' },
];
const BULBS = ['#ffd166', '#ff6b57', '#5fd6c4', '#fff3d6'];

const make = (w, h, k) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  return [c, g];
};
// Radial gradients are slow to build every frame, so every glow is one pre-drawn sprite.
const glowSprite = (rgb, stops) => {
  const [c, g] = make(128, 128, 1), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of stops) q.addColorStop(at, `rgba(${rgb},${a})`);
  g.fillStyle = q; g.fillRect(0, 0, 128, 128);
  return c;
};
const HOLE = glowSprite('0,0,0', [[0, 1], [0.45, 0.6], [1, 0]]);
const WARM = glowSprite('255,170,70', [[0, 0.3], [1, 0]]);
const GOLDEN = glowSprite('255,217,120', [[0, 0.6], [1, 0]]);
const RAYS = (() => {
  const [c, g] = make(120, 120, 2);
  g.translate(60, 60); g.fillStyle = 'rgba(255,233,170,.2)';
  for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(0, 0); g.lineTo(56, -8); g.lineTo(56, 8); g.fill(); }
  return c;
})();
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

export class Scene {
  constructor(L, scale) {
    this.L = L;
    this.world = L.def.world;
    this.id = WORLDS[this.world].id;
    this.k = Math.max(1, Math.min(2, scale));
    this.th = THEME[this.world];
    this.prize = L.def.prize || `loot.${L.def.id}`;
    this.style = this.world % 3;
    this.belts = belts(L);
    this.lanterns = [];
    this.buildFloor();
    this.buildWalls();
    [this.dark, this.dg] = make(W, H, 0.5);
  }

  wall(c, r) { return c < 0 || r < 0 || c >= COLS || r >= ROWS || this.L.def.map[r][c] === '#'; }

  buildFloor() {
    const [c, g] = make(W, H, this.k), t = this.th;
    const tex = sprite(`floor.${this.id}`);
    if (tex) {
      const size = t.tile; // the bakery's painted tiles line up with the walls
      for (let y = 0; y < H; y += size) for (let x = 0; x < W; x += size) g.drawImage(tex.img, x, y, size + 0.5, size + 0.5);
    } else {
      for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
        g.fillStyle = this.world === 2 ? (r % 2 ? t.a : t.b) : (q + r) % 2 ? t.a : t.b;
        g.fillRect(q * TILE, r * TILE, TILE, TILE);
        g.fillStyle = `rgba(20,20,49,${0.03 + hash(q, r) * 0.07})`;
        g.fillRect(q * TILE, r * TILE, TILE, TILE);
        g.strokeStyle = 'rgba(20,27,49,.16)'; g.lineWidth = 1.5;
        g.strokeRect(q * TILE + 0.5, r * TILE + 0.5, TILE, TILE);
      }
    }
    if (this.L.icy) this.rink(g);
    // soft contact shadows where the floor meets walls
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      if (this.wall(q, r)) continue;
      const x = q * TILE, y = r * TILE;
      const side = (x0, y0, x1, y1, a) => {
        const s = g.createLinearGradient(x0, y0, x1, y1);
        s.addColorStop(0, `rgba(10,12,36,${a})`); s.addColorStop(1, 'rgba(10,12,36,0)');
        g.fillStyle = s; g.fillRect(x, y, TILE, TILE);
      };
      if (this.wall(q, r - 1)) side(0, y, 0, y + 34, 0.55);
      if (this.wall(q - 1, r)) side(x, 0, x + 20, 0, 0.35);
      if (this.wall(q + 1, r)) side(x + TILE, 0, x + TILE - 20, 0, 0.35);
    }
    this.floor = c;
  }

  // frozen floor: pale and shiny, with a rim of snow and a few old skate marks
  rink(g) {
    const { ice } = this.L, is = (c, r) => c >= 0 && r >= 0 && c < COLS && r < ROWS && ice[r * COLS + c];
    const all = g.createLinearGradient(0, 0, W, H);
    for (let i = 0; i <= 10; i++) all.addColorStop(i / 10, i % 2 ? '#8fcfe8' : '#c4edf9');
    g.globalAlpha = 0.86; g.fillStyle = all; g.beginPath();
    for (let r = 0; r < ROWS; r++) for (let c = 0, n = 0; c <= COLS; c++) { if (is(c, r)) n++; else if (n) { g.rect((c - n) * TILE, r * TILE, n * TILE, TILE); n = 0; } }
    g.fill(); g.globalAlpha = 1;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!is(c, r)) continue;
      const x = c * TILE, y = r * TILE, h = hash(c + 3, r + 5);
      g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineCap = 'round'; g.lineWidth = 2;
      if (h > 0.45) { g.beginPath(); g.moveTo(x + 6 + h * 14, y + 40); g.quadraticCurveTo(x + 20, y + 22, x + 30 + h * 14, y + 8); g.stroke(); }
      if (h < 0.3) { g.strokeStyle = 'rgba(60,120,160,.35)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x + 24, y + 60, 34 + h * 30, -2, -1.1); g.stroke(); }
      g.fillStyle = '#f4fbff';
      const rim = (dc, dr) => { if (is(c + dc, r + dr) || this.wall(c + dc, r + dr)) return; for (let i = 0; i < 4; i++) { const k = 6 + hash(c * 7 + i, r * 3 + dc) * 6; g.beginPath(); g.ellipse(x + 24 + dc * 24 + (dr ? i * 14 - 21 : 0), y + 24 + dr * 24 + (dc ? i * 14 - 21 : 0), dr ? 10 : k * 0.7, dr ? k * 0.7 : 10, 0, 0, TAU); g.fill(); } };
      rim(1, 0); rim(-1, 0); rim(0, 1); rim(0, -1);
    }
  }

  buildWalls() {
    const t = this.th;
    this.rows = [];
    for (let r = 0; r < ROWS; r++) {
      const [c, g] = make(W, TILE + RISE, this.k);
      let run = 0;
      for (let q = 0; q < COLS; q++) {
        if (!this.wall(q, r)) { run = 0; continue; }
        const x = q * TILE, open = r + 1 < ROWS && !this.wall(q, r + 1);
        g.fillStyle = t.top;
        g.fillRect(x, 0, TILE + 0.5, TILE + (open ? 0 : RISE));
        g.fillStyle = `rgba(255,255,255,${0.02 + hash(q, r + 9) * 0.035})`;
        g.fillRect(x + 3, 3, TILE - 6, TILE - 6);
        g.fillStyle = t.edge;
        if (!this.wall(q, r - 1)) g.fillRect(x, 0, TILE + 0.5, 5);
        if (!this.wall(q - 1, r)) g.fillRect(x, 0, 4, TILE);
        if (!this.wall(q + 1, r)) g.fillRect(x + TILE - 4, 0, 4, TILE);
        if (!open) continue;
        const y = TILE;
        g.fillStyle = t.face; g.fillRect(x, y, TILE + 0.5, RISE);
        g.fillStyle = t.face2;
        if (this.style === 0) { g.fillRect(x + 12, y, 12, RISE); g.fillRect(x + 36, y, 12, RISE); }
        else if (this.style === 1) { g.fillRect(x + 6, y + 7, TILE - 12, RISE - 16); }
        else for (let i = 0; i < 3; i++) { g.fillRect(x + ((i % 2) * 24), y + i * 11, 23, 10); }
        g.fillStyle = t.trim; g.fillRect(x, y - 3, TILE + 0.5, 5);
        g.fillStyle = t.dark; g.fillRect(x, y + RISE - 6, TILE + 0.5, 6);
        const s = g.createLinearGradient(0, y, 0, y + RISE);
        s.addColorStop(0, 'rgba(10,12,36,0)'); s.addColorStop(1, 'rgba(10,12,36,.38)');
        g.fillStyle = s; g.fillRect(x, y, TILE + 0.5, RISE);
        if (run++ % 4 === 1 && q > 0 && q < COLS - 1) this.lanterns.push({ x: x + 24, y: r * TILE + 22, base: (r + 1) * TILE });
      }
      this.rows.push(c);
    }
  }

  // --------------------------------------------------------------------------------- one frame
  // v: { s, p (previous state for smooth motion), f 0..1, time, lights 0..1 (1 = midnight), hist, cur, alarm, party }
  draw(g, v) {
    const { L } = this, { s } = v;
    g.drawImage(this.floor, 0, 0, W, H);
    this.ground(g, v);

    const list = [];
    this.rows.forEach((c, r) => { if (L.def.map[r].includes('#')) list.push([(r + 1) * TILE - 2, () => g.drawImage(c, 0, r * TILE - (r === ROWS - 1 ? 0 : RISE), W, TILE + RISE)]); });
    for (const n of this.lanterns) list.push([n.base - 1, () => stamp(g, 'dev.lantern', n.x, n.y + 14, 30)]);
    for (const p of L.props) this.prop(g, p, list, v);
    L.doors.forEach((d, i) => this.door(g, d, i, list, v));
    for (const b of L.boxes) {
      const on = (s.hidden && Math.hypot(s.x - b.x, s.y - b.y) < 40) || (s.p && s.p.hidden && Math.hypot(s.p.x - b.x, s.p.y - b.y) < 40);
      list.push([b.y + 14, () => stamp(g, 'dev.box', b.x, b.y + 20 - (on ? Math.abs(Math.sin(v.time * 9)) * 3 : 0), 58, { rot: on ? Math.sin(v.time * 14) * 0.035 : 0 })]);
    }
    for (const c of L.clocks) {
      const ring = s.clock >= 0 && s.n - s.clock < 180;
      list.push([c.y + 14, () => stamp(g, 'dev.clock', c.x, c.y + 16 - (ring ? Math.abs(Math.sin(v.time * 40)) * 5 : 0), 46, { rot: ring ? Math.sin(v.time * 60) * 0.16 : 0 })]);
    }
    for (const l of L.lasers) for (const [x, y] of [[l.x1, l.y1], [l.x2, l.y2]]) list.push([y + TILE / 2, () => this.emitter(g, x, y, !s.lever && laserOn(l, s.n))]);
    for (const l of L.levers) list.push([l.y + 14, () => this.lever(g, l, s)]);
    for (const q of L.vents) list.push([q.y + TILE / 2 + 2, () => this.vent(g, q)]);
    if (capLeft(L, s)) for (const q of L.caps) list.push([q.y + 8, () => { g.drawImage(GOLDEN, q.x - 40, q.y - 50, 80, 80); stamp(g, 'dev.cap', q.x, q.y + 16 + Math.sin(v.time * 3) * 3, 44); }]);
    for (const o of L.loots) if (!(s.loot & o.bit)) list.push([o.y + 8, () => this.loot(g, o, v)]);
    if (!s.key) for (const k of L.keys) list.push([k.y + 8, () => stamp(g, 'dev.key', k.x, k.y + 14 + Math.sin(v.time * 3) * 3, 38)]);
    if (L.conga) this.dancers(g, v, list);
    for (const u of L.covers) list.push([u.y + 72, () => this.parasol(g, u, v)]);
    s.g.forEach((q, i) => {
      if (L.guards[i].type === 'beam') return;
      const o = v.p ? v.p.g[i] : q, x = o.x + (q.x - o.x) * v.f, y = o.y + (q.y - o.y) * v.f;
      list.push([y + 12, () => this.guard(g, L.guards[i].type, x, y, q, v, i)]);
    });
    const between = (o, q) => (o && Math.hypot(q.x - o.x, q.y - o.y) < TILE ? [o.x + (q.x - o.x) * v.f, o.y + (q.y - o.y) * v.f] : [q.x, q.y]);
    const ghosts = [];
    if (s.status !== 'gone' && !s.hidden && !s.out && !v.hole) {
      const [x, y] = between(v.p, s);
      ghosts.push(() => this.thief(g, 'raccoon', x, y, v, true));
      list.push([y + 12, () => this.thief(g, 'raccoon', x, y, v)]);
    }
    if (s.p && !s.p.home && !s.p.safe && !s.p.hidden && !v.hole) {
      const [x, y] = between(v.p && v.p.p, s.p), q = { ...v, dir: v.pdir, moving: v.pmoving };
      ghosts.push(() => this.thief(g, 'ferret', x, y, q, true));
      list.push([y + 12, () => this.thief(g, 'ferret', x, y, q)]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();
    for (const fn of ghosts) { g.globalAlpha = 0.4; fn(); g.globalAlpha = 1; } // never lose them behind furniture

    this.light(g, v);
  }

  ground(g, v) {
    const { L } = this, { s } = v;
    this.belt(g, v);
    if (L.mod.ball && !v.party) this.future(g, v);
    for (const u of L.tubes) this.tube(g, u, v);
    const holes = L.sameHole ? [L.start] : [L.start, L.exit];
    for (const h of holes) {
      if (sprite('dev.manhole')) stamp(g, 'dev.manhole', h.x, h.y + 26, 56);
      else {
        g.fillStyle = '#3a4258'; g.beginPath(); g.ellipse(h.x, h.y + 4, 27, 19, 0, 0, TAU); g.fill();
        g.fillStyle = '#0a0d1c'; g.beginPath(); g.ellipse(h.x, h.y + 5, 21, 14, 0, 0, TAU); g.fill();
      }
      if (h === L.exit && s.loot & 4 && s.status !== 'gone') {
        const q = (v.time * 1.4) % 1;
        g.strokeStyle = `rgba(255,209,102,${1 - q})`; g.lineWidth = 5;
        g.beginPath(); g.ellipse(h.x, h.y + 4, 24 + q * 34, 17 + q * 24, 0, 0, TAU); g.stroke();
      }
    }
    for (const p of L.plates) {
      const down = s.plate > s.n;
      if (sprite('dev.plate')) stamp(g, 'dev.plate', p.x, p.y + 24 + (down ? 3 : 0), 46, { alpha: down ? 0.8 : 1 });
      else {
        g.fillStyle = '#c79a44'; g.fillRect(p.x - 22, p.y - 18, 44, 38);
        g.fillStyle = down ? '#7fe3d0' : '#8a8fa3'; g.fillRect(p.x - 17, p.y - (down ? 11 : 14), 34, 28);
      }
    }
  }

  // the crystal ball: where every guard goes during the next two and a half seconds
  future(g, v) {
    g.save(); g.setLineDash([2, 13]); g.lineCap = 'round'; g.lineWidth = 6;
    v.s.g.forEach((q, i) => {
      const { track, type } = this.L.guards[i], end = Math.min(track.length - 1, q.p + 150);
      if (Math.hypot(track[end][0] - q.x, track[end][1] - q.y) < 4 && type !== 'dog') return;
      g.strokeStyle = 'rgba(95,214,196,.85)'; g.beginPath(); g.moveTo(q.x, q.y);
      for (let k = q.p; k <= end; k += 6) g.lineTo(track[k][0], track[k][1]);
      g.stroke();
      const [x, y] = track[end]; g.fillStyle = 'rgba(95,214,196,.9)'; g.beginPath(); g.arc(x, y, 7, 0, TAU); g.fill();
    });
    g.restore();
  }

  dancers(g, v, list) {
    const { conga } = this.L, n = Math.min(v.s.n, conga.length - 2), a = conga[n], b = conga[n + 1], back = conga[Math.max(0, n - 4)], taken = v.s.status === 'run' ? [v.s.slot, v.s.p ? v.s.p.slot : -1] : [];
    a.forEach(([x0, y0], k) => {
      if (taken.includes(k)) return; // the raccoon has squeezed in here
      const f = v.p ? v.f - 1 : 0, x = x0 + (b[0 + k][0] - x0) * f, y = y0 + (b[k][1] - y0) * f, beat = (v.party ? Math.floor(v.time * 4) : Math.floor(v.s.n / 15)) + k, side = beat % 2 ? 1 : -1, hop = Math.abs(Math.sin(((v.party ? v.time * 60 : v.s.n) / 15 + k) * Math.PI)) * 6;
      list.push([y + 12, () => {
        this.body(g, x, y, 20);
        stamp(g, `dance.${k % 4}_${beat % 2}`, x, y + 16 - hop, 84, { rot: side * 0.09, flip: x0 < back[k][0] - 0.1 });
      }]);
    });
  }

  parasol(g, u, v) {
    const near = (o) => o && Math.hypot(o.x - u.x, o.y - u.y) < 60, under = v.s.status !== 'gone' && (near(v.s) || near(v.s.p)), sway = Math.sin(v.time * 1.3 + u.x) * 0.03;
    g.save(); if (under) g.globalAlpha = 0.72;
    if (sprite('dev.parasol')) { stamp(g, 'dev.parasol', u.x, u.y + 26, 104, { rot: sway }); g.restore(); return; }
    g.translate(u.x, u.y - 22); g.rotate(sway); g.scale(1, 0.72);
    g.fillStyle = '#141b34'; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.fill();
    for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#fff3d6' : '#ff6b57'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 43, (i * TAU) / 10, ((i + 1) * TAU) / 10); g.fill(); }
    g.fillStyle = '#ffc94d'; g.beginPath(); g.arc(0, 0, 6, 0, TAU); g.fill();
    g.restore();
  }

  cloud(g, x, y, s, time) {
    const left = s.smoke - s.n, a = Math.min(1, left / 25, (SMOKE_STEPS - left + 4) / 8);
    for (let i = 0; i < 11; i++) {
      const w = i * 2.4 + time * 0.8, r = 16 + (i % 4) * 9;
      g.fillStyle = `rgba(${i % 2 ? '205,212,226' : '160,170,190'},${0.62 * a})`;
      g.beginPath(); g.arc(x + Math.cos(w) * r, y - 20 + Math.sin(w * 1.3) * r * 0.7, 25 + (i % 3) * 5, 0, TAU); g.fill();
    }
  }

  belt(g, v) {
    for (const b of this.belts) {
      const x = b.c * TILE, y = b.r * TILE, w = b.w * TILE, h = b.h * TILE, [dx, dy] = b.dir, len = dx ? w : h, wide = dx ? h : w;
      g.save();
      g.beginPath(); g.rect(x, y, w, h); g.clip();
      g.fillStyle = '#2b2f45'; g.fillRect(x, y, w, h);
      g.translate(x + w / 2, y + h / 2); g.rotate(Math.atan2(dy, dx));
      // the belt runs on the time of the heist: it stands still while the finger does
      const run = (v.s.n * 2.4) % 32;
      g.strokeStyle = 'rgba(255,201,77,.55)'; g.lineWidth = 6; g.lineJoin = 'miter';
      for (let k = -len / 2 - 32 + run; k < len / 2 + 32; k += 32) for (let q = -wide / 2 + 24; q < wide / 2; q += 48) {
        g.beginPath(); g.moveTo(k - 8, q - 13); g.lineTo(k + 4, q); g.lineTo(k - 8, q + 13); g.stroke();
      }
      g.fillStyle = '#c79a44'; g.fillRect(-len / 2, -wide / 2, len, 5); g.fillRect(-len / 2, wide / 2 - 5, len, 5);
      g.fillStyle = 'rgba(8,10,32,.35)'; g.fillRect(-len / 2, -wide / 2 + 5, len, 5);
      g.restore();
    }
  }

  tube(g, u, v) {
    const q = (v.time * 0.8) % 1;
    g.strokeStyle = `rgba(95,214,196,${0.8 * (1 - q)})`; g.lineWidth = 4;
    g.beginPath(); g.ellipse(u.x, u.y + 4, 22 + q * 18, 16 + q * 12, 0, 0, TAU); g.stroke();
    if (sprite('dev.tube')) return stamp(g, 'dev.tube', u.x, u.y + 14, 60);
    g.fillStyle = '#7a5420'; g.beginPath(); g.ellipse(u.x, u.y + 6, 27, 20, 0, 0, TAU); g.fill();
    g.fillStyle = '#e9b65a'; g.beginPath(); g.ellipse(u.x, u.y + 1, 27, 20, 0, 0, TAU); g.fill();
    g.fillStyle = '#0a0d1c'; g.beginPath(); g.ellipse(u.x, u.y + 2, 19, 13, 0, 0, TAU); g.fill();
  }

  // a low passage through the wall: Pip disappears under its lid
  vent(g, q) {
    const x = q.c * TILE, y = q.r * TILE;
    g.fillStyle = this.th.edge; g.fillRect(x, y - RISE + 4, TILE, TILE + RISE - 4);
    if (sprite('dev.vent')) return stamp(g, 'dev.vent', q.x, y + TILE + 2, 64);
    g.fillStyle = '#141b34'; g.beginPath(); g.roundRect(x + 5, y - 10, TILE - 10, TILE + 6, 8); g.fill();
    g.fillStyle = '#5fd6c4'; for (let i = 0; i < 4; i++) g.fillRect(x + 11, y - 3 + i * 10, TILE - 22, 4);
  }

  lever(g, l, s) {
    this.body(g, l.x, l.y, 18);
    if (sprite('dev.lever_up')) return stamp(g, s.lever ? 'dev.lever_down' : 'dev.lever_up', l.x, l.y + 20, 56);
    stamp(g, 'dev.lever', l.x, l.y + 18, 50, { flip: s.lever });
    g.fillStyle = s.lever ? '#7fe3a0' : '#ff5a48'; g.beginPath(); g.arc(l.x, l.y - 36, 6, 0, TAU); g.fill();
  }

  prop(g, p, list) {
    const name = `${this.id}.${p.kind}`, sp = sprite(name);
    const tall = p.h > p.w && p.w === 1;
    const cells = tall ? Array.from({ length: p.h }, (_, i) => ({ c: p.c, r: p.r + i, w: 1, h: 1 })) : [p];
    for (const q of cells) {
      const x = (q.c + q.w / 2) * TILE, base = (q.r + q.h) * TILE, w = q.w * TILE;
      list.push([base - 6, () => {
        g.fillStyle = 'rgba(8,10,32,.35)';
        g.beginPath(); g.ellipse(x, base - 5, w * 0.54, 12, 0, 0, TAU); g.fill();
        if (sp) {
          const dw = w * (q.w === 1 ? 1.22 : 1.08);
          const dh = Math.min((dw * sp.h) / sp.w, q.h * TILE + 92);
          const ww = (dh * sp.w) / sp.h;
          g.drawImage(sp.img, x - ww / 2, base + 2 - dh, ww, dh);
          return;
        }
        const h = q.h * TILE, t = this.th;
        g.fillStyle = t.dark; g.beginPath(); g.roundRect(x - w / 2 + 1, base - h - 14, w - 2, h + 12, 9); g.fill();
        g.fillStyle = t.edge; g.beginPath(); g.roundRect(x - w / 2 + 4, base - h - 11, w - 8, h - 6, 7); g.fill();
        g.fillStyle = 'rgba(255,220,150,.16)'; g.beginPath(); g.roundRect(x - w / 2 + 4, base - h - 11, w - 8, 9, 7); g.fill();
        stamp(g, name, x, base - 4 - Math.max(0, h - 60) / 2, 46);
      }]);
    }
  }

  door(g, d, i, list, v) {
    const { s } = v, open = d.type === 'key' ? s.key : s.plate > s.n;
    const left = s.plate - s.n;
    this.swing = this.swing || {};
    const want = open ? 1 : 0, now = this.swing[i] ?? want;
    const q = (this.swing[i] = now + (want - now) * 0.25);
    const x = d.c * TILE, base = (d.r + d.h) * TILE, w = d.w * TILE, top = base - TILE - RISE;
    list.push([base - 3, () => {
      if (d.type === 'key' && sprite('dev.door_shut')) {
        const n = open ? 'dev.door_open' : 'dev.door_shut', sp = sprite(n) || sprite('dev.door_shut');
        g.globalAlpha = open ? 0.75 : 1;
        g.drawImage(sp.img, x - 6, top, w + 12, TILE + RISE);
        g.globalAlpha = 1;
        return;
      }
      // a brass portcullis that sinks into the floor
      const h = (TILE + RISE - 8) * (1 - q * 0.9);
      const warn = open && left < 60 && Math.floor(left / 8) % 2;
      g.save();
      g.beginPath(); g.rect(x - 2, base - h - 6, w + 4, h + 6); g.clip();
      g.fillStyle = '#1b1830'; g.fillRect(x, base - h, w, 9);
      for (let k = 0; k < d.w * 3; k++) {
        const bx = x + 8 + k * 16;
        g.fillStyle = '#3a2a1c'; g.fillRect(bx - 5, base - h, 10, h);
        g.fillStyle = warn ? '#ff6b57' : d.type === 'key' ? '#e9b65a' : '#cfa24b'; g.fillRect(bx - 3, base - h, 5, h);
      }
      for (const yy of [6, 38]) { g.fillStyle = '#3a2a1c'; g.fillRect(x, base - h + yy, w, 9); g.fillStyle = '#f2d08b'; g.fillRect(x, base - h + yy + 2, w, 4); }
      g.restore();
      if (d.type === 'key' && !open) stamp(g, 'ui.lock', x + w / 2, base - 14, 34);
    }]);
  }

  emitter(g, x, y, on) {
    if (sprite('dev.laser')) return stamp(g, 'dev.laser', x, y + 8, 46);
    g.fillStyle = '#141b34'; g.beginPath(); g.roundRect(x - 11, y - 34, 22, 40, 6); g.fill();
    g.fillStyle = on ? '#ff4b3e' : '#6b2b34'; g.beginPath(); g.arc(x, y - 20, 6.5, 0, TAU); g.fill();
  }

  loot(g, o, v) {
    const bob = Math.sin(v.time * 2.6 + o.x) * 4, big = o.kind === 'treasure';
    const r = big ? 58 : 36;
    g.drawImage(GOLDEN, o.x - r, o.y - 14 - r, r * 2, r * 2);
    if (big) { g.save(); g.translate(o.x, o.y - 16); g.rotate(v.time * 0.5); g.drawImage(RAYS, -60, -60, 120, 120); g.restore(); }
    if (big && this.L.def.deliver) return this.stand(g, o, false, v);
    stamp(g, big ? this.prize : `dev.${o.kind}`, o.x, o.y + 14 + bob, big ? 66 : 40);
  }

  // the place where the ball belongs
  stand(g, o, full) {
    if (sprite('dev.stand')) stamp(g, 'dev.stand', o.x, o.y + 22, 56);
    else { g.fillStyle = '#7a5420'; g.fillRect(o.x - 5, o.y - 16, 10, 34); g.fillStyle = '#e9b65a'; g.beginPath(); g.ellipse(o.x, o.y + 18, 24, 9, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(o.x, o.y - 18, 20, 8, 0, 0, TAU); g.fill(); }
    if (full) stamp(g, 'loot.2026', o.x, o.y - 6, 78);
  }

  body(g, x, y, r) { g.fillStyle = 'rgba(8,10,32,.42)'; g.beginPath(); g.ellipse(x, y + 12, r, r * 0.45, 0, 0, TAU); g.fill(); }

  thief(g, who, x, y, v, ghost) {
    const { s } = v, small = who === 'ferret', size = small ? 78 : 96, y0 = y + 17;
    const [dx, dy] = v.dir || [0, 1];
    if (!ghost) this.body(g, x, y, small ? 18 : 24);
    let pose, lift = 0, opt = {};
    if (v.alarm || s.status === 'caught' || s.status === 'late') { pose = 'panic'; x += Math.sin(v.time * 60) * 2; } else {
      const run = v.moving, beat = small ? 5 : 7, k = Math.floor(s.n / beat) % 2, sway = run ? Math.sin((s.n / beat) * Math.PI) : 0;
      const side = Math.abs(dx) > Math.abs(dy) * 0.8, breathe = run ? 0 : Math.sin(v.time * 3) * 0.015;
      pose = (side ? 'run_r' : dy < 0 ? 'run_u' : 'run_d') + (run ? k : 0);
      lift = Math.abs(sway) * 5;
      opt = { flip: side && dx < 0, rot: sway * 0.07, sy: 1 + breathe, sx: 1 - breathe };
    }
    if (small) return stamp(g, `${who}.${pose}`, x, y0 - lift, size, opt);
    // the cap flickers before it stops working
    raccoon(g, pose, x, y0 - lift, size, opt, { cap: s.n < s.cap && (s.cap - s.n > 45 || Math.floor(s.n / 5) % 2 === 1) });
    if (this.L.def.deliver && !(s.loot & 4)) stamp(g, 'loot.2026', x, y0 - lift - 74, 66, { rot: (opt.rot || 0) * 1.5 });
    if (ghost) return;
    if (s.n < s.smoke) this.cloud(g, x, y, s, v.time);
    if (s.luck > s.n) fit(g, 'perk.clover', x, y0 - 128 - Math.sin(v.time * 9) * 4, 46, 46);
  }

  guard(g, type, x, y, q, v, i) {
    const dir = Math.cos(q.a), up = Math.sin(q.a);
    this.body(g, x, y, type === 'owl' ? 17 : 24);
    const who = type === 'dog' ? 'bulldog' : type === 'nut' ? 'nutcracker' : type, h = type === 'dog' ? 100 : type === 'goose' ? 86 : type === 'nut' ? 104 : 92;
    if (v.party) {
      const j = Math.abs(Math.sin(v.time * 6 + i)) * 14;
      return stamp(g, type === 'owl' ? 'owl.alert' : `${who}.party`, x, y + 16 - j, h);
    }
    const spotted = v.s.by && v.s.by.guard === i && v.s.status === 'caught';
    if (spotted) {
      stamp(g, `${who}.alert`, x, y + 16 - Math.abs(Math.sin(v.time * 14)) * 6, h, { flip: v.s.x < x });
    } else if (type === 'owl') {
      const side = Math.abs(dir) > 0.6;
      stamp(g, side ? 'owl.right' : up < 0 ? 'owl.back' : 'owl.front', x, y + 16, h, { flip: side && dir < 0 });
    } else {
      const rate = type === 'goose' ? 6 : type === 'nut' ? 30 : 11, k = Math.floor(v.s.n / rate) % 2, sway = q.walk ? Math.sin((v.s.n / rate) * Math.PI) : 0;
      const side = Math.abs(dir) > 0.6, pose = side ? 'run_r' : up < 0 ? 'run_u' : 'run_d';
      stamp(g, `${who}.${pose}${q.walk ? k : 0}`, x, y + 16 - Math.abs(sway) * 4, h, { flip: side && dir < 0, rot: sway * 0.05 });
    }
    if (this.L.guards[i].key && !v.s.key) {
      const kx = x - dir * 17, ky = y + 2 + Math.sin(v.time * 8) * 2;
      g.drawImage(GOLDEN, kx - 26, ky - 30, 52, 52);
      stamp(g, sprite('dev.keyring') ? 'dev.keyring' : 'dev.key', kx, ky + 8, 32, { rot: Math.sin(v.time * 6) * 0.25 });
    }
    // in uniform the raccoon gets a salute instead of an alarm
    if (type === 'dog' && v.s.n < v.s.cap && v.s.status === 'run' && sees(this.L, v.s, type, q.x, q.y, q.a, v.s.x, v.s.y)) this.mark(g, x, y - h + 4, '\u2713', v.time);
    if (spotted || q.hears) this.mark(g, x, y - h + 4, spotted ? '!' : '?', v.time);
  }

  mark(g, x, y, ch, t) {
    const k = 1 + Math.sin(t * 16) * 0.08;
    g.save(); g.translate(x, y); g.scale(k, k);
    g.font = '46px "Titan One"'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 10; g.strokeStyle = '#141b34'; g.strokeText(ch, 0, 0);
    g.fillStyle = ch === '!' ? '#ff5a48' : ch === '?' ? '#ffd166' : '#7fe3d0'; g.fillText(ch, 0, 0);
    g.restore();
  }

  // --------------------------------------------------------------------------------- light
  cone(type, x, y, a, s) {
    const { half } = WATCHERS[type], range = WATCHERS[type].range * this.L.mod.sight, pts = [], n = type === 'owl' ? 24 : 40;
    if (WATCHERS[type].sky) return Array.from({ length: 58 }, (_, i) => (i % 2 ? y : x) + (i % 2 ? Math.sin : Math.cos)((TAU * (i >> 1)) / 28) * range);
    for (let i = 0; i <= n; i++) {
      const b = a - half + (2 * half * i) / n, d = raycast(this.L, s, x, y, b, range);
      pts.push(x + Math.cos(b) * d, y + Math.sin(b) * d);
    }
    return pts;
  }

  light(g, v) {
    const { L } = this, { s } = v, d = this.dg, lit = v.lights || 0;
    const cones = v.party ? [] : s.g.map((q, i) => {
      const o = v.p ? v.p.g[i] : q, x = o.x + (q.x - o.x) * v.f, y = o.y + (q.y - o.y) * v.f, type = L.guards[i].type;
      return { x, y, type, pts: this.cone(type, x, y, q.a, s), hot: s.by && s.by.guard === i };
    });
    if (lit < 1) {
      d.globalCompositeOperation = 'source-over';
      d.clearRect(0, 0, W, H);
      d.fillStyle = `rgba(9,14,52,${0.42 * (1 - lit)})`;
      d.fillRect(0, 0, W, H);
      d.globalCompositeOperation = 'destination-out';
      const glow = (x, y, r, a) => { d.globalAlpha = a; d.drawImage(HOLE, x - r, y - r, r * 2, r * 2); d.globalAlpha = 1; };
      if (s.status !== 'gone' && !s.out) glow(s.x, s.y - 16, 185, 0.95);
      if (s.p && !s.p.home && !s.p.safe) glow(s.p.x, s.p.y - 12, 150, 0.95);
      for (const n of this.lanterns) glow(n.x, n.y + 14, 92 + Math.sin(v.time * 7 + n.x) * 4, 0.72);
      for (const o of L.loots) if (!(s.loot & o.bit)) glow(o.x, o.y - 10, o.kind === 'treasure' ? 110 : 66, 0.8);
      if (!s.key) for (const k of L.keys) glow(k.x, k.y, 66, 0.8);
      for (const p of [...L.plates, ...L.clocks, ...L.boxes, ...L.levers, ...L.caps, ...L.vents, ...L.tubes]) glow(p.x, p.y, 58, 0.55);
      for (const u of L.covers) glow(u.x, u.y - 10, 84, 0.7);
      if (L.conga && !v.party) for (const [x, y] of L.conga[Math.min(s.n, L.conga.length - 1)]) glow(x, y - 14, 74, 0.7);
      glow(L.exit.x, L.exit.y, 80, 0.7);
      for (const c of cones) {
        if (c.type !== 'beam') glow(c.x, c.y - 14, 62, 0.8);
        const r = WATCHERS[c.type].range * L.mod.sight, q = d.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
        q.addColorStop(0, 'rgba(0,0,0,.9)'); q.addColorStop(0.8, 'rgba(0,0,0,.65)'); q.addColorStop(1, 'rgba(0,0,0,.4)');
        d.fillStyle = q; this.poly(d, c); d.fill();
      }
      g.drawImage(this.dark, 0, 0, W, H);
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const c of cones) {
      const r = WATCHERS[c.type].range * L.mod.sight, q = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
      if (c.type === 'beam') { this.shaft(g, c, r, v); continue; }
      const rgb = c.hot ? '255,60,40' : c.type === 'owl' ? '120,235,215' : c.type === 'goose' ? '255,150,70' : c.type === 'nut' ? '255,110,95' : '255,205,95';
      q.addColorStop(0, `rgba(${rgb},.6)`); q.addColorStop(0.7, `rgba(${rgb},.26)`); q.addColorStop(1, `rgba(${rgb},.14)`);
      g.fillStyle = q; this.poly(g, c); g.fill();
      g.strokeStyle = `rgba(${rgb},.5)`; g.lineWidth = 2; g.stroke();
    }
    for (const n of this.lanterns) {
      g.drawImage(WARM, n.x - 70, n.y - 70, 140, 140);
    }
    for (const l of L.lasers) this.beam(g, l, s, v);
    g.restore();
    this.bulbs(g, v);
  }

  // a searchlight: a bright pool on the ground and a faint shaft up into the night
  shaft(g, c, r, v) {
    const rgb = c.hot ? '255,70,50' : '255,244,205', q = g.createRadialGradient(c.x, c.y, r * 0.2, c.x, c.y, r), topX = W / 2 + (c.x - W / 2) * 0.35;
    q.addColorStop(0, `rgba(${rgb},.42)`); q.addColorStop(0.85, `rgba(${rgb},.3)`); q.addColorStop(1, `rgba(${rgb},.12)`);
    g.fillStyle = q; g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.fill();
    g.strokeStyle = `rgba(${rgb},.75)`; g.lineWidth = 3; g.stroke();
    const up = g.createLinearGradient(0, c.y, 0, c.y - 520);
    up.addColorStop(0, `rgba(${rgb},.15)`); up.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = up; g.beginPath(); g.moveTo(c.x - r, c.y); g.lineTo(topX - 14, c.y - 520); g.lineTo(topX + 14, c.y - 520); g.lineTo(c.x + r, c.y); g.fill();
  }

  poly(g, c) {
    g.beginPath(); if (c.type !== 'beam') g.moveTo(c.x, c.y);
    for (let i = 0; i < c.pts.length; i += 2) g.lineTo(c.pts[i], c.pts[i + 1]);
    g.closePath();
  }

  beam(g, l, s, v) {
    const live = !v.party && !s.lever, on = live && laserOn(l, s.n), soon = live && laserSoon(l, s.n), y = -14;
    if (!on && !soon) return;
    const line = (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(l.x1, l.y1 + y); g.lineTo(l.x2, l.y2 + y); g.stroke(); };
    if (on) { line(20 + Math.sin(v.time * 30) * 3, 'rgba(255,40,30,.28)'); line(8, 'rgba(255,60,40,.7)'); line(3, 'rgba(255,220,200,1)'); }
    else line(2, `rgba(255,80,60,${0.25 + 0.25 * Math.sin(v.time * 40)})`);
  }

  // party lights along the top wall blink with the beat
  bulbs(g, v) {
    const beat = Math.floor(v.s.n / 30);
    for (let i = 0; i < 30; i++) {
      const x = 12 + i * 24, y = 30 + Math.sin((i % 6) / 6 * Math.PI) * 9;
      if (i) { g.strokeStyle = 'rgba(20,27,52,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 24, 30 + Math.sin(((i - 1) % 6) / 6 * Math.PI) * 9 - 5); g.lineTo(x, y - 5); g.stroke(); }
      const on = (i + beat) % 2 === 0;
      g.fillStyle = BULBS[i % 4]; g.globalAlpha = on ? 1 : 0.35;
      g.beginPath(); g.ellipse(x, y, 4.5, 6, 0, 0, TAU); g.fill();
      if (on) { g.globalAlpha = 0.22; g.beginPath(); g.arc(x, y, 14, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
    }
  }
}

// runs of the same belt tile become one long belt
function belts(L) {
  const out = [], seen = new Set(), at = (c, r) => (c < 0 || c >= COLS || r >= ROWS || seen.has(r * COLS + c) ? null : L.belt[r * COLS + c]);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const dir = at(c, r);
    if (!dir) continue;
    let w = 1, h = 1;
    while (at(c + w, r) === dir) w++;
    for (let same = true; same;) { for (let i = 0; i < w; i++) if (at(c + i, r + h) !== dir) same = false; if (same) h++; }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) seen.add((r + y) * COLS + c + x);
    out.push({ c, r, w, h, dir });
  }
  return out;
}

// ------------------------------------------------------------------ the drawn line

// a line jumps at a tube: draw it in two pieces
const pen = (g, x, y, px, py) => (Math.abs(x - px) + Math.abs(y - py) > TILE * 1.4 ? g.moveTo(x, y) : g.lineTo(x, y));

// The line of the other thief: faint, with a dot where he is right now.
export function drawTrack(g, pts, color, cur) {
  if (pts.length < 2) return;
  g.save();
  g.lineJoin = g.lineCap = 'round';
  g.beginPath(); g.moveTo(...pts[0]);
  for (let i = 1; i < pts.length; i++) pen(g, pts[i][0], pts[i][1], pts[i - 1][0], pts[i - 1][1]);
  g.globalAlpha *= 0.55; g.lineWidth = 9; g.strokeStyle = 'rgba(20,27,52,.7)'; g.stroke();
  g.setLineDash([10, 10]); g.lineWidth = 5; g.strokeStyle = color; g.stroke();
  g.restore();
}

export function drawLine(g, hist, cur, time, pip = false) {
  const who = (i) => (pip ? hist[i].p : hist[i]), color = pip ? '#5fd6c4' : '#ffc94d';
  const trace = (a, b) => { g.beginPath(); g.moveTo(who(a).x, who(a).y); for (let i = a + 1; i <= b; i++) pen(g, who(i).x, who(i).y, who(i - 1).x, who(i - 1).y); };
  g.save();
  g.lineJoin = g.lineCap = 'round';
  if (cur < hist.length - 1) {
    trace(cur, hist.length - 1);
    g.setLineDash([3, 15]); g.lineWidth = 6; g.strokeStyle = 'rgba(255,240,205,.5)'; g.stroke(); g.setLineDash([]);
  }
  if (cur > 0) {
    trace(0, cur);
    g.lineWidth = 15; g.strokeStyle = 'rgba(20,27,52,.55)'; g.stroke();
    g.lineWidth = 8; g.strokeStyle = color; g.stroke();
    g.setLineDash([2, 22]); g.lineDashOffset = -time * 30; g.lineWidth = 4; g.strokeStyle = '#fff6da'; g.stroke(); g.setLineDash([]);
    g.font = '19px "Titan One"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 60; i <= cur; i += 60) {
      const p = who(i);
      if (Math.hypot(p.x - who(cur).x, p.y - who(cur).y) < 34) continue; // never cover the raccoon
      g.fillStyle = '#141b34'; g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(p.x, p.y, 13, 0, TAU); g.fill();
      g.fillStyle = '#141b34'; g.fillText(String(10 - i / 60), p.x, p.y + 1);
    }
  }
  g.restore();
}

// which way a thief is heading, smoothed over the last few steps
export function heading(hist, n, pip = false) {
  const who = (i) => (pip ? hist[i].p || hist[i] : hist[i]);
  const b = who(Math.min(n, hist.length - 1));
  for (const back of [6, 14, 30]) {
    const a = who(Math.max(0, Math.min(n, hist.length - 1) - back));
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.hypot(dx, dy) > 5) return [dx, dy];
  }
  return [0, 1];
}
