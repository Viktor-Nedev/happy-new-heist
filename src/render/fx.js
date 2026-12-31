// Particles: sparks, dust, confetti, snow and fireworks.
import { sprite, sprites } from '../assets.js';
import { layer, soft, glow, quality } from './glow.js';

const TAU = Math.PI * 2;
const PARTY = ['#ffd166', '#ff6b57', '#5fd6c4', '#fff3d6', '#8fd0ff', '#ffa94d'];
const pick = (a) => a[(Math.random() * a.length) | 0];
const rgbs = new Map();
const rgb = (hex) => { let v = rgbs.get(hex); if (!v) { const n = parseInt(hex.slice(1), 16); v = `${n >> 16},${(n >> 8) & 255},${n & 255}`; rgbs.set(hex, v); } return v; };
const shade = new Map(); // the back of a piece of confetti is darker than its front
const dark = (hex) => { let v = shade.get(hex); if (!v) { v = `rgb(${rgb(hex).split(',').map((c) => Math.round(c * 0.62)).join()})`; shade.set(hex, v); } return v; };

export class Sparks {
  constructor() { this.list = []; }

  burst(x, y, n = 16, { colors = PARTY, speed = 220, life = 0.7, size = 5, up = 60 } = {}) {
    this.list.push({ kind: 4, x, y, vx: 0, vy: 0, g: 0, age: 0, life: 0.32, size: 26 + n * 1.6, c: colors[0] });
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7), kind = i % 3 === 0 ? 5 : 0;
      this.list.push({ kind, x, y, vx: Math.cos(a) * v * (kind ? 1.35 : 1), vy: Math.sin(a) * v * (kind ? 1.35 : 1) - up, g: 420, age: 0, life: life * (0.6 + Math.random() * 0.6), size: size * (0.5 + Math.random()), c: pick(colors), r: Math.random() * TAU });
    }
  }

  ring(x, y, c = '#ffd166', r = 70) { this.list.push({ kind: 1, x, y, vx: 0, vy: 0, g: 0, age: 0, life: 0.5, size: r, c }, { kind: 1, x, y, vx: 0, vy: 0, g: 0, age: -0.09, life: 0.45, size: r * 0.72, c: '#fff6da' }); }

  puff(x, y, big = 1) { for (let i = 0; i < 2; i++) this.list.push({ kind: 2, x: x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 34 * big, vy: -10 - Math.random() * 12, g: 0, age: 0, life: 0.45 + Math.random() * 0.25, size: (5 + Math.random() * 6) * big, c: '#e8dcc4' }); }

  // a flat ring of dust: somebody landed, or left through the floor
  dust(x, y, r = 90, wait = 0) { this.list.push({ kind: 7, x, y, vx: 0, vy: 0, g: 0, age: -wait, life: 0.55, size: r, c: '#e8dcc4' }); }

  // what the finger leaves behind while it draws
  twinkle(x, y, c = '#ffd98a') { this.list.push({ kind: 6, x: x + (Math.random() - 0.5) * 16, y: y + (Math.random() - 0.5) * 16, vx: (Math.random() - 0.5) * 26, vy: -12 - Math.random() * 26, g: 0, age: 0, life: 0.5 + Math.random() * 0.5, size: 4 + Math.random() * 6, c }); }

  confetti(w, n) {
    for (let i = 0; i < n; i++) this.list.push({ kind: 3, x: Math.random() * w, y: -20 - Math.random() * 300, vx: (Math.random() - 0.5) * 60, vy: 150 + Math.random() * 210, g: 0, age: 0, life: 7, size: 7 + Math.random() * 9, c: pick(PARTY), r: Math.random() * TAU, z: 3 + Math.random() * 4 });
  }

  update(dt) {
    for (const p of this.list) { p.age += dt; if (p.age < 0) continue; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 0 || p.kind === 5) { p.vx *= 1 - 1.8 * dt; } }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(g) {
    for (const p of this.list) {
      const q = p.age / p.life;
      if (q < 0) continue;
      g.globalAlpha = p.kind === 3 ? 1 : 1 - q;
      if (p.kind === 7) { const s = sprite('fx.5'), r = p.size * (0.45 + 0.75 * (1 - (1 - q) ** 3)); if (s) { g.globalAlpha = 0.85 * (1 - q); g.drawImage(s.img, p.x - r, p.y - r, r * 2, r * 2); } continue; }
      if (p.kind === 1) {
        const r = p.size * (1 - (1 - q) ** 3);
        g.globalCompositeOperation = 'lighter'; g.strokeStyle = p.c;
        g.globalAlpha = (1 - q) * 0.3; g.lineWidth = 22 * (1 - q); g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.stroke();
        g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 - q; g.lineWidth = 6 * (1 - q); g.stroke(); continue;
      }
      if (p.kind === 4 || p.kind === 6) { g.globalCompositeOperation = 'lighter'; const s = p.kind === 4 ? p.size * (0.6 + q * 0.9) : p.size * (1 - q * 0.5) * 1.5; if (p.kind === 4 && sprite('fx.0')) { const w = p.size * (2.6 - q * 0.8); g.drawImage(sprite('fx.0').img, p.x - w, p.y - w, w * 2, w * 2); } g.drawImage(soft(rgb(p.c)), p.x - s, p.y - s, s * 2, s * 2); if (p.kind === 6) { const k = s * 0.22; g.drawImage(soft('255,250,230'), p.x - k * 2, p.y - k * 2, k * 4, k * 4); } g.globalCompositeOperation = 'source-over'; continue; }
      if (p.kind === 2) { g.globalAlpha = 0.6 * (1 - q); const s = p.size * (1.4 + q * 1.8), art = sprite(q > 0.55 ? 'fx.4' : 'fx.3'); if (art) { g.globalAlpha = 0.7 * (1 - q); g.save(); g.translate(p.x, p.y); g.rotate(p.x + q); g.drawImage(art.img, -s * 1.1, -s * 1.1, s * 2.2, s * 2.2); g.restore(); continue; } g.drawImage(soft(rgb(p.c)), p.x - s, p.y - s, s * 2, s * 2); continue; }
      if (p.kind === 3) {
        const a = p.r + p.age * p.z, turn = Math.cos(a);
        g.fillStyle = turn > 0 ? p.c : dark(p.c);
        g.save(); g.translate(p.x + Math.sin(a * 0.7) * 14, p.y); g.rotate(a * 0.5); g.scale(1, turn); g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore();
        continue;
      }
      if (p.kind === 5) { // a streak of light
        const v = 0.035 * (1 - q); g.globalCompositeOperation = 'lighter'; g.strokeStyle = p.c; g.lineCap = 'round'; g.lineWidth = p.size * 0.7 * (1 - q) + 0.6;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.vx * v, p.y - p.vy * v); g.stroke(); g.globalCompositeOperation = 'source-over'; continue;
      }
      // little four-point stars
      const s = p.size * (1 - q * 0.6);
      g.fillStyle = p.c;
      g.save(); g.translate(p.x, p.y); g.rotate(p.r + p.age * 4);
      g.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.4 : s * 1.3; g.lineTo(Math.cos((i / 8) * TAU) * r, Math.sin((i / 8) * TAU) * r); }
      g.fill(); g.restore();
    }
    g.globalAlpha = 1;
  }
}

