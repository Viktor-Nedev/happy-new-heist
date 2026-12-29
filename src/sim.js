// The whole heist as a pure, deterministic simulation.
//
// Time is an integer: 600 steps of 1/60 s are the ten seconds. `step(L, state, x, y)` returns a NEW
// state and never touches the old one, so a plan is just an array of states and rewinding time is
// just looking at an earlier entry. No Math.random, no Date, no DOM: the solver runs this same file.

export const TILE = 48;
export const COLS = 15;
export const ROWS = 21;
export const W = COLS * TILE;
export const H = ROWS * TILE;
export const HZ = 60;
export const STEPS = 600;
export const STEP_LEN = (6 * TILE) / HZ; // six tiles a second
export const R = 15; // raccoon body radius

export const WATCHERS = {
  dog: { range: 4.3 * TILE, half: 0.5, touch: 27 },
  goose: { range: 3.1 * TILE, half: 0.62, touch: 27 },
  owl: { range: 6.4 * TILE, half: 0.29, touch: 25 },
};

const PICK_R = 33;
const EXIT_R = 24;
const BOX_R = 22;
const PLATE_R = 30;
const PLATE_STEPS = 180;
const CLOCK_R = 32;
const CLOCK_STEPS = 180;
const CLOCK_HEAR = 10 * TILE;
const TURN_RATE = 0.16; // radians per step
const TAU = Math.PI * 2;

const angDiff = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};
const turn = (a, b, max) => {
  const d = angDiff(a, b);
  return Math.abs(d) <= max ? b : a + Math.sign(d) * max;
};
export const centre = (c, r) => [(c + 0.5) * TILE, (r + 0.5) * TILE];

// ------------------------------------------------------------------ level compiler

const FREE = 0, WALL = 1, TALL = 2, LOW = 3;

export function compile(def) {
  const rows = def.map;
  if (rows.length !== ROWS) throw new Error(`${def.year}: ${rows.length} rows`);
  const grid = new Uint8Array(COLS * ROWS);
  const props = [], loots = [], doors = [], plates = [], boxes = [], clocks = [], keys = [];
  let start = null, exit = null;
  const seen = new Set();
  const at = (c, r) => (r < 0 || c < 0 || r >= ROWS || c >= COLS ? '#' : rows[r][c]);

  // a run of the same symbol is one object: measure its rectangle
  const region = (c, r, ch) => {
    let w = 1, h = 1;
    while (at(c + w, r) === ch && !seen.has(`${c + w},${r}`)) w++;
    grow: while (true) {
      for (let i = 0; i < w; i++) if (at(c + i, r + h) !== ch) break grow;
      h++;
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) seen.add(`${c + x},${r + y}`);
    return { c, r, w, h };
  };

  for (let r = 0; r < ROWS; r++) {
    if (rows[r].length !== COLS) throw new Error(`${def.year} row ${r}: ${rows[r].length} cols`);
    for (let c = 0; c < COLS; c++) {
      const ch = rows[r][c], [x, y] = centre(c, r), i = r * COLS + c;
      if (ch === '#') grid[i] = WALL;
      else if (ch >= '0' && ch <= '7') {
        const low = (def.low || '').includes(ch);
        grid[i] = low ? LOW : TALL;
        if (!seen.has(`${c},${r}`)) props.push({ kind: +ch, low, ...region(c, r, ch) });
      } else if (ch === 'S') start = { x, y };
      else if (ch === 'E') exit = { x, y };
      else if (ch === 'c') loots.push({ kind: 'coin', bit: 1, x, y });
      else if (ch === 'g') loots.push({ kind: 'gift', bit: 2, x, y });
      else if (ch === 'T') loots.push({ kind: 'treasure', bit: 4, x, y });
      else if (ch === 'k') keys.push({ x, y });
      else if (ch === 'P') plates.push({ x, y });
      else if (ch === 'B') boxes.push({ x, y });
      else if (ch === 'A') clocks.push({ x, y });
      else if ((ch === 'D' || ch === 'Q') && !seen.has(`${c},${r}`)) doors.push({ type: ch === 'D' ? 'key' : 'plate', ...region(c, r, ch) });
    }
  }
  loots.sort((a, b) => a.bit - b.bit);
  const doorAt = new Int8Array(COLS * ROWS).fill(-1);
  doors.forEach((d, i) => {
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) doorAt[(d.r + y) * COLS + d.c + x] = i;
    d.x = (d.c + d.w / 2) * TILE;
    d.y = (d.r + d.h / 2) * TILE;
  });

  return {
    def, grid, doorAt, props, loots, doors, plates, boxes, clocks, keys, start, exit: exit || start,
    sameHole: !exit,
    guards: (def.guards || []).map((g) => (g.type === 'owl' ? owlTrack(g) : patrolTrack(g))),
    lasers: (def.lasers || []).map(laser),
  };
}

