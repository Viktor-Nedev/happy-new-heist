// A plan is the list of every moment the player has drawn so far. The finger adds moments,
// the timeline looks back at earlier ones, and drawing from the past cuts off the old future.
// In a job for two there are two lines over the same ten seconds: while one is being drawn,
// the other thief repeats what he was told before.
import { begin, step, stride, rest, route, tenth, STEPS, TILE } from './sim.js';

export class Plan {
  constructor(L) {
    this.L = L;
    this.hist = [begin(L)];
    this.lines = [[[L.start.x, L.start.y]], [[L.start.x, L.start.y]]];
    this.who = 0; // 0 raccoon, 1 Pip
    this.cur = 0;
    this.queue = [];
  }

  get now() { return this.hist[this.cur]; }
  get me() { return this.who ? this.now.p : this.now; }
  get end() { return this.hist.length - 1; }
  get last() { return this.hist[this.end]; }
  get stopped() { return this.now.status !== 'run'; }
  // this thief is already down the hole, but the other one is not
  get done() { return this.who ? this.now.p.safe : this.now.out; }

  // Look at another moment; the drawn future stays until something new is drawn.
  scrub(n) {
    this.queue.length = 0;
    this.cur = Math.max(0, Math.min(this.end, Math.round(n)));
  }

  // where the other line puts its thief at the next moment
  other(n) {
    const line = this.lines[1 - this.who], s = this.now;
    if (line[n]) return line[n];
    return this.who ? rest(this.L, s, s) : rest(this.L, s, s.p, true);
  }

  add(x, y) {
    if (this.stopped || this.done || this.cur >= STEPS) return false;
    const n = this.cur + 1, line = this.lines[this.who], at = [tenth(x), tenth(y)];
    line.length = n; line.push(at);
    this.hist.length = n;
    this.hist.push(this.next(at, n));
    this.cur = n;
    return true;
  }

  next(at, n) {
    if (!this.L.duo) return step(this.L, this.now, at[0], at[1]);
    const o = this.other(n), [a, b] = this.who ? [o, at] : [at, o];
    return step(this.L, this.now, a[0], a[1], b[0], b[1]);
  }

  // Hand the pencil to the other thief: time jumps to where his line ends.
  swap() {
    this.queue.length = 0;
    this.who = 1 - this.who;
    const line = this.lines[this.who];
    this.cur = Math.min(this.end, line.length - 1);
    if (this.cur < line.length - 1) {
      this.cur = this.end;
      while (this.cur < line.length - 1 && !this.stopped) { this.hist.push(this.next(line[this.cur + 1], this.cur + 1)); this.cur++; }
    }
  }

  wait() {
    this.queue.length = 0;
    const [x, y] = rest(this.L, this.now, this.me, !!this.who);
    return this.add(x, y);
  }

  // The finger moved: remember where the line has to go.
  aim(x, y) {
    const q = this.queue, last = q[q.length - 1] || this.me;
    if (Math.hypot(x - last.x, y - last.y) > 3) q.push({ x, y });
    if (q.length > 400) q.splice(0, q.length - 400);
  }

  // Follow the finger for up to `max` steps. Returns how many were taken.
  follow(max) {
    let done = 0;
    while (done < max && this.queue.length && !this.stopped && !this.done) {
      const t = this.queue[0], s = this.me;
      if (Math.hypot(t.x - s.x, t.y - s.y) < 2) { this.queue.shift(); continue; }
      const p = stride(this.L, this.now, s, t.x, t.y, !!this.who);
      if (!p) { if (!this.detour()) break; continue; }
      const before = Math.hypot(t.x - s.x, t.y - s.y);
      const after = Math.hypot(t.x - p[0], t.y - p[1]);
      // sliding away from the target means the straight way is blocked
      if (after > before - 0.4 && this.detour()) continue;
      if (after > before + 0.01) { this.queue.shift(); continue; }
      if (!this.add(p[0], p[1])) break;
      done++;
      if (Math.hypot(this.me.x - p[0], this.me.y - p[1]) > TILE) { this.jumped = [this.me.x - p[0], this.me.y - p[1]]; this.queue.length = 0; }
    }
    return done;
  }

  // The finger cut a corner: run around it, but only if the way round is short.
  detour() {
    const s = this.me, t = this.queue[this.queue.length - 1];
    if (t.routed) { this.queue.length = 0; return false; }
    const straight = Math.hypot(t.x - s.x, t.y - s.y) / TILE;
    const way = straight > 0.6 ? route(this.L, this.now, s.x, s.y, t.x, t.y, straight + 5, !!this.who) : null;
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
