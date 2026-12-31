// Sprites cut by tools/art.py. Anything not delivered yet falls back to a simple drawn stand-in.
export const sprites = {};
const stand = {};

// nobody sees these in the first minute, so nobody has to wait for them; until then the drawn stand-ins do
const LATER = /^(city|comic-[23]|ending|place\.(?!bakery))/;

export async function loadSprites(tick, total) {
  let list = {};
  try { list = await (await fetch('./assets/manifest.json')).json(); } catch { /* no art yet */ }
  const names = Object.keys(list), later = names.filter((n) => LATER.test(n)), now = names.filter((n) => !LATER.test(n));
  total?.(now.length);
  const get = (some, tick) => Promise.all(some.map(async (name) => {
    const m = list[name];
    const img = new Image();
    img.src = `./assets/${m.file}`;
    try { await img.decode(); sprites[name] = { ...m, img }; } catch { /* keep the stand-in */ }
    tick?.();
  }));
  await get(now, tick);
  get(later);
  // the borrowed cap is the very same cap
  if (sprites['dev.cap']) sprites['perk.cap'] = sprites['dev.cap'];
}

export const sprite = (name) => sprites[name] || null;

const EMOJI = {
  raccoon: '🦝', bare: '🦝', ferret: '🦦', nutcracker: '💂', bulldog: '🐶', goose: '🦢', owl: '🦉',
  'loot.2015': '🍩', 'loot.2016': '🎂', 'loot.2017': '🥐', 'loot.2018': '🏠', 'loot.2019': '👺', 'loot.2020': '🥚',
  'loot.2021': '💎', 'loot.2022': '🐦', 'loot.2023': '🍾', 'loot.2024': '🕰️', 'loot.2025': '🎩', 'loot.2026': '🪩',
  'loot.d32': '🖼️', 'loot.d33': '🥸', 'loot.d34': '🔗', 'loot.d35': '🚓', 'loot.d36': '🧸', 'loot.d37': '🎠', 'loot.d38': '🚂', 'loot.d39': '📜',
  'loot.d40': '🐷', 'loot.d41': '⌛', 'loot.d42': '🚪', 'loot.d43': '💌', 'loot.jan1': '🪩',
  'dev.cap': '👮', 'dev.keyring': '🗝️', 'dev.flame': '🔥',
  'dev.coin': '🪙', 'dev.key': '🗝️', 'dev.clock': '⏰', 'dev.box': '📦', 'dev.lantern': '🏮',
  'bakery.0': '🧁', 'bakery.1': '🍞', 'bakery.2': '☕', 'bakery.3': '🔥', 'bakery.4': '🌾', 'bakery.5': '🥖', 'bakery.6': '🎂', 'bakery.7': '🎄',
  'museum.0': '🦖', 'museum.1': '🏺', 'museum.2': '⚱️', 'museum.3': '🏛️', 'museum.4': '🛡️', 'museum.5': '🪑', 'museum.6': '➰', 'museum.7': '🌴',
  'police.0': '🗄️', 'police.1': '🗃️', 'police.2': '⛓️', 'police.3': '☕', 'police.4': '📦', 'police.5': '🪑', 'police.6': '🚧', 'police.7': '🚰',
  'factory.0': '🎁', 'factory.1': '🧸', 'factory.2': '⚙️', 'factory.3': '🔨', 'factory.4': '🧱', 'factory.5': '🐻', 'factory.6': '🪀', 'factory.7': '🥁',
  'bank.0': '🏦', 'bank.1': '🔐', 'bank.2': '🗄️', 'bank.3': '🏛️', 'bank.4': '🟨', 'bank.5': '🛋️', 'bank.6': '➰', 'bank.7': '🌳',
  'loot.i1': '👑', 'loot.i2': '🦣', 'loot.i3': '⛸️', 'loot.i4': '🌌', 'loot.r1': '🦜', 'loot.r2': '🪇', 'loot.r3': '🥁', 'loot.r4': '🪶',
  'loot.l1': '🔔', 'loot.l2': '🐓', 'loot.l3': '🌫️', 'loot.l4': '🌙', 'loot.last': '⏱️',
  'ice.0': '🧊', 'ice.1': '🧊', 'ice.2': '🪑', 'ice.3': '🏛️', 'ice.4': '🌲', 'ice.5': '❄️', 'ice.6': '🛋️', 'ice.7': '⛄',
  'carnival.0': '🥁', 'carnival.1': '🍉', 'carnival.2': '🔊', 'carnival.3': '🌴', 'carnival.4': '🦜', 'carnival.5': '🍍', 'carnival.6': '🎏', 'carnival.7': '🌞',
  'roof.0': '🧱', 'roof.1': '🛢️', 'roof.2': '🪟', 'roof.3': '🧱', 'roof.4': '🗿', 'roof.5': '🪟', 'roof.6': '➖', 'roof.7': '🔭',
  'dance.0_0': '🦫', 'dance.0_1': '🦫', 'dance.1_0': '🐸', 'dance.1_1': '🐸', 'dance.2_0': '🦜', 'dance.2_1': '🦜', 'dance.3_0': '🦥', 'dance.3_1': '🦥',
  'sou.0': '🥝', 'sou.1': '👑', 'sou.2': '🪃', 'sou.3': '🏄', 'sou.4': '🐱', 'sou.5': '🦁', 'sou.6': '🐘', 'sou.7': '🛺', 'sou.8': '🐚', 'sou.9': '🐫', 'sou.10': '🧞', 'sou.11': '🥣', 'sou.12': '🗼', 'sou.13': '🫖', 'sou.14': '🎸', 'sou.15': '🐻‍❄️', 'sou.16': '⚽', 'sou.17': '🦞', 'sou.18': '🍎', 'sou.19': '👒', 'sou.20': '👢', 'sou.21': '🎲', 'sou.22': '🫎', 'sou.23': '🍍',
  'dev.gift': '🎁', 'perk.smoke': '💣', 'perk.life': '❤️', 'perk.speed': '👟', 'perk.soft': '🥿', 'perk.long': '🧤', 'perk.tape': '🎞️', 'perk.shades': '🕶️', 'perk.key': '🗝️', 'perk.clover': '🍀', 'perk.ball': '🔮', 'perk.late': '🎆', 'perk.cap': '👮',
  'tower.0': '⚙️', 'tower.1': '🔔', 'tower.2': '🕰️', 'tower.3': '🛢️', 'tower.4': '🥂', 'tower.5': '🍱', 'tower.6': '🎈', 'tower.7': '📦',
  'ui.play': '▶', 'ui.rewind': '⏪', 'ui.wait': '⏳', 'ui.home': '🏠', 'ui.sound': '🔊', 'ui.mute': '🔇', 'ui.star': '⭐', 'ui.star_empty': '☆', 'ui.lock': '🔒', 'ui.next': '⏩', 'ui.hand': '👆',
};

