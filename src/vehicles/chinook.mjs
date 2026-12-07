import { camo, commonMaterials, metal } from '../lib/materials.mjs';
import { Model, rotor, tubeZ, wheel } from '../lib/parts.mjs';

// A tandem-rotor transport helicopter: a long box fuselage, a rotor on a pylon at each end,
// fuel pods along the sides and a loading ramp at the back. Scale 2.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 14, 0]);

tubeZ(b, { rx: 10, ry: 10, y: 16, z0: -40, z1: 40, mat: 'paint' });
tubeZ(b, { rx: 8, ry: 8, y: 16, z0: -50, z1: -40, mat: 'paint' }); // nose
b.box([-6, 17, -51], [12, 6, 1], 'glass').box([-9, 16, -48], [1, 6, 7], 'glass').box([8, 16, -48], [1, 6, 7], 'glass');
for (let z = -30; z <= 24; z += 9) for (const s of [1, -1]) b.box([s > 0 ? 9.5 : -10.5, 17, z], [1, 3, 3], 'glass');
// Side fuel pods.
for (const s of [1, -1]) tubeZ(b, { rx: 3, ry: 4, x: s * 11, y: 9, z0: -30, z1: 32, mat: 'paint' });
// Front pylon low, rear pylon tall.
b.box([-5, 26, -46], [10, 4, 12], 'paint');
b.box([-6, 26, 24], [12, 14, 20], 'paint');
b.box([-4, 26, 14], [8, 4, 10], 'paint2'); // engines
b.box([-6, 20, 40], [12, 6, 2], 'paint2'); // ramp hinge
b.box([-8, 6, 40], [16, 14, 1], 'paint2'); // ramp (closed)

rotor(m, 'rotor_front', 'body', { y: 31, z: -40, r: 46, w: 3, blades: 4 });
rotor(m, 'rotor_rear', 'body', { y: 41, z: 34, r: 46, w: 3, blades: 4 });

// Four wheels.
for (const s of [1, -1]) {
  for (const z of [-36, 26]) {
    b.box([s * 10 - 0.5, 3, z], [1, 4, 1], 'metal');
    wheel(m, `wheel_${s > 0 ? 'l' : 'r'}_${z < 0 ? 'f' : 'b'}`, 'body', { x: s * 10, y: 3, z, r: 3, w: 2 });
  }
}

const materials = {
  ...commonMaterials('#4a5230'),
  paint: camo('woodland', { scale: 10 }),
  paint2: metal('#3c4228'),
};

export default {
  id: 'chinook',
  name: 'Chinook',
  group: 'aircraft',
  info: 'A big transport helicopter with two rotors and room for ten. Fly your squad somewhere, hover high up and let everyone jump out with their parachutes.',
  scale: 2,
  hitbox: { width: 3.2, height: 3.6 },
  bounds: { width: 16, height: 7 },
  health: 140,
  mass: 40,
  camera: 16,
  seats: [
    { at: [4, 9, -40] }, { at: [-4, 9, -40] },
    { at: [5, 9, -28] }, { at: [-5, 9, -28] }, { at: [5, 9, -16] }, { at: [-5, 9, -16] },
    { at: [5, 9, -4] }, { at: [-5, 9, -4] }, { at: [5, 9, 8] }, { at: [-5, 9, 8] },
  ],
  flight: { kind: 'heli', maxSpeed: 1.7, climb: 0.35, accel: 0.025, turn: 3, stallSink: 0.4, ceiling: 300 },
  visuals: [
    { bone: 'rotor_front', prop: 'rotation', axis: 1, expr: '$spin * 2' },
    { bone: 'rotor_rear', prop: 'rotation', axis: 1, expr: '-$spin * 2' },
  ],
  recipe: { pattern: ['III', 'GBI', 'FBF'], key: { I: 'iron_ingot', G: 'glass_pane', B: 'iron_block', F: 'furnace' } },
  icon: {
    rows: [
      '................',
      '................',
      'kkkkkkk..kkkkkkk',
      '...k........k...',
      '..ggg.......g...',
      '.gggggggggggggg.',
      '.gggwwgwwgwwgggg',
      '.ggggggggggggggg',
      '.gggggggggggggg.',
      '..k..........k..',
      '..k..........k..',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { k: '#2a2a2a', g: '#4f5a30', w: '#a8d4e6' },
  },
  model: m.build(),
  materials,
};
