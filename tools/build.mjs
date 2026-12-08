// Generates the behavior pack and resource pack into build/, and the Java edition's
// resources into java/src/generated/resources (tools/java.mjs).
import { copyFile, cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { aircraftAnimation } from '../src/lib/anim.mjs';
import { buildEntity, buildLoot, buildParachuteEntity, buildShellEntity, floatJson, runtimeRecord } from '../src/lib/behavior.mjs';
import { buildClientEntity, buildRenderController } from '../src/lib/client.mjs';
import { MIN_ENGINE, NS, PACK_NAME, SCRIPT_SERVER_VERSION, SCRIPT_UI_VERSION } from '../src/lib/constants.mjs';
import { packIcon } from '../src/lib/icon.mjs';
import { loadVehicles } from '../src/lib/vehicles.mjs';
import { buildGeometry } from '../src/lib/model.mjs';
import { paintTexture } from '../src/lib/texture.mjs';
import { langEntries, LOCALES } from '../src/lang.mjs';
import { buildItem, items as itemsFor, recipes as recipesFor } from '../src/items.mjs';
import { parachute } from '../src/gear.mjs';
import { HELMETS, PATTERNS, uniformTexture } from '../src/armor.mjs';
import { BARRIERS, bedrockBlock, bedrockGeometry, blocks, javaBlockRecord, TEXTURES } from '../src/blocks.mjs';
import { SHELL } from '../src/lib/flight.mjs';
import { ROUND, SOLDIERS } from '../src/soldiers.mjs';
import { soldierAnimationFile } from '../src/lib/biped.mjs';
import {
  buildRoundEntity, buildSoldierClient, buildSoldierControllers, buildSoldierEntity, buildSoldierLoot, LOOK_ANIMATION,
  SOLDIER_RENDER_CONTROLLER, soldierSounds,
} from '../src/lib/soldier.mjs';
import { render } from './render.mjs';
import { buildJava } from './java.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'build');
const BP = join(OUT, 'behavior_pack');
const RP = join(OUT, 'resource_pack');

const UUID = {
  bpHeader: 'c3a71e52-9b4d-4f18-a6e2-5d90b7c41f26',
  bpData: '7e15d9a4-2c68-4b3f-91d7-e04a6b38c592',
  bpScript: 'a49c2f61-d73e-4a05-8b9c-16e5f2d7a840',
  rpHeader: '5f8b3d07-e1a9-4c62-b4f5-92c7d06e1a3b',
  rpResources: 'd26e9a14-8f3b-4795-a1c0-7b54e3f92d68',
};

async function write(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + '\n');
}

function manifests(version) {
  const v = version.split('.').map(Number);
  const meta = { authors: ['Military contributors'], license: 'MIT' };
  const bp = {
    format_version: 2,
    header: { name: `${PACK_NAME} v${version} (Behavior)`, description: 'pack.description', uuid: UUID.bpHeader, version: v, min_engine_version: MIN_ENGINE },
    modules: [
      { type: 'data', uuid: UUID.bpData, version: v },
      { type: 'script', language: 'javascript', uuid: UUID.bpScript, version: v, entry: 'scripts/main.js' },
    ],
    dependencies: [
      { uuid: UUID.rpHeader, version: v },
      { module_name: '@minecraft/server', version: SCRIPT_SERVER_VERSION },
      { module_name: '@minecraft/server-ui', version: SCRIPT_UI_VERSION },
    ],
    metadata: meta,
  };
  const rp = {
    format_version: 2,
    header: { name: `${PACK_NAME} v${version} (Resources)`, description: 'pack.description', uuid: UUID.rpHeader, version: v, min_engine_version: MIN_ENGINE },
    modules: [{ type: 'resources', uuid: UUID.rpResources, version: v }],
    dependencies: [{ uuid: UUID.bpHeader, version: v }],
    metadata: meta,
  };
  return { bp, rp };
}

/** Wings, rotors and envelopes reach far outside the hitbox: set the culling bounds. */
function setBounds(geo, m) {
  const d = geo.geometry['minecraft:geometry'][0].description;
  if (m.bounds) {
    d.visible_bounds_width = m.bounds.width;
    d.visible_bounds_height = m.bounds.height;
    d.visible_bounds_offset = [0, m.bounds.height / 2 - 1, 0];
  } else {
    d.visible_bounds_width = Math.ceil(d.visible_bounds_width * 1.2) + 2;
    d.visible_bounds_height = Math.ceil(d.visible_bounds_height * 1.2) + 2;
  }
}

