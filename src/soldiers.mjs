// Soldiers: your own squad. A land soldier, a frogman and a paratrooper, each placed from an
// item (crafted with a little gear and an emerald) and from then on yours: they follow you, sit
// when you tell them to (use them with an empty hand), heal with bread and help against
// hostile mobs with training rounds that hit softer than a skeleton's arrow. They never go
// after players or animals, and their rounds never hurt players or other soldiers.
//
// The frogman breathes underwater and swims fast; the paratrooper is dropped from the sky
// under a parachute and never takes fall damage.
import { addCubes, holdRifle, humanoid } from './lib/humanoid.mjs';
import { soldierAnims } from './lib/biped.mjs';
import { camo } from './lib/materials.mjs';
import { mottle, pixelIcon, region } from './lib/texture.mjs';

/** The training round: what soldiers fire. Damage is below a skeleton's arrow (2 to 5). */
export const ROUND = { damage: 3, speed: 2.2, spread: 1, gravity: 0.01 };

const SKIN = '#c8956b';
const EYES = [
  { face: 'front', x: 1, y: 4, w: 2, h: 1, color: '#ffffff' },
  { face: 'front', x: 2, y: 4, w: 1, h: 1, color: '#2a2a3a' },
  { face: 'front', x: 5, y: 4, w: 2, h: 1, color: '#ffffff' },
  { face: 'front', x: 5, y: 4, w: 1, h: 1, color: '#2a2a3a' },
  { face: 'front', x: 3, y: 6, w: 2, h: 1, color: '#9a6a4a' },
];

/** The common gear: shots, sounds, health. */
const BASE = {
  health: 20,
  speed: 0.3,
  followRange: 20,
  shot: { interval: [1.0, 1.8], range: 16 },
  sounds: { ambient: null, hurt: 'mob.villager.hurt', death: 'mob.villager.death', step: 'step.grass', pitch: [0.9, 1.0] },
};

/** A 16x16 inventory icon: a little soldier (helmet h, face f, uniform u/v, boots b, rifle g). */
function icon(palette, { fins = false, pack = false } = {}) {
  return pixelIcon([
    '................',
    '......hhhh......',
    '.....hhhhhh.....',
    '......ffff......',
    '......ffff......',
    '....uuuvvuu.....',
    '...uuvuuuvuuggg.',
    '...f.uuvuu.fg...',
    '.....vuuuv......',
    '.....uuvuu......',
    '.....uv.uv......',
    '.....uu.vu......',
    '.....uv.uu......',
    fins ? '....bbb.bbb.....' : '.....bb.bb......',
    fins ? '...bbbb.bbbb....' : '................',
    pack ? '................' : '................',
  ], palette);
}

// ---------------------------------------------------------------- land soldier

function soldierModel({ helmet = true, beret = false } = {}) {
  const m = humanoid({ headMarks: EYES });
  const { headTop, headFront, chestTop, hipY } = m.at;
  if (helmet) {
    addCubes(m, 'head', [
      { origin: [-4.5, headTop - 3, headFront - 0.5], size: [9, 4, 9], mat: 'helmet' },
      { origin: [-5, headTop - 3, headFront - 1], size: [10, 1, 10], mat: 'helmet' },
    ]);
  }
  if (beret) addCubes(m, 'head', [{ origin: [-4.5, headTop - 1, headFront - 0.5], size: [9, 2, 9], mat: 'beret' }]);
  addCubes(m, 'chest', [
    { origin: [-4.5, chestTop - 7, -2.5], size: [9, 5, 5], mat: 'vest' },
    { origin: [-3, chestTop - 9, 2], size: [6, 8, 3], mat: 'pack' },
  ]);
  addCubes(m, 'body', [{ origin: [-4.5, hipY - 2, -2.5], size: [9, 2, 5], mat: 'belt' }]);
  holdRifle(m);
  return m;
}

const GUN = { gun: '#2e302c', gun_dark: '#1a1b19', stock: '#5a3e24' };

function uniform(pattern, helmetColor) {
  const cloth = camo(pattern, { scale: 3 });
  return {
    head: SKIN,
    helmet: { ...camo(pattern, { scale: 3, seed: 9 }), base: helmetColor },
    body: cloth,
    vest: camo(pattern, { scale: 2, seed: 7, shading: 0.2 }),
    pack: { base: '#4a4a30', layers: [mottle(0.08)] },
    belt: { base: '#3a3226', layers: [region('#8a8478', ({ i }) => i === 4)] },
    limb: cloth,
    hand: SKIN,
    foot: '#2a2620',
    ...GUN,
  };
}

