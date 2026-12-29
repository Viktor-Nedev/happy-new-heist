// Hats: what the haul is good for. Index 0 is the party hat painted on the raccoon himself.
import { sprite } from './assets.js';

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
export const wearing = (i) => (i && shopOpen() ? hatSprite(i) : null);
