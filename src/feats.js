// Achievements and ranks. A heist leaves a trail (style), the trail earns feats, everything together earns a rank.
import { LEVELS } from './levels.js';
import { HATS } from './shop.js';
import { save, store, stars, allStars, total, money, streak, STARS } from './save.js';
import { text, panel, INK, GOLD, CREAM, CORAL, BODY } from './render/ui.js';
import { fit, sprite } from './assets.js';
import { play } from './audio/engine.js';

// how this heist was done, counted from its recorded steps
export function styleOf(hist) {
  const n = (f) => hist.reduce((a, s) => a + (f(s) ? 1 : 0), 0), did = (e) => hist.some((s) => s.ev.includes(e)), end = hist[hist.length - 1];
  return { steps: end.n, loot: end.loot, box: n((s) => s.hidden), cap: did('cap'), dance: n((s) => s.slot >= 0), slide: n((s) => s.vx || s.vy), tubes: hist.reduce((a, s) => a + s.ev.filter((e) => e === 'tube').length, 0), pick: did('pick'), lever: did('lever'), clock: did('clock') };
}

// the newspaper notices everything
export function rumour(st, { live, close = 0, day }) {
  const list = [
    [st.steps >= 588, `Thief left ${((600 - st.steps) / 60).toFixed(1)} seconds before anyone looked`], [live, 'Done in a single take. Police ask for a replay'],
    [st.box > 90, 'Witness: \u201cI swear that box had feet\u201d'], [st.dance > 90, 'Conga line was one dancer longer than planned'], [st.cap, 'Nobody can say who the shortest officer was'],
    [close >= 3, 'Guards almost noticed. Three times'], [st.slide > 90, 'Suspect slid past everyone, waving'], [st.tubes > 1, 'Strange noises in the tubes, says plumber'], [st.pick, 'Guard: \u201cMy keys were right here\u201d'],
    [st.loot === 4, 'Thief did not touch the coins. Owner insulted'], [st.steps <= 300, 'Whole robbery shorter than this sentence'], [st.clock, 'Alarm clock wins employee of the month'], [close === 1, 'Guard thought he saw a tail, had more coffee'],
  ];
  return day ? null : list.find(([yes]) => yes)?.[1] || null;
}

const n = (o) => Object.keys(o || {}).length;
export const FEATS = [
  ['first', 'Sweet Tooth', 'Steal the donut', () => save.loot['2015'], 'loot.2015'],
  ['three', 'Nothing Left', 'All the loot in 5 missions', () => LEVELS.filter((l) => save.loot[l.id] === 7).length >= 5, 'ui.star'],
  ['half', 'Neat Freak', 'All the loot in 20 missions', () => LEVELS.filter((l) => save.loot[l.id] === 7).length >= 20, 'ui.star'],
  ['all', 'Three of Everything', `Every one of the ${STARS} stars`, () => allStars() >= STARS, 'dev.trophy'],
  ['ball', 'Year Stealer', 'Steal New Year\u2019s Eve', () => save.loot['2026'], 'loot.2026'],
  ['back', 'Good Raccoon', 'Give it back', () => save.loot.jan1, 'dev.calendar'],
  ['last', 'Time Thief', 'Steal the last ten seconds', () => save.loot.last, 'loot.last'],
  ['pip', 'Best Friends', 'Finish a job for two', (c) => c.d?.duo, 'ferret.cheer'],
  ['buzz', 'Cutting It Close', 'Escape with 0.2 seconds left', (c) => c.st?.steps >= 588, 'dev.clock'],
  ['early', 'Home Early', 'Escape with 5 seconds to spare', (c) => c.st?.steps <= 300, 'dev.medal_fast'],
  ['whew', 'Nerves of Steel', 'Three close calls in one heist', (c) => c.close >= 3, 'owl.front'],
  ['poor', 'Not About Money', 'Leave the coins and the gift', (c) => c.st?.loot === 4, 'dev.coin'],
  ['box', 'Just a Box', 'Sit in a box for 3 seconds', (c) => c.st?.box >= 180, 'dev.box'],
  ['cap', 'Officer Raccoon', 'Escape after wearing the cap', (c) => c.st?.cap, 'dev.cap'],
  ['dance', 'Party Animal', 'Dance for 4 seconds', (c) => c.st?.dance >= 240, 'dance.1_0'],
  ['slide', 'Slippery Business', 'Slide for 3 seconds', (c) => c.st?.slide >= 180, 'loot.i3'],
  ['tube', 'Mail Raccoon', 'Travel by tube twice in a heist', (c) => c.st?.tubes >= 2, 'dev.tube'],
  ['oops', 'It Happens', 'Get caught 25 times', () => save.oops >= 25, 'bulldog.alert'],
  ['live', 'One Take', 'Win a LIVE heist', () => n(save.live) >= 1, 'dev.medal_live'],
  ['live10', 'Movie Star', 'Win 10 LIVE heists', () => n(save.live) >= 10, 'dev.medal_live'],
  ['fast5', 'Speedy', '5 clock medals', () => n(save.fast) >= 5, 'dev.medal_fast'],
  ['fast20', 'Faster Than Time', '20 clock medals', () => n(save.fast) >= 20, 'dev.medal_fast'],
  ['day', 'Daily Bread', 'Steal the heist of the day', () => n(save.daily) >= 1, 'loot.2017'],
  ['week', 'Creature of Habit', '3 days in a row', () => streak() >= 3, 'dev.flame'],
  ['jet', 'Jet Lag', '5 midnights in one night', () => save.tourBest >= 5, 'perk.speed'],
  ['round', 'Halfway Round', '12 midnights in one night', () => save.tourBest >= 12, 'perk.late'],
  ['world', 'Every Single One', 'All 24 midnights', () => save.tourBest >= 24, 'perk.ball'],
  ['shop', 'Souvenir Shop', 'All 24 souvenirs', () => n(save.sou) >= 24, 'sou.11'],
  ['hat', 'Well Dressed', 'Buy a hat', () => save.hats.length > 1, 'hat.1'],
  ['hats', 'Hat Problem', 'Own every hat', () => save.hats.length >= HATS.length, 'hat.11'],
  ['rich', 'Millionaire', 'A haul of $1,000,000', () => total() >= 1e6, 'dev.gift'],
  ['build', 'Architect', 'Build a heist and beat it', () => save.built > 0, 'ui.hand'],
].map(([id, name, what, ok, icon]) => ({ id, name, what, ok, icon }));

