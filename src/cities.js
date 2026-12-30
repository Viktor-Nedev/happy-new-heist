// The world tour: midnight comes twenty-four times a night, once for every time zone, always moving west.
// x, y put the city on the painted map (1600 by 900); world is the kind of place he breaks into; hard goes from 1 to 5.
const LIST = [
  [13, 'Auckland', 'A Startled Kiwi', 1524, 758, 0, 1],
  [12, 'Suva', 'His Majesty the Coconut', 1540, 654, 1, 1],
  [11, 'Sydney', 'A Boomerang (twice)', 1414, 734, 8, 1],
  [10, 'Brisbane', 'The Mayor\u2019s Surfboard', 1426, 704, 0, 1],
  [9, 'Tokyo', 'The Lucky Cat', 1370, 400, 4, 2],
  [8, 'Singapore', 'A Leaking Lion', 1222, 562, 2, 2],
  [7, 'Bangkok', 'The Pocket Elephant', 1198, 508, 1, 2],
  [6, 'Dhaka', 'A Rickshaw, Parked', 1150, 458, 3, 2],
  [5, 'Mal\u00e9', 'The Shy Pearl', 1078, 552, 5, 2],
  [4, 'Dubai', 'A Camel in Gold', 1000, 458, 2, 3],
  [3, 'Istanbul', 'The Flying Carpet', 886, 376, 8, 3],
  [2, 'Sofia', 'Grandma\u2019s Yogurt', 860, 360, 0, 3],
  [1, 'Paris', 'The Iron Tower', 766, 324, 1, 3],
  [0, 'London', 'The Royal Teapot', 754, 309, 8, 3],
  [-1, 'Praia', 'A Very Small Guitar', 646, 498, 7, 4],
  [-2, 'Nuuk', 'The Coolest Bear', 522, 192, 6, 4],
  [-3, 'Rio', 'The Golden Football', 568, 678, 7, 4],
  [-4, 'Halifax', 'A Furious Lobster', 472, 352, 3, 4],
  [-5, 'New York', 'The Big Apple', 416, 384, 5, 4],
  [-6, 'Mexico City', 'The Widest Hat', 318, 482, 7, 4],
  [-7, 'Denver', 'The Left Boot', 292, 380, 4, 5],
  [-8, 'Las Vegas', 'Suspicious Dice', 244, 394, 5, 5],
  [-9, 'Anchorage', 'Moose, Extra Soft', 104, 240, 6, 5],
  [-10, 'Honolulu', 'Pineapple on Holiday', 68, 480, 7, 5],
];
export const CITIES = LIST.map(([utc, name, loot, x, y, world, hard], i) => ({ i, utc, name, loot, x, y, world, hard }));

// ------------------------------------------------------------------ the same heist seen in a mirror
const TURN = { '<': '>', '>': '<' };
export function mirror(d) {
  const p = ([c, r]) => [14 - c, r];
  return {
    ...d, map: d.map.map((row) => [...row].reverse().map((ch) => TURN[ch] || ch).join('')),
    guards: d.guards.map((g) => ({ ...g, ...(g.path ? { path: g.path.map(p) } : {}), ...(g.at ? { at: p(g.at) } : {}), ...(g.looks ? { looks: g.looks.map(([deg, s]) => [(540 - deg) % 360, s]) } : {}), ...(g.face ? { face: (540 - g.face) % 360 } : {}) })),
    ...(d.lasers ? { lasers: d.lasers.map((l) => ({ ...l, from: p(l.to), to: p(l.from) })) } : {}),
    ...(d.conga ? { conga: { ...d.conga, path: d.conga.path.map(p) } } : {}),
    ...(d.m ? { m: d.m.replace(/[014567]/g, (k) => '10__6745'[k]) } : {}),
  };
}
