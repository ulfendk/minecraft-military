import { camo, commonMaterials, metal } from '../lib/materials.mjs';
import { Model, tubeZ, wheel } from '../lib/parts.mjs';

// A field gun on two big wheels with a shield and a split trail. The gun turns a little either
// way and rises with the gunner's look. Scale 1.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 0, 0]);
const t = m.bone('turret', 'body', [0, 8, 0]);
t.box([-10, 7, -1], [20, 2, 2], 'metal'); // axle
for (const s of [1, -1]) wheel(m, `wheel_${s > 0 ? 'l' : 'r'}`, 'turret', { x: s * 11, y: 8, z: 0, r: 8, w: 2 });
t.box([-8, 9, -5], [16, 11, 1], 'paint'); // shield
t.box([-3, 9, -2], [6, 3, 8], 'paint2'); // cradle
for (const s of [1, -1]) t.box([s * 4 - 1, 1, 2], [2, 2, 24], 'paint', { rotation: [0, s * -10, 0], pivot: [s * 2, 2, 2] }); // trail
t.box([-4, 0, 24], [8, 2, 3], 'paint2'); // spade
const g = m.bone('barrel', 'turret', [0, 13, 0]);
tubeZ(g, { rx: 1.5, ry: 1.5, y: 13, z0: -26, z1: 6, mat: 'metal' });
tubeZ(g, { rx: 2.5, ry: 2.5, y: 13, z0: -4, z1: 8, mat: 'paint2' }); // breech and recoil
g.box([-2, 11, -28], [4, 4, 2], 'paint2');

const materials = {
  ...commonMaterials('#4a5230'),
  paint: camo('woodland', { scale: 5 }),
  paint2: metal('#3c4228'),
  metal: metal('#4a4e44'),
};

export default {
  id: 'field_cannon',
  name: 'Field Cannon',
  group: 'gun',
  info: 'A cannon that stays where you put it. Sit behind it, aim by looking (it turns up to 60 degrees either way) and jump to fire a shell. It shoots far and lobs its shells high when you aim up.',
  scale: 1,
  hitbox: { width: 1.6, height: 1.3 },
  bounds: { width: 4, height: 3 },
  health: 80,
  mass: 30,
  camera: 6,
  crash: 2,
  seats: [{ at: [0, 4, 20] }],
  flight: { kind: 'fixed', turretRate: 2, minElev: -5, maxElev: 45, traverse: 60, reloadTicks: 50 },
  gun: { pivot: [0, 13, 0], length: 28, speed: 3.5, damage: 6, splash: 3 },
  visuals: [
    { bone: 'turret', prop: 'rotation', axis: 1, expr: '-$aimyaw' },
    { bone: 'barrel', prop: 'rotation', axis: 0, expr: '-$aimpitch' },
  ],
  recipe: { pattern: ['III', ' B ', 'W W'], key: { I: 'iron_block', B: 'iron_ingot', W: 'oak_log' } },
  icon: {
    rows: [
      '................',
      '................',
      '................',
      '..............kk',
      '............kkk.',
      '..........kkk...',
      '........kkk.....',
      '......gkk.......',
      '.....gggg.......',
      '....kkkkgg......',
      '...kk..kk.gg....',
      '...k.ww.k...gg..',
      '...kk..kk.....g.',
      '....kkkk........',
      '................',
      '................',
    ],
    palette: { g: '#4f5a30', k: '#2a2a26', w: '#6a6a60' },
  },
  model: m.build(),
  materials,
};
