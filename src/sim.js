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
export const R = 15; // body radius of a thief
export const BELT = (3 * TILE) / HZ; // conveyor belts: three tiles a second
export const tenth = (v) => Math.round(v * 10) / 10; // positions live on a 0.1 px grid, so a line can be stored and replayed anywhere

export const WATCHERS = {
  dog: { range: 4.3 * TILE, half: 0.5, touch: 27 },
  goose: { range: 3.1 * TILE, half: 0.62, touch: 27 },
  owl: { range: 6.4 * TILE, half: 0.29, touch: 25 },
  nut: { range: 4.6 * TILE, half: 0.42, touch: 27 },
  beam: { range: 1.35 * TILE, half: 4, touch: 0, sky: true }, // a searchlight comes from above: walls do not stop it, parasols do
};

// What the cards of a world tour can change. A normal heist has none of it.
export const PLAIN = { speed: 1, sight: 1, pick: 1, late: 0, cap: 0, smoke: 0, clover: false, shades: false, keyed: false, ball: false };

const PICK_R = 33;
const EXIT_R = 24;
const BOX_R = 22;
const PLATE_R = 30;
const PLATE_STEPS = 180;
const CLOCK_R = 32;
const CLOCK_STEPS = 180;
const CLOCK_HEAR = 10 * TILE;
const CAP_STEPS = 150;
const LEVER_R = 32;
const TUBE_R = 18;
const ICE = (8 * TILE) / HZ; // sliding: eight tiles a second, one of eight directions, no brakes
const DANCE_R = 27;
const DANCE_GAP = 44;
export const SMOKE_STEPS = 100;
const LUCK_STEPS = 50;
const REACH = 47; // how close a paw must get to the keys on a guard's belt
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

const FREE = 0, WALL = 1, TALL = 2, LOW = 3, VENT = 4;
const BELTS = { '>': [BELT, 0], '<': [-BELT, 0], '^': [0, -BELT], v: [0, BELT] };