export class Fireworks {
  constructor(onLaunch, onBoom) { this.rockets = []; this.bits = []; this.blooms = []; this.onLaunch = onLaunch; this.onBoom = onBoom; this.flash = 0; }

  launch(x, y, to, c = pick(PARTY)) { this.rockets.push({ x, y, to, vx: (Math.random() - 0.5) * 50, c, trail: [] }); this.onLaunch?.(); }

  boom(x, y, c, big = 1) {
    // the painted ones, once they are there; the sparks fly out of them anyway
    if (this.kinds === undefined) this.kinds = Object.keys(sprites).filter((n) => n.startsWith('boom.'));
    const art = this.kinds.length ? this.kinds[(Math.random() * this.kinds.length) | 0] : null;
    if (art) this.blooms.push({ x, y, art, age: 0, life: 1.5 + Math.random() * 0.4, size: (250 + Math.random() * 130) * big, rot: (Math.random() - 0.5) * 0.5 });
    const n = Math.round((60 + Math.random() * 40) * big * (art ? 0.35 : 1) * (quality.low ? 0.6 : 1)), two = Math.random() < 0.5 ? pick(PARTY) : c, shape = Math.random();
    for (let i = 0; i < n && this.bits.length < 1000; i++) {
      const a = (i / n) * TAU + Math.random() * 0.1;
      const v = (shape < 0.3 ? 330 : shape < 0.45 ? 330 * (0.72 + 0.28 * Math.sin(a * 5)) : 370 * Math.sqrt(Math.random())) * (0.85 + big * 0.2);
      this.bits.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 1 + Math.random() * 0.8, c: i % 3 ? c : two });
    }
    // a second, smaller heart
    if (!art && shape > 0.6) for (let i = 0; i < 18 * big; i++) { const a = (i / (18 * big)) * TAU, v = 130 * big; this.bits.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.9, c: '#fff3d6' }); }
    this.flash = Math.min(0.5, this.flash + 0.22 * big); this.lit = { x, y, c: rgb(c), age: 0 };
    this.onBoom?.(big);
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 1.6);
    if (this.lit) this.lit.age += dt;
    for (const b of this.blooms) b.age += dt;
    this.blooms = this.blooms.filter((b) => b.age < b.life);
    for (const r of this.rockets) {
      r.trail.push([r.x, r.y]); if (r.trail.length > 14) r.trail.shift();
      r.y -= Math.max(180, (r.y - r.to) * 3.2) * dt; r.x += r.vx * dt;
      if (r.y <= r.to + 24) { r.dead = true; this.boom(r.x, r.y, r.c, 0.8 + Math.random() * 0.5); }
    }
    this.rockets = this.rockets.filter((r) => !r.dead);
    const drag = Math.exp(-2.1 * dt);
    for (const b of this.bits) { b.px = b.x; b.py = b.y; b.age += dt; b.vx *= drag; b.vy = b.vy * drag + 120 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
    this.bits = this.bits.filter((b) => b.age < b.life);
  }

  draw(g, w, h) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    // every explosion lights up the whole sky for a moment, in its own colour
    if (this.lit && this.lit.age < 0.9) { const a = (1 - this.lit.age / 0.9) ** 2; glow(g, this.lit.c, this.lit.x, this.lit.y, 460, a * 0.55); g.globalAlpha = a * 0.09; g.fillStyle = `rgb(${this.lit.c})`; g.fillRect(0, 0, w, h); g.globalAlpha = 1; }
    g.lineCap = 'round';
    for (const r of this.rockets) { r.trail.forEach(([x, y], i) => { g.globalAlpha = i / 18; g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(x, y, 1 + i * 0.28, 0, TAU); g.fill(); }); g.globalAlpha = 1; glow(g, '255,226,160', r.x, r.y, 22, 0.9); }
    for (const b of this.blooms) {
      const s = sprite(b.art), q = b.age / b.life, k = 1 - (1 - Math.min(1, b.age / 0.55)) ** 3, size = b.size * (0.18 + 0.82 * k) * (1 + q * 0.06);
      g.globalAlpha = Math.min(1, b.age * 14) * (1 - q) ** 1.3 * (q > 0.45 ? 0.8 + 0.2 * Math.sin(b.age * 46) : 1);
      g.save(); g.translate(b.x, b.y + q * q * 46); g.rotate(b.rot); g.drawImage(s.img, -size / 2, -size / 2, size, size); g.restore();
      glow(g, '255,248,225', b.x, b.y, 90, Math.max(0, 1 - b.age * 5));
    }
    for (const b of this.bits) {
      const q = b.age / b.life;
      g.globalAlpha = (1 - q) * (q > 0.6 ? 0.55 + 0.45 * Math.sin(b.age * 50) : 1);
      g.strokeStyle = b.c; g.lineWidth = 5 * (1 - q) + 1;
      g.beginPath(); g.moveTo(b.px - (b.x - b.px) * 1.6, b.py - (b.y - b.py) * 1.6); g.lineTo(b.x, b.y); g.stroke();
      if (q < 0.35) { g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.stroke(); }
    }
    g.restore();
  }
}