// A guard's whole evening is precomputed: position and heading for every step of patrol time.
function patrolTrack(g) {
  const pts = g.path.map(([c, r]) => centre(c, r));
  const speed = ((g.speed || 2.4) * TILE) / HZ;
  const order = pts.map((_, i) => i);
  if (!g.loop) for (let i = pts.length - 2; i > 0; i--) order.push(i);
  const track = [];
  let k = 0;
  let [x, y] = pts[0];
  let a = pts.length > 1 ? Math.atan2(pts[1][1] - y, pts[1][0] - x) : ((g.face || 90) * Math.PI) / 180;
  const pause = Math.round((g.pause || 0) * HZ);
  const skip = Math.round((g.offset || 0) * HZ);
  while (track.length <= STEPS + skip) {
    if (pts.length === 1) { track.push([x, y, a, 0]); continue; }
    const to = pts[order[(k + 1) % order.length]];
    const want = Math.atan2(to[1] - y, to[0] - x);
    while (Math.abs(angDiff(a, want)) > 1e-6) { a = turn(a, want, TURN_RATE); track.push([x, y, a, 0]); }
    let d = Math.hypot(to[0] - x, to[1] - y);
    while (d > 1e-6) {
      const m = Math.min(speed, d);
      x += Math.cos(want) * m; y += Math.sin(want) * m; d -= m;
      track.push([x, y, a, 1]);
    }
    [x, y] = to;
    for (let i = 0; i < pause; i++) track.push([x, y, a, 0]);
    k++;
  }
  return { type: g.type || 'dog', track: track.slice(skip) };
}

// Owls stay on their post and look from one direction to the next.
function owlTrack(g) {
  const [x, y] = centre(...g.at);
  const looks = g.looks.map(([deg, sec]) => [(deg * Math.PI) / 180, Math.round(sec * HZ)]);
  const track = [];
  let a = looks[0][0], k = 0;
  const skip = Math.round((g.offset || 0) * HZ);
  while (track.length <= STEPS + skip) {
    const [want, hold] = looks[k % looks.length];
    while (Math.abs(angDiff(a, want)) > 1e-6) { a = turn(a, want, 0.062); track.push([x, y, a, 0]); }
    for (let i = 0; i < hold; i++) track.push([x, y, a, 0]);
    k++;
  }
  return { type: 'owl', track: track.slice(skip) };
}

function laser(l) {
  const [x1, y1] = centre(...l.from), [x2, y2] = centre(...l.to);
  return { x1, y1, x2, y2, beat: l.beat }; // beat: "1100" = one character per half second, looping
}
export const laserOn = (l, n) => l.beat[Math.floor(n / 30) % l.beat.length] === '1';
export const laserSoon = (l, n) => !laserOn(l, n) && laserOn(l, n + 15);

// ------------------------------------------------------------------ geometry

const doorOpen = (L, s, i) => (L.doors[i].type === 'key' ? s.key : s.plate > s.n);

export function solidAt(L, s, c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
  const i = r * COLS + c;
  if (L.grid[i] !== FREE) return true;
  const d = L.doorAt[i];
  return d >= 0 && !doorOpen(L, s, d);
}

function opaqueAt(L, s, c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
  const i = r * COLS + c;
  if (L.grid[i] === WALL || L.grid[i] === TALL) return true;
  const d = L.doorAt[i];
  return d >= 0 && !doorOpen(L, s, d);
}

// Distance to the first thing that blocks sight, by walking the tile grid.
export function raycast(L, s, x, y, a, max) {
  const dx = Math.cos(a), dy = Math.sin(a);
  let c = Math.floor(x / TILE), r = Math.floor(y / TILE);
  const sc = dx > 0 ? 1 : -1, sr = dy > 0 ? 1 : -1;
  const tdx = Math.abs(TILE / (dx || 1e-9)), tdy = Math.abs(TILE / (dy || 1e-9));
  let tx = ((dx > 0 ? (c + 1) * TILE - x : x - c * TILE) / TILE) * tdx;
  let ty = ((dy > 0 ? (r + 1) * TILE - y : y - r * TILE) / TILE) * tdy;
  let t = 0;
  while (t < max) {
    if (tx < ty) { t = tx; tx += tdx; c += sc; } else { t = ty; ty += tdy; r += sr; }
    if (t >= max) return max;
    if (opaqueAt(L, s, c, r)) return t;
  }
  return max;
}