export function compile(def, mods = {}) {
  const rows = def.map;
  if (rows.length !== ROWS) throw new Error(`${def.year}: ${rows.length} rows`);
  const grid = new Uint8Array(COLS * ROWS);
  const props = [], loots = [], doors = [], plates = [], boxes = [], clocks = [], keys = [], caps = [], levers = [], vents = [], tubes = [], covers = [];
  const ice = new Uint8Array(COLS * ROWS);
  const belt = Array(COLS * ROWS).fill(null);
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
      else if (ch === 'H') caps.push({ x, y });
      else if (ch === 'L') levers.push({ x, y });
      else if (ch === 'U') tubes.push({ x, y });
      else if (ch === 'V') { grid[i] = VENT; vents.push({ c, r, x, y }); }
      else if (ch === '~') ice[i] = 1;
      else if (ch === 'u') covers.push({ x, y });
      else if (BELTS[ch]) belt[i] = BELTS[ch];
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

  const mod = { ...PLAIN, ...mods };
  return {
    mod, stride: STEP_LEN * mod.speed, ice, icy: ice.includes(1), covers, conga: def.conga ? danceTrack(def.conga) : null,
    def, grid, doorAt, props, loots, doors, plates, boxes, clocks, keys, caps, levers, vents, tubes, belt, start, exit: exit || start,
    sameHole: !exit, duo: !!def.duo,
    guards: (def.guards || []).map((g) => ({ ...(g.type === 'owl' ? owlTrack(g) : g.type === 'nut' ? marchTrack(g) : patrolTrack(g)), key: !!g.key })),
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
    if (g.type === 'beam') a = want; // light needs no time to turn round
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

// The nutcracker marches in time with the music: one tile on every beat, and a whole beat to turn a corner.
function marchTrack(g) {
  const pts = g.path.map(([c, r]) => centre(c, r));
  const order = pts.map((_, i) => i);
  if (!g.loop) for (let i = pts.length - 2; i > 0; i--) order.push(i);
  const skip = Math.round((g.offset || 0) * HZ), track = [];
  let [x, y] = pts[0], a = Math.atan2(pts[1][1] - y, pts[1][0] - x), k = 0;
  while (track.length <= STEPS + skip) {
    const to = pts[order[(k + 1) % order.length]], want = Math.atan2(to[1] - y, to[0] - x);
    if (Math.abs(angDiff(a, want)) > 1e-6) {
      const from = a, d = angDiff(a, want);
      for (let i = 1; i <= 30; i++) { a = i < 12 ? from + (d * i) / 12 : want; track.push([x, y, a, 0]); }
    }
    for (let m = Math.round(Math.hypot(to[0] - x, to[1] - y) / TILE); m > 0; m--) {
      const dx = Math.round(Math.cos(want)) * TILE, dy = Math.round(Math.sin(want)) * TILE;
      for (let i = 1; i <= 30; i++) { const q = Math.min(1, i / 15); track.push([x + dx * q, y + dy * q, a, i <= 15 ? 1 : 0]); }
      x += dx; y += dy;
    }
    k++;
  }
  return { type: 'nut', track: track.slice(skip) };
}

// The conga line: where every dancer is at every step, round and round a closed path.
function danceTrack({ path, speed = 2, n = 5, offset = 0 }) {
  const pts = path.map(([c, r]) => centre(c, r)), legs = pts.map((a, i) => { const b = pts[(i + 1) % pts.length]; return { a, b, len: Math.hypot(b[0] - a[0], b[1] - a[1]) }; });
  const total = legs.reduce((s, l) => s + l.len, 0);
  const at = (d) => {
    d = ((d % total) + total) % total;
    for (const { a, b, len } of legs) { if (d <= len) return [a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len]; d -= len; }
    return pts[0];
  };
  return Array.from({ length: STEPS + 2 }, (_, s) => Array.from({ length: n }, (_, k) => at(((s / HZ) + offset) * speed * TILE - k * DANCE_GAP)));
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

// `small` is Pip: the only one who fits through a vent
export function solidAt(L, s, c, r, small) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
  const i = r * COLS + c;
  if (L.grid[i] !== FREE && !(small && L.grid[i] === VENT)) return true;
  const d = L.doorAt[i];
  return d >= 0 && !doorOpen(L, s, d);
}

function opaqueAt(L, s, c, r) {
  if (c < 0 || r < 0 || c >= COLS || r >= ROWS) return true;
  const i = r * COLS + c;
  if (L.grid[i] === WALL || L.grid[i] === TALL || L.grid[i] === VENT) return true;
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
  if (!v) return false;
  const dx = x - gx, dy = y - gy, d = Math.hypot(dx, dy);
  if (v.sky) return d < v.range * L.mod.sight && !L.covers.some((u) => (u.x - x) ** 2 + (u.y - y) ** 2 < BOX_R * BOX_R * 1.5);
  if (d < v.touch) return true;
  if (d > v.range * L.mod.sight) return false;
  const a = Math.atan2(dy, dx);
  if (Math.abs(angDiff(ga, a)) > v.half) return false;
  return raycast(L, s, gx, gy, a, d) >= d - 1;
}

const segDist = (px, py, x1, y1, x2, y2) => {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - x1 - t * dx, py - y1 - t * dy);
};

function pushOut(L, s, x, y, small) {
  for (let k = 0; k < 3; k++) {
    let moved = false;
    const c0 = Math.floor((x - R) / TILE), c1 = Math.floor((x + R) / TILE);
    const r0 = Math.floor((y - R) / TILE), r1 = Math.floor((y + R) / TILE);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!solidAt(L, s, c, r, small)) continue;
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

// Where the floor itself carries somebody who stands at (x, y).
export const beltAt = (L, x, y) => L.belt[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)] || null;

// Nobody steers on ice: once he slides he keeps going until the floor or something solid stops him.
function glide(L, s, o, small) {
  if (!o.vx && !o.vy) return null;
  const [x, y] = pushOut(L, s, o.x + o.vx * ICE, o.y + o.vy * ICE, small);
  return Math.hypot(x - o.x, y - o.y) < ICE * 0.8 ? null : [tenth(x), tenth(y)];
}
const EIGHTH = Math.PI / 4;
function push(L, o, dx, dy) {
  if (!L.ice[Math.floor(o.y / TILE) * COLS + Math.floor(o.x / TILE)] || Math.hypot(dx, dy) < 1) { o.vx = o.vy = 0; return; }
  const k = Math.round(Math.atan2(dy, dx) / EIGHTH) * EIGHTH;
  o.vx = Math.round(Math.cos(k) * 1e4) / 1e4; o.vy = Math.round(Math.sin(k) * 1e4) / 1e4;
}

// A step without running: standing still, sliding on, dancing along or riding a belt.
export function rest(L, s, at, small) {
  const q = glide(L, s, at, small);
  if (q) return q;
  if (at.slot >= 0) {
    const [tx, ty] = L.conga[Math.min(s.n + 1, L.conga.length - 1)][at.slot], d = Math.hypot(tx - at.x, ty - at.y), k = Math.min(1, STEP_LEN / (d || 1));
    return [tenth(at.x + (tx - at.x) * k), tenth(at.y + (ty - at.y) * k)];
  }
  const b = beltAt(L, at.x, at.y);
  if (!b) return [at.x, at.y];
  const [x, y] = pushOut(L, s, at.x + b[0], at.y + b[1], small);
  return [tenth(x), tenth(y)];
}

// One step of running from `at` towards a point, sliding along walls at full speed.
// Returns null when there is nowhere to go (so no time is spent pushing against a wall).
export function stride(L, s, at, tx, ty, small) {
  const q = glide(L, s, at, small);
  if (q) return q;
  const [ox, oy] = at.slot >= 0 ? [at.x, at.y] : rest(L, s, at, small);
  const dx = tx - ox, dy = ty - oy, d = Math.hypot(dx, dy);
  if (d < 0.05) return ox === at.x && oy === at.y ? null : [ox, oy];
  const len = Math.min(L.stride, d);
  let [x, y] = pushOut(L, s, ox + (dx / d) * len, oy + (dy / d) * len, small);
  let m = Math.hypot(x - ox, y - oy);
  if (m < len * 0.98) {
    if (m < len * 0.12) return null;
    const ux = (x - ox) / m, uy = (y - oy) / m;
    [x, y] = pushOut(L, s, ox + ux * len, oy + uy * len, small);
    m = Math.hypot(x - ox, y - oy);
    if (m < len * 0.12) return null;
  }
  // squeezing past a corner must not be a way to run faster
  if (m > L.stride) { x = ox + ((x - ox) / m) * L.stride; y = oy + ((y - oy) / m) * L.stride; }
  return [tenth(x), tenth(y)];
}

// ------------------------------------------------------------------ time

// The raccoon is x, y. In a job for two, `p` is Pip: `home` until he climbs out, and `safe` once he is back down the hole.
export function begin(L) {
  return {
    n: 0, x: L.start.x, y: L.start.y, loot: 0, key: L.mod.keyed, plate: 0, clock: -1, cap: L.mod.cap, lever: false, tube: false, hidden: false, out: false,
    vx: 0, vy: 0, slot: -1, luck: 0, smoke: 0, bombs: L.mod.smoke, // sliding, dancing, and what the cards of a tour give him
    p: L.duo ? { x: L.start.x, y: L.start.y, home: true, away: false, safe: false, tube: false, hidden: false, vx: 0, vy: 0, slot: -1 } : null,
    status: 'run', by: null, ev: [],
    g: L.guards.map((g) => ({ p: 0, x: g.track[0][0], y: g.track[0][1], a: g.track[0][2], walk: 0, hears: false })),
  };
}

// the police cap on the map can be taken once, whether or not he came in one
export const capLeft = (L, s) => !s.cap || s.cap === L.mod.cap;

const near = (s, o, r) => (s.x - o.x) ** 2 + (s.y - o.y) ** 2 < r * r;

// Moves one thief to where the line says, through a tube if he stepped into one. A line that no longer
// fits the world (a door closed in front of him) simply stops there.
function walk(L, s, o, x, y, small) {
  const slide = L.icy ? glide(L, s, o, small) : null, { x: x0, y: y0 } = o;
  if (slide) [x, y] = slide;
  if (!slide && Math.hypot(x - o.x, y - o.y) > L.stride + BELT + 0.5 || solidAt(L, s, Math.floor(x / TILE), Math.floor(y / TILE), small)) { o.vx = o.vy = 0; return; }
  o.x = x; o.y = y;
  if (L.icy) {
    const was = o.vx || o.vy;
    if (!slide) push(L, o, x - x0, y - y0);
    else if (!L.ice[Math.floor(y / TILE) * COLS + Math.floor(x / TILE)]) o.vx = o.vy = 0;
    if ((o.vx || o.vy) && !glide(L, s, o, small)) o.vx = o.vy = 0; // bumped into something
    if (!was && (o.vx || o.vy)) s.ev.push('slide');
  }
  if (L.conga) {
    const row = L.conga[Math.min(s.n, L.conga.length - 1)], d = row.map(([a, b]) => Math.hypot(a - x, b - y)), was = o.slot;
    let k = was >= 0 && d[was] < DANCE_R * 1.3 ? was : -1;
    if (k < 0) { d.forEach((q, i) => { if (q < DANCE_R && (k < 0 || q < d[k])) k = i; }); }
    o.slot = k;
    if (was < 0 && k >= 0) s.ev.push('dance');
  }
  if (!L.tubes.length) return;
  if (o.tube) { o.tube = L.tubes.some((u) => near(o, u, TUBE_R + 14)); return; }
  const k = L.tubes.findIndex((u) => near(o, u, TUBE_R));
  if (k < 0) return;
  const to = L.tubes[k ^ 1];
  o.x = to.x; o.y = to.y; o.tube = true;
  s.ev.push('tube');
}

// `bomb` drops a smoke bomb at this very step (world tour only)
export function step(L, prev, x, y, px, py, bomb) {
  const gone = prev.status === 'gone';
  const s = { ...prev, n: prev.n + 1, ev: [], g: prev.g };
  if (bomb && s.bombs) { s.bombs--; s.smoke = s.n + SMOKE_STEPS; s.ev.push('smoke'); }
  if (gone) { s.x = x; s.y = y; } else if (!s.out) walk(L, s, s, x, y, false);
  let p = null;
  if (prev.p) {
    p = s.p = { ...prev.p };
    if (px !== undefined && !p.safe) {
      if (p.home && Math.hypot(px - p.x, py - p.y) > 0.05) { p.home = false; s.ev.push('pop'); }
      if (!p.home) walk(L, s, p, px, py, true);
    }
  }
  const crew = p && !p.home && !p.safe ? (s.out ? [p] : [s, p]) : s.out ? [] : [s];

  // the world moves
  const ringing = s.clock >= 0 && s.n - s.clock < CLOCK_STEPS;
  s.g = prev.g.map((g, i) => {
    const { track, type } = L.guards[i];
    if (s.n <= L.mod.late) return g; // the guards are still looking at the sky
    if (ringing && type !== 'beam') {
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

  // the thieves touch things
  for (const o of crew) {
    for (const l of L.loots) if (!(s.loot & l.bit) && (o === s || l.bit !== 4) && near(o, l, PICK_R * L.mod.pick)) { s.loot |= l.bit; s.ev.push(l.kind); }
    if (!s.key) {
      for (const k of L.keys) if (!s.key && near(o, k, PICK_R * L.mod.pick)) { s.key = true; s.ev.push('key'); }
      L.guards.forEach((g, i) => { if (g.key && !s.key && near(o, s.g[i], REACH)) { s.key = true; s.ev.push('pick'); } });
    }
    for (const q of L.plates) if (near(o, q, PLATE_R)) { if (s.plate <= s.n) s.ev.push('plate'); s.plate = s.n + PLATE_STEPS; }
    if (s.clock < 0) for (const c of L.clocks) if (near(o, c, CLOCK_R)) { s.clock = s.n; s.ev.push('clock'); }
    if (!s.lever) for (const l of L.levers) if (near(o, l, LEVER_R)) { s.lever = true; s.ev.push('lever'); }
    if (o === s && capLeft(L, s)) for (const c of L.caps) if (near(s, c, PICK_R)) { s.cap = s.n + CAP_STEPS; s.ev.push('cap'); }
    const was = o === s ? prev.hidden : prev.p.hidden;
    o.hidden = L.boxes.some((b) => near(o, b, BOX_R));
    if (o.hidden !== was) s.ev.push(o.hidden ? 'hide' : 'unhide');
  }
  if (prev.plate === s.n && s.plate === s.n) s.ev.push('shut');
  if (s.cap && s.cap === s.n) s.ev.push('uncap');

  // a plate door never closes on a thief
  if (s.plate <= s.n && L.doors.length) for (const o of crew) {
    const i = L.doorAt[Math.floor(o.y / TILE) * COLS + Math.floor(o.x / TILE)];
    if (i >= 0 && L.doors[i].type === 'plate') s.plate = s.n + 1;
  }

  // the world notices
  if (!gone && s.n >= s.luck) for (const o of crew) {
    if (s.status !== 'run') break;
    const pip = o !== s;
    if (!o.hidden && o.slot < 0 && s.n >= s.smoke) {
      for (let i = 0; i < s.g.length; i++) {
        const g = s.g[i], type = L.guards[i].type;
        if (!pip && type === 'dog' && s.n < s.cap) continue; // just another officer
        if (sees(L, s, type, g.x, g.y, g.a, o.x, o.y)) { s.status = 'caught'; s.by = { guard: i, pip }; break; }
      }
    }
    if (s.status === 'run' && !s.lever && !L.mod.shades) {
      L.lasers.forEach((l, i) => {
        if (s.status === 'run' && laserOn(l, s.n) && segDist(o.x, o.y, l.x1, l.y1, l.x2, l.y2) < R - 2) { s.status = 'caught'; s.by = { laser: i, pip }; }
      });
    }
  }

  // a four-leaf clover: the first time does not count
  if (s.status === 'caught' && L.mod.clover && !s.luck) { s.status = 'run'; s.by = null; s.luck = s.n + LUCK_STEPS; s.ev.push('luck'); }

  // back down the hole
  if (s.status === 'run') {
    if (p && !p.home && !p.safe) {
      if (!near(p, L.exit, 60)) p.away = true;
      else if (p.away && near(p, L.exit, EXIT_R)) { p.safe = true; s.ev.push('exit'); }
    }
    if (!s.out && s.loot & 4 && near(s, L.exit, EXIT_R)) { s.out = true; s.ev.push('exit'); }
    if (s.out && (!p || p.home || p.safe)) s.status = 'escaped';
    else if (s.n >= STEPS) { s.status = 'late'; s.ev.push('late'); }
  }
  return s;
}

// Let the world run on without the thieves (the replay always lasts the full ten seconds).
export function idle(L, prev) {
  const s = step(L, { ...prev, x: -999, y: -999, p: null, out: false, status: 'gone' }, -999, -999);
  s.status = 'gone';
  s.ev = [];
  return s;
}

// Plays recorded lines: `path` for the raccoon and `pip` for Pip, one point per step.
export function simulate(L, path, pip) {
  let s = begin(L);
  const out = [s];
  for (let i = 0; i < Math.max(path.length, pip ? pip.length : 0); i++) {
    const a = path[i] || rest(L, s, s), b = pip && (pip[i] || rest(L, s, s.p, true));
    s = b ? step(L, s, a[0], a[1], b[0], b[1]) : step(L, s, a[0], a[1]);
    out.push(s);
    if (s.status !== 'run') break;
  }
  return out;
}

// How close it was: 1 = a whisker, 0 = nobody could have noticed.
export function danger(L, s) {
  if (s.status !== 'run' || s.out || s.hidden || s.slot >= 0 || s.n < s.smoke || s.n < s.luck) return 0;
  let worst = 0;
  s.g.forEach((g, i) => {
    const type = L.guards[i].type, v = WATCHERS[type];
    if (type === 'dog' && s.n < s.cap) return;
    const dx = s.x - g.x, dy = s.y - g.y, d = Math.hypot(dx, dy);
    if (v.sky) { if (d < v.range * L.mod.sight + 16) worst = 1; return; }
    if (d < v.touch * 1.75) worst = Math.max(worst, 1);
    if (d > v.range * L.mod.sight + 20) return;
    const a = Math.atan2(dy, dx), off = (Math.abs(angDiff(g.a, a)) - v.half) * d;
    if (off < 22 && raycast(L, s, g.x, g.y, a, d) >= d - 1) worst = Math.max(worst, 1 - Math.max(0, off) / 44);
  });
  if (!s.lever && !L.mod.shades) for (const l of L.lasers) if ((laserOn(l, s.n + 9) || laserOn(l, Math.max(0, s.n - 9))) && segDist(s.x, s.y, l.x1, l.y1, l.x2, l.y2) < R) worst = 1;
  return worst;
}

// ------------------------------------------------------------------ tile routes (help around corners)

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

export function canHop(L, s, c, r, dc, dr, small) {
  if (solidAt(L, s, c + dc, r + dr, small)) return false;
  return !(dc && dr) || (!solidAt(L, s, c + dc, r, small) && !solidAt(L, s, c, r + dr, small));
}

export function route(L, s, x, y, tx, ty, maxTiles, small) {
  const c0 = Math.floor(x / TILE), r0 = Math.floor(y / TILE), c1 = Math.floor(tx / TILE), r1 = Math.floor(ty / TILE);
  if (solidAt(L, s, c1, r1, small)) return null;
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
      if (!canHop(L, s, c, r, dc, dr, small)) continue;
      const k = (r + dr) * COLS + c + dc, ng = g + (dc && dr ? 1.414 : 1);
      if (ng > maxTiles || ng >= (cost.get(k) ?? Infinity)) continue;
      cost.set(k, ng); from.set(k, r * COLS + c);
      open.push([ng, c + dc, r + dr]);
    }
  }
  return null;
}
