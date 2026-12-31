// Draws one level at any moment of its ten seconds: floor, walls, furniture, crew, flashlights, darkness.
import { TILE, COLS, ROWS, W, H, WATCHERS, SMOKE_STEPS, raycast, laserOn, laserSoon, sees, capLeft } from '../sim.js';
import { WORLDS } from '../levels.js';
import { sprite, stamp, fit } from '../assets.js';
import { raccoon, canAct } from '../shop.js';
import { quality, soft, glow, glint, shadow, shine } from './glow.js';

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
const BULBS = ['#ffd166', '#ff6b57', '#5fd6c4', '#fff3d6'], SHINES = ['255,200,90', '255,100,80', '90,225,205', '255,240,205'];
// the colour of the dark in every world: everything is multiplied by it, and every lamp gives something back
const NIGHT = [[122, 122, 168], [98, 124, 178], [126, 110, 156], [104, 124, 178], [136, 108, 146], [98, 130, 172], [120, 150, 206], [114, 114, 170], [100, 122, 178]];
// what the light of every guard looks like
const BEAM = { dog: '255,214,120', goose: '255,170,96', owl: '120,235,215', nut: '255,128,108', beam: '255,244,214' };
// paintings, pipes and garlands: the cells of the two sheets that belong to every world
const DECOR = [[0, 1, 2, 8, 23], [3, 5, 23], [6, 7, 8], [9, 10, 11], [12, 13, 14, 23], [15, 16, 8], [17, 18], [19, 20], [21, 22, 23]];
// what lies on the floor of every world; the flat ones are never turned
const DECALS = [[1, 0, 1], [3, 2, 3], [4, 3, 4], [5, 11, 5], [6, 4, 6], [7, 3, 7], [10, 8, 10], [9, 11, 9], [10, 11, 10]], FLAT = [1, 2, 3, 7];
function decal(g, n, seed) {
  const r = (i) => hash(seed + i * 3.7, i * 1.9 + 2), blob = (R, col, wob = 0.24, k = 1) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * TAU, d = R * k * (1 + (Math.sin(a * 2 + r(1) * 9) * 0.4 + Math.sin(a * 3 + r(2) * 9) * 0.34 + Math.sin(a * 5 + r(3) * 9) * 0.26) * wob); g.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.72); } g.fill(); };
  const scatter = (count, R, f) => { for (let i = 0; i < count; i++) { const a = r(i + 40) * TAU, d = Math.sqrt(r(i + 90)) * R; g.save(); g.translate(Math.cos(a) * d, Math.sin(a) * d * 0.85); g.rotate(r(i + 7) * TAU); f(i, r(i + 150)); g.restore(); } };
  if (n === 0) { blob(44, 'rgba(255,252,240,.28)'); blob(37, 'rgba(255,252,240,.34)'); blob(27, 'rgba(255,255,250,.5)', 0.3); scatter(26, 58, (i, v) => { g.fillStyle = 'rgba(255,252,240,.7)'; g.beginPath(); g.arc(0, 0, 1 + v * 2.4, 0, TAU); g.fill(); }); }
  else if (n === 1) { // a round checked rug
    g.strokeStyle = '#f0dfb8'; g.lineWidth = 2.5; for (let i = 0; i < 44; i++) { const a = (i / 44) * TAU; g.beginPath(); g.moveTo(Math.cos(a) * 46, Math.sin(a) * 46); g.lineTo(Math.cos(a) * 53, Math.sin(a) * 53); g.stroke(); }
    g.save(); g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.clip(); g.fillStyle = '#efdcb4'; g.fillRect(-50, -50, 100, 100); g.fillStyle = 'rgba(200,64,58,.62)'; for (let i = -4; i < 5; i++) { if (i % 2) continue; g.fillRect(i * 12 - 6, -50, 12, 100); g.fillRect(-50, i * 12 - 6, 100, 12); } g.restore();
    g.strokeStyle = '#a63a36'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 46, 0, TAU); g.stroke();
  } else if (n === 2 || n === 7) { // a carpet with a golden edge
    const c = n === 2 ? ['#8e2a35', '#a93a40'] : ['#1f5f52', '#2c7a66']; g.strokeStyle = '#e4c07a'; g.lineWidth = 2; for (let i = 0; i < 17; i++) for (const m of [-1, 1]) { g.beginPath(); g.moveTo(m * 58, -34 + i * 4.25); g.lineTo(m * 65, -34 + i * 4.25); g.stroke(); }
    g.fillStyle = c[0]; g.fillRect(-59, -38, 118, 76); g.strokeStyle = '#e0ae55'; g.lineWidth = 3; g.strokeRect(-53, -32, 106, 64); g.fillStyle = c[1]; g.fillRect(-46, -25, 92, 50); g.fillStyle = '#e0ae55';
    for (const [x, s] of [[-26, 8], [0, 14], [26, 8]]) { g.beginPath(); g.moveTo(x, -s); g.lineTo(x + s, 0); g.lineTo(x, s); g.lineTo(x - s, 0); g.fill(); } g.fillStyle = c[0]; g.beginPath(); g.moveTo(0, -7); g.lineTo(7, 0); g.lineTo(0, 7); g.lineTo(-7, 0); g.fill();
  } else if (n === 3) { // a star of stone and brass
    g.fillStyle = '#232e52'; g.beginPath(); g.arc(0, 0, 50, 0, TAU); g.fill(); g.strokeStyle = '#d8a650'; g.lineWidth = 4; g.stroke(); g.lineWidth = 1.8; g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.stroke();
    for (const [R, o] of [[30, 1], [46, 0]]) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + (o * TAU) / 8; for (const m of [-1, 1]) { g.fillStyle = m > 0 ? '#f0cf86' : '#a8752c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a + m * 0.78) * R * 0.26, Math.sin(a + m * 0.78) * R * 0.26); g.fill(); } }
  } else if (n === 4) { blob(30, 'rgba(14,14,24,.55)'); scatter(5, 50, (i, v) => { const R = 7 + v * 8; g.fillStyle = v > 0.5 ? '#c89038' : '#9a6a30'; for (let k = 0; k < 8; k++) { g.rotate(TAU / 8); g.fillRect(-2.4, -R - 3, 4.8, 6); } g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.fillStyle = 'rgba(14,14,30,.8)'; g.beginPath(); g.arc(0, 0, R * 0.36, 0, TAU); g.fill(); }); }
  else if (n === 5) scatter(6, 40, (i, v) => { g.fillStyle = 'rgba(6,8,30,.3)'; g.fillRect(-13, -17, 30, 38); g.fillStyle = v > 0.7 ? '#d9b06a' : '#eef0e6'; g.fillRect(-15, -19, 30, 38); g.fillStyle = 'rgba(40,52,90,.45)'; for (let k = 0; k < 5; k++) g.fillRect(-11, -13 + k * 6, 14 + hash(i, k) * 8, 2); });
  else if (n === 6) scatter(12, 50, (i, v) => { g.fillStyle = ['#ef6f5e', '#4fc4b4', '#f6cd6a'][i % 3]; g.beginPath(); g.moveTo(-9 - v * 6, -5); g.lineTo(4, -9 * v - 4); g.lineTo(11 + v * 5, 3); g.lineTo(-2, 8); g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(-4, -2, 8, 2); });
  else if (n === 8) { g.strokeStyle = 'rgba(232,250,255,.9)'; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r(i) * 0.5; let x = 0, y = 0; for (let k = 0; k < 4; k++) { const b = a + (r(i * 5 + k) - 0.5) * 1.1, d = 8 + r(i + k * 9) * 9; g.lineWidth = 2.6 - k * 0.6; g.beginPath(); g.moveTo(x, y); x += Math.cos(b) * d; y += Math.sin(b) * d; g.lineTo(x, y); g.stroke(); } } }
  else if (n === 9) scatter(44, 62, (i, v) => { g.fillStyle = ['#ffd166', '#ff6b57', '#4fc4b4', '#fff3d6'][i % 4]; if (i % 7 === 0) { g.strokeStyle = g.fillStyle; g.lineWidth = 2.6; g.beginPath(); for (let k = 0; k < 14; k++) g.lineTo(k * 2.2 - 15, Math.sin(k * 0.9) * 4); g.stroke(); } else g.fillRect(-3, -2, 5 + v * 3, 4); });
  else if (n === 10) { blob(52, 'rgba(210,230,255,.3)'); blob(45, 'rgba(222,238,255,.5)'); blob(36, 'rgba(255,255,255,.7)', 0.28); scatter(14, 60, (i, v) => { g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.arc(0, 0, 1.5 + v * 3, 0, TAU); g.fill(); }); }
  else if (n === 11) { blob(46, 'rgba(18,34,74,.45)'); blob(42, 'rgba(38,66,120,.75)'); blob(35, 'rgba(110,158,216,.4)'); g.strokeStyle = 'rgba(230,244,255,.7)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); g.ellipse(-4, -2, 26, 16, 0, 3.5, 4.8); g.stroke(); g.beginPath(); g.ellipse(4, 4, 18, 10, 0, 0.3, 1.2); g.stroke(); }
}
const OPEN_AIR = 7; // from this world on there is no roof