// one snowflake with six arms, drawn once
let flake = null;
function crystal() {
  if (flake) return flake;
  const [c, g] = layer(64, 64);
  g.translate(32, 32); g.strokeStyle = '#fff'; g.lineCap = 'round';
  for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -26); g.stroke(); g.lineWidth = 2.6; for (const y of [-11, -18]) { g.beginPath(); g.moveTo(-6, y - 6); g.lineTo(0, y); g.lineTo(6, y - 6); g.stroke(); } }
  flake = c; return c;
}

// three curtains of snow: a far one of dots, a middle one of crystals and a few big blurred flakes close to the eye
export class Snow {
  constructor(n = 90) {
    const one = (z) => ({ x: Math.random(), y: Math.random(), z, p: Math.random() * TAU, r: (Math.random() - 0.5) * 2 });
    this.f = Array.from({ length: n }, (_, i) => one(i % 9 === 0 ? 2.6 + Math.random() * 1.4 : i % 3 === 0 ? 1.1 + Math.random() * 0.7 : 0.4 + Math.random() * 0.5));
  }
  draw(g, w, h, t) {
    const wind = Math.sin(t * 0.23) * 60 + Math.sin(t * 0.61) * 24;
    g.save();
    for (const f of this.f) {
      if (quality.low && f.z > 2) continue;
      const y = ((f.y * (h + 80) + t * (34 + 38 * f.z)) % (h + 80)) - 40, x = (((f.x * (w + 80) + Math.sin(t * 0.7 * Math.min(1.4, f.z) + f.p) * 20 * f.z + wind * f.z * 0.4 + t * 6 * f.z) % (w + 80)) + w + 80) % (w + 80) - 40;
      if (f.z > 2) { const r = 8 * f.z; g.globalAlpha = 0.34; g.drawImage(soft('255,255,255'), x - r, y - r, r * 2, r * 2); }
      else if (f.z > 1) { const r = 6.4 * f.z; g.globalAlpha = 0.85; g.save(); g.translate(x, y); g.rotate(f.p + t * f.r * 0.5); g.drawImage(sprite(f.p > 3 ? 'fx.6' : 'fx.7')?.img || crystal(), -r, -r, r * 2, r * 2); g.restore(); }
      else { const r = 6.4 * f.z; g.globalAlpha = 0.55 + f.z * 0.4; g.drawImage(soft('255,255,255'), x - r, y - r, r * 2, r * 2); }
    }
    g.restore();
  }
}
