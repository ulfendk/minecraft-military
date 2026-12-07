import { camo, commonMaterials, metal } from '../lib/materials.mjs';
import { Model, wheel } from '../lib/parts.mjs';

// A light four-seat utility vehicle: an open body, a fold-down windscreen, a spare wheel on
// the back. Scale 1.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 6, 0]);
b.box([-9, 5, -20], [18, 4, 40], 'paint'); // tub
b.box([-9, 9, -20], [18, 3, 12], 'paint'); // bonnet
b.box([-9, 9, 6], [18, 4, 14], 'paint'); // rear body
b.box([-9, 9, -8], [1, 4, 14], 'paint').box([8, 9, -8], [1, 4, 14], 'paint'); // doors
b.box([-8, 5, -22], [16, 5, 2], 'grille');
b.box([-8, 12, -9], [16, 1, 1], 'frame').box([-8, 13, -9], [1, 6, 1], 'frame').box([7, 13, -9], [1, 6, 1], 'frame');
b.box([-7, 13, -9], [14, 5, 1], 'glass');
b.box([-6, 10, -6], [4, 3, 4], 'seat').box([2, 10, -6], [4, 3, 4], 'seat'); // front seats
b.box([-6, 10, 4], [12, 3, 4], 'seat'); // rear bench
b.box([-2, 12, -9], [4, 2, 1], 'dark'); // steering wheel
b.box([-4, 8, 20], [8, 8, 2], 'tyre'); // spare wheel
for (const s of [1, -1]) {
  for (const z of [-13, 13]) wheel(m, `wheel_${s > 0 ? 'l' : 'r'}${z < 0 ? 'f' : 'b'}`, 'body', { x: s * 9, y: 4, z, r: 4, w: 3 });
  b.box([s > 0 ? 6 : -9, 9, -20], [3, 1, 1], 'lamp');
}

const materials = {
  ...commonMaterials('#4a5230'),
  paint: camo('woodland', { scale: 6 }),
  grille: metal('#2a2e22'),
};

export default {
  id: 'jeep',
  name: 'Jeep',
  group: 'vehicle',
  info: 'A fast open four-seater for getting around. W and S drive, A and D steer.',
  scale: 1,
  hitbox: { width: 1.8, height: 1.4 },
  bounds: { width: 4, height: 2 },
  health: 60,
  mass: 16,
  camera: 7,
  crash: 2,
  seats: [{ at: [4, 9, -4] }, { at: [-4, 9, -4] }, { at: [4, 9, 6] }, { at: [-4, 9, 6] }],
  flight: { kind: 'ground', maxSpeed: 0.6, accel: 0.02, brake: 0.05, turn: 4, reverse: 0.5 },
  visuals: ['lf', 'lb', 'rf', 'rb'].map((w) => ({ bone: `wheel_${w}`, prop: 'rotation', axis: 0, expr: '-$spin * 1.5' })),
  recipe: { pattern: ['I I', 'GFG', 'B B'], key: { I: 'iron_ingot', G: 'green_dye', F: 'furnace', B: 'iron_block' } },
  icon: {
    rows: [
      '................',
      '................',
      '................',
      '................',
      '......k.........',
      '......kg........',
      '......kgg.......',
      '..gggggggggggg..',
      '.gggggggggggggg.',
      '.gggggggggggggg.',
      '..kkk......kkk..',
      '..kwk......kwk..',
      '..kkk......kkk..',
      '................',
      '................',
      '................',
    ],
    palette: { g: '#4f5a30', k: '#22221e', w: '#6a6a60' },
  },
  model: m.build(),
  materials,
};
