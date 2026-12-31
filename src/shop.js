// Hats: what the haul is good for. Index 0 is the party hat painted on the raccoon himself.
import { sprite, stamp } from './assets.js';
import { save } from './save.js';

export const HATS = [
  { name: 'Party Hat', price: 0 },
  { name: 'Top Hat', price: 60 },
  { name: 'Chef Hat', price: 250 },
  { name: 'Winter Beanie', price: 1500 },
  { name: 'Hard Hat', price: 6000 },
  { name: 'Pirate Hat', price: 15000 },
  { name: 'Police Cap', price: 40000 },
  { name: 'Wizard Hat', price: 100000 },
  { name: 'Ninja Band', price: 250000 },
  { name: 'Whole Tree', price: 500000 },
  { name: 'Crown', price: 1000000 },
  { name: 'Diamond Top Hat', price: 3000000 },
];
// the sheet shows them in another order
const CELL = [0, 1, 2, 5, 8, 6, 4, 7, 10, 9, 3, 11];
export const hatSprite = (i) => `hat.${CELL[i]}`;
// the shop opens once the hats and the bareheaded raccoon are painted
export const shopOpen = () => !!(sprite('hat.0') && sprite('bare.run_r0'));

// Where the forehead is in every pose, measured on the sheet: right of the sprite's axis, above the feet, tilt.
const U = 250.9;
const HEAD = { run_r0: [31, 188, 0.05], run_r1: [31, 188, 0.05], run_d0: [6, 190, 0], run_d1: [-7, 190, 0], run_u0: [19, 186, 0], run_u1: [-17, 186, 0], panic: [10, 186, 0], cheer: [15, 192, 0.1],
  tiptoe: [34, 197, 0.05], look: [28, 197, 0.05], lift: [12, 207, 0], dive: [58, 133, 0.08], slide: [59, 120, 0.12], dance_a: [6, 218, -0.2], dance_b: [-3, 218, 0.2], sweat: [38, 201, 0.05] };
// these poses are painted without a hat only, so even the party hat is put on by hand
const ACTS = ['tiptoe', 'look', 'lift', 'dive', 'slide', 'dance_a', 'dance_b', 'sweat'];
export const canAct = () => !!(shopOpen() && sprite('bare.look'));
// How a hat sits, by its place on the sheet: width, how deep it is pulled down, middle of its opening.
const FIT = [[56, 4, 0.5], [98, 8, 0.5], [92, 8, 0.5], [80, 6, 0.5], [106, 10, 0.5], [94, 14, 0.5], [126, 12, 0.5], [116, 10, 0.48], [98, 10, 0.46], [76, 4, 0.5], [128, 16, 0.38], [98, 8, 0.5]];
const FULL = { flip: false, rot: 0, sx: 1, sy: 1, alpha: 1 };

// The raccoon in one pose with whatever he wears; `cap` puts the stolen police cap over everything else.
export function raccoon(g, pose, x, y, h, opt = {}, { hat = save.hat, cap = false } = {}) {
  const act = ACTS.includes(pose);
  if (act && !canAct()) return raccoon(g, 'cheer', x, y, h, opt, { hat, cap });
  const own = act || (shopOpen() && (cap || hat));
  stamp(g, `${own ? 'bare' : 'raccoon'}.${pose}`, x, y, h, opt);
  if (!own) return;
  const cell = cap ? 4 : CELL[hat], s = sprite(`hat.${cell}`);
  const o = { ...FULL, ...opt }, [dx, dy, tilt] = HEAD[pose], [w, deep, mid] = FIT[cell], k = h / U, hh = (w / s.w) * s.h;
  g.save();
  g.translate(x, y); g.rotate(o.rot); g.scale(o.flip ? -o.sx * k : o.sx * k, o.sy * k); g.globalAlpha *= o.alpha;
  g.translate(dx, -dy); g.rotate(tilt);
  g.drawImage(s.img, -w * mid, deep - hh, w, hh);
  g.restore();
}
