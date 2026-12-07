// Things to wear: camouflage uniforms (helmet, jacket, trousers and boots) in woodland, desert
// and snow patterns, and a pilot's helmet with a visor.
//
// Helmets are small 3D models round the head, in Bedrock player pixels (the head is the box
// x -4..4, y 24..32, z -4..4, facing -z). Bedrock wears them as attachables bound to the head
// bone; Java draws the same cubes as the item's model on the head (tools/java.mjs).
// Jackets, trousers and boots are ordinary armour layers: a 64x32 texture in the vanilla
// armour layout, which on Bedrock goes on the vanilla armour geometry and on Java is an
// equipment asset. A camouflage pattern has no up or down, so the whole sheet is painted with it.
import { PNG } from 'pngjs';
import { CAMO } from './lib/materials.mjs';
import { fbm, hex, shade, pixelIcon } from './lib/texture.mjs';

export const PATTERNS = ['woodland', 'desert', 'snow'];
const PATTERN_NAMES = { woodland: 'Woodland', desert: 'Desert', snow: 'Snow' };

const TOP = 32;
const head = (cubes) => ({ bones: [{ name: 'head', pivot: [0, 24, 0], cubes }] });

/** A rounded combat helmet with a brim and a chin strap. */
const combatHelmet = (top) => [
  { origin: [-4.5, top - 3, -4.5], size: [9, 3, 9], mat: 'shell' },
  { origin: [-3.5, top, -3.5], size: [7, 1, 7], mat: 'shell' },
  { origin: [-5, top - 4, -5], size: [10, 1, 10], mat: 'shell' },
  { origin: [-4.5, top - 6, 3.5], size: [9, 2, 1], mat: 'shell' },
  { origin: [-5, top - 9, -1], size: [1, 5, 1], mat: 'strap' },
  { origin: [4, top - 9, -1], size: [1, 5, 1], mat: 'strap' },
];

/** A pilot's flight helmet: a smooth shell, a tinted visor and an oxygen mask. */
const pilotHelmet = (top) => [
  { origin: [-4.5, top - 7, -4.5], size: [9, 7, 9], mat: 'shell' },
  { origin: [-3.5, top, -3.5], size: [7, 1, 7], mat: 'shell' },
  { origin: [-4, top - 5, -5], size: [8, 3, 1], mat: 'visor' },
  { origin: [-1.5, top - 8, -5.5], size: [3, 3, 2], mat: 'mask' },
  { origin: [-0.5, top - 8, -4], size: [1, 1, 3], mat: 'mask' },
];

/** A camouflage texel for pattern `name` at (x, y) of a flat sheet. */
function camoAt(name, x, y, z = 0) {
  const [base, a, b, c] = CAMO[name].map(hex);
  const n1 = fbm(x / 5, y / 5, z, 5), n2 = fbm(x / 4, y / 4, z, 22), n3 = fbm(x / 3, y / 3, z, 36);
  const col = n3 > 0.66 ? c : n1 > 0.58 ? a : n2 > 0.6 ? b : base;
  return shade(col, 0.96 + fbm(x, y, z, 9) * 0.08);
}

const camoLayer = (name) => (c, { p }) => {
  const [base, a, b, d] = CAMO[name].map(hex);
  const n1 = fbm(p[0] / 3, p[1] / 3, p[2] / 3, 5), n2 = fbm(p[0] / 2.5, p[1] / 2.5, p[2] / 2.5, 22), n3 = fbm(p[0] / 2, p[1] / 2, p[2] / 2, 36);
  return n3 > 0.66 ? d : n1 > 0.58 ? a : n2 > 0.6 ? b : base;
};

