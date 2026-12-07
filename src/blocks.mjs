// Defences: barbed wire, sandbags, a concrete barrier, a tank trap, camouflage nets and a
// searchlight. Each block is a list of cubes in block pixels (0..16) with one 16x16 texture;
// tools/build.mjs turns them into Bedrock block JSON and geometry, tools/java.mjs into Java
// blockstates and models, with the same faces and UVs.
import { PNG } from 'pngjs';
import { NS } from './lib/constants.mjs';
import { CAMO } from './lib/materials.mjs';
import { fbm, hex, noise3, shade } from './lib/texture.mjs';

// ---------------------------------------------------------------- textures

const css = (c) => `#${c.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
const tone = (c, f) => css(shade(hex(c), f));

/** A 16x16 texture from fn(x, y) -> colour (null = transparent). */
export function paint(fn) {
  const png = new PNG({ width: 16, height: 16 });
  png.data.fill(0);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const c = fn(x, y);
    if (c) png.data.set(hex(c), (y * 16 + x) * 4);
  }
  return PNG.sync.write(png);
}

const net = (pattern) => paint((x, y) => {
  const [base, a, b, c] = CAMO[pattern];
  const scrap = fbm(x / 3, y / 3, 1, 12);
  // Cords on a 4-pixel mesh, with scraps of cloth tied in.
  if (scrap > 0.55) return tone(scrap > 0.66 ? b : a, 0.95 + noise3(x, y, 2) * 0.1);
  if (x % 4 === 0 || y % 4 === 0) return tone(scrap > 0.45 ? c : base, 0.9);
  return null;
});

export const TEXTURES = {
  // Two strands of twisted wire with barbs, on nothing.
  barbed_wire: paint((x, y) => {
    for (const y0 of [4, 11]) {
      const w = y0 + Math.round(Math.sin((x + y0) * 0.9) * 0.6);
      if (y === w) return (x + y0) % 2 ? '#8a8e92' : '#5e6266';
      if (x % 5 === 2 && Math.abs(y - w) === 1) return '#6e7276';
    }
    return null;
  }),
  // Burlap bags stacked in courses.
  sandbags: paint((x, y) => {
    const row = Math.floor(y / 4), bx = (x + (row % 2) * 4) % 8;
    const edge = y % 4 === 3 || bx === 7;
    const n = noise3(x * 1.3, y * 1.3, 4);
    if (edge) return tone('#6e5c3c', 0.85 + n * 0.1);
    return tone('#b8a070', 0.9 + n * 0.14 - (y % 4 === 0 ? 0.06 : 0));
  }),
  // Grey concrete with a yellow-black band.
  concrete_barrier: paint((x, y) => {
    const n = noise3(x * 1.7, y * 1.7, 6);
    if (y >= 12 && y <= 13) return (Math.floor(x / 2) % 2) ? '#e8c020' : '#222222';
    return tone('#a8a8a4', 0.88 + n * 0.16);
  }),
  // Rusty steel girders.
  tank_trap: paint((x, y) => tone('#5a4a3a', 0.85 + fbm(x / 2, y / 2, 7, 3) * 0.35)),
  camo_net_woodland: net('woodland'),
  camo_net_desert: net('desert'),
  camo_net_snow: net('snow'),
  // A steel housing round a bright lens.
  searchlight: paint((x, y) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    if (d < 4.5) return tone('#fff6c8', 1 - d * 0.03);
    if (d < 6) return '#8a8e92';
    return tone('#4a4e44', 0.9 + noise3(x, y, 8) * 0.12);
  }),
};

// ---------------------------------------------------------------- blocks

const box = (from, to, rotation) => ({ from, to, ...(rotation ? { rotation } : {}) });

/**
 *   kind      'cube' (a full block) or 'model' (cubes)
 *   collision 'full', 'none', 'shape' (the cubes' outline) or 'tall' (a fence-high box a vehicle
 *             can't climb)
 *   facing    turns to face the player who places it
 *   wire      slows and scratches whoever walks into it, like a sweet berry bush; tanks crush it
 */
export const blocks = [
  {
    id: 'barbed_wire', name: 'Barbed Wire', kind: 'model', tex: 'barbed_wire', collision: 'none', wire: true,
    hardness: 1, sound: 'metal', color: '#7a7e82', render: 'alpha_test',
    cubes: [
      box([0, 0, 8], [16, 12, 8], { axis: 'y', angle: 45 }),
      box([0, 0, 8], [16, 12, 8], { axis: 'y', angle: -45 }),
      box([0, 0, 2], [16, 12, 2]),
      box([0, 0, 14], [16, 12, 14]),
    ],
    outline: [0, 0, 0, 16, 12, 16],
    recipe: { pattern: ['N N', ' I ', 'N N'], key: { N: 'iron_nugget', I: 'iron_ingot' }, count: 4 },
  },
  {
    id: 'sandbags', name: 'Sandbags', kind: 'cube', tex: 'sandbags', collision: 'full',
    hardness: 1.5, sound: 'sand', color: '#b8a070',
    recipe: { pattern: ['TTT', 'SSS', 'TTT'], key: { T: 'string', S: 'sand' }, count: 6 },
  },
  {
    id: 'concrete_barrier', name: 'Concrete Barrier', kind: 'model', tex: 'concrete_barrier', collision: 'tall', facing: true,
    hardness: 4, sound: 'stone', color: '#a8a8a4',
    cubes: [box([0, 0, 2], [16, 3, 14]), box([0, 3, 4], [16, 9, 12]), box([0, 9, 5], [16, 14, 11])],
    outline: [0, 0, 2, 16, 14, 14],
    recipe: { pattern: ['C C', 'CCC'], key: { C: 'gray_concrete' }, count: 3 },
  },
  {
    id: 'tank_trap', name: 'Tank Trap', kind: 'model', tex: 'tank_trap', collision: 'tall',
    hardness: 5, sound: 'metal', color: '#5a4a3a',
    cubes: [
      box([7, 0, 7], [9, 16, 9], { axis: 'z', angle: 45 }),
      box([7, 0, 7], [9, 16, 9], { axis: 'z', angle: -45 }),
      box([7, 0, 7], [9, 16, 9], { axis: 'x', angle: 45 }),
    ],
    outline: [1, 0, 1, 15, 16, 15],
    recipe: { pattern: ['I I', ' I ', 'I I'], key: { I: 'iron_ingot' }, count: 2 },
  },
  ...[['woodland', 'oak_leaves'], ['desert', 'dead_bush'], ['snow', 'white_wool']].map(([p, dye]) => ({
    id: `camo_net_${p}`, name: `Camouflage Net (${p[0].toUpperCase()}${p.slice(1)})`, kind: 'cube', tex: `camo_net_${p}`, collision: 'none',
    hardness: 0.3, sound: 'wool', color: CAMO[p][0], render: 'alpha_test',
    recipe: { pattern: ['S S', ' D ', 'S S'], key: { S: 'string', D: dye }, count: 4 },
  })),
  {
    id: 'searchlight', name: 'Searchlight', kind: 'cube', tex: 'searchlight', collision: 'full', light: 15,
    hardness: 2, sound: 'metal', color: '#fff6c8',
    recipe: { pattern: ['IGI', 'IRI', 'III'], key: { I: 'iron_ingot', G: 'glass', R: 'glowstone' }, count: 1 },
  },
];

/** The ids of blocks a tank can't drive over. */
export const BARRIERS = blocks.filter((b) => b.collision === 'tall').map((b) => b.id);

export const DA_BLOCKS = {
  barbed_wire: 'Pigtråd', sandbags: 'Sandsække', concrete_barrier: 'Betonbarriere', tank_trap: 'Kampvognsspærring',
  camo_net_woodland: 'Camouflagenet (skov)', camo_net_desert: 'Camouflagenet (ørken)', camo_net_snow: 'Camouflagenet (sne)',
  searchlight: 'Projektør',
};

// ---------------------------------------------------------------- faces and UVs

const FACES = ['north', 'south', 'east', 'west', 'up', 'down'];

/** The texture rectangle [u0, v0, u1, v1] of a face, projected straight onto the texture. */
function faceUv(face, [x0, y0, z0], [x1, y1, z1]) {
  const c = (n) => Math.max(0, Math.min(16, n));
  if (face === 'north' || face === 'south') return [c(x0), c(16 - y1), c(x1), c(16 - y0)];
  if (face === 'east' || face === 'west') return [c(z0), c(16 - y1), c(z1), c(16 - y0)];
  return [c(x0), c(z0), c(x1), c(z1)];
}

/** Faces with area (a flat plane has only its two sides). */
function facesOf(from, to) {
  const [dx, dy, dz] = [0, 1, 2].map((i) => to[i] - from[i]);
  return FACES.filter((f) => ((f === 'north' || f === 'south') ? dx * dy : (f === 'east' || f === 'west') ? dz * dy : dx * dz) > 0);
}

// ---------------------------------------------------------------- Bedrock

const ROT_AXIS = { x: 0, y: 1, z: 2 };

export function bedrockGeometry(b) {
  const cubes = b.cubes.map(({ from, to, rotation }) => {
    const uv = {};
    for (const f of facesOf(from, to)) {
      const [u0, v0, u1, v1] = faceUv(f, from, to);
      uv[f] = { uv: [u0, v0], uv_size: [u1 - u0, v1 - v0] };
    }
    const cube = { origin: [from[0] - 8, from[1], from[2] - 8], size: [0, 1, 2].map((i) => to[i] - from[i]), uv };
    if (rotation) {
      const r = [0, 0, 0];
      // Java turns positive angles counter-clockwise seen from the positive end of the axis,
      // Bedrock the other way round about y.
      r[ROT_AXIS[rotation.axis]] = rotation.axis === 'y' ? -rotation.angle : rotation.angle;
      cube.rotation = r;
      cube.pivot = [0, 8, 0];
    }
    return cube;
  });
  return {
    format_version: '1.12.0',
    'minecraft:geometry': [{
      description: { identifier: `geometry.${NS}.${b.id}`, texture_width: 16, texture_height: 16, visible_bounds_width: 3, visible_bounds_height: 3, visible_bounds_offset: [0, 1, 0] },
      bones: [{ name: 'block', pivot: [0, 0, 0], cubes }],
    }],
  };
}

const bedrockBox = ([x0, y0, z0, x1, y1, z1]) => ({ origin: [x0 - 8, y0, z0 - 8], size: [x1 - x0, Math.min(16, y1) - y0, z1 - z0] });
export const SIDES = { north: 0, east: 270, south: 180, west: 90 };

export function bedrockBlock(b) {
  const description = { identifier: `${NS}:${b.id}`, menu_category: { category: 'construction' } };
  const components = {
    'minecraft:destructible_by_mining': { seconds_to_destroy: b.hardness },
    'minecraft:destructible_by_explosion': { explosion_resistance: b.hardness * 3 },
    'minecraft:map_color': b.color,
    'minecraft:display_name': `tile.${NS}:${b.id}.name`,
    'minecraft:material_instances': { '*': { texture: `${NS}_${b.tex}`, render_method: b.render ?? 'opaque' } },
  };
  if (b.kind === 'cube') components['minecraft:geometry'] = 'minecraft:geometry.full_block';
  else {
    components['minecraft:geometry'] = `geometry.${NS}.${b.id}`;
    components['minecraft:selection_box'] = bedrockBox(b.outline);
  }
  if (b.collision === 'none') components['minecraft:collision_box'] = false;
  else if (b.kind === 'model') components['minecraft:collision_box'] = bedrockBox(b.collision === 'tall' ? [b.outline[0], 0, b.outline[2], b.outline[3], 16, b.outline[5]] : b.outline);
  if (b.kind === 'model' || b.render) components['minecraft:light_dampening'] = 0;
  if (b.light) components['minecraft:light_emission'] = b.light;
  const out = { format_version: '1.21.90', 'minecraft:block': { description, components } };
  if (b.facing) {
    description.traits = { 'minecraft:placement_direction': { enabled_states: ['minecraft:cardinal_direction'] } };
    out['minecraft:block'].permutations = Object.entries(SIDES).map(([side, turn]) => ({
      condition: `q.block_state('minecraft:cardinal_direction') == '${side}'`,
      components: { 'minecraft:transformation': { rotation: [0, turn, 0] } },
    }));
  }
  return out;
}

// ---------------------------------------------------------------- Java

export function javaBlockFiles(b) {
  const model = `${NS}:block/${b.id}`;
  const tex = `${NS}:block/${b.tex}`;
  let m;
  if (b.kind === 'cube') {
    m = { parent: 'minecraft:block/cube_all', textures: { all: tex } };
    if (b.render) m.render_type = 'minecraft:cutout';
  } else {
    m = {
      parent: 'minecraft:block/block',
      ...(b.render ? { render_type: 'minecraft:cutout' } : {}),
      ambientocclusion: false,
      textures: { 0: tex, particle: tex },
      elements: b.cubes.map(({ from, to, rotation }) => ({
        from, to,
        ...(rotation ? { rotation: { origin: [8, 8, 8], axis: rotation.axis, angle: rotation.angle } } : {}),
        faces: Object.fromEntries(facesOf(from, to).map((f) => [f, { uv: faceUv(f, from, to), texture: '#0' }])),
      })),
    };
  }
  // Facing: the model faces north; Java turns blockstate models clockwise seen from above.
  const states = b.facing
    ? { variants: Object.fromEntries(['north', 'east', 'south', 'west'].map((f, k) => [`facing=${f}`, { model, ...(k ? { y: k * 90 } : {}) }])) }
    : { variants: { '': { model } } };
  return { models: { [b.id]: m }, states };
}

/** What the Java mod needs to build each block (data/military/blocks.json). */
export const javaBlockRecord = (b) => ({
  id: b.id, sound: b.sound, hardness: b.hardness, light: b.light ?? 0, facing: !!b.facing, collision: b.collision,
  wire: !!b.wire, cutout: !!b.render || b.kind === 'model', outline: b.kind === 'model' ? b.outline : [0, 0, 0, 16, 16, 16],
  shape: b.kind === 'model' && b.collision === 'shape' ? b.cubes.map((c) => [...c.from, ...c.to]) : null,
});
