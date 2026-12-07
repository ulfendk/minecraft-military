import { camo, commonMaterials, metal } from '../lib/materials.mjs';
import { Model, tubeZ } from '../lib/parts.mjs';

// A twin-barrelled anti-aircraft gun on a turntable: it turns all the way round, aims almost
// straight up and fires small shells quickly. Scale 1.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 0, 0]);
b.box([-9, 0, -9], [18, 2, 18], 'paint2');
for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.box([x * 9 - 1.5, 0, z * 9 - 1.5], [3, 1, 3], 'metal');
const t = m.bone('turret', 'body', [0, 2, 0]);
t.box([-7, 2, -7], [14, 3, 14], 'paint');
for (const s of [1, -1]) t.box([s > 0 ? 5 : -7, 5, -2], [2, 9, 4], 'paint'); // uprights
t.box([-3, 5, 2], [6, 2, 5], 'seat').box([-3, 7, 6], [6, 5, 1], 'seat');
const g = m.bone('barrel', 'turret', [0, 12, 0]);
g.box([-4, 10, -4], [8, 5, 8], 'paint2'); // gun body
for (const s of [1, -1]) {
  tubeZ(g, { rx: 1, ry: 1, x: s * 2.5, y: 12.5, z0: -28, z1: -4, mat: 'metal' });
  g.box([s * 2.5 - 1.5, 11, -30], [3, 3, 2], 'paint2');
  g.box([s > 0 ? 4 : -8, 11, -2], [4, 4, 5], 'ammo');
}
g.box([-1, 15, -6], [2, 3, 1], 'dark'); // sight

const materials = {
  ...commonMaterials('#4a5230'),
  paint: camo('woodland', { scale: 5 }),
  paint2: metal('#3c4228'),
  metal: metal('#4a4e44'),
  ammo: metal('#5a5a3a'),
};

export default {
  id: 'anti_aircraft_gun',
  name: 'Anti-Aircraft Gun',
  group: 'gun',
  info: 'A twin gun on a turntable that turns all the way round and aims almost straight up. It fires small shells quickly: good against flying things, phantoms included.',
  scale: 1,
  hitbox: { width: 1.6, height: 1.2 },
  bounds: { width: 4, height: 3 },
  health: 80,
  mass: 30,
  camera: 6,
  crash: 2,
  seats: [{ at: [0, 5, 4] }],
  flight: { kind: 'fixed', turretRate: 6, minElev: -5, maxElev: 85, traverse: 180, reloadTicks: 8 },
  gun: { pivot: [0, 12.5, 0], length: 30, speed: 4.5, damage: 3, splash: 1.5 },
  visuals: [
    { bone: 'turret', prop: 'rotation', axis: 1, expr: '-$aimyaw' },
    { bone: 'barrel', prop: 'rotation', axis: 0, expr: '-$aimpitch' },
  ],
  recipe: { pattern: ['II ', 'IBR', 'BBB'], key: { I: 'iron_ingot', B: 'iron_block', R: 'redstone' } },
  icon: {
    rows: [
      '................',
      '.............k..',
      '...........k.kk.',
      '..........kkkk..',
      '.........kkkk...',
      '........kkkk....',
      '.......gggg.....',
      '......gggg......',
      '.....g..g.......',
      '.....g..g.......',
      '....gggggg......',
      '..kkkkkkkkkk....',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { g: '#4f5a30', k: '#2a2a26' },
  },
  model: m.build(),
  materials,
};
