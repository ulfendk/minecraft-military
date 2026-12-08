// Generates the Java edition's resources (java/src/generated/resources) from the same specs
// as the Bedrock packs. GeckoLib reads the Bedrock geometry and animation formats directly,
// so vehicle models and animations are shared.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { NS } from '../src/lib/constants.mjs';
import { initial, NO_INPUT, step } from '../src/lib/flight.mjs';
import { javaId } from '../src/ids.mjs';
import { javaBlockFiles, TEXTURES } from '../src/blocks.mjs';
import { ROUND } from '../src/soldiers.mjs';

/** Bedrock sound names -> Java sound events. */
const javaSound = (s) => ({ 'mob.villager.hurt': 'minecraft:entity.villager.hurt', 'mob.villager.death': 'minecraft:entity.villager.death', 'step.grass': 'minecraft:block.grass.step' })[s] ?? 'minecraft:entity.villager.hurt';

async function write(path, data) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, typeof data === 'string' || Buffer.isBuffer(data) ? data : JSON.stringify(data, null, 2) + '\n');
}

async function itemModel(A, id) {
  await write(join(A, 'models', 'item', `${id}.json`), { parent: 'minecraft:item/generated', textures: { layer0: `${NS}:item/${id}` } });
  await write(join(A, 'items', `${id}.json`), { model: { type: 'minecraft:model', model: `${NS}:item/${id}` } });
}

/**
 * Runs through the JavaScript motion model with scripted inputs, tick by tick, so the Java
 * model can be checked against it (MilitaryGameTests.flightMatchesJs).
 */
export function flightFixtures(records) {
  const out = [];
  for (const r of records) {
    let s = initial(10);
    let y = 70;
    const ticks = [];
    for (let t = 0; t < 240; t++) {
      // Throttle up and roll, pull up, turn left then right, let go; jump now and then (fires).
      const input = {
        ...NO_INPUT,
        pilot: t < 200,
        fwd: t < 120 ? 1 : t < 160 ? 0 : -1,
        side: t >= 120 && t < 140 ? 1 : t >= 140 && t < 160 ? -1 : 0,
        jump: t === 3 || (t >= 60 && t < 90 && t % 7 === 0) || t === 170,
        down: t >= 180 && t < 190,
        look: t < 50 ? 5 : t < 100 ? -25 : 20,
        lookYaw: 10 + t * 1.7,
      };
      const env = { onGround: y <= 70, y, time: 1000 + t * 13, lift: t > 150 && t < 170 ? 0.05 : 0, hit: t === 210 };
      s = step(s, input, r.flight, env);
      y = Math.max(70, y + s.vy);
      ticks.push({ input, env, state: s });
    }
    out.push({ id: r.id, ticks });
  }
  return out;
}

function javaRecipe(id, recipe) {
  return {
    type: 'minecraft:crafting_shaped',
    category: 'misc',
    pattern: recipe.pattern,
    key: Object.fromEntries(Object.entries(recipe.key).map(([k, v]) => [k, javaId(v)])),
    result: { id: `${NS}:${id}`, count: recipe.count ?? 1 },
  };
}

/**
 * A helmet's worn model as a Java item model: the same cubes as the Bedrock attachable,
 * moved into item-model space. On a head, an item model is drawn 10/16 of a block across with
 * its centre on the head's centre, so one player pixel is 1.6 model units and the head's
 * centre (0, 28, 0) is (8, 8, 8).
 */
function wornModel(id, { geo }) {
  const k = 1.6, r = (n) => Math.round(n * 1000) / 1000;
  const to = ([x, y, z]) => [r(8 + x * k), r(8 + (y - 28) * k), r(8 + z * k)];
  const uv = (u, v, w, h) => [u, v, u + w, v + h].map((n, i) => r((n * 16) / (i % 2 ? geo.height : geo.width)));
  const elements = geo.layout.map((c) => {
    const [w, h, d] = c.size, [u, v] = c.uv;
    const face = (rect) => ({ uv: uv(...rect), texture: '#0' });
    return {
      from: to(c.origin), to: to(c.origin.map((o, i) => o + c.size[i])),
      faces: {
        west: face([u, v + d, d, h]), north: face([u + d, v + d, w, h]), east: face([u + d + w, v + d, d, h]),
        south: face([u + 2 * d + w, v + d, w, h]), up: face([u + d, v, w, d]), down: face([u + d + w, v, w, d]),
      },
    };
  });
  return { textures: { 0: `${NS}:item/${id}_worn`, particle: `${NS}:item/${id}` }, elements };
}