const make = (w, h, k) => {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
  const g = c.getContext('2d');
  g.scale(k, k);
  return [c, g];
};
const RAYS = (() => {
  const [c, g] = make(160, 160, 2);
  g.translate(80, 80);
  const q = g.createRadialGradient(0, 0, 8, 0, 0, 78); q.addColorStop(0, 'rgba(255,233,170,.42)'); q.addColorStop(1, 'rgba(255,233,170,0)');
  g.fillStyle = q;
  for (let i = 0; i < 9; i++) { g.rotate(TAU / 9); g.beginPath(); g.moveTo(0, 0); g.lineTo(78, i % 2 ? -7 : -13); g.lineTo(78, i % 2 ? 7 : 13); g.fill(); }
  return c;
})();
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// The fireworks outside. Their light comes in through the windows, and it stands still together with the clock.
const POP = ['255,190,84', '255,104,84', '84,222,202', '255,232,184'];
export function flashes(n) {
  const out = [];
  for (let i = Math.max(0, Math.floor(n / 38) - 2); i * 38 <= n; i++) {
    const q = (n - i * 38 - hash(i, 3) * 24) / 52;
    if (q > 0 && q < 1) out.push([POP[(hash(i, 7) * 4) | 0], Math.min(1, q * 9) * (1 - q) ** 1.6 * (q > 0.3 ? 0.78 + 0.22 * Math.sin(n * 1.1 + i) : 1), hash(i, 11)]);
  }
  return out;
}
// dust that hangs in the air and is only seen where light falls on it
const DUST = Array.from({ length: 90 }, (_, i) => [hash(i, 1) * W, hash(i, 2) * H, 0.5 + hash(i, 3), hash(i, 4) * TAU]);

export class Scene {
  constructor(L, scale) {
    this.L = L;
    this.world = L.def.world;
    this.id = WORLDS[this.world].id;
    this.k = Math.max(1, Math.min(2, scale));
    this.th = THEME[this.world];
    this.prize = L.def.prize || `loot.${L.def.id}`;
    this.belts = belts(L);
    this.lanterns = []; this.windows = []; this.decor = []; this.mood = {};
    this.buildFloor();
    this.buildWalls();
    [this.dark, this.dg] = make(W, H, 0.5);
    this.night = NIGHT[this.world];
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
    this.litter(g);
    // soft contact shadows where the floor meets walls
    for (let r = 0; r < ROWS; r++) for (let q = 0; q < COLS; q++) {
      if (this.wall(q, r)) continue;
      const x = q * TILE, y = r * TILE;
      const side = (x0, y0, x1, y1, a) => {
        const s = g.createLinearGradient(x0, y0, x1, y1);
        s.addColorStop(0, `rgba(10,12,36,${a})`); s.addColorStop(1, 'rgba(10,12,36,0)');
        g.fillStyle = s; g.fillRect(x, y, TILE, TILE);
      };
      if (this.wall(q, r - 1)) { side(0, y, 0, y + 44, 0.42); side(0, y, 0, y + 14, 0.4); }
      if (this.wall(q - 1, r)) { side(x, 0, x + 30, 0, 0.34); side(x, 0, x + 9, 0, 0.3); }
      if (this.wall(q + 1, r)) side(x + TILE, 0, x + TILE - 14, 0, 0.32);
    }
    // whatever never moves throws its shadow once
    const { L } = this;
    for (const p of L.props) for (const q of blocks(p)) { const b = this.size(p, q); glow(g, '5,8,34', b.x + 3, b.base - 5, b.ww * 0.62, 0.62, 17); shadow(g, b.name, b.x + ((b.sp?.ax ?? 0.5) - 0.5) * b.ww, b.base - 9, b.dh, 0.4, 0.2, 0.4); }
    for (const b of L.boxes) shadow(g, 'dev.box', b.x, b.y + 18, 58, 0.4, 0.22, 0.36);
    for (const b of L.levers) glow(g, '5,8,34', b.x, b.y + 16, 30, 0.6, 13);
    for (const h of [L.start, L.exit]) glow(g, '5,8,34', h.x, h.y + 8, 44, 0.75, 30);
    this.floor = c;
  }

