// Draws one level at any moment of its ten seconds: floor, walls, furniture, crew, flashlights, darkness.
import { TILE, COLS, ROWS, W, H, WATCHERS, raycast, laserOn, laserSoon } from '../sim.js';
import { WORLDS } from '../levels.js';
import { sprite, stamp } from '../assets.js';

const RISE = 28; // how tall walls look
const TAU = Math.PI * 2;

const THEME = [
  { tile: 384, a: '#dcc9a4', b: '#7fa3a0', top: '#5b3b31', edge: '#7d5443', face: '#c9774f', face2: '#b9653f', trim: '#f2d08b', dark: '#2b1a1c' },
  { tile: 576, a: '#a9b8b8', b: '#93a5a8', top: '#24405a', edge: '#37607f', face: '#3f7f8a', face2: '#34707b', trim: '#e2bf6b', dark: '#101f33' },
  { tile: 576, a: '#6b4733', b: '#5d3c2b', top: '#2e2a45', edge: '#4a4468', face: '#7a4a3a', face2: '#6b3e31', trim: '#e9b65a', dark: '#171426' },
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
        if (this.world === 0) { g.fillRect(x + 12, y, 12, RISE); g.fillRect(x + 36, y, 12, RISE); }
        else if (this.world === 1) { g.fillRect(x + 6, y + 7, TILE - 12, RISE - 16); }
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
    let ghost = null;
    this.rows.forEach((c, r) => { if (L.def.map[r].includes('#')) list.push([(r + 1) * TILE - 2, () => g.drawImage(c, 0, r * TILE - (r === ROWS - 1 ? 0 : RISE), W, TILE + RISE)]); });
    for (const n of this.lanterns) list.push([n.base - 1, () => stamp(g, 'dev.lantern', n.x, n.y + 14, 30)]);
    for (const p of L.props) this.prop(g, p, list, v);
    L.doors.forEach((d, i) => this.door(g, d, i, list, v));
    for (const b of L.boxes) {
      const on = s.hidden && Math.hypot(s.x - b.x, s.y - b.y) < 40;
      list.push([b.y + 14, () => stamp(g, 'dev.box', b.x, b.y + 20 - (on ? Math.abs(Math.sin(v.time * 9)) * 3 : 0), 58, { rot: on ? Math.sin(v.time * 14) * 0.035 : 0 })]);
    }
    for (const c of L.clocks) {
      const ring = s.clock >= 0 && s.n - s.clock < 180;
      list.push([c.y + 14, () => stamp(g, 'dev.clock', c.x, c.y + 16 - (ring ? Math.abs(Math.sin(v.time * 40)) * 5 : 0), 46, { rot: ring ? Math.sin(v.time * 60) * 0.16 : 0 })]);
    }
    for (const l of L.lasers) for (const [x, y] of [[l.x1, l.y1], [l.x2, l.y2]]) list.push([y + TILE / 2, () => this.emitter(g, x, y, laserOn(l, s.n))]);
    for (const o of L.loots) if (!(s.loot & o.bit)) list.push([o.y + 8, () => this.loot(g, o, v)]);
    if (!s.key) for (const k of L.keys) list.push([k.y + 8, () => stamp(g, 'dev.key', k.x, k.y + 14 + Math.sin(v.time * 3) * 3, 38)]);
    s.g.forEach((q, i) => {
      const o = v.p ? v.p.g[i] : q, x = o.x + (q.x - o.x) * v.f, y = o.y + (q.y - o.y) * v.f;
      list.push([y + 12, () => this.guard(g, L.guards[i].type, x, y, q, v, i)]);
    });
    if (s.status !== 'gone' && !s.hidden && !v.hole) {
      const o = v.p || s, x = o.x + (s.x - o.x) * v.f, y = o.y + (s.y - o.y) * v.f;
      ghost = () => this.raccoon(g, x, y, v, true);
      list.push([y + 12, () => this.raccoon(g, x, y, v)]);
    }
    list.sort((a, b) => a[0] - b[0]);
    for (const [, fn] of list) fn();
    if (ghost) { g.globalAlpha = 0.4; ghost(); g.globalAlpha = 1; } // never lose him behind furniture

    this.light(g, v);
  }

  ground(g, v) {
    const { L } = this, { s } = v;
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
    stamp(g, big ? `loot.${this.L.def.year}` : `dev.${o.kind}`, o.x, o.y + 14 + bob, big ? 66 : 40);
  }

  body(g, x, y, r) { g.fillStyle = 'rgba(8,10,32,.42)'; g.beginPath(); g.ellipse(x, y + 12, r, r * 0.45, 0, 0, TAU); g.fill(); }

  raccoon(g, x, y, v, ghost) {
    const { s } = v;
    let dx = v.dir ? v.dir[0] : 0, dy = v.dir ? v.dir[1] : 1;
    if (!ghost) this.body(g, x, y, 24);
    if (v.alarm || s.status === 'caught' || s.status === 'late') return stamp(g, 'raccoon.panic', x + Math.sin(v.time * 60) * 2, y + 17, 96);
    const run = v.moving, k = Math.floor(s.n / 7) % 2, sway = run ? Math.sin((s.n / 7) * Math.PI) : 0;
    const side = Math.abs(dx) > Math.abs(dy) * 0.8;
    const pose = side ? 'run_r' : dy < 0 ? 'run_u' : 'run_d';
    const breathe = run ? 0 : Math.sin(v.time * 3) * 0.015;
    stamp(g, `raccoon.${pose}${run ? k : 0}`, x, y + 17 - Math.abs(sway) * 5, 96, { flip: side && dx < 0, rot: sway * 0.07, sy: 1 + breathe, sx: 1 - breathe });
  }

  guard(g, type, x, y, q, v, i) {
    const dir = Math.cos(q.a), up = Math.sin(q.a);
    this.body(g, x, y, type === 'owl' ? 17 : 24);
    const who = type === 'dog' ? 'bulldog' : type, h = type === 'dog' ? 100 : type === 'goose' ? 86 : 92;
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
      const rate = type === 'goose' ? 6 : 11, k = Math.floor(v.s.n / rate) % 2, sway = q.walk ? Math.sin((v.s.n / rate) * Math.PI) : 0;
      const side = Math.abs(dir) > 0.6, pose = side ? 'run_r' : up < 0 ? 'run_u' : 'run_d';
      stamp(g, `${who}.${pose}${q.walk ? k : 0}`, x, y + 16 - Math.abs(sway) * 4, h, { flip: side && dir < 0, rot: sway * 0.05 });
    }
    if (spotted || q.hears) this.mark(g, x, y - h + 4, spotted ? '!' : '?', v.time);
  }

  mark(g, x, y, ch, t) {
    const k = 1 + Math.sin(t * 16) * 0.08;
    g.save(); g.translate(x, y); g.scale(k, k);
    g.font = '46px "Titan One"'; g.textAlign = 'center'; g.lineJoin = 'round';
    g.lineWidth = 10; g.strokeStyle = '#141b34'; g.strokeText(ch, 0, 0);
    g.fillStyle = ch === '!' ? '#ff5a48' : '#ffd166'; g.fillText(ch, 0, 0);
    g.restore();
  }

  // --------------------------------------------------------------------------------- light
  cone(type, x, y, a, s) {
    const { range, half } = WATCHERS[type], pts = [], n = type === 'owl' ? 24 : 40;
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
      if (s.status !== 'gone') glow(s.x, s.y - 16, 185, 0.95);
      for (const n of this.lanterns) glow(n.x, n.y + 14, 92 + Math.sin(v.time * 7 + n.x) * 4, 0.72);
      for (const o of L.loots) if (!(s.loot & o.bit)) glow(o.x, o.y - 10, o.kind === 'treasure' ? 110 : 66, 0.8);
      if (!s.key) for (const k of L.keys) glow(k.x, k.y, 66, 0.8);
      for (const p of [...L.plates, ...L.clocks, ...L.boxes]) glow(p.x, p.y, 58, 0.55);
      glow(L.exit.x, L.exit.y, 80, 0.7);
      for (const c of cones) {
        glow(c.x, c.y - 14, 62, 0.8);
        const r = WATCHERS[c.type].range, q = d.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
        q.addColorStop(0, 'rgba(0,0,0,.9)'); q.addColorStop(0.8, 'rgba(0,0,0,.65)'); q.addColorStop(1, 'rgba(0,0,0,.4)');
        d.fillStyle = q; this.poly(d, c); d.fill();
      }
      g.drawImage(this.dark, 0, 0, W, H);
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const c of cones) {
      const r = WATCHERS[c.type].range, q = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
      const rgb = c.hot ? '255,60,40' : c.type === 'owl' ? '120,235,215' : c.type === 'goose' ? '255,150,70' : '255,205,95';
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

  poly(g, c) {
    g.beginPath(); g.moveTo(c.x, c.y);
    for (let i = 0; i < c.pts.length; i += 2) g.lineTo(c.pts[i], c.pts[i + 1]);
    g.closePath();
  }

  beam(g, l, s, v) {
    const on = !v.party && laserOn(l, s.n), soon = !v.party && laserSoon(l, s.n), y = -14;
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

// ------------------------------------------------------------------ the drawn line

export function drawLine(g, hist, cur, time) {
  const trace = (a, b) => { g.beginPath(); g.moveTo(hist[a].x, hist[a].y); for (let i = a + 1; i <= b; i++) g.lineTo(hist[i].x, hist[i].y); };
  g.save();
  g.lineJoin = g.lineCap = 'round';
  if (cur < hist.length - 1) {
    trace(cur, hist.length - 1);
    g.setLineDash([3, 15]); g.lineWidth = 6; g.strokeStyle = 'rgba(255,240,205,.5)'; g.stroke(); g.setLineDash([]);
  }
  if (cur > 0) {
    trace(0, cur);
    g.lineWidth = 15; g.strokeStyle = 'rgba(20,27,52,.55)'; g.stroke();
    g.lineWidth = 8; g.strokeStyle = '#ffc94d'; g.stroke();
    g.setLineDash([2, 22]); g.lineDashOffset = -time * 30; g.lineWidth = 4; g.strokeStyle = '#fff6da'; g.stroke(); g.setLineDash([]);
    g.font = '19px "Titan One"'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 60; i <= cur; i += 60) {
      const p = hist[i];
      if (Math.hypot(p.x - hist[cur].x, p.y - hist[cur].y) < 34) continue; // never cover the raccoon
      g.fillStyle = '#141b34'; g.beginPath(); g.arc(p.x, p.y, 16, 0, TAU); g.fill();
      g.fillStyle = '#ffc94d'; g.beginPath(); g.arc(p.x, p.y, 13, 0, TAU); g.fill();
      g.fillStyle = '#141b34'; g.fillText(String(10 - i / 60), p.x, p.y + 1);
    }
  }
  g.restore();
}

// which way the raccoon is heading, smoothed over the last few steps
export function heading(hist, n) {
  const b = hist[Math.min(n, hist.length - 1)];
  for (const back of [6, 14, 30]) {
    const a = hist[Math.max(0, n - back)];
    const dx = b.x - a.x, dy = b.y - a.y;
    if (Math.hypot(dx, dy) > 5) return [dx, dy];
  }
  return [0, 1];
}