export async function buildJava({ soldiers, geos, anims, textures, records, items, recipes, langs, icon, hats, uniforms, blocks, blockSpecs, OUT }) {
  await rm(OUT, { recursive: true, force: true });
  const A = join(OUT, 'assets', NS);
  const D = join(OUT, 'data', NS);

  for (const id of Object.keys(geos)) {
    await write(join(A, 'geckolib', 'models', 'entity', `${id}.geo.json`), geos[id]);
    await write(join(A, 'geckolib', 'animations', 'entity', `${id}.animation.json`), anims[id]);
    await write(join(A, 'textures', 'entity', `${id}.png`), textures[id]);
  }
  await write(join(OUT, NS, 'vehicles.json'), records);
  await write(join(OUT, NS, 'flight_fixtures.json'), flightFixtures(records));
  await write(join(OUT, NS, 'items.json'), items.map((i) => ({ id: i.id, stack: i.stack ?? 64, vehicle: i.vehicle ?? null, soldier: i.soldier ?? null, wear: i.wear ?? null })));
  await write(join(OUT, NS, 'soldiers.json'), soldiers.map((s) => ({
    id: s.id, health: s.health, speed: s.speed, followRange: s.followRange, chute: !!s.chute, swims: !!s.swims,
    interval: s.shot.interval, range: s.shot.range, round: ROUND,
    sounds: { hurt: javaSound(s.sounds.hurt), death: javaSound(s.sounds.death), step: javaSound(s.sounds.step) },
    animations: Object.keys(s.anims),
  })));
  await write(join(OUT, NS, 'blocks.json'), blocks);

  for (const item of items) {
    await write(join(A, 'textures', 'item', `${item.id}.png`), item.icon);
    if (hats[item.id]) {
      // Helmets: their 3D model on the head, the flat icon everywhere else.
      await write(join(A, 'models', 'item', `${item.id}.json`), { parent: 'minecraft:item/generated', textures: { layer0: `${NS}:item/${item.id}` } });
      await write(join(A, 'textures', 'item', `${item.id}_worn.png`), hats[item.id].texture);
      await write(join(A, 'models', 'item', `${item.id}_worn.json`), wornModel(item.id, hats[item.id]));
      await write(join(A, 'items', `${item.id}.json`), {
        model: {
          type: 'minecraft:select', property: 'minecraft:display_context',
          cases: [{ when: 'head', model: { type: 'minecraft:model', model: `${NS}:item/${item.id}_worn` } }],
          fallback: { type: 'minecraft:model', model: `${NS}:item/${item.id}` },
        },
      });
    } else {
      await itemModel(A, item.id);
    }
  }
  // Uniforms: an equipment asset per pattern, the same sheet for both armour layers.
  for (const [p, png] of Object.entries(uniforms)) {
    await write(join(A, 'equipment', `${p}.json`), { layers: { humanoid: [{ texture: `${NS}:${p}` }], humanoid_leggings: [{ texture: `${NS}:${p}` }] } });
    await write(join(A, 'textures', 'entity', 'equipment', 'humanoid', `${p}.png`), png);
    await write(join(A, 'textures', 'entity', 'equipment', 'humanoid_leggings', `${p}.png`), png);
  }

  // Blocks: textures, models, blockstates, block items and loot (they drop themselves).
  for (const [name, png] of Object.entries(TEXTURES)) await write(join(A, 'textures', 'block', `${name}.png`), png);
  for (const b of blockSpecs) {
    const { models, states } = javaBlockFiles(b);
    for (const [name, m] of Object.entries(models)) await write(join(A, 'models', 'block', `${name}.json`), m);
    await write(join(A, 'blockstates', `${b.id}.json`), states);
    if (b.kind === 'model' && b.collision === 'none') {
      await write(join(A, 'textures', 'item', `${b.id}.png`), TEXTURES[b.tex]);
      await itemModel(A, b.id);
    } else {
      await write(join(A, 'items', `${b.id}.json`), { model: { type: 'minecraft:model', model: `${NS}:block/${b.id}` } });
    }
    await write(join(D, 'loot_table', 'blocks', `${b.id}.json`), {
      type: 'minecraft:block',
      pools: [{ rolls: 1, entries: [{ type: 'minecraft:item', name: `${NS}:${b.id}` }], conditions: [{ condition: 'minecraft:survives_explosion' }] }],
    });
  }
  const mineable = (tool, sounds) => write(join(OUT, 'data', 'minecraft', 'tags', 'block', 'mineable', `${tool}.json`), { replace: false, values: blockSpecs.filter((b) => sounds.includes(b.sound)).map((b) => `${NS}:${b.id}`) });
  await mineable('pickaxe', ['metal', 'stone']);
  await mineable('shovel', ['sand']);

  // Recipes (Bedrock format in, Java format out).
  for (const r of recipes) {
    const shaped = r['minecraft:recipe_shaped'];
    if (shaped) {
      const id = shaped.description.identifier.split(':')[1];
      const key = Object.fromEntries(Object.entries(shaped.key).map(([k, v]) => [k, v.item.replace(/^minecraft:/, '')]));
      const back = Object.fromEntries(Object.entries(key).map(([k, v]) => [k, v === 'deadbush' ? 'dead_bush' : v === 'brick_block' ? 'bricks' : v]));
      await write(join(D, 'recipe', `${id}.json`), javaRecipe(id, { pattern: shaped.pattern, key: back, count: shaped.result.count }));
    }
  }
  await write(join(D, 'recipe', 'field_manual.json'), {
    type: 'minecraft:crafting_shapeless', category: 'misc',
    ingredients: ['minecraft:book', 'minecraft:green_dye'], result: { id: `${NS}:field_manual`, count: 1 },
  });

  // Language files: Bedrock keys -> Java keys.
  for (const [locale, entries] of Object.entries(langs)) {
    const out = {};
    for (const [k, v] of entries) {
      let m;
      if ((m = k.match(new RegExp(`^entity\\.${NS}:(.+)\\.name$`)))) out[`entity.${NS}.${m[1]}`] = v;
      else if ((m = k.match(new RegExp(`^item\\.${NS}:(.+)\\.name$`)))) out[`item.${NS}.${m[1]}`] = v;
      else if ((m = k.match(new RegExp(`^tile\\.${NS}:(.+)\\.name$`)))) out[`block.${NS}.${m[1]}`] = v;
      else if (k.startsWith(`${NS}.`) || k.startsWith('key.')) out[k] = v;
    }
    out[`itemGroup.${NS}`] = locale === 'da_DK' ? 'Militær' : 'Military';
    await write(join(A, 'lang', `${locale.toLowerCase()}.json`), out);
  }

  await write(join(A, 'icon.png'), icon);
}
