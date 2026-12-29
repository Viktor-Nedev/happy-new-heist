// A plan is the list of every moment the player has drawn so far. The finger adds moments,
// the timeline looks back at earlier ones, and drawing from the past cuts off the old future.
import { begin, step, stride, route, STEPS, TILE } from './sim.js';

export class Plan {
  constructor(L) {
    this.L = L;
    this.hist = [begin(L)];
    this.cur = 0;
    this.queue = [];
    this.rewinds = 0;
  }

  get now() { return this.hist[this.cur]; }
  get end() { return this.hist.length - 1; }
  get last() { return this.hist[this.end]; }
  get stopped() { return this.now.status !== 'run'; }

  // Look at another moment; the drawn future stays until something new is drawn.
  scrub(n) {
    this.queue.length = 0;
    this.cur = Math.max(0, Math.min(this.end, Math.round(n)));
  }

  add(x, y) {
    if (this.stopped || this.cur >= STEPS) return false;
    if (this.cur < this.end) this.hist.length = this.cur + 1;
    this.hist.push(step(this.L, this.now, x, y));
    this.cur++;
    return true;
  }

  wait() {
    this.queue.length = 0;
    return this.add(this.now.x, this.now.y);
  }

  // The finger moved: remember where the line has to go.
  aim(x, y) {
    const q = this.queue, last = q[q.length - 1] || this.now;
    if (Math.hypot(x - last.x, y - last.y) > 3) q.push({ x, y });
    if (q.length > 400) q.splice(0, q.length - 400);
  }

  // Follow the finger for up to `max` steps. Returns how many were taken.
  follow(max) {
    let done = 0;
    while (done < max && this.queue.length && !this.stopped) {
      const t = this.queue[0], s = this.now;
      if (Math.hypot(t.x - s.x, t.y - s.y) < 2) { this.queue.shift(); continue; }
      const p = stride(this.L, s, t.x, t.y);
      if (!p) { if (!this.detour()) break; continue; }
      const before = Math.hypot(t.x - s.x, t.y - s.y);
      const after = Math.hypot(t.x - p[0], t.y - p[1]);
      // sliding away from the target means the straight way is blocked
      if (after > before - 0.4 && this.detour()) continue;
      if (after > before + 0.01) { this.queue.shift(); continue; }
      if (!this.add(p[0], p[1])) break;
      done++;
    }
    return done;
  }

  // The finger cut a corner: run around it, but only if the way round is short.
  detour() {
    const s = this.now, t = this.queue[this.queue.length - 1];
    if (t.routed) { this.queue.length = 0; return false; }
    const straight = Math.hypot(t.x - s.x, t.y - s.y) / TILE;
    const way = straight > 0.6 ? route(this.L, s, s.x, s.y, t.x, t.y, straight + 5) : null;
    if (!way || !way.length) {
      // no way through: skip to the newest point the finger reached
      const had = this.queue.length;
      this.queue = had > 1 ? [t] : [];
      return had > 1;
    }
    this.queue = way.map(([x, y]) => ({ x, y, routed: true }));
    return true;
  }
}
