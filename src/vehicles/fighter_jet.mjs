import { commonMaterials, flame, gloss, metal } from '../lib/materials.mjs';
import { fin, fuselage, Model, tubeZ, wheel, wing } from '../lib/parts.mjs';

// A single-seat fighter jet: a pointed nose, a bubble canopy, side intakes, a cropped delta
// wing, twin fins and one engine with an afterburner. Scale 1.5.
const m = new Model();
m.bone('root', null, [0, 0, 0]);
const b = m.bone('body', 'root', [0, 12, 0]);

fuselage(b, [
  [-66, 1, 1, 13], // pitot tip
  [-62, 2, 2, 13],
  [-54, 4, 4, 13], // radome
  [-44, 5, 5, 13],
  [-30, 6, 6, 13], // cockpit
  [10, 7, 6, 13],
  [34, 6, 5, 13],
  [46, 5, 5, 13], // nozzle
], 'paint');
b.box([-3, 18, -42], [6, 3, 16], 'glass'); // canopy
b.box([-2, 21, -38], [4, 1, 9], 'glass');
b.box([-0.5, 13, -67], [1, 1, 4], 'metal'); // pitot / gun port
// Side intakes.
for (const s of [1, -1]) {
  tubeZ(b, { rx: 3, ry: 4, x: s * 8, y: 11, z0: -22, z1: 6, mat: 'paint' });
  b.box([s * 8 - 2, 8, -23], [4, 6, 1], 'dark');
}
// Cropped delta wing, low tailplanes and twin canted fins.
wing(b, { span: 74, y: 11, z0: -14, chord: 34, tipChord: 10, t: 2, sweep: 20, mat: 'paint' });
wing(b, { span: 40, y: 11, z0: 32, chord: 12, tipChord: 6, sweep: 4, mat: 'paint' });
for (const s of [1, -1]) {
  b.box([s * 6 - 0.5, 18, 26], [1, 10, 14], 'paint', { rotation: [0, 0, s * 15], pivot: [s * 6, 18, 33] });
  b.box([s * 6 - 0.5, 28, 33], [1, 5, 8], 'paint', { rotation: [0, 0, s * 15], pivot: [s * 6, 18, 33] });
  b.box([s > 0 ? 36 : -37, 11, 8], [1, 1, 8], 'missile'); // wingtip rails
}
fin(b, { y: 17, h: 1, z0: 0, chord: 30, mat: 'paint' }); // spine
b.box([-0.5, 12, 4], [1, 1, 2], 'nav_red');
b.box([-4, 9, 46], [8, 8, 2], 'dark'); // nozzle
const burner = m.bone('afterburner', 'body', [0, 13, 48]);
burner.box([-3, 10, 48], [6, 6, 10], 'flame');

// Tricycle gear.
b.box([-0.5, 3, -44], [1, 7, 1], 'metal');
wheel(m, 'nose_wheel', 'body', { x: 0, y: 2, z: -44, r: 2, w: 2 });
for (const s of [1, -1]) {
  b.box([s * 9 - 0.5, 3, 6], [1, 6, 1], 'metal');
  wheel(m, `main_wheel_${s > 0 ? 'l' : 'r'}`, 'body', { x: s * 9, y: 2.5, z: 6, r: 2.5, w: 2 });
}

const materials = {
  ...commonMaterials('#8e969c'),
  paint: { ...gloss('#8a9298'), layers: [...gloss('#8a9298').layers, (c, { p }) => (p[1] < 10 ? c.map((v, i) => (i < 3 ? Math.min(255, v + 18) : v)) : c)] },
  missile: metal('#d8d8d0'),
  flame: flame(),
  glass: { base: '#e8b84a90', shading: 0.05 },
};

export default {
  id: 'fighter_jet',
  name: 'Fighter Jet',
  group: 'aircraft',
  info: 'A fast single-seat jet. It needs a runway, climbs steeply and turns hard. Its nose gun fires shells straight ahead, so carry some in your inventory.',
  scale: 1.5,
  hitbox: { width: 2.2, height: 2 },
  bounds: { width: 12, height: 5 },
  health: 80,
  mass: 24,
  camera: 12,
  crash: 0.8,
  seats: [{ at: [0, 13, -34] }],
  flight: { kind: 'wing', thrust: 0.05, maxSpeed: 5, stall: 1.7, stallSink: 0.9, maxPitch: 35, maxBank: 70, turn: 3.6, ceiling: 400, taxiTurn: 3, pitchRate: 3.5, rollRate: 6, reloadTicks: 12 },
  gun: { pivot: [0, 13, -68], length: 0, speed: 5, damage: 4, splash: 2 },
  visuals: [
    { bone: 'afterburner', prop: 'scale', axis: -1, expr: 'math.clamp($throttle * 1.4 - 0.4, 0, 1)' },
  ],
  recipe: { pattern: ['IGI', 'DFD', 'I I'], key: { I: 'iron_block', G: 'glass_pane', F: 'blast_furnace', D: 'diamond' } },
  icon: {
    rows: [
      '................',
      '................',
      '.......gg.......',
      '......gssg......',
      '......ssss......',
      '.....ssssss.....',
      '....ssssssss....',
      '..ssssssssssss..',
      '.ssssssssssssss.',
      '.......ss.......',
      '......ssss......',
      '.....s.ss.s.....',
      '.......oo.......',
      '................',
      '................',
      '................',
    ],
    palette: { s: '#8a9298', g: '#e8b84a', o: '#ff9a2a' },
  },
  model: m.build(),
  materials,
};
