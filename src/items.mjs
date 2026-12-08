// Items: a placer for every vehicle, shells, the parachute, helmets and uniforms, the Field
// Manual, and the blocks' items. Recipes are written with Java ids (src/ids.mjs maps them).
import { NS } from './lib/constants.mjs';
import { pixelIcon } from './lib/texture.mjs';
import { bedrockId } from './ids.mjs';
import { PARACHUTE_ICON } from './gear.mjs';
import { armorIcon, HELMETS, UNIFORM } from './armor.mjs';
import { placeable } from './lib/vehicles.mjs';

const MANUAL_ICON = pixelIcon([
  '................',
  '..kkkkkkkkkkk...',
  '..kggggggggggk..',
  '..kggggggggggk..',
  '..kggggwggggk...',
  '..kgggwwwggggk..',
  '..kggwwywwgggk..',
  '..kgggwwwggggk..',
  '..kggggwggggk...',
  '..kggggggggggk..',
  '..kggggggggggk..',
  '..kggggggggggk..',
  '..kwwwwwwwwwwk..',
  '..kkkkkkkkkkk...',
  '................',
  '................',
], { k: '#222222', g: '#4f5a30', w: '#e8e0c0', y: '#e8c020' });

const SHELL_ICON = pixelIcon([
  '................',
  '.......cc.......',
  '......cccc......',
  '......cccc......',
  '......bbbb......',
  '......bbbb......',
  '......bbbb......',
  '......bbbb......',
  '......bbbb......',
  '......bbbb......',
  '......bbbb......',
  '......kkkk......',
  '.....bbbbbb.....',
  '................',
  '................',
  '................',
], { c: '#8a8e92', b: '#c8a040', k: '#7a5a20' });

/** The dye that colours each camouflage pattern's helmets and uniform in the recipes. */
const PATTERN_DYE = { woodland: 'green_dye', desert: 'yellow_dye', snow: 'white_dye' };
const UNIFORM_RECIPE = {
  jacket: ['L L', 'LDL', 'LLL'],
  trousers: ['LDL', 'L L', 'L L'],
  boots: ['L L', 'D D'],
};

/** Every item as { id, name, icon, stack, vehicle?, soldier?, wear?, recipe? }. */
export function items(vehicles, soldiers = []) {
  const out = placeable(vehicles).map((a) => ({
    id: a.id, name: a.name, icon: pixelIcon(a.icon.rows, a.icon.palette), stack: 1, vehicle: a.id, recipe: a.recipe,
  }));
  // Soldiers: use the item on a block and a soldier joins your squad there.
  for (const s of soldiers) out.push({ id: s.id, name: s.name, icon: s.icon, stack: 16, soldier: s.id, recipe: s.recipe });
  out.push({ id: 'shell', name: 'Shell', icon: SHELL_ICON, stack: 64, recipe: { pattern: ['N', 'G', 'N'], key: { N: 'iron_nugget', G: 'gunpowder' }, count: 4 } });
  out.push({
    id: 'parachute', name: 'Parachute', icon: PARACHUTE_ICON, stack: 1,
    recipe: { pattern: ['WWW', 'S S', ' S '], key: { W: 'green_wool', S: 'string' } },
  });
  for (const [id, h] of Object.entries(HELMETS)) {
    out.push({
      id, name: h.name, stack: 1, wear: { slot: 'head', armor: h.armor, hat: true },
      icon: armorIcon(id === 'pilot_helmet' ? 'pilot_helmet' : 'helmet', h.pattern),
      recipe: h.pattern
        ? { pattern: ['DID', 'I I'], key: { D: PATTERN_DYE[h.pattern], I: 'iron_ingot' } }
        : { pattern: ['III', 'IGI'], key: { I: 'iron_ingot', G: 'orange_stained_glass_pane' } },
    });
  }
  for (const u of UNIFORM) {
    out.push({
      id: u.id, name: u.name, stack: 1, wear: { slot: u.slot, armor: u.armor, pattern: u.pattern },
      icon: armorIcon(u.piece, u.pattern),
      recipe: { pattern: UNIFORM_RECIPE[u.piece], key: { L: 'leather', D: PATTERN_DYE[u.pattern] } },
    });
  }
  out.push({ id: 'field_manual', name: 'Field Manual', icon: MANUAL_ICON, stack: 1 });
  return out;
}

const BEDROCK_SLOT = { head: 'slot.armor.head', chest: 'slot.armor.chest', legs: 'slot.armor.legs', feet: 'slot.armor.feet' };
const ENCHANT_SLOT = { head: 'armor_head', chest: 'armor_torso', legs: 'armor_legs', feet: 'armor_feet' };

export function buildItem(item) {
  const components = {
    'minecraft:icon': `${NS}_${item.id}`,
    'minecraft:display_name': { value: `item.${NS}:${item.id}.name` },
    'minecraft:max_stack_size': item.stack ?? 64,
  };
  // Vehicles are placed by the script (scripts/place.js), which turns them to face the way the
  // player looks.
  if (item.vehicle || item.soldier) components[`${NS}:placer`] = {};
  if (item.wear) {
    components['minecraft:wearable'] = { slot: BEDROCK_SLOT[item.wear.slot], protection: item.wear.armor };
    components['minecraft:enchantable'] = { slot: ENCHANT_SLOT[item.wear.slot], value: 9 };
    components['minecraft:durability'] = { max_durability: 200 };
  }
  return {
    format_version: '1.21.90',
    'minecraft:item': {
      description: { identifier: `${NS}:${item.id}`, menu_category: { category: item.vehicle || item.soldier ? 'items' : 'equipment' } },
      components,
    },
  };
}

const shaped = (id, recipe) => ({
  'minecraft:recipe_shaped': {
    description: { identifier: `${NS}:${id}` },
    tags: ['crafting_table'],
    pattern: recipe.pattern,
    key: Object.fromEntries(Object.entries(recipe.key).map(([k, v]) => [k, { item: bedrockId(v) }])),
    result: { item: `${NS}:${id}`, count: recipe.count ?? 1 },
    unlock: [{ item: bedrockId(Object.values(recipe.key)[0]) }],
  },
});

/** Recipes for items and blocks (Bedrock format; tools/java.mjs converts them). */
export function recipes(itemList, blockList) {
  const out = [];
  for (const thing of [...itemList, ...blockList]) if (thing.recipe) out.push(shaped(thing.id, thing.recipe));
  out.push({
    'minecraft:recipe_shapeless': {
      description: { identifier: `${NS}:field_manual` },
      tags: ['crafting_table'],
      ingredients: [{ item: 'minecraft:book' }, { item: 'minecraft:green_dye' }],
      result: { item: `${NS}:field_manual`, count: 1 },
      unlock: [{ item: 'minecraft:book' }],
    },
  });
  return out;
}