export function sees(L, s, type, gx, gy, ga, x, y) {
  const v = WATCHERS[type];
  const dx = x - gx, dy = y - gy, d = Math.hypot(dx, dy);
  if (d < v.touch) return true;
  if (d > v.range) return false;
  const a = Math.atan2(dy, dx);
  if (Math.abs(angDiff(ga, a)) > v.half) return false;
  return raycast(L, s, gx, gy, a, d) >= d - 1;
}

const segDist = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
};

function pushOut(L, s, x, y) {
  for (let k = 0; k < 3; k++) {
    let moved = false;
    const c0 = Math.floor((x - R) / TILE), c1 = Math.floor((x + R) / TILE);
    const r0 = Math.floor((y - R) / TILE), r1 = Math.floor((y + R) / TILE);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!solidAt(L, s, c, r)) continue;
      const nx = Math.max(c * TILE, Math.min(x, (c + 1) * TILE));
      const ny = Math.max(r * TILE, Math.min(y, (r + 1) * TILE));
      const dx = x - nx, dy = y - ny, d = Math.hypot(dx, dy);
      if (d >= R || d === 0) continue;
      x = nx + (dx / d) * R; y = ny + (dy / d) * R;
      moved = true;
    }
    if (!moved) break;
  }
  return [x, y];
}

// One step of running towards a point, sliding along walls at full speed.
// Returns null when there is nowhere to go (so no time is spent pushing against a wall).
export function stride(L, s, tx, ty) {
  const dx = tx - s.x, dy = ty - s.y, d = Math.hypot(dx, dy);
  if (d < 1e-6) return null;
  const len = Math.min(STEP_LEN, d);
  let [x, y] = pushOut(L, s, s.x + (dx / d) * len, s.y + (dy / d) * len);
  let m = Math.hypot(x - s.x, y - s.y);
  if (m < len * 0.98) {
    if (m < len * 0.12) return null;
    const ux = (x - s.x) / m, uy = (y - s.y) / m;
    [x, y] = pushOut(L, s, s.x + ux * len, s.y + uy * len);
    m = Math.hypot(x - s.x, y - s.y);
    if (m < len * 0.12) return null;
  }
  // squeezing past a corner must not be a way to run faster
  if (m > STEP_LEN) { x = s.x + ((x - s.x) / m) * STEP_LEN; y = s.y + ((y - s.y) / m) * STEP_LEN; }
  return [x, y];
}

// ------------------------------------------------------------------ time

export function begin(L) {
  return {
    n: 0, x: L.start.x, y: L.start.y, loot: 0, key: false, plate: 0, clock: -1, hidden: false,
    status: 'run', by: null, ev: [],
    g: L.guards.map((g) => ({ p: 0, x: g.track[0][0], y: g.track[0][1], a: g.track[0][2], walk: 0, hears: false })),
  };
}

const near = (s, o, r) => (s.x - o.x) ** 2 + (s.y - o.y) ** 2 < r * r;

