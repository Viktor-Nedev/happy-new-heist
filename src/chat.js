// What everybody has to say about it: small speech bubbles over their heads.
import { text, wrap, INK, BODY } from './render/ui.js';
import { W } from './sim.js';

const LOOK = {
  dog: ['Ooooh, the red ones!', 'Is it midnight yet?', 'Quiet night. Good.', 'I should call Mum.', 'My feet hurt.', 'Next year: gym.', 'Did somebody say donut?', 'Best view in town.', 'Nothing ever happens here.', 'I heard a paw. No. Yes? No.', 'New year, same shift.', 'Who sneezed?', 'I am very alert. Yawn.', 'Resolution: catch one thief.'],
  goose: ['HONK.', 'Honk?', 'This is MY floor.', 'I bite.', 'Honk honk honk.', 'Nobody passes. NOBODY.', 'Fireworks? Overrated.', 'I was promised bread.'],
  owl: ['Hoo goes there?', 'I see everything. Mostly.', 'Two hundred seventy degrees!', 'Whooo has the time?', 'I never blink. Oh.', 'Night shift? Every shift.'],
  nut: ['Left, right, left, right.', 'I only bite nuts.', 'Hup two three four!', 'My back is made of wood.', 'Keep. The. Beat.', 'Paint is drying.'],
};
const CATCH = {
  dog: ['HEY! That is not yours!', 'Paws where I can see them!', 'A-HA! ...again?', 'Drop the donut!', 'Stop in the name of me!', 'I KNEW I heard a paw!'],
  goose: ['HOOOONK!', 'HONK! HONK! HONK!', 'I told you. I BITE.', 'THIEF! HONK!'],
  owl: ['HOO do we have here?', 'Saw you the whole time.', 'Whooo let you in?', 'Hoo-hoo-HANDS UP!'],
  nut: ['CRACK! Intruder!', 'HALT! One, two!', 'You are off the beat!', 'I will crack this case!'],
};
const SELF = {
  laser: ['Ow. OW. Ow.', 'My tail! My beautiful tail!', 'I smell toast.'],
  beam: ['Is this my spotlight?', 'No autographs, please.', 'Too bright. TOO BRIGHT.'],
  late: ['One. More. Second.', 'I was SO close.', 'My legs are very short, okay?'],
  loot: ['Mine!', 'Hello, beautiful.', 'Come to papa.', 'Finders keepers.', 'It followed me home.', 'Yoink.'],
};
const last = {};
export function line(set, kind) {
  const list = ({ look: LOOK, catch: CATCH, self: SELF })[set][kind];
  if (!list) return null;
  const key = set + kind; let i = (Math.random() * list.length) | 0;
  if (i === last[key]) i = (i + 1) % list.length; // never the same joke twice running
  last[key] = i;
  return list[i];
}

// A bubble whose tail points at (x, y), the top of somebody's head. It stays inside the picture by itself.
export function bubble(g, str, x, y, q, { size = 22, loud = false } = {}) {
  const lines = wrap(g, str, 210, size, BODY, 600), lh = size * 1.15;
  g.save(); g.font = `600 ${size}px ${BODY}`;
  const w = Math.max(...lines.map((l) => g.measureText(l).width)) + 30, h = lines.length * lh + 20, below = y - h - 24 < 8;
  const cx = Math.max(w / 2 + 10, Math.min(W - w / 2 - 10, x)), top = below ? y + 84 : y - h - 18, k = Math.min(1, q * 7), s = k * (1 + 0.25 * (1 - k));
  const tx = Math.max(cx - w / 2 + 22, Math.min(cx + w / 2 - 22, x)), ty = below ? top : top + h;
  g.translate(tx, ty); g.scale(s, s); g.translate(-tx, -ty);
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 6; g.fillStyle = loud ? '#ffd9d2' : '#fffaf0';
  g.beginPath(); g.roundRect(cx - w / 2, top, w, h, 16);
  g.moveTo(tx - 10, ty); g.lineTo(x + (tx - x) * 0.4, ty + (below ? -15 : 15)); g.lineTo(tx + 10, ty); g.closePath();
  g.stroke(); g.fill();
  lines.forEach((l, i) => text(g, l, cx, top + 10 + (i + 0.5) * lh + 1, size, { font: BODY, weight: 600, color: loud ? '#b03a2e' : INK }));
  g.restore();
}
