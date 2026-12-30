// The heist theme. 120 bpm in 5/4: four bars are twenty beats, which is ten seconds to the sample,
// and every second of the countdown lands on a beat. Pitches are semitones above D.
//
// Layer 0 always plays. Layers 1, 2 and 3 are the coins, the gift and the treasure: in the replay
// each one joins the band at the moment it is stolen.

export const BEATS = 20;
export const STEPS_PER_BEAT = 30;

const bar = (n, notes) => notes.map(([b, ...rest]) => [n * 5 + b, ...rest]);
const bars = (inst, vel, ...list) => list.flatMap((notes, n) => bar(n, notes).map(([b, s, v = 1]) => [b, inst, s, vel * v]));

const BASS = bars('bass', 0.95,
  [[0, 0], [1, 3], [2, 5], [2.67, 6, 0.7], [3, 7], [4, 5]],
  [[0, -4], [1, 0], [2, 3], [2.67, 5, 0.7], [3, 6], [4, 5]],
  [[0, 5], [1, 3], [2, 2], [2.67, 1, 0.7], [3, 0], [4, -2]],
  [[0, 7], [1, 5], [2, 2], [2.67, 0, 0.7], [3, -1], [4, -1], [4.67, -1, 0.7]]);

const DRUMS = [0, 1, 2, 3].flatMap((n) => bar(n, [
  [0, 'kick', 0, 0.6], [0, 'ride', 0, 0.3], [1, 'ride', 0, 0.36], [1.67, 'ride', 0, 0.2], [2, 'ride', 0, 0.3],
  [3, 'ride', 0, 0.36], [3.67, 'ride', 0, 0.2], [4, 'ride', 0, 0.36], [1, 'snap', 0, 0.62], [4, 'snap', 0, 0.62],
  [2, 'brush', 0, 0.3], [2.67, 'kick', 0, 0.35],
]));

const RIFF = [
  [[0, 7], [0.67, 8, 0.7], [1, 7], [2, 3], [3, 5], [3.67, 6, 0.7], [4, 5]],
  [[0, 8], [0.67, 10, 0.7], [1, 8], [2, 3], [3.67, 2, 0.7], [4, 0]],
  [[0, 10], [0.67, 12, 0.7], [1, 10], [2, 5], [3, 3], [3.67, 5, 0.7], [4, 3]],
  [[0, 7], [0.67, 10, 0.7], [1, 11], [2, 14], [3, 13], [4, 11]],
];

const CHORDS = [[3, 7, 9, 12], [0, 3, 6, 8], [3, 5, 8, 12], [5, 7, 8, 11]];
const COMP = CHORDS.flatMap((ch, n) => (n % 2 ? [[0.67, 1], [3, 0.8], [4.67, 0.6]] : [[1.67, 1], [3.67, 0.8]])
  .flatMap(([b, v]) => ch.map((s) => [n * 5 + b, 'keys', s, 0.3 * v])));

const HORN = bars('trumpet', 0.5,
  [[0, 12], [1.67, 15, 0.8], [2, 14], [4, 12]],
  [[0, 15], [1.67, 14, 0.8], [2, 12], [4.67, 10, 0.8]],
  [[0, 17], [1.67, 15, 0.8], [2, 14], [3, 12], [4, 10]],
  [[0, 14], [1, 17], [2, 20], [3.67, 19, 0.8], [4, 17], [4.67, 14, 0.8]]);

// Rio brings its own shakers and a deep drum
const SAMBA = [0, 1, 2, 3].flatMap((n) => bar(n, [...Array.from({ length: 10 }, (_, i) => [i / 2, 'shaker', 0, i % 2 ? 0.22 : 0.34]), [0.5, 'surdo', 0, 0.3], [1, 'surdo', 0, 0.6], [2.5, 'surdo', 0, 0.3], [3, 'surdo', 0, 0.6], [4, 'surdo', 0, 0.45]]));

const TICKS = Array.from({ length: 10 }, (_, i) => [i * 2, 'tick', i % 2 ? -4 : 0, 0.55]);

// each world has its own key and its own lead instrument
const WORLD = [
  { key: 0, lead: 'vib', oct: 0, vel: 0.5 },
  { key: -2, lead: 'harpsi', oct: 0, vel: 0.62 },
  { key: 3, lead: 'celesta', oct: -12, vel: 0.4 },
  { key: -4, lead: 'sax', oct: 0, vel: 0.5 },
  { key: 5, lead: 'toybox', oct: -12, vel: 0.42 },
  { key: 1, lead: 'pizz', oct: 0, vel: 0.75 },
  { key: 7, lead: 'glass', oct: -12, vel: 0.42 },
  { key: 2, lead: 'marimba', oct: 0, vel: 0.72, extra: 'samba' },
  { key: -5, lead: 'accordion', oct: 0, vel: 0.42 },
];

const cache = new Map();
export function scoreFor(world) {
  if (cache.has(world)) return cache.get(world);
  const { key, lead, oct, vel, extra } = WORLD[world];
  const layers = [[...BASS, ...DRUMS, ...TICKS, ...(extra ? SAMBA : [])], bars(lead, vel, ...RIFF).map(([b, i, s, v]) => [b, i, s + oct, v]), COMP, HORN];
  const flat = new Set(['kick', 'ride', 'snap', 'brush', 'tick', 'shaker', 'surdo']);
  const notes = layers.flatMap((list, layer) => list.map(([b, inst, s, v]) => ({
    n: Math.round(b * STEPS_PER_BEAT), t: b / 2, layer, inst, gain: v, rate: 2 ** ((s + (flat.has(inst) ? 0 : key)) / 12),
  }))).sort((a, b) => a.n - b.n);
  cache.set(world, notes);
  return notes;
}

// the chord that lands on midnight: a bright D major with everything ringing
export const FINALE = [['bass', 0, 1], ['timp', 0, 0.9], ['crash', 0, 0.6], ['keys', 0, 0.4], ['keys', 4, 0.4], ['keys', 7, 0.4],
  ['vib', 12, 0.5], ['vib', 16, 0.4], ['trumpet', 12, 0.45], ['trumpet', 16, 0.35], ['celesta', 7, 0.4], ['celesta', 14, 0.35]];
export const worldKey = (w) => WORLD[w].key;