export const HELMETS = Object.fromEntries([
  ...PATTERNS.map((p) => [`${p}_helmet`, {
    name: `${PATTERN_NAMES[p]} Helmet`, armor: 2, pattern: p,
    model: head(combatHelmet(TOP)),
    materials: { shell: { base: CAMO[p][0], layers: [camoLayer(p)] }, strap: '#3a3226' },
  }]),
  ['pilot_helmet', {
    name: 'Pilot Helmet', armor: 2, pattern: null,
    model: head(pilotHelmet(TOP)),
    materials: { shell: '#d8d8d0', visor: '#e0a830', mask: '#3a3e44' },
  }],
]);

/** The 64x32 armour sheet for a pattern (both armour layers use it). */
export function uniformTexture(name) {
  const png = new PNG({ width: 64, height: 32 });
  for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) png.data.set(camoAt(name, x, y, 3), (y * 64 + x) * 4);
  return PNG.sync.write(png);
}

const PIECES = {
  jacket: { name: 'Jacket', slot: 'chest', armor: 3 },
  trousers: { name: 'Trousers', slot: 'legs', armor: 2 },
  boots: { name: 'Boots', slot: 'feet', armor: 1 },
};

/** Jackets, trousers and boots for every pattern. */
export const UNIFORM = PATTERNS.flatMap((p) => Object.entries(PIECES).map(([piece, d]) => ({
  id: `${p}_${piece}`, name: `${PATTERN_NAMES[p]} ${d.name}`, pattern: p, piece, slot: d.slot, armor: d.armor,
})));

// ---------------------------------------------------------------- icons

const ICON_ROWS = {
  helmet: [
    '................', '................', '................', '.....hhhhhh.....', '...hhhhhhhhhh...', '..hhhhhhhhhhhh..',
    '..hhhhhhhhhhhh..', '.hhhhhhhhhhhhhh.', '.kkkkkkkkkkkkkk.', '..s..........s..', '..s..........s..', '...s........s...',
    '....ssssssss....', '................', '................', '................',
  ],
  pilot_helmet: [
    '................', '................', '.....wwwwww.....', '...wwwwwwwwww...', '..wwwwwwwwwwww..', '..wwwwwwwwwwww..',
    '..wvvvvvvvvvvw..', '..wvvvvvvvvvvw..', '..wwwwwwwwwwww..', '..wwwwmmmmwwww..', '...wwwmmmmwww...', '......mmmm......',
    '................', '................', '................', '................',
  ],
  jacket: [
    '................', '...hhhh..hhhh...', '..hhhhhhhhhhhh..', '.hhhhhhkhhhhhhh.', '.hhhhhhkhhhhhhh.', '.hhh.hhkhh.hhhh.',
    '.hhh.hhkhh.hhhh.', '.hhh.hhkhh.hhhh.', '.hhh.hhkhh.hhhh.', '.....hhkhh......', '.....hhkhh......', '.....hhhhhh.....',
    '................', '................', '................', '................',
  ],
  trousers: [
    '................', '....kkkkkkkk....', '....hhhhhhhh....', '....hhhhhhhh....', '....hhhh.hhh....', '....hhh..hhh....',
    '....hhh..hhh....', '....hhh..hhh....', '....hhh..hhh....', '....hhh..hhh....', '....hhh..hhh....', '....kkk..kkk....',
    '................', '................', '................', '................',
  ],
  boots: [
    '................', '................', '................', '................', '...hhh....hhh...', '...hhh....hhh...',
    '...hhh....hhh...', '...hhh....hhh...', '...hhhh...hhhh..', '..khhhhh.khhhhh.', '..kkkkkk.kkkkkk.', '................',
    '................', '................', '................', '................',
  ],
};

export function armorIcon(kind, pattern) {
  const [base, a] = pattern ? CAMO[pattern] : ['#d8d8d0', '#d8d8d0'];
  const rows = ICON_ROWS[kind].map((row, y) => [...row].map((ch, x) => (ch === 'h' && (x * 3 + y * 5) % 7 < 3 ? 'a' : ch)).join(''));
  return pixelIcon(rows, { h: base, a, k: '#2a2a22', s: '#3a3226', w: '#d8d8d0', v: '#e0a830', m: '#3a3e44' });
}
