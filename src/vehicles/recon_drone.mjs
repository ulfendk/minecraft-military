import { commonMaterials, lamp, metal } from '../lib/materials.mjs';
import { Model, rotor } from '../lib/parts.mjs';

// A small reconnaissance quadcopter with a camera under its nose. Nobody rides it: it is flown
// from its ground station, through the camera. Scale 1.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 4, 0]);
b.box([-3, 3, -4], [6, 3, 8], 'paint');
b.box([-2, 6, -3], [4, 1, 5], 'paint2');
for (const [x, z] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
  b.box([x > 0 ? 3 : -8, 4, z * 5 - 0.5], [5, 1, 1], 'paint2', { rotation: [0, x * z * -40, 0], pivot: [x * 3, 4.5, z * 3] });
  b.box([x * 7 - 1, 3, z * 7 - 1], [2, 3, 2], 'dark'); // motor
  b.box([x * 7 - 0.5, 1, z * 7 - 0.5], [1, 2, 1], 'metal'); // leg
}
b.box([-1.5, 1, -5], [3, 2, 3], 'dark'); // gimbal
b.box([-0.5, 1.5, -5.5], [1, 1, 1], 'lens');
b.box([-0.5, 6, 3], [1, 1, 1], 'nav_red');
for (const [x, z] of [[1, -1], [-1, -1], [1, 1], [-1, 1]]) {
  rotor(m, `rotor_${x > 0 ? 'l' : 'r'}${z < 0 ? 'f' : 'b'}`, 'body', { x: x * 7, y: 6, z: z * 7, r: 5, w: 1 });
}

const materials = {
  ...commonMaterials('#3c4048'),
  paint: metal('#4a5058'),
  paint2: metal('#2c3036'),
  lens: lamp('#2a6ad8'),
};

export default {
  id: 'recon_drone',
  name: 'Recon Drone',
  group: 'aircraft',
  info: 'A small quadcopter with a camera. Placing it also sets up its ground station: sit down at the station to fly the drone and see what its camera sees, up to 64 blocks away. Sneak to get up again.',
  scale: 1,
  hitbox: { width: 0.9, height: 0.6 },
  bounds: { width: 2, height: 1 },
  health: 20,
  mass: 2,
  camera: 4,
  remote: true,
  range: 64,
  lens: [0, 1, -6],
  seats: [],
  flight: { kind: 'heli', maxSpeed: 1, climb: 0.3, accel: 0.05, turn: 8, stallSink: 0.3, ceiling: 320 },
  visuals: [
    { bone: 'rotor_lf', prop: 'rotation', axis: 1, expr: '$spin * 6' },
    { bone: 'rotor_rb', prop: 'rotation', axis: 1, expr: '$spin * 6' },
    { bone: 'rotor_rf', prop: 'rotation', axis: 1, expr: '-$spin * 6' },
    { bone: 'rotor_lb', prop: 'rotation', axis: 1, expr: '-$spin * 6' },
  ],
  recipe: { pattern: ['I I', 'RCR', 'I I'], key: { I: 'iron_ingot', R: 'redstone', C: 'spyglass' } },
  icon: {
    rows: [
      '................',
      '................',
      '.kkkk......kkkk.',
      '...k........k...',
      '...dd......dd...',
      '....dd....dd....',
      '.....dggggd.....',
      '......gggg......',
      '......gggg......',
      '.....dggggd.....',
      '....dd.bb.dd....',
      '...dd......dd...',
      '...k........k...',
      '.kkkk......kkkk.',
      '................',
      '................',
    ],
    palette: { k: '#1a1a1a', d: '#2c3036', g: '#4a5058', b: '#2a6ad8' },
  },
  model: m.build(),
  materials,
};