const soldierM = soldierModel();
export const soldier = {
  ...BASE,
  id: 'soldier',
  name: 'Soldier',
  info: 'A soldier in woodland camouflage who joins your squad. They follow you, guard you against hostile mobs with training rounds and sit down when you use them with an empty hand. Feed them bread to heal them.',
  model: soldierM,
  materials: uniform('woodland', '#4f5a30'),
  anims: soldierAnims(soldierM),
  icon: icon({ h: '#4f5a30', f: SKIN, u: '#5a6332', v: '#3f4a24', b: '#2a2620', g: '#2e302c' }),
  recipe: { pattern: ['H', 'J', 'E'], key: { H: 'military:woodland_helmet', J: 'military:woodland_jacket', E: 'emerald' } },
};

// ---------------------------------------------------------------- paratrooper

const paraM = soldierModel({ helmet: false, beret: true });
{
  const { chestTop } = paraM.at;
  // The parachute pack on the back, a reserve on the front.
  addCubes(paraM, 'chest', [
    { origin: [-3.5, chestTop - 10, 2], size: [7, 9, 4], mat: 'chute' },
    { origin: [-2.5, chestTop - 9, -3.5], size: [5, 3, 1], mat: 'chute' },
  ]);
}
export const paratrooper = {
  ...BASE,
  id: 'paratrooper',
  name: 'Paratrooper',
  info: 'A paratrooper in a maroon beret. Place them and they drop in from the sky under their parachute. They never get hurt by falling, and otherwise do what your soldiers do: follow, guard and sit.',
  chute: true,
  model: paraM,
  materials: { ...uniform('desert', '#b09a6a'), beret: { base: '#7a1e2a', layers: [mottle(0.08)] }, chute: { base: '#5a6332', layers: [mottle(0.1)] } },
  anims: soldierAnims(paraM),
  icon: icon({ h: '#7a1e2a', f: SKIN, u: '#c8b088', v: '#9a7a50', b: '#2a2620', g: '#2e302c' }, { pack: true }),
  recipe: { pattern: ['H', 'P', 'E'], key: { H: 'military:desert_helmet', P: 'military:parachute', E: 'emerald' } },
};

// ---------------------------------------------------------------- frogman

const frogM = humanoid({ headMarks: EYES, footL: 9 });
{
  const { headTop, headFront, headBottom, chestTop } = frogM.at;
  addCubes(frogM, 'head', [
    // Hood, mask and snorkel.
    { origin: [-4.5, headTop - 3, headFront - 0.5], size: [9, 4, 9], mat: 'suit' },
    { origin: [-4, headBottom + 3, headFront - 1], size: [8, 3, 1], mat: 'mask' },
    { origin: [4, headBottom + 3, headFront + 1], size: [1, 8, 1], mat: 'snorkel' },
  ]);
  addCubes(frogM, 'chest', [
    // Two air tanks.
    { origin: [-3.5, chestTop - 10, 2], size: [3, 9, 3], mat: 'tank' },
    { origin: [0.5, chestTop - 10, 2], size: [3, 9, 3], mat: 'tank' },
  ]);
  addCubes(frogM, 'body', [{ origin: [-4.5, frogM.at.hipY - 2, -2.5], size: [9, 2, 5], mat: 'belt' }]);
  holdRifle(frogM, { length: 12 });
}
export const frogman = {
  ...BASE,
  id: 'frogman',
  name: 'Frogman',
  info: 'A frogman in a wetsuit with flippers, a mask and air tanks. They breathe underwater, swim fast and follow you into rivers and the sea. Otherwise they do what your soldiers do: follow, guard and sit.',
  swims: true,
  model: frogM,
  materials: {
    head: SKIN,
    suit: { base: '#1e2226', layers: [mottle(0.06)] },
    mask: { base: '#7ab8d0', layers: [region('#1e2226', ({ face: f }) => f === 'top' || f === 'bottom')] },
    snorkel: '#e8c020',
    tank: { base: '#e8c020', layers: [mottle(0.05), region('#3a3a3a', ({ j }) => j === 0)] },
    belt: { base: '#3a3226', layers: [region('#a0a4a8', ({ i }) => i % 3 === 0)] },
    body: { base: '#1e2226', layers: [mottle(0.06), region('#3a5a6a', ({ face: f, i }) => f === 'front' && i === 3)] },
    limb: { base: '#1e2226', layers: [mottle(0.06)] },
    hand: '#1e2226',
    foot: { base: '#2a6a8a', layers: [mottle(0.06)] },
    ...GUN,
  },
  anims: soldierAnims(frogM),
  icon: icon({ h: '#1e2226', f: '#7ab8d0', u: '#1e2226', v: '#2a3036', b: '#2a6a8a', g: '#2e302c' }, { fins: true }),
  recipe: { pattern: [' G ', 'WEW', 'K K'], key: { G: 'glass_pane', W: 'black_wool', E: 'emerald', K: 'kelp' } },
};

export const SOLDIERS = [soldier, paratrooper, frogman];

for (const s of SOLDIERS) {
  if (ROUND.damage > 4) throw new Error('training rounds must hit softer than an arrow');
  if (!s.recipe) throw new Error(`${s.id}: no recipe`);
}
