import { camo, commonMaterials, lamp, metal } from '../lib/materials.mjs';
import { Model } from '../lib/parts.mjs';

// The recon drone's ground station: a field table with a rugged laptop, an antenna mast and a
// stool. Sit down here to fly the drone. Placed together with the drone. Scale 1.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 0, 0]);
b.box([-7, 11, -9], [14, 1, 8], 'paint'); // table top
for (const [x, z] of [[-6, -8], [5, -8], [-6, -3], [5, -3]]) b.box([x, 0, z], [1, 11, 1], 'dark');
b.box([-4, 12, -7], [8, 1, 5], 'paint2'); // laptop base
b.box([-4, 13, -8], [8, 5, 1], 'paint2'); // laptop lid
b.box([-3, 14, -7.5], [6, 4, 1], 'screen');
b.box([5, 12, -8], [1, 14, 1], 'dark'); // antenna mast
b.box([4, 25, -8.5], [3, 1, 2], 'dark');
b.box([5, 26, -8], [1, 1, 1], 'nav_red');
b.box([-3, 0, 3], [6, 6, 6], 'paint'); // stool

const materials = {
  ...commonMaterials('#4a5230'),
  paint: camo('woodland', { scale: 4 }),
  paint2: metal('#2c3036'),
  screen: lamp('#5ad86a'),
};

export default {
  id: 'drone_station',
  name: 'Drone Ground Station',
  group: 'drone',
  info: 'Sit down here to fly your recon drone through its camera. Sneak to get up. Break the station to pack the drone away again.',
  scale: 1,
  hitbox: { width: 1, height: 1 },
  health: 20,
  mass: 4,
  camera: 4,
  controls: 'recon_drone',
  seats: [{ at: [0, 4, 6] }],
  flight: { kind: 'fixed' },
  recipe: null,
  icon: { rows: [], palette: {} },
  model: m.build(),
  materials,
};
