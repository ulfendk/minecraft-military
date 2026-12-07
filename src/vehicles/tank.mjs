import { camo, commonMaterials, metal, rubber } from '../lib/materials.mjs';
import { Model, tubeZ } from '../lib/parts.mjs';

// A main battle tank: a low hull on two tracks with five road wheels a side, a turret that
// turns to where the commander looks and a long gun that rises and falls with their look.
// Scale 1.5.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 8, 0]);

// Tracks: a belt round the road wheels, and the wheels on their own bones (they turn).
for (const s of [1, -1]) {
  const x0 = s > 0 ? 9 : -15;
  b.box([x0, 8, -27], [6, 2, 54], 'track').box([x0, 0, -25], [6, 1, 50], 'track');
  b.box([x0, 1, -28], [6, 7, 2], 'track').box([x0, 1, 26], [6, 7, 2], 'track');
  b.box([s > 0 ? 9 : -15, 10, -27], [6, 1, 54], 'paint'); // track guard
  for (let i = 0; i < 5; i++) {
    const z = -20 + i * 10;
    const w = m.bone(`wheel_${s > 0 ? 'l' : 'r'}${i}`, 'body', [s * 12, 4.5, z]);
    w.box([s > 0 ? 10 : -14, 1.5, z - 3], [4, 6, 6], 'wheel');
  }
}
// Hull: sloped glacis at the front, engine deck at the back.
b.box([-9, 3, -24], [18, 9, 48], 'paint');
b.box([-13, 11, -26], [26, 4, 52], 'paint');
b.box([-12, 9, -28], [24, 4, 3], 'paint', { rotation: [-35, 0, 0], pivot: [0, 11, -26] });
b.box([-8, 15, 16], [16, 1, 8], 'grille');
b.box([-4, 15, -22], [3, 1, 3], 'dark'); // driver's hatch
b.box([10, 15, 18], [2, 2, 6], 'dark').box([-12, 15, 18], [2, 2, 6], 'dark'); // stowage

// Turret, with the gun on its own bone.
const t = m.bone('turret', 'body', [0, 15, 2]);
t.box([-9, 15, -6], [18, 7, 18], 'paint');
t.box([-7, 22, -3], [14, 1, 12], 'paint');
t.box([-3, 23, 3], [6, 1, 6], 'dark'); // commander's hatch
t.box([-8, 15, 12], [16, 6, 4], 'paint2'); // bustle
t.box([6, 22, 8], [1, 10, 1], 'dark'); // antenna
t.box([-4, 16, -9], [8, 6, 3], 'paint'); // mantlet
const g = m.bone('barrel', 'turret', [0, 19, -8]);
tubeZ(g, { rx: 1.5, ry: 1.5, y: 19, z0: -36, z1: -8, mat: 'metal' });
tubeZ(g, { rx: 2, ry: 2, y: 19, z0: -26, z1: -20, mat: 'paint2' }); // fume extractor
g.box([-2, 17, -40], [4, 4, 4], 'paint2'); // muzzle brake

const materials = {
  ...commonMaterials('#4a5230'),
  paint: camo('woodland', { scale: 9 }),
  paint2: metal('#3c4228'),
  metal: metal('#4a4e44'),
  track: rubber('#2a2a26'),
  wheel: metal('#3a3e34'),
  grille: metal('#202220'),
};

export default {
  id: 'tank',
  name: 'Tank',
  group: 'vehicle',
  info: 'A heavy tank on tracks. It drives over almost anything and turns on the spot. The turret follows your look and the gun fires a shell when you jump, every three seconds, as long as you have shells. It flattens barbed wire, but tank traps stop it.',
  scale: 1.5,
  hitbox: { width: 3, height: 2 },
  bounds: { width: 7, height: 4 },
  health: 200,
  mass: 60,
  camera: 10,
  crash: 2,
  seats: [{ at: [0, 18, 4] }, { at: [6, 15, 18] }],
  flight: { kind: 'ground', maxSpeed: 0.35, accel: 0.01, brake: 0.03, turn: 2.5, tracks: true, reverse: 0.4, turretRate: 3, minElev: -6, maxElev: 25, traverse: 180, reloadTicks: 60 },
  gun: { pivot: [0, 19, 2], length: 42, speed: 3.2, damage: 6, splash: 3 },
  visuals: [
    { bone: 'turret', prop: 'rotation', axis: 1, expr: '-$aimyaw' },
    { bone: 'barrel', prop: 'rotation', axis: 0, expr: '-$aimpitch' },
    ...[0, 1, 2, 3, 4].flatMap((i) => [
      { bone: `wheel_l${i}`, prop: 'rotation', axis: 0, expr: '-$spin' },
      { bone: `wheel_r${i}`, prop: 'rotation', axis: 0, expr: '-$spin' },
    ]),
  ],
  recipe: { pattern: ['III', 'BFB', 'OOO'], key: { I: 'iron_ingot', B: 'iron_block', F: 'blast_furnace', O: 'obsidian' } },
  icon: {
    rows: [
      '................',
      '................',
      '................',
      '................',
      '.....gggg.......',
      '.....ggggkkkkkkk',
      '....gggggg......',
      '.gggggggggggggg.',
      'gggggggggggggggg',
      'kkkkkkkkkkkkkkkk',
      'kwkwkwkwkwkwkwkk',
      '.kkkkkkkkkkkkkk.',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { g: '#4f5a30', k: '#2a2a26', w: '#5a5e54' },
  },
  model: m.build(),
  materials,
};
