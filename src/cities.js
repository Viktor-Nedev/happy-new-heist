// The world tour: midnight comes twenty-four times a night, once for every time zone, always moving west.
// lon, lat put the city on the map; world is the kind of place he breaks into; hard goes from 1 to 5.
const LIST = [
  [13, 'Auckland', 'A Startled Kiwi', 175, -37, 0, 1],
  [12, 'Suva', 'His Majesty the Coconut', 178, -18, 1, 1],
  [11, 'Sydney', 'A Boomerang (twice)', 151, -34, 8, 1],
  [10, 'Brisbane', 'The Mayor\u2019s Surfboard', 153, -27, 0, 1],
  [9, 'Tokyo', 'The Lucky Cat', 140, 36, 4, 2],
  [8, 'Singapore', 'A Leaking Lion', 104, 1, 2, 2],
  [7, 'Bangkok', 'The Pocket Elephant', 100, 14, 1, 2],
  [6, 'Dhaka', 'A Rickshaw, Parked', 90, 24, 3, 2],
  [5, 'Mal\u00e9', 'The Shy Pearl', 73, 4, 5, 2],
  [4, 'Dubai', 'A Camel in Gold', 55, 25, 2, 3],
  [3, 'Istanbul', 'The Flying Carpet', 29, 41, 8, 3],
  [2, 'Sofia', 'Grandma\u2019s Yogurt', 23, 43, 0, 3],
  [1, 'Paris', 'The Iron Tower', 2, 49, 1, 3],
  [0, 'London', 'The Royal Teapot', 0, 52, 8, 3],
  [-1, 'Praia', 'A Very Small Guitar', -23, 15, 7, 4],
  [-2, 'Nuuk', 'The Coolest Bear', -52, 64, 6, 4],
  [-3, 'Rio', 'The Golden Football', -43, -23, 7, 4],
  [-4, 'Halifax', 'A Furious Lobster', -64, 45, 3, 4],
  [-5, 'New York', 'The Big Apple', -74, 41, 5, 4],
  [-6, 'Mexico City', 'The Widest Hat', -99, 19, 7, 4],
  [-7, 'Denver', 'The Left Boot', -105, 40, 4, 5],
  [-8, 'Las Vegas', 'Suspicious Dice', -115, 36, 5, 5],
  [-9, 'Anchorage', 'Moose, Extra Soft', -150, 61, 6, 5],
  [-10, 'Honolulu', 'Pineapple on Holiday', -158, 21, 7, 5],
];
export const CITIES = LIST.map(([utc, name, loot, lon, lat, world, hard], i) => ({ i, utc, name, loot, lon, lat, world, hard }));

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
