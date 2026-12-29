// Particles: sparks, confetti, snow and fireworks.
const TAU = Math.PI * 2;
const PARTY = ['#ffd166', '#ff6b57', '#5fd6c4', '#fff3d6', '#8fd0ff', '#ffa94d'];
const pick = (a) => a[(Math.random() * a.length) | 0];

export class Sparks {
  constructor() { this.list = []; }

  burst(x, y, n = 16, { colors = PARTY, speed = 220, life = 0.7, size = 5, up = 60 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random() * 0.7);
      this.list.push({ kind: 0, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g: 420, age: 0, life: life * (0.6 + Math.random() * 0.6), size: size * (0.5 + Math.random()), c: pick(colors), r: Math.random() * TAU });
    }
  }

  ring(x, y, c = '#ffd166', r = 70) { this.list.push({ kind: 1, x, y, vx: 0, vy: 0, g: 0, age: 0, life: 0.45, size: r, c }); }

  puff(x, y) { this.list.push({ kind: 2, x: x + (Math.random() - 0.5) * 12, y, vx: (Math.random() - 0.5) * 24, vy: -14, g: 0, age: 0, life: 0.45, size: 5 + Math.random() * 5, c: '#e8dcc4' }); }

  confetti(w, n) {
    for (let i = 0; i < n; i++) this.list.push({ kind: 3, x: Math.random() * w, y: -20 - Math.random() * 300, vx: (Math.random() - 0.5) * 60, vy: 170 + Math.random() * 190, g: 0, age: 0, life: 7, size: 7 + Math.random() * 8, c: pick(PARTY), r: Math.random() * TAU });
  }

  update(dt) {
    for (const p of this.list) { p.age += dt; p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.kind === 0) { p.vx *= 1 - 1.8 * dt; } }
    this.list = this.list.filter((p) => p.age < p.life);
  }

  draw(g) {
    for (const p of this.list) {
      const q = p.age / p.life;
      g.globalAlpha = p.kind === 3 ? 1 : 1 - q;
      if (p.kind === 1) { g.strokeStyle = p.c; g.lineWidth = 7 * (1 - q); g.beginPath(); g.arc(p.x, p.y, p.size * Math.sqrt(q), 0, TAU); g.stroke(); continue; }
      g.fillStyle = p.c;
      if (p.kind === 2) { g.globalAlpha = 0.45 * (1 - q); g.beginPath(); g.arc(p.x, p.y, p.size * (0.6 + q), 0, TAU); g.fill(); continue; }
      if (p.kind === 3) {
        const a = p.r + p.age * 5;
        g.save(); g.translate(p.x + Math.sin(a) * 12, p.y); g.rotate(a * 0.6); g.scale(1, Math.cos(a)); g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66); g.restore();
        continue;
      }
      // little four-point stars
      const s = p.size * (1 - q * 0.6);
      g.save(); g.translate(p.x, p.y); g.rotate(p.r + p.age * 4);
      g.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? s * 0.4 : s * 1.3; g.lineTo(Math.cos((i / 8) * TAU) * r, Math.sin((i / 8) * TAU) * r); }
      g.fill(); g.restore();
    }
    g.globalAlpha = 1;
  }
}

export class Fireworks {
  constructor(onLaunch, onBoom) { this.rockets = []; this.bits = []; this.onLaunch = onLaunch; this.onBoom = onBoom; this.flash = 0; }

  launch(x, y, to, c = pick(PARTY)) { this.rockets.push({ x, y, to, vx: (Math.random() - 0.5) * 50, c, trail: [] }); this.onLaunch?.(); }

  boom(x, y, c, big = 1) {
    const n = Math.round((60 + Math.random() * 40) * big), two = Math.random() < 0.5 ? pick(PARTY) : c, shape = Math.random();
    for (let i = 0; i < n && this.bits.length < 1100; i++) {
      const a = (i / n) * TAU + Math.random() * 0.1;
      const v = (shape < 0.3 ? 330 : shape < 0.45 ? 330 * (0.72 + 0.28 * Math.sin(a * 5)) : 370 * Math.sqrt(Math.random())) * (0.85 + big * 0.2);
      this.bits.push({ x, y, px: x, py: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 1 + Math.random() * 0.8, c: i % 3 ? c : two });
    }
    this.flash = Math.min(0.5, this.flash + 0.22 * big);
    this.onBoom?.(big);
  }

  update(dt) {
    this.flash = Math.max(0, this.flash - dt * 1.6);
    for (const r of this.rockets) {
      r.trail.push([r.x, r.y]); if (r.trail.length > 9) r.trail.shift();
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
    if (this.flash > 0) { g.fillStyle = `rgba(255,220,160,${this.flash * 0.35})`; g.fillRect(0, 0, w, h); }
    g.lineCap = 'round';
    for (const r of this.rockets) r.trail.forEach(([x, y], i) => { g.globalAlpha = i / 12; g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(x, y, 1 + i * 0.4, 0, TAU); g.fill(); });
    for (const b of this.bits) {
      const q = b.age / b.life;
      g.globalAlpha = (1 - q) * (q > 0.6 ? 0.55 + 0.45 * Math.sin(b.age * 50) : 1);
      g.strokeStyle = b.c; g.lineWidth = 5 * (1 - q) + 1;
      g.beginPath(); g.moveTo(b.px - (b.x - b.px) * 1.6, b.py - (b.y - b.py) * 1.6); g.lineTo(b.x, b.y); g.stroke();
    }
    g.restore();
  }
}

export class Snow {
  constructor(n = 90) { this.f = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 0.9, p: Math.random() * TAU })); }
  draw(g, w, h, t) {
    g.fillStyle = '#fff';
    for (const f of this.f) {
      const y = ((f.y * h + t * 46 * f.z) % (h + 20)) - 10, x = (f.x * w + Math.sin(t * 0.7 * f.z + f.p) * 22 + w) % w;
      g.globalAlpha = 0.25 + f.z * 0.4;
      g.beginPath(); g.arc(x, y, 2.6 * f.z, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }
}