  // rugs, spills and scraps: up to three on every floor, where nothing stands and nothing lies
  litter(g) {
    const { L } = this, own = DECALS[this.world], busy = [...L.loots, ...L.keys, ...L.plates, ...L.clocks, ...L.boxes, ...L.levers, ...L.caps, ...L.vents, ...L.tubes, ...L.covers, L.start, L.exit], spots = [];
    const free = (q, r) => q > 0 && r > 0 && q < COLS && r < ROWS && !this.wall(q, r) && !L.ice?.[r * COLS + q] && !L.belt[r * COLS + q];
    for (const p of L.props) for (const q of blocks(p)) { const b = this.size(p, q); busy.push({ x: b.x, y: b.base - 14 }); }
    for (let r = 2; r < ROWS; r++) for (let q = 2; q < COLS; q++) {
      const x = q * TILE, y = r * TILE;
      if (free(q, r) && free(q - 1, r) && free(q, r - 1) && free(q - 1, r - 1) && !busy.some((b) => Math.hypot(b.x - x, b.y - y) < 74)) spots.push([hash(q * 13 + L.start.x, r * 7 + L.start.y), x, y]);
    }
    spots.sort((a, b) => a[0] - b[0]); const done = [];
    for (const [v, x, y] of spots) {
      if (done.length > 2) break; if (done.some((d) => Math.hypot(d[0] - x, d[1] - y) < 210)) continue;
      const n = own[done.length % own.length]; done.push([x, y]);
      g.save(); g.translate(x, y); if (!FLAT.includes(n)) g.rotate((v * 97) % TAU);
      const s = sprite(`decal.${n}`); g.globalAlpha = FLAT.includes(n) ? 0.8 : 0.72;
      if (s) { const k = (FLAT.includes(n) ? 92 : 100) / Math.max(s.w, s.h); g.drawImage(s.img, (-s.w * k) / 2, (-s.h * k) / 2, s.w * k, s.h * k); } else decal(g, n, x + y);
      g.restore();
    }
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
        this.crown(g, x, q, r, TILE + (open ? 0 : RISE));
        const rim = (a, b, w, h) => { g.fillStyle = t.edge; g.fillRect(a, b, w, h); };
        if (!this.wall(q, r - 1)) { rim(x, 0, TILE + 0.5, 6); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, 0, TILE + 0.5, 2); }
        if (!this.wall(q - 1, r)) { rim(x, 0, 5, TILE); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x, 0, 2, TILE); }
        if (!this.wall(q + 1, r)) { rim(x + TILE - 5, 0, 5, TILE); g.fillStyle = 'rgba(6,8,30,.25)'; g.fillRect(x + TILE - 2, 0, 2, TILE); }
        if (!open) continue;
        this.face(g, x, q, r);
        const n = run++, mid = q > 0 && q < COLS - 1;
        if (n % 4 === 1 && mid) this.lanterns.push({ x: x + 24, y: r * TILE + 22, base: (r + 1) * TILE, p: hash(q, r) * 9 });
        if (n % 4 === 3 && mid) {
          if (r === 0 && this.world < OPEN_AIR) { this.pane(g, x + 24); this.windows.push(this.shaft4(q)); }
          else this.decor.push({ x: x + 24, base: (r + 1) * TILE, n: Math.floor(hash(q + 5, r + 2) * 97) });
        }
      }
      this.rows.push(c);
    }
  }

  // the top of a wall, seen from above: boards, blocks or snow
  crown(g, x, q, r, h) {
    const t = this.th, boards = [1, 0, 1, 0, 1, 0, 0, 1, 0][this.world];
    g.fillStyle = t.top; g.fillRect(x, 0, TILE + 0.5, h);
    const step = boards ? 12 : 24;
    for (let y = 0, i = 0; y < h; y += step, i++) {
      const odd = (i + r * (TILE / step)) % 2, cut = boards ? hash(q * 3 + i, r) * TILE : odd ? 0 : TILE / 2, v = hash(q + i * 7, r * 5 + 1);
      g.fillStyle = v > 0.5 ? `rgba(255,240,220,${(v - 0.5) * 0.1})` : `rgba(4,6,28,${(0.5 - v) * 0.3})`; g.fillRect(x, y, TILE + 0.5, Math.min(step, h - y));
      g.fillStyle = 'rgba(4,6,28,.3)'; g.fillRect(x, y, TILE + 0.5, 1.5);
      g.fillStyle = 'rgba(255,240,220,.05)'; g.fillRect(x, y + 1.5, TILE + 0.5, 1.5);
      g.fillStyle = 'rgba(4,6,28,.26)'; if (!boards || v > 0.6) g.fillRect(x + cut, y, 1.5, Math.min(step, h - y));
    }
  }

  // the side of a wall that looks at us
  face(g, x, q, r) {
    const t = this.th, y = TILE, w = TILE + 0.5, low = y + RISE - 6;
    g.fillStyle = t.face; g.fillRect(x, y, w, RISE);
    const dark = (a) => `rgba(6,8,30,${a})`, light = (a) => `rgba(255,246,224,${a})`;
    if (this.world === 0 || this.world === 7) { // painted boards
      for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? t.face2 : light(0.05); g.fillRect(x + i * 12, y, 12, RISE); g.fillStyle = dark(0.22); g.fillRect(x + i * 12, y, 1.2, RISE); }
    } else if (this.world === 1 || this.world === 5) { // panels with a golden line
      g.fillStyle = t.face2; g.fillRect(x + 5, y + 5, TILE - 10, RISE - 14); g.strokeStyle = t.trim; g.globalAlpha = 0.55; g.lineWidth = 1.2; g.strokeRect(x + 7, y + 7, TILE - 14, RISE - 18); g.globalAlpha = 1;
      g.fillStyle = light(0.12); g.fillRect(x + 5, y + 5, TILE - 10, 1.5);
    } else if (this.world === 6) { // blocks of ice
      for (let i = 0; i < 2; i++) for (let k = 0; k < 2; k++) { const a = x + k * 24 + (i ? 12 : 0), b = y + i * 13; g.fillStyle = hash(q * 2 + k, r + i) > 0.5 ? t.face2 : light(0.22); g.fillRect(Math.min(a, x + TILE - 12), b, 23, 12); g.strokeStyle = light(0.7); g.lineWidth = 1.4; g.beginPath(); g.moveTo(a + 4, b + 8); g.lineTo(a + 9, b + 3); g.stroke(); }
    } else { // bricks
      for (let i = 0; i < 4; i++) for (let k = -1; k < 3; k++) {
        const a = x + k * 20 + (i % 2) * 10 + ((q * 8) % 20), b = y + 1 + i * 7, v = hash(q * 3 + k, r * 4 + i), a0 = Math.max(x, a), a1 = Math.min(x + w, a + 18.6);
        if (a1 <= a0) continue;
        g.fillStyle = v > 0.66 ? light(0.09) : v < 0.33 ? dark(0.13) : t.face2; g.fillRect(a0, b, a1 - a0, 5.8);
      }
    }
    // light from above, dirt from below
    const s = g.createLinearGradient(0, y, 0, y + RISE); s.addColorStop(0, light(0.16)); s.addColorStop(0.3, light(0)); s.addColorStop(1, dark(0.5));
    g.fillStyle = s; g.fillRect(x, y, w, RISE);
    g.fillStyle = t.trim; g.fillRect(x, y - 4, w, 6); g.fillStyle = light(0.5); g.fillRect(x, y - 4, w, 1.6); g.fillStyle = dark(0.35); g.fillRect(x, y + 2, w, 2.4);
    g.fillStyle = t.dark; g.fillRect(x, low, w, 6); g.fillStyle = light(0.14); g.fillRect(x, low, w, 1.3);
    // snow on everything that stands outside
    if (this.world === 6 || this.world === 8) {
      g.fillStyle = '#dcebfb'; g.beginPath(); g.moveTo(x, y - 4);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(x + i * 12 + 6, y + 1 + hash(q * 4 + i, r) * 6, x + i * 12 + 12.2, y - 3);
      g.lineTo(x + w, y - 9); for (let i = 3; i >= 0; i--) g.quadraticCurveTo(x + i * 12 + 6, y - 13 - hash(q * 4 + i, r + 3) * 3, x + i * 12, y - 9);
      g.fill(); g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x, y - 10, w, 2.4);
    }
  }

  // a small arched window in the outer wall, blue with moonlight
  pane(g, x) {
    const y = TILE + RISE - 8, w = 17, top = TILE - 14;
    const arch = (o) => { g.beginPath(); g.moveTo(x - w - o, y + o); g.lineTo(x - w - o, top + 10); g.quadraticCurveTo(x - w - o, top - o, x, top - o); g.quadraticCurveTo(x + w + o, top - o, x + w + o, top + 10); g.lineTo(x + w + o, y + o); g.fill(); };
    g.fillStyle = '#141b34'; arch(5); g.fillStyle = this.th.trim; arch(3.4); g.fillStyle = '#0d1a44'; arch(0);
    const s = g.createLinearGradient(0, top, 0, y); s.addColorStop(0, '#2d5fae'); s.addColorStop(1, '#a9d4ff'); g.fillStyle = s; arch(-1.5);
    g.strokeStyle = this.th.trim; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, top); g.lineTo(x, y); g.moveTo(x - w, (top + y) / 2 + 3); g.lineTo(x + w, (top + y) / 2 + 3); g.stroke();
    g.fillStyle = '#eef7ff'; g.beginPath(); g.ellipse(x, y + 2, w + 4, 3.4, 0, 0, TAU); g.fill();
  }

  // where the light of a window lands: as far as the floor goes
  shaft4(q) {
    let n = 1; while (n < 5 && !this.wall(q, n) && !this.wall(q + 1, n)) n++;
    const x = q * TILE + 24, len = Math.min(150, (n - 1) * TILE - 8), lean = len * 0.36;
    return { x, len, side: hash(q, 5), parts: [[-17, -2], [2, 17]].map(([a, b]) => [x + a, TILE, x + b, TILE, x + b + lean + 5, TILE + len, x + a + lean - 5, TILE + len]) };
  }

  // --------------------------------------------------------------------------------- one frame
  // v: { s, p (previous state for smooth motion), f 0..1, time, lights 0..1 (1 = midnight), hist, cur, alarm, party }
  draw(g, v) {
    const { L } = this, { s } = v;
    g.drawImage(this.floor, 0, 0, W, H);
    this.ground(g, v);

    const list = [], near = (x, y) => { let best = null, far = 1e9; for (const n of this.lanterns) { const q = Math.hypot(n.x - x, n.base - y); if (q < far) { far = q; best = n; } } return best && far < 320 ? [Math.max(-0.6, Math.min(0.6, (x - best.x) / 150)), y > best.base ? 0.2 + Math.min(0.2, far / 900) : 0.14] : [0.4, 0.24]; };
    this.near = near;
    this.rows.forEach((c, r) => { if (L.def.map[r].includes('#')) list.push([(r + 1) * TILE - 2, () => g.drawImage(c, 0, r * TILE - (r === ROWS - 1 ? 0 : RISE), W, TILE + RISE)]); });
    for (const n of this.lanterns) list.push([n.base - 1, () => stamp(g, 'dev.lantern', n.x, n.y + 14, 30, { rot: Math.sin(v.time * 1.3 + n.p) * 0.05 })]);
    for (const n of this.decor) if (this.picture(n.n)) list.push([n.base - 1, () => fit(g, this.picture(n.n), n.x, n.base - 32, 62, 58)]);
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
    if (capLeft(L, s)) for (const q of L.caps) list.push([q.y + 8, () => { glow(g, '255,217,120', q.x, q.y - 10, 44, 0.5); stamp(g, 'dev.cap', q.x, q.y + 16 + Math.sin(v.time * 3) * 3, 44); }]);
    for (const o of L.loots) if (!(s.loot & o.bit)) list.push([o.y + 8, () => this.loot(g, o, v)]);
    if (!s.key) for (const k of L.keys) list.push([k.y + 8, () => { glow(g, '255,217,120', k.x, k.y - 6, 40, 0.5); stamp(g, 'dev.key', k.x, k.y + 14 + Math.sin(v.time * 3) * 3, 38, { rot: Math.sin(v.time * 1.7) * 0.12 }); glint(g, k.x + 9, k.y - 16, 15, Math.sin(v.time * 2.1 + 1) * 4 - 3); }]);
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
    if (v.dive > 0 && v.dive < 1 && canAct()) list.push([L.exit.y + 14, () => this.plunge(g, v.diver || 'raccoon', v.dive, v.dir && v.dir[0] < 0)]);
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
    const left = s.smoke - s.n, a = Math.min(1, left / 25, (SMOKE_STEPS - left + 4) / 8), art = sprite('fx.3');
    if (art) {
      g.save(); g.globalAlpha *= 0.66 * a;
      for (let i = 0; i < 6; i++) { const w = i * 1.05 + time * 0.7, r = 118 + (i % 3) * 16, d = i ? 34 : 0; g.save(); g.translate(x + Math.cos(w) * d, y - 24 + Math.sin(w) * d * 0.7); g.rotate(Math.sin(time * 0.8 + i * 2) * 0.4 + i); g.drawImage(art.img, -r / 2, -r / 2, r, r); g.restore(); }
      g.restore(); return;
    }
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
    for (const q of blocks(p)) {
      const { name, sp, x, base, w, dh, ww } = this.size(p, q);
      list.push([base - 6, () => {
        if (sp) return g.drawImage(sp.img, x - ww / 2, base + 2 - dh, ww, dh);
        const h = q.h * TILE, t = this.th;
        g.fillStyle = t.dark; g.beginPath(); g.roundRect(x - w / 2 + 1, base - h - 14, w - 2, h + 12, 9); g.fill();
        g.fillStyle = t.edge; g.beginPath(); g.roundRect(x - w / 2 + 4, base - h - 11, w - 8, h - 6, 7); g.fill();
        g.fillStyle = 'rgba(255,220,150,.16)'; g.beginPath(); g.roundRect(x - w / 2 + 4, base - h - 11, w - 8, 9, 7); g.fill();
        stamp(g, name, x, base - 4 - Math.max(0, h - 60) / 2, 46);
      }]);
    }
  }

  size(p, q) {
    const name = `${this.id}.${p.kind}`, sp = sprite(name), w = q.w * TILE, x = (q.c + q.w / 2) * TILE, base = (q.r + q.h) * TILE;
    if (!sp) return { name, sp, x, base, w, dh: w, ww: w };
    const dw = w * (q.w === 1 ? 1.22 : 1.08), dh = Math.min((dw * sp.h) / sp.w, q.h * TILE + 92);
    return { name, sp, x, base, w, dh, ww: (dh * sp.w) / sp.h };
  }

  // what hangs on the walls of this world, once it is painted
  picture(n) { const own = DECOR[this.world], name = `decor.${own[n % own.length]}`; return sprite(name) ? name : null; }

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
    const bob = Math.sin(v.time * 2.6 + o.x) * 4, big = o.kind === 'treasure', name = big ? this.prize : `dev.${o.kind}`, h = big ? 68 : 40;
    glow(g, '5,8,34', o.x, o.y + 15, (big ? 30 : 20) - bob, 0.6, big ? 11 : 8);
    g.save(); g.globalCompositeOperation = 'lighter';
    glow(g, '255,205,110', o.x, o.y - 14, big ? 74 : 44, 0.42 + Math.sin(v.time * 2.2 + o.x) * 0.06);
    if (big) { g.translate(o.x, o.y - 18); g.rotate(v.time * 0.35); g.drawImage(RAYS, -76, -76, 152, 152); g.rotate(v.time * -0.8); g.drawImage(RAYS, -56, -56, 112, 112); }
    g.restore();
    if (big && this.L.def.deliver) return this.stand(g, o, false, v);
    const y = o.y + 14 + bob, s = sprite(name);
    stamp(g, name, o.x, y, h, { rot: Math.sin(v.time * 1.3 + o.y) * (big ? 0.05 : 0.08) });
    if (big && s) { const w = (h * s.w) / (s.u || s.h); shine(g, name, o.x, y - h / 2, w, h, (v.time * 0.55) % 2.2); }
    // a glint wanders over it
    for (let i = 0; i < (big ? 2 : 1); i++) { const q = v.time * 0.62 + i * 0.5 + hash(o.x, o.y), k = Math.floor(q), a = Math.sin((q - k) * Math.PI) * 2.4 - 1.1; glint(g, o.x + (hash(k, o.x) - 0.5) * h * 0.8, y - h * (0.25 + hash(k, o.y) * 0.6), big ? 17 : 11, a, v.time * 0.6); }
  }

  // the place where the ball belongs
  stand(g, o, full) {
    if (sprite('dev.stand')) stamp(g, 'dev.stand', o.x, o.y + 22, 56);
    else { g.fillStyle = '#7a5420'; g.fillRect(o.x - 5, o.y - 16, 10, 34); g.fillStyle = '#e9b65a'; g.beginPath(); g.ellipse(o.x, o.y + 18, 24, 9, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(o.x, o.y - 18, 20, 8, 0, 0, TAU); g.fill(); }
    if (full) stamp(g, 'loot.2026', o.x, o.y - 6, 78);
  }

  body(g, x, y, r) { glow(g, '5,8,34', x, y + 12, r * 1.5, 0.78, r * 0.66); }

  // a standing figure: its shadow falls away from the nearest lamp, and ice shows it upside down
  figure(g, name, x, y, h, opt = {}) {
    if (!quality.low) {
      const [dx, dy] = this.near ? this.near(x, y) : [0.4, 0.24];
      shadow(g, name, x, y - 3, h, dx, dy, 0.32, opt.flip);
      const { ice } = this.L, c = Math.floor(x / TILE), r = Math.floor((y - 8) / TILE);
      if (ice?.[r * COLS + c]) stamp(g, name, x, y - 2, h, { ...opt, sy: -0.8, alpha: 0.16 });
    }
  }

  // what he does when he is not simply running: [pose, height above the floor, how it is drawn]
  act(who, x, y, v, ghost) {
    const { s, time } = v, pip = who === 'ferret', [dx, dy] = v.dir || [0, 1], side = Math.abs(dx) > Math.abs(dy) * 0.8;
    if (pip ? !sprite('ferret.look') : !canAct()) return null;
    const m = (this.mood[who] ||= { loot: s.loot, at: -99, t: 0, stop: time });
    if (!ghost) {
      if (v.moving) m.stop = time;
      if (s.loot !== m.loot) { // whoever stands next to it took it
        const o = this.L.loots.find((q) => q.bit & s.loot & ~m.loot);
        if (o && Math.hypot(o.x - x, o.y - y) < 80) { m.at = s.n; m.t = time; }
        m.loot = s.loot;
      }
    }
    const since = s.n - m.at, still = time - m.stop, breathe = Math.sin(time * 3) * 0.012;
    if (since >= 0 && since < 20 && time - m.t < 0.8) return ['lift', Math.sin(Math.min(1, since / 19) * Math.PI) * 20, { flip: side && dx < 0 }];
    if (v.moving) {
      if (!this.L.ice?.[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)]) return null;
      return side ? ['slide', 0, { flip: dx < 0, rot: Math.sin(time * 14) * 0.03 }] : ['lift', 2, { rot: Math.sin(time * 9) * 0.07 }];
    }
    if (still < 0.45) return null;
    // time stands still: he listens, looks around, or wipes his forehead
    let near = null, far = 170;
    s.g.forEach((q, i) => { const d = Math.hypot(q.x - x, q.y - y); if (this.L.guards[i].type !== 'beam' && d < far) { far = d; near = q; } });
    const opt = { flip: near ? near.x < x : side && dx < 0, sy: 1 + breathe, sx: 1 - breathe };
    if (near) return ['tiptoe', 0, opt];
    if (!pip && s.n > 470) return ['sweat', 0, opt];
    const q = (still - 0.45) % 5.2;
    return q < 1.7 ? ['look', 0, { ...opt, flip: q > 0.85 ? !opt.flip : opt.flip }] : null;
  }

  // head first down the manhole; q: 0 jumps, 1 gone
  plunge(g, who, q, left) {
    const { exit: e } = this.L, m = left ? -1 : 1, h = who === 'ferret' ? 78 : 96, y = e.y + 17 - Math.sin(Math.min(1, q / 0.62) * Math.PI) * 46 + Math.max(0, q - 0.5) * 190;
    g.save(); g.beginPath(); g.rect(e.x - 130, e.y - 260, 260, 264); g.ellipse(e.x, e.y + 4, 24, 14, 0, 0, TAU); g.clip();
    const x = e.x - m * (34 * (1 - Math.min(1, q * 2)) + 30 * Math.min(1, q * 1.5)), opt = { flip: left, rot: m * (-0.45 + Math.min(1, q * 1.5) * 1.95) };
    if (who === 'ferret') stamp(g, 'ferret.dive', x, y, h, opt); else raccoon(g, 'dive', x, y, h, opt);
    g.restore();
  }

  thief(g, who, x, y, v, ghost) {
    const { s } = v, small = who === 'ferret', size = small ? 78 : 96, y0 = y + 17;
    const [dx, dy] = v.dir || [0, 1];
    if (!ghost) this.body(g, x, y, small ? 18 : 24);
    let pose, lift = 0, opt = {};
    const act = this.act(who, x, y, v, ghost);
    if (v.alarm || s.status === 'caught' || s.status === 'late') { pose = 'panic'; x += Math.sin(v.time * 60) * 2; } else if (act) [pose, lift, opt] = act; else {
      const run = v.moving, beat = small ? 5 : 7, k = Math.floor(s.n / beat) % 2, sway = run ? Math.sin((s.n / beat) * Math.PI) : 0;
      const side = Math.abs(dx) > Math.abs(dy) * 0.8, breathe = run ? 0 : Math.sin(v.time * 3) * 0.015;
      pose = (side ? 'run_r' : dy < 0 ? 'run_u' : 'run_d') + (run ? k : 0);
      lift = Math.abs(sway) * 6;
      // he stretches in the air and gets a little flatter with every step
      const squash = run ? (Math.abs(sway) - 0.5) * 0.09 : 0, lean = run && side ? (dx < 0 ? -0.07 : 0.07) : 0;
      opt = { flip: side && dx < 0, rot: sway * 0.06 + lean, sy: 1 + breathe + squash, sx: 1 - breathe - squash * 0.7 };
    }
    if (!ghost) this.figure(g, small ? `${who}.${pose}` : `${act && pose !== 'panic' ? 'bare' : 'raccoon'}.${pose}`, x, y0, size, opt);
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
    const show = (name, yy, hh, o = {}) => { this.figure(g, name, x, y + 16, hh, o); stamp(g, name, x, yy, hh, o); };
    const who = type === 'dog' ? 'bulldog' : type === 'nut' ? 'nutcracker' : type, h = type === 'dog' ? 100 : type === 'goose' ? 86 : type === 'nut' ? 104 : 92;
    if (v.party) {
      const j = Math.abs(Math.sin(v.time * 6 + i)) * 14, sky = i % 2 && sprite(`${who}.sky`);
      return show(sky ? `${who}.sky` : type === 'owl' ? 'owl.alert' : `${who}.party`, y + 16 - j, h, { sy: 1 + (j - 7) * 0.006, sx: 1 - (j - 7) * 0.005 });
    }
    const spotted = v.s.by && v.s.by.guard === i && v.s.status === 'caught';
    if (spotted) {
      const j = Math.abs(Math.sin(v.time * 14)), z = 190 + j * 26; if (sprite('fx.9')) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha *= 0.8; g.translate(x, y - 34); g.rotate(Math.floor(v.time * 12) * 0.4); g.drawImage(sprite('fx.9').img, -z / 2, -z / 2, z, z); g.restore(); }
      show(`${who}.alert`, y + 16 - j * 7, h * 1.06, { flip: v.s.x < x, sy: 1 + (j - 0.5) * 0.1, sx: 1 - (j - 0.5) * 0.08 });
    } else if (q.hears && sprite(`${who}.huh`)) show(`${who}.huh`, y + 16, h, { flip: dir < 0, rot: Math.sin(v.time * 9) * 0.03 });
    else if (type === 'owl') {
      const side = Math.abs(dir) > 0.6;
      const b = Math.sin(v.time * 2.4 + i) * 0.018; show(side ? 'owl.right' : up < 0 ? 'owl.back' : 'owl.front', y + 16, h, { flip: side && dir < 0, sy: 1 + b, sx: 1 - b });
    } else {
      const rate = type === 'goose' ? 6 : type === 'nut' ? 30 : 11, k = Math.floor(v.s.n / rate) % 2, sway = q.walk ? Math.sin((v.s.n / rate) * Math.PI) : 0;
      const side = Math.abs(dir) > 0.6, pose = side ? 'run_r' : up < 0 ? 'run_u' : 'run_d';
      const b = q.walk ? (Math.abs(sway) - 0.5) * 0.06 : Math.sin(v.time * 2.2 + i * 2) * 0.014;
      show(`${who}.${pose}${q.walk ? k : 0}`, y + 16 - Math.abs(sway) * 5, h, { flip: side && dir < 0, rot: sway * 0.05, sy: 1 + b, sx: 1 - b });
    }
    if (this.L.guards[i].key && !v.s.key) {
      const kx = x - dir * 17, ky = y + 2 + Math.sin(v.time * 8) * 2;
      glow(g, '255,217,120', kx, ky - 4, 30, 0.6);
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
    const { L } = this, { s } = v, d = this.dg, lit = v.lights || 0, n = v.party ? v.time * 60 : s.n, pops = flashes(n), open = this.world >= OPEN_AIR;
    const cones = v.party ? [] : s.g.map((q, i) => {
      const o = v.p ? v.p.g[i] : q, x = o.x + (q.x - o.x) * v.f, y = o.y + (q.y - o.y) * v.f, type = L.guards[i].type;
      return { x, y, a: q.a, type, pts: this.cone(type, x, y, q.a, s), hot: s.by && s.by.guard === i };
    });
    const flick = (p) => 1 + Math.sin(v.time * 9 + p) * 0.03 + Math.sin(v.time * 23 + p * 3) * 0.025;
    if (lit < 1) {
      // one picture made of light alone; the whole room is multiplied by it
      d.globalCompositeOperation = 'source-over'; d.globalAlpha = 1;
      d.fillStyle = `rgb(${this.night.map((c) => Math.round(c + (255 - c) * lit)).join()})`; d.fillRect(0, 0, W, H);
      d.globalCompositeOperation = 'lighter';
      if (open) for (const [rgb, a, x] of pops) { d.globalAlpha = a * 0.16; d.fillStyle = `rgb(${rgb})`; d.fillRect(0, 0, W, H); d.globalAlpha = 1; glow(d, rgb, x * W, -20, 520, a * 0.55); }
      for (const w of this.windows) { this.panes(d, w, '120,160,255', 0.5); for (const [rgb, a, x] of pops) this.panes(d, w, rgb, a * (0.55 + 0.45 * Math.abs(x - w.side))); }
      const lamp = (rgb, x, y, r, a) => glow(d, rgb, x, y, r, a);
      if (s.status !== 'gone' && !s.out) lamp('255,240,220', s.x, s.y - 16, 215, 0.8);
      if (s.p && !s.p.home && !s.p.safe) lamp('225,255,248', s.p.x, s.p.y - 12, 175, 0.8);
      for (const q of this.lanterns) lamp('255,176,96', q.x, q.y + 22, 150 * flick(q.p), 0.85);
      for (const q of this.decor) if (this.picture(q.n)) lamp('255,214,160', q.x, q.base - 30, 74, 0.6);
      for (const o of L.loots) if (!(s.loot & o.bit)) lamp('255,214,130', o.x, o.y - 10, o.kind === 'treasure' ? 150 : 88, 0.56);
      if (!s.key) for (const k of L.keys) lamp('255,214,130', k.x, k.y, 88, 0.72);
      for (const p of [...L.plates, ...L.clocks, ...L.boxes, ...L.levers, ...L.caps, ...L.vents, ...L.tubes]) lamp('215,225,255', p.x, p.y, 78, 0.45);
      for (const u of L.covers) lamp('255,225,200', u.x, u.y - 10, 110, 0.6);
      if (L.conga && !v.party) for (const [x, y] of L.conga[Math.min(s.n, L.conga.length - 1)]) lamp('255,225,190', x, y - 14, 96, 0.55);
      lamp('255,214,140', L.exit.x, L.exit.y, s.loot & 4 ? 130 : 96, s.loot & 4 ? 0.8 : 0.5);
      const beat = Math.floor(n / 30);
      for (let i = 1; i < 30; i += 3) if ((i + beat) % 2 === 0) lamp(SHINES[i % 4], 12 + i * 24, 44, 70, 0.4);
      for (const c of cones) {
        const rgb = c.hot ? '255,120,100' : BEAM[c.type] || BEAM.dog;
        if (c.type !== 'beam') lamp(rgb, c.x, c.y - 14, 84, 0.6);
        const r = WATCHERS[c.type].range * L.mod.sight, q = d.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
        q.addColorStop(0, `rgba(${rgb},.85)`); q.addColorStop(0.75, `rgba(${rgb},.58)`); q.addColorStop(1, `rgba(${rgb},.4)`);
        d.fillStyle = q; this.poly(d, c); d.fill();
      }
      if (!v.party && !s.lever) for (const l of L.lasers) if (laserOn(l, s.n)) for (let i = 0; i <= 6; i++) lamp('255,60,40', l.x1 + ((l.x2 - l.x1) * i) / 6, l.y1 + ((l.y2 - l.y1) * i) / 6 - 8, 60, 0.5);
      g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(this.dark, 0, 0, W, H); g.restore();
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const w of this.windows) { this.panes(g, w, '120,165,255', 0.1 * (1 - lit)); for (const [rgb, a] of pops) this.panes(g, w, rgb, a * 0.3); }
    if (open) for (const [rgb, a, x] of pops) glow(g, rgb, x * W, -40, 420, a * 0.2);
    for (const c of cones) {
      const r = WATCHERS[c.type].range * L.mod.sight, q = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
      if (c.type === 'beam') { this.shaft(g, c, r, v); continue; }
      const rgb = c.hot ? '255,60,40' : BEAM[c.type] || BEAM.dog, f = flick(c.x * 0.01 + c.y) * (c.type === 'goose' ? 0.66 : 1); // white feathers need less light
      q.addColorStop(0, `rgba(${rgb},${0.42 * f})`); q.addColorStop(0.3, `rgba(${rgb},${0.24 * f})`); q.addColorStop(0.8, `rgba(${rgb},.15)`); q.addColorStop(1, `rgba(${rgb},.1)`);
      g.fillStyle = q; this.poly(g, c); g.fill();
      // the middle of the beam is hotter than its edges
      const n = c.pts.length / 2, a = Math.round(n * 0.24) * 2;
      g.fillStyle = q; g.globalAlpha = 0.38; g.beginPath(); g.moveTo(c.x, c.y); for (let i = a; i < c.pts.length - a; i += 2) g.lineTo(c.pts[i], c.pts[i + 1]); g.closePath(); g.fill(); g.globalAlpha = 1;
      g.strokeStyle = `rgba(${rgb},.42)`; g.lineWidth = 1.8; this.poly(g, c); g.stroke();
      const lx = c.x + Math.cos(c.a) * 15, ly = c.y + Math.sin(c.a) * 11 - 6;
      glow(g, rgb, lx, ly, 24, 0.7 * f); glow(g, '255,255,240', lx, ly, 10, 0.9); glow(g, rgb, lx, ly, 62, 0.3, 4);
    }
    if (!quality.low && lit < 1) this.dust(g, v, cones);
    for (const q of this.lanterns) { const f = flick(q.p); glow(g, '255,160,70', q.x, q.y + 2, 84 * f, 0.34 * (1 - lit * 0.6)); glow(g, '255,225,160', q.x, q.y - 4, 20 * f, 0.75); }
    for (const l of L.lasers) this.beam(g, l, s, v);
    if (v.party) for (let i = 0; i < 7; i++) { const a = v.time * (0.7 + i * 0.13) + i * 1.9; glow(g, SHINES[i % 4], W / 2 + Math.cos(a) * 270, H / 2 + Math.sin(a * 1.3) * 380, 150, 0.4, 96); }
    g.restore();
    this.bulbs(g, v);
  }

  // moonlight, or the flash of a firework, on the floor under a window
  panes(g, w, rgb, a) {
    if (a <= 0.01 || w.len < 30) return;
    const q = g.createLinearGradient(0, TILE, 0, TILE + w.len); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.5, `rgba(${rgb},${a * 0.55})`); q.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = q;
    for (const p of w.parts) { g.beginPath(); for (let i = 0; i < 8; i += 2) g.lineTo(p[i], p[i + 1]); g.fill(); }
    glow(g, rgb, w.x, TILE - 12, 40, a * 0.7, 30);
  }

  dust(g, v, cones) {
    g.fillStyle = '#fff4d8';
    for (const [x0, y0, z, p] of DUST) {
      const x = (x0 + v.time * 7 * z + Math.sin(v.time * 0.6 + p) * 16) % W, y = (y0 + Math.sin(v.time * 0.45 * z + p) * 20 + H) % H;
      let a = 0;
      for (const c of cones) {
        if (c.type === 'beam') continue;
        const dx = x - c.x, dy = y - c.y, far = Math.hypot(dx, dy), { half, range } = WATCHERS[c.type]; if (far > range * this.L.mod.sight || far < 8) continue;
        const b = Math.atan2(Math.sin(Math.atan2(dy, dx) - c.a), Math.cos(Math.atan2(dy, dx) - c.a)); if (Math.abs(b) > half) continue;
        const i = Math.round(((b + half) / (2 * half)) * (c.pts.length / 2 - 1)) * 2; if (Math.hypot(c.pts[i] - c.x, c.pts[i + 1] - c.y) > far) a = Math.max(a, 0.85 - (far / range) * 0.5);
      }
      if (!a) for (const w of this.windows) if (y > TILE && y < TILE + w.len && Math.abs(x - w.x - (y - TILE) * 0.36) < 22) a = 0.4;
      if (a) { g.globalAlpha = a * (0.55 + 0.45 * Math.sin(v.time * 1.7 * z + p)); g.beginPath(); g.arc(x, y, 1 + z * 0.9, 0, TAU); g.fill(); }
    }
    g.globalAlpha = 1;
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
    g.lineCap = 'round';
    if (!on) { line(2, `rgba(255,80,60,${0.25 + 0.25 * Math.sin(v.time * 40)})`); g.lineCap = 'butt'; return; }
    const f = 1 + Math.sin(v.time * 30) * 0.12;
    line(34 * f, 'rgba(255,40,30,.12)'); line(18 * f, 'rgba(255,40,30,.24)'); line(8, 'rgba(255,60,40,.75)'); line(3, 'rgba(255,230,210,1)');
    for (const [x, yy] of [[l.x1, l.y1], [l.x2, l.y2]]) { glow(g, '255,70,50', x, yy + y, 40 * f, 0.9); glow(g, '255,235,215', x, yy + y, 12, 1); }
    // sparks run along it
    for (let i = 0; i < 4; i++) { const q = (v.time * (0.5 + i * 0.17) + i * 0.31) % 1; glow(g, '255,210,180', l.x1 + (l.x2 - l.x1) * q, l.y1 + (l.y2 - l.y1) * q + y, 15, 0.8, 7); }
    g.lineCap = 'butt';
  }

  // party lights along the top wall blink with the beat and swing a little
  bulbs(g, v) {
    const n = v.party ? v.time * 60 : v.s.n, beat = n / 30, at = (i) => [12 + i * 24, 30 + Math.sin(((i % 6) / 6) * Math.PI) * 10 + Math.sin(v.time * 1.4 + i * 0.5) * 1.2];
    g.strokeStyle = 'rgba(12,17,40,.9)'; g.lineWidth = 2.2; g.beginPath();
    for (let i = -1; i < 31; i++) { const [x, y] = at((i + 30) % 30); if (i < 0) g.moveTo(-12, y - 6); else g.lineTo(12 + i * 24, y - 6); }
    g.stroke();
    for (let i = 0; i < 30; i++) {
      const [x, y] = at(i), q = beat % 1, on = (i + Math.floor(beat)) % 2 === 0 ? 1 - q * 0.25 : 0.12 + Math.max(0, 0.6 - q * 3);
      g.fillStyle = '#1b2340'; g.fillRect(x - 2.4, y - 8, 4.8, 5);
      g.globalAlpha = 0.45 + on * 0.55; g.fillStyle = BULBS[i % 4]; g.beginPath(); g.ellipse(x, y, 4.6, 6.4, 0, 0, TAU); g.fill();
      g.globalAlpha = 0.3 + on * 0.7; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x - 1.4, y - 2, 1.3, 2, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
      if (on > 0.2) { g.globalCompositeOperation = 'lighter'; glow(g, SHINES[i % 4], x, y, 26, on * 0.6); g.globalCompositeOperation = 'source-over'; }
    }
  }
}