export function step(L, prev, x, y) {
  const s = { ...prev, n: prev.n + 1, x, y, ev: [], g: prev.g };

  // the world moves
  const ringing = s.clock >= 0 && s.n - s.clock < CLOCK_STEPS;
  s.g = prev.g.map((g, i) => {
    const track = L.guards[i].track;
    if (ringing) {
      const c = L.clocks[0];
      if (Math.hypot(c.x - g.x, c.y - g.y) < CLOCK_HEAR) {
        return { p: g.p, x: g.x, y: g.y, a: turn(g.a, Math.atan2(c.y - g.y, c.x - g.x), TURN_RATE), walk: 0, hears: true };
      }
    }
    const t = track[Math.min(g.p + 1, track.length - 1)];
    // after a distraction the guard first turns back to the round, then walks on
    if (g.hears || Math.abs(angDiff(g.a, t[2])) > 0.2) {
      const now = track[g.p];
      const a = turn(g.a, now[2], TURN_RATE);
      return { p: g.p, x: g.x, y: g.y, a, walk: 0, hears: Math.abs(angDiff(a, now[2])) > 1e-6 };
    }
    return { p: g.p + 1, x: t[0], y: t[1], a: t[2], walk: t[3], hears: false };
  });

  // the raccoon touches things
  for (const l of L.loots) if (!(s.loot & l.bit) && near(s, l, PICK_R)) { s.loot |= l.bit; s.ev.push(l.kind); }
  for (const k of L.keys) if (!s.key && near(s, k, PICK_R)) { s.key = true; s.ev.push('key'); }
  for (const p of L.plates) if (near(s, p, PLATE_R)) { if (s.plate <= s.n) s.ev.push('plate'); s.plate = s.n + PLATE_STEPS; }
  if (prev.plate === s.n && s.plate === s.n) s.ev.push('shut');
  if (s.clock < 0) for (const c of L.clocks) if (near(s, c, CLOCK_R)) { s.clock = s.n; s.ev.push('clock'); }
  s.hidden = L.boxes.some((b) => near(s, b, BOX_R));
  if (s.hidden !== prev.hidden) s.ev.push(s.hidden ? 'hide' : 'unhide');

  // a plate door never closes on the raccoon
  if (s.plate <= s.n && L.doors.length) {
    const i = L.doorAt[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)];
    if (i >= 0 && L.doors[i].type === 'plate') s.plate = s.n + 1;
  }

  // the world notices
  if (!s.hidden) {
    for (let i = 0; i < s.g.length; i++) {
      const g = s.g[i];
      if (sees(L, s, L.guards[i].type, g.x, g.y, g.a, x, y)) { s.status = 'caught'; s.by = { guard: i }; break; }
    }
  }
  if (s.status === 'run') {
    L.lasers.forEach((l, i) => {
      if (laserOn(l, s.n) && segDist(x, y, l.x1, l.y1, l.x2, l.y2) < R - 2) { s.status = 'caught'; s.by = { laser: i }; }
    });
  }
  if (s.status === 'run' && s.loot & 4 && near(s, L.exit, EXIT_R)) { s.status = 'escaped'; s.ev.push('exit'); }
  if (s.status === 'run' && s.n >= STEPS) { s.status = 'late'; s.ev.push('late'); }
  return s;
}

// Let the world run on without the raccoon (the replay always lasts the full ten seconds).
export function idle(L, prev) {
  const s = step(L, { ...prev, x: -999, y: -999, status: 'gone' }, -999, -999);
  s.status = 'gone';
  s.ev = [];
  return s;
}

export function simulate(L, path) {
  let s = begin(L);
  const out = [s];
  for (const [x, y] of path) {
    s = step(L, s, x, y);
    out.push(s);
    if (s.status !== 'run') break;
  }
  return out;
}

// ------------------------------------------------------------------ tile routes (help around corners)

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function canHop(L, s, c, r, dc, dr) {
  if (solidAt(L, s, c + dc, r + dr)) return false;
  return !(dc && dr) || (!solidAt(L, s, c + dc, r) && !solidAt(L, s, c, r + dr));
}

export function route(L, s, x, y, tx, ty, maxTiles) {
  const c0 = Math.floor(x / TILE), r0 = Math.floor(y / TILE), c1 = Math.floor(tx / TILE), r1 = Math.floor(ty / TILE);
  if (solidAt(L, s, c1, r1)) return null;
  const from = new Map([[r0 * COLS + c0, null]]);
  const cost = new Map([[r0 * COLS + c0, 0]]);
  const open = [[0, c0, r0]];
  while (open.length) {
    open.sort((a, b) => b[0] - a[0]);
    const [g, c, r] = open.pop();
    if (c === c1 && r === r1) {
      const pts = [];
      let k = r * COLS + c;
      while (k !== null && from.get(k) !== null) { pts.push(centre(k % COLS, Math.floor(k / COLS))); k = from.get(k); }
      return pts.reverse();
    }
    if (g > cost.get(r * COLS + c)) continue;
    for (const [dc, dr] of N8) {
      if (!canHop(L, s, c, r, dc, dr)) continue;
      const k = (r + dr) * COLS + c + dc, ng = g + (dc && dr ? 1.414 : 1);
      if (ng > maxTiles || ng >= (cost.get(k) ?? Infinity)) continue;
      cost.set(k, ng); from.set(k, r * COLS + c);
      open.push([ng, c + dc, r + dr]);
    }
  }
  return null;
}