export const RANKS = [
  ['Crumb Thief', 0, 0], ['Donut Suspect', 5, 100], ['Window Climber', 14, 500], ['Night Shift Raccoon', 26, 2500], ['Smooth Operator', 42, 10000],
  ['Master of Boxes', 62, 40000], ['Museum\u2019s Worst Fear', 85, 120000], ['International Nuisance', 112, 300000], ['Legend of Midnight', 145, 1000000], ['Thief of the Century', 185, 3000000],
].map(([name, need, pay], i) => ({ i, name, need, pay }));
export const points = () => allStars() + n(save.live) + n(save.fast) + 2 * n(save.feats) + (save.tourBest || 0);
export const badge = (r) => (sprite(`rank.${r.i}`) ? `rank.${r.i}` : 'dev.trophy');
export const rank = () => RANKS.filter((r) => points() >= r.need).pop();

// ------------------------------------------------------------------ good news slides in from above

const news = [];
// `quiet`: somebody comes back with an older save and gets everything he already deserves in one go
export function check(ctx = {}, quiet = false) {
  let some = 0;
  for (const f of FEATS) if (!save.feats[f.id] && f.ok(ctx)) { save.feats[f.id] = 1; some++; if (!quiet) news.push({ t: 0, icon: f.icon, head: 'ACHIEVEMENT', name: f.name, sub: f.what }); }
  const r = rank();
  while (save.rank < r.i) { save.rank++; const q = RANKS[save.rank]; save.bonus += q.pay; if (!quiet) news.push({ t: 0, icon: badge(q), head: 'NEW RANK', name: q.name, sub: `+${money(q.pay)} for hats`, big: true }); }
  if (quiet && some) news.push({ t: 0, icon: 'dev.trophy', head: rank().name.toUpperCase(), name: `${some} feats already earned`, sub: 'See them all in the hideout' });
  store();
}
export function drawNews(g, dt) {
  const q = news[0];
  if (!q) return;
  if (!q.t) play('medal', { gain: 0.7 });
  q.t += dt;
  const a = Math.min(1, q.t / 0.35), b = Math.max(0, Math.min(1, (q.t - 2.9) / 0.3)), y = -130 + 200 * (1 - (1 - a) ** 3) - 210 * b * b;
  g.save(); g.translate(360, y);
  panel(g, -290, -52, 580, 104, 26, q.big ? '#ffe3a3' : CREAM, q.big ? CORAL : GOLD, 8);
  g.fillStyle = '#26345e'; g.beginPath(); g.arc(-228, 0, 40, 0, 7); g.fill();
  fit(g, q.icon, -228, 0, 56, 56, { rot: Math.sin(q.t * 6) * 0.1 });
  text(g, q.head, -172, -27, 19, { align: 'left', color: CORAL }); text(g, q.name, -172, 2, 33, { align: 'left', color: INK, max: 440 });
  text(g, q.sub, -172, 31, 20, { align: 'left', font: BODY, weight: 600, color: '#5b4636', max: 440 });
  g.restore();
  if (q.t > 3.2) news.shift();
}