// a tall piece of furniture is really a row of single ones
const blocks = (p) => (p.h > p.w && p.w === 1 ? Array.from({ length: p.h }, (_, i) => ({ c: p.c, r: p.r + i, w: 1, h: 1 })) : [p]);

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
    // a glowing ribbon: light around it, a dark edge, the colour, and a thin bright middle that flows forward
    const [deep, rgb] = pip ? ['#2b9c8c', '95,214,196'] : ['#e8902a', '255,190,80'];
    g.globalCompositeOperation = 'lighter'; g.lineWidth = 34; g.strokeStyle = `rgba(${rgb},.10)`; g.stroke(); g.lineWidth = 22; g.strokeStyle = `rgba(${rgb},.13)`; g.stroke(); g.globalCompositeOperation = 'source-over';
    g.lineWidth = 14; g.strokeStyle = 'rgba(14,19,44,.72)'; g.stroke();
    g.lineWidth = 9; g.strokeStyle = deep; g.stroke();
    g.translate(0, -1); g.lineWidth = 6; g.strokeStyle = color; g.stroke();
    g.setLineDash([12, 26]); g.lineDashOffset = -time * 46; g.lineWidth = 2.6; g.strokeStyle = '#fffbe9'; g.stroke(); g.setLineDash([]); g.translate(0, 1);
    { const p = who(cur); g.globalCompositeOperation = 'lighter'; glow(g, rgb, p.x, p.y, 34 + Math.sin(time * 6) * 4, 0.55); g.globalCompositeOperation = 'source-over'; }
    g.font = '19px "Titan One"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 60; i <= cur; i += 60) {
      const p = who(i);
      if (Math.hypot(p.x - who(cur).x, p.y - who(cur).y) < 34) continue; // never cover the raccoon
      g.fillStyle = '#0e132c'; g.beginPath(); g.arc(p.x, p.y + 1.5, 16.5, 0, TAU); g.fill();
      g.fillStyle = deep; g.beginPath(); g.arc(p.x, p.y, 13.5, 0, TAU); g.fill();
      g.fillStyle = color; g.beginPath(); g.arc(p.x, p.y - 1, 12, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(p.x, p.y - 7, 7, 3, 0, 0, TAU); g.fill();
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
