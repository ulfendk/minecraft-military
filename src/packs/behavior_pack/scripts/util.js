import { world } from '@minecraft/server';
import { VEHICLES } from './data.js';

export const NS = 'military';
export const LOG = '[Military]';
export const SPECS = Object.fromEntries(VEHICLES.map((a) => [`${NS}:${a.id}`, a]));
export const specOf = (entity) => SPECS[entity?.typeId];

/** Entities of a family (or type) near at least one player (cheap enough to poll). */
export function nearPlayers({ families, type }, radius = 96) {
  const out = new Map();
  for (const player of world.getPlayers()) {
    let found;
    try {
      found = player.dimension.getEntities({ families, type, location: player.location, maxDistance: radius });
    } catch {
      continue;
    }
    for (const e of found) out.set(e.id, e);
  }
  return [...out.values()];
}

export function ridersOf(entity) {
  try {
    return entity.getComponent('minecraft:rideable')?.getRiders() ?? [];
  } catch {
    return [];
  }
}

/** Who drives a vehicle: the first rider, if it is a player. */
export function pilotOf(entity) {
  const r = ridersOf(entity)[0];
  return r?.typeId === 'minecraft:player' ? r : undefined;
}

/** What a player is riding, if anything. */
export function vehicleOf(player) {
  try {
    return player.getComponent('minecraft:riding')?.entityRidingOn;
  } catch {
    return undefined;
  }
}

export function blockAt(dim, x, y, z) {
  try {
    return dim.getBlock({ x: Math.floor(x), y: Math.floor(y), z: Math.floor(z) });
  } catch {
    return undefined;
  }
}

/** Plants, snow layers, barbed wire and the like don't hold a vehicle up. */
const PASSABLE = /(short_grass|tall_grass|fern|flower|tulip|poppy|dandelion|orchid|allium|bluet|daisy|cornflower|lily_of|rose|sapling|deadbush|dead_bush|vine|torch|snow_layer|button|rail|carpet|sign|banner|pressure_plate|tripwire|redstone_wire|lever|kelp|seagrass|sugar_cane|wheat|carrots|potatoes|beetroot|bush|mushroom|lantern|ladder|web|frame|candle|pumpkin_stem|melon_stem|barbed_wire|camo_net)/;

export function isGround(block) {
  if (!block || block.isAir || block.isLiquid) return false;
  return !PASSABLE.test(block.typeId);
}

export const hasItem = (player, id) => {
  try {
    const c = player.getComponent('minecraft:inventory').container;
    for (let i = 0; i < c.size; i++) if (c.getItem(i)?.typeId === id) return true;
  } catch {}
  return false;
};

export const heldItem = (player) => {
  try {
    return player.getComponent('minecraft:inventory').container.getItem(player.selectedSlotIndex);
  } catch {
    return undefined;
  }
};

export function sound(dim, id, location, volume = 1, pitch = 1) {
  try {
    dim.playSound(id, location, { volume, pitch });
  } catch {}
}

export const isCreative = (player) => {
  try {
    return player.getGameMode() === 'Creative' || player.getGameMode() === 'creative';
  } catch {
    return false;
  }
};

/** Takes one of an item from a player's inventory (nothing in creative); false if they have none. */
export function takeItem(player, id) {
  if (isCreative(player)) return true;
  try {
    const c = player.getComponent('minecraft:inventory').container;
    for (let i = 0; i < c.size; i++) {
      const it = c.getItem(i);
      if (it?.typeId !== id) continue;
      if (it.amount > 1) {
        it.amount -= 1;
        c.setItem(i, it);
      } else c.setItem(i);
      return true;
    }
  } catch {}
  return false;
}

/** How many of an item a player carries. */
export function countItem(player, id) {
  let n = 0;
  try {
    const c = player.getComponent('minecraft:inventory').container;
    for (let i = 0; i < c.size; i++) {
      const it = c.getItem(i);
      if (it?.typeId === id) n += it.amount;
    }
  } catch {}
  return n;
}

/** An entity by id, if it is loaded. */
export function entityById(id) {
  if (!id) return undefined;
  try {
    const e = world.getEntity(id);
    return e?.isValid ? e : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Hurts `target` by `amount`, as done by `by` when it is given. (Scripts may not use the
 * 'projectile' cause together with an attacker, so a hit with an attacker is an entity attack.)
 * Returns whether it was hurt.
 */
export function hurt(target, amount, by) {
  const tries = by?.isValid ? [{ cause: 'entityAttack', damagingEntity: by }, { cause: 'projectile' }] : [{ cause: 'projectile' }, { cause: 'entityAttack' }];
  for (const opts of tries) {
    try {
      return target.applyDamage(amount, opts);
    } catch {}
  }
  return false;
}