/** Geometry, texture and animation of a model; the Java edition reuses them. */
function art(m) {
  const geo = buildGeometry(`geometry.${NS}.${m.id}`, m.model);
  setBounds(geo, m);
  const texture = paintTexture(geo, m.materials);
  return { geo, texture };
}

/** Vanilla armour geometries and the layer each piece hides when worn. */
const ARMOR_GEOMETRY = { chest: 'geometry.humanoid.armor.chestplate', legs: 'geometry.humanoid.armor.leggings', feet: 'geometry.humanoid.armor.boots' };
const ARMOR_HIDE = { chest: 'v.chest_layer_visible = 0.0;', legs: 'v.leg_layer_visible = 0.0;', feet: 'v.boot_layer_visible = 0.0;' };

/** Something worn on a Bedrock player: a model with the armour material and render controller. */
function attachable(id, texture, geometry, parentSetup) {
  return {
    format_version: '1.10.0',
    'minecraft:attachable': {
      description: {
        identifier: `${NS}:${id}`,
        materials: { default: 'armor', enchanted: 'armor_enchanted' },
        textures: { default: texture, enchanted: 'textures/misc/enchanted_item_glint' },
        geometry: { default: geometry },
        ...(parentSetup ? { scripts: { parent_setup: parentSetup } } : {}),
        render_controllers: ['controller.render.armor'],
      },
    },
  };
}

/** The shell's look: a steel tip on a brass case, pointing along -z. */
function shellModel() {
  return {
    id: 'shell', scale: 1, attitude: false,
    model: { bones: [{ name: 'body', pivot: [0, 0, 0], cubes: [
      { origin: [-1, 0, -3], size: [2, 2, 2], mat: 'tip' },
      { origin: [-1.5, -0.5, -1], size: [3, 3, 5], mat: 'case' },
    ] }] },
    materials: { tip: '#8a8e92', case: '#c8a040' },
  };
}

/** The training round's look: a small bright tracer, pointing along -z. */
function roundModel() {
  return {
    id: 'round', scale: 1, attitude: false,
    model: { bones: [{ name: 'body', pivot: [0, 0, 0], cubes: [{ origin: [-0.5, 0, -2], size: [1, 1, 3], mat: 'tracer' }] }] },
    materials: { tracer: '#ffe070' },
  };
}