export function emoji(name) {
  const key = EMOJI[name] ? name : name.split('.')[0];
  const ch = EMOJI[key];
  if (!ch) return null;
  if (!stand[ch]) {
    const c = document.createElement('canvas');
    c.width = c.height = 160;
    const g = c.getContext('2d');
    g.font = '120px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe9b8';
    g.fillText(ch, 80, 88);
    stand[ch] = c;
  }
  return stand[ch];
}

// Draws a sprite standing on (x, y): `h` is the height of its sheet's reference pose, so that every
// pose of a character keeps the same body size.
export function stamp(g, name, x, y, h, { flip = false, rot = 0, sx = 1, sy = 1, alpha = 1, centre = false } = {}) {
  const s = sprites[name];
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  g.scale(flip ? -sx : sx, sy);
  if (alpha !== 1) g.globalAlpha *= alpha;
  if (s) {
    const k = h / (s.u || s.h), w = s.w * k, hh = s.h * k;
    g.drawImage(s.img, -(s.ax ?? 0.5) * w, centre ? -hh / 2 : -hh, w, hh);
  } else {
    const e = emoji(name);
    if (e) g.drawImage(e, -h / 2, centre ? -h / 2 : -h * 0.94, h, h);
  }
  g.restore();
}

// Fits a sprite inside a box, centred.
export function fit(g, name, x, y, w, h, opt = {}) {
  const s = sprites[name];
  if (!s) return stamp(g, name, x, y, Math.min(w, h), { ...opt, centre: true });
  const k = Math.min(w / s.w, h / s.h);
  g.save();
  g.translate(x, y);
  if (opt.rot) g.rotate(opt.rot);
  g.scale((opt.flip ? -1 : 1) * (opt.scale || 1), opt.scale || 1);
  if (opt.alpha !== undefined) g.globalAlpha *= opt.alpha;
  g.drawImage(s.img, (-s.w * k) / 2, (-s.h * k) / 2, s.w * k, s.h * k);
  g.restore();
}