export async function build({ quiet = false } = {}) {
  const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'));
  await rm(BP, { recursive: true, force: true });
  await rm(RP, { recursive: true, force: true });
  for (const [from, to] of [['behavior_pack', BP], ['resource_pack', RP]]) {
    if (existsSync(join(ROOT, 'src', 'packs', from))) await cp(join(ROOT, 'src', 'packs', from), to, { recursive: true });
  }

  const { bp, rp } = manifests(pkg.version);
  await write(join(BP, 'manifest.json'), bp);
  await write(join(RP, 'manifest.json'), rp);
  const icon = packIcon();
  await write(join(BP, 'pack_icon.png'), icon);
  await write(join(RP, 'pack_icon.png'), icon);

  const vehicles = await loadVehicles();
  const java = { geos: {}, anims: {}, textures: {}, records: [] };
  const report = [];
  for (const m of [...vehicles, parachute]) {
    const isVehicle = m !== parachute;
    if (isVehicle) {
      await write(join(BP, 'entities', `${m.id}.json`), floatJson(buildEntity(m)));
      await write(join(BP, 'loot_tables', 'entities', `${NS}_${m.id}.json`), buildLoot(m));
    } else {
      await write(join(BP, 'entities', `${m.id}.json`), buildParachuteEntity());
    }
    const { geo, texture } = art(m);
    await write(join(RP, 'models', 'entity', `${m.id}.geo.json`), geo.geometry);
    await write(join(RP, 'textures', 'entity', NS, `${m.id}.png`), texture);
    await write(join(RP, 'animations', `${m.id}.animation.json`), aircraftAnimation(m, 'bedrock'));
    await write(join(RP, 'entity', `${m.id}.entity.json`), buildClientEntity(m, { simple: !isVehicle }));
    await write(join(RP, 'render_controllers', `${m.id}.render_controllers.json`), buildRenderController(m));

    java.geos[m.id] = geo.geometry;
    java.anims[m.id] = aircraftAnimation(m, 'java');
    java.textures[m.id] = texture;
    if (!isVehicle) continue;
    // Portrait for the Field Manual.
    const anim = Object.values(aircraftAnimation(m, 'preview').animations)[0];
    await write(join(RP, 'textures', 'ui', NS, `${m.id}.png`), render(geo.geometry, texture, { yaw: 35, size: 64, anim, vars: { pitch: 0, roll: 0, spin: 0, rotor: 0, throttle: 0, burner: 0, anchored: 1, time: 0, aimyaw: 0, aimpitch: 0 } }));
    java.records.push(runtimeRecord(m));
    report.push(`${m.id} (${geo.width}x${geo.height})`);
  }

  // The shell: a projectile drawn as a small brass-and-steel round.
  await write(join(BP, 'entities', 'shell.json'), buildShellEntity());
  {
    const shell = shellModel();
    const { geo, texture } = art(shell);
    await write(join(RP, 'models', 'entity', 'shell.geo.json'), geo.geometry);
    await write(join(RP, 'textures', 'entity', NS, 'shell.png'), texture);
    await write(join(RP, 'animations', 'shell.animation.json'), aircraftAnimation(shell, 'bedrock'));
    await write(join(RP, 'entity', 'shell.entity.json'), buildClientEntity(shell, { simple: true }));
    await write(join(RP, 'render_controllers', 'shell.render_controllers.json'), buildRenderController(shell));
  }

  // Soldiers, and the training round they fire.
  const entitySounds = {};
  for (const s of SOLDIERS) {
    await write(join(BP, 'entities', `${s.id}.json`), buildSoldierEntity(s));
    await write(join(BP, 'loot_tables', 'entities', `${NS}_${s.id}.json`), buildSoldierLoot(s));
    const geo = buildGeometry(`geometry.${NS}.${s.id}`, s.model);
    const texture = paintTexture(geo, s.materials);
    const anims = soldierAnimationFile(s.id, s.anims);
    await write(join(RP, 'models', 'entity', `${s.id}.geo.json`), geo.geometry);
    await write(join(RP, 'textures', 'entity', NS, `${s.id}.png`), texture);
    await write(join(RP, 'animations', `${s.id}.animation.json`), anims);
    await write(join(RP, 'animation_controllers', `${s.id}.animation_controllers.json`), buildSoldierControllers(s));
    await write(join(RP, 'entity', `${s.id}.entity.json`), buildSoldierClient(s, [s.materials.limb.base ?? '#4f5a30', '#2a2620']));
    await write(join(RP, 'textures', 'ui', NS, `${s.id}.png`), render(geo.geometry, texture, { yaw: 35, size: 64 }));
    entitySounds[`${NS}:${s.id}`] = soldierSounds(s);
    java.geos[s.id] = geo.geometry;
    java.anims[s.id] = anims;
    java.textures[s.id] = texture;
  }
  await write(join(RP, 'animations', 'soldier_look.animation.json'), LOOK_ANIMATION);
  await write(join(RP, 'render_controllers', 'soldier.render_controllers.json'), SOLDIER_RENDER_CONTROLLER);
  await write(join(RP, 'sounds.json'), { entity_sounds: { entities: entitySounds } });
  await write(join(BP, 'entities', 'round.json'), buildRoundEntity());
  {
    const round = roundModel();
    const { geo, texture } = art(round);
    await write(join(RP, 'models', 'entity', 'round.geo.json'), geo.geometry);
    await write(join(RP, 'textures', 'entity', NS, 'round.png'), texture);
    await write(join(RP, 'animations', 'round.animation.json'), aircraftAnimation(round, 'bedrock'));
    await write(join(RP, 'entity', 'round.entity.json'), buildClientEntity(round, { simple: true }));
    await write(join(RP, 'render_controllers', 'round.render_controllers.json'), buildRenderController(round));
  }

  // Data for the scripts, and the motion model they share with the build.
  const records = vehicles.map(runtimeRecord);
  const itemList = itemsFor(vehicles, SOLDIERS);
  await write(join(BP, 'scripts', 'data.js'), [
    '// Generated by tools/build.mjs',
    `export const VEHICLES = ${JSON.stringify(records)};`,
    `export const ITEMS = ${JSON.stringify(itemList.map((i) => `${NS}:${i.id}`))};`,
    `export const WIRE = ${JSON.stringify(blocks.filter((b) => b.wire).map((b) => `${NS}:${b.id}`))};`,
    `export const BARRIERS = ${JSON.stringify(BARRIERS.map((id) => `${NS}:${id}`))};`,
    `export const SHELL = ${JSON.stringify(SHELL)};`,
    `export const SOLDIERS = ${JSON.stringify(Object.fromEntries(SOLDIERS.map((s) => [`${NS}:${s.id}`, { id: s.id, chute: !!s.chute, swims: !!s.swims, range: s.shot.range, interval: s.shot.interval }])))};`,
    `export const ROUND = ${JSON.stringify(ROUND)};`,
    '',
  ].join('\n'));
  await copyFile(join(ROOT, 'src', 'lib', 'flight.mjs'), join(BP, 'scripts', 'flight.js'));

  // Items
  const itemTextures = {};
  for (const item of itemList) {
    await write(join(BP, 'items', `${item.id}.json`), buildItem(item));
    await write(join(RP, 'textures', 'items', NS, `${item.id}.png`), item.icon);
    itemTextures[`${NS}_${item.id}`] = { textures: `textures/items/${NS}/${item.id}` };
  }
  await write(join(RP, 'textures', 'item_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.items', texture_data: itemTextures });

  // Helmets: their 3D model on the player's head. Uniforms: the vanilla armour geometry with a
  // camouflage sheet.
  const hats = {};
  for (const [id, h] of Object.entries(HELMETS)) {
    const geo = buildGeometry(`geometry.${NS}.${id}_worn`, h.model);
    const texture = paintTexture(geo, h.materials, { shading: 0.08 });
    hats[id] = { geo, texture };
    await write(join(RP, 'models', 'entity', `${id}_worn.geo.json`), geo.geometry);
    await write(join(RP, 'textures', 'models', NS, `${id}.png`), texture);
    await write(join(RP, 'attachables', `${id}.json`), attachable(id, `textures/models/${NS}/${id}`, `geometry.${NS}.${id}_worn`));
  }
  const uniforms = {};
  for (const p of PATTERNS) {
    uniforms[p] = uniformTexture(p);
    await write(join(RP, 'textures', 'models', 'armor', `${NS}_${p}.png`), uniforms[p]);
  }
  for (const item of itemList.filter((i) => i.wear && !i.wear.hat)) {
    await write(join(RP, 'attachables', `${item.id}.json`), attachable(item.id, `textures/models/armor/${NS}_${item.wear.pattern}`, ARMOR_GEOMETRY[item.wear.slot], ARMOR_HIDE[item.wear.slot]));
  }

  // Blocks
  const terrain = {};
  for (const [name, png] of Object.entries(TEXTURES)) {
    await write(join(RP, 'textures', 'blocks', NS, `${name}.png`), png);
    terrain[`${NS}_${name}`] = { textures: `textures/blocks/${NS}/${name}` };
  }
  const blockSounds = {};
  for (const b of blocks) {
    await write(join(BP, 'blocks', `${b.id}.json`), bedrockBlock(b));
    if (b.kind === 'model') await write(join(RP, 'models', 'blocks', `${b.id}.geo.json`), bedrockGeometry(b));
    blockSounds[`${NS}:${b.id}`] = { sound: b.sound === 'sand' ? 'sand' : b.sound === 'wool' ? 'cloth' : b.sound };
  }
  await write(join(RP, 'textures', 'terrain_texture.json'), { resource_pack_name: NS, texture_name: 'atlas.terrain', padding: 8, num_mip_levels: 4, texture_data: terrain });
  await write(join(RP, 'blocks.json'), { format_version: '1.21.40', ...blockSounds });

  const recipes = recipesFor(itemList, blocks);
  for (const recipe of recipes) {
    const body = Object.values(recipe)[0];
    await write(join(BP, 'recipes', `${body.description.identifier.split(':')[1]}.json`), { format_version: '1.12', ...recipe });
  }

  // Language
  const langs = {};
  for (const locale of LOCALES) {
    const entries = langEntries(locale, { vehicles, soldiers: SOLDIERS, items: itemList, blocks, description: pkg.description, version: pkg.version });
    langs[locale] = entries;
    const text = entries.map(([k, v]) => `${k}=${v}`).join('\n') + '\n';
    for (const pack of [BP, RP]) await write(join(pack, 'texts', `${locale}.lang`), text);
  }
  for (const pack of [BP, RP]) await write(join(pack, 'texts', 'languages.json'), LOCALES);

  await buildJava({
    vehicles, soldiers: SOLDIERS, ...java, items: itemList, recipes, langs, icon, hats, uniforms, blocks: blocks.map(javaBlockRecord), blockSpecs: blocks,
    OUT: join(ROOT, 'java', 'src', 'generated', 'resources'),
  });

  if (!quiet) console.log(`Built ${vehicles.length} vehicles: ${report.join(', ')}\nItems: ${itemList.map((i) => i.id).join(', ')}\nBlocks: ${blocks.map((b) => b.id).join(', ')}`);
  return { vehicles, items: itemList, blocks, version: pkg.version };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  build().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
