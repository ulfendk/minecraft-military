// Your squad: soldiers, paratroopers and frogmen. A soldier placed from its item belongs to
// whoever placed it (the engine's taming: they follow, sit and heal like a tamed wolf). Every
// so often a soldier fires a training round at the nearest hostile mob it can see; the rounds
// hurt only hostile mobs, never players, animals or other soldiers. A paratrooper is dropped
// in from the sky and opens a parachute whenever they fall far.
// Java does the same in dk.ulfen.military.soldier.
import { system, world } from '@minecraft/server';
import { ROUND, SOLDIERS } from './data.js';
import { deployParachute } from './parachute.js';
import { blockAt, hurt, isGround, LOG, nearPlayers, NS, vehicleOf } from './util.js';

export const soldierOf = (e) => SOLDIERS[e?.typeId];
/** Paratroopers we keep an eye on: id -> entity */
const paratroopers = new Map();
/** Soldiers near players (and any the selftest tracks): id -> entity */
const soldiers = new Map();
/** When each soldier may fire again (tick). */
const nextShot = new Map();

function isFamily(e, family) {
  try {
    return !!e.getComponent('minecraft:type_family')?.hasTypeFamily(family);
  } catch {
    return false;
  }
}

/** Makes `e` one of `player`'s squad. */
function enlist(e, player, tries = 3) {
  try {
    e.getComponent('minecraft:tameable').tame(player);
  } catch (err) {
    // The tameable component may only be there a tick after spawning.
    if (tries > 0) system.runTimeout(() => e.isValid && enlist(e, player, tries - 1), 1);
    else console.warn(`${LOG} could not enlist ${e.typeId}: ${err}`);
  }
}

/** Air from `at` up to `max` blocks (room for a standing soldier at each step). */
function openSky(dim, at, max) {
  let up = 0;
  while (up < max && blockAt(dim, at.x, at.y + up + 1, at.z)?.isAir && blockAt(dim, at.x, at.y + up + 2, at.z)?.isAir) up++;
  return up;
}

/** Places a soldier for `player` at `at` (a paratrooper high above it, if the sky is open). */
export function spawnSoldier(player, id, at) {
  const spec = SOLDIERS[`${NS}:${id}`];
  const dim = player.dimension;
  const up = spec.chute ? openSky(dim, at, 24) : 0;
  const e = dim.spawnEntity(`${NS}:${id}`, { x: at.x, y: at.y + up, z: at.z });
  try { e.setRotation({ x: 0, y: player.getRotation().y + 180 }); } catch {}
  enlist(e, player);
  soldiers.set(e.id, e);
  if (spec.chute) paratroopers.set(e.id, e);
  try { player.sendMessage({ translate: `${NS}.squad.joined`, with: { rawtext: [{ translate: `entity.${NS}:${id}.name` }] } }); } catch {}
  return e;
}

/** A training round hit something: it hurts hostile mobs only. */
function onHitEntity(ev) {
  const shooter = ev.source;
  if (!shooter || !soldierOf(shooter)) return;
  const target = ev.getEntityHit()?.entity;
  if (!target?.isValid || !isFamily(target, 'monster') || isFamily(target, 'military_soldier')) return;
  hurt(target, ROUND.damage, shooter);
}

const centre = (e) => {
  let h = 1;
  try { h = e.getComponent('minecraft:collision_box')?.height ?? 1; } catch {}
  return { x: e.location.x, y: e.location.y + Math.min(1.2, h * 0.6), z: e.location.z };
};

/** The nearest hostile mob `s` can see within range, if any. */
function targetOf(s, from) {
  let near = [];
  try { near = s.dimension.getEntities({ families: ['monster'], location: s.location, maxDistance: soldierOf(s).range, closest: 6 }); } catch { return undefined; }
  for (const m of near) {
    if (!m.isValid || isFamily(m, 'military_soldier')) continue;
    const to = centre(m);
    const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    const dist = Math.hypot(d.x, d.y, d.z);
    if (dist < 1) continue;
    let wall;
    try { wall = s.dimension.getBlockFromRay(from, { x: d.x / dist, y: d.y / dist, z: d.z / dist }, { maxDistance: dist, includeLiquidBlocks: false, includePassableBlocks: false }); } catch {}
    if (!wall) return { m, d, dist };
  }
  return undefined;
}

/** Fires a training round from `s` at `m` (along `d`, `dist` away). */
function shoot(s, { d, dist }, from) {
  const dir = { x: d.x / dist, y: d.y / dist, z: d.z / dist };
  const at = { x: from.x + dir.x * 0.8, y: from.y + dir.y * 0.8, z: from.z + dir.z * 0.8 };
  try {
    s.setRotation({ x: 0, y: (Math.atan2(-d.x, d.z) * 180) / Math.PI });
    const round = s.dimension.spawnEntity(`${NS}:round`, at);
    const proj = round.getComponent('minecraft:projectile');
    proj.owner = s;
    // A little lift against the drop over the distance.
    proj.shoot({ x: dir.x * ROUND.speed, y: dir.y * ROUND.speed + (dist / ROUND.speed) * ROUND.gravity * 0.5, z: dir.z * ROUND.speed }, { uncertainty: ROUND.spread });
    s.dimension.playSound('crossbow.shoot', s.location, { volume: 0.6, pitch: 1.6 });
    s.playAnimation(`animation.${NS}.${soldierOf(s).id}.attack`);
  } catch {}
}

/** Soldiers fire at hostile mobs in sight now and then (sitting ones too: they stand guard). */
function fireTick() {
  const now = system.currentTick;
  for (const [id, s] of soldiers) {
    if (!s.isValid) {
      soldiers.delete(id);
      nextShot.delete(id);
      continue;
    }
    if ((nextShot.get(id) ?? 0) > now) continue;
    const from = { x: s.location.x, y: s.location.y + 1.45, z: s.location.z };
    const t = targetOf(s, from);
    if (!t) {
      nextShot.set(id, now + 10);
      continue;
    }
    shoot(s, t, from);
    const [lo, hi] = soldierOf(s).interval;
    nextShot.set(id, now + Math.round((lo + Math.random() * (hi - lo)) * 20));
  }
}

/** Paratroopers who fall a long way open their parachute. */
function chuteTick() {
  for (const [id, e] of paratroopers) {
    if (!e.isValid) {
      paratroopers.delete(id);
      continue;
    }
    if (e.isOnGround || vehicleOf(e)) continue;
    let v;
    try { v = e.getVelocity(); } catch { continue; }
    if (v.y > -0.3) continue;
    let drop = 0;
    while (drop < 8 && !isGround(blockAt(e.dimension, e.location.x, e.location.y - drop - 1, e.location.z))) drop++;
    if (drop < 5) continue;
    deployParachute(e);
  }
}

/** Watches a soldier even with no player near (the selftest). */
export function trackSoldier(e) {
  soldiers.set(e.id, e);
  if (soldierOf(e)?.chute) paratroopers.set(e.id, e);
}

/** Finds paratroopers near players (from saved worlds, or summoned). */
function scan() {
  for (const e of nearPlayers({ families: ['military_soldier'] }, 96)) {
    soldiers.set(e.id, e);
    if (soldierOf(e)?.chute) paratroopers.set(e.id, e);
  }
}

export function setupSquad() {
  world.afterEvents.projectileHitEntity.subscribe(onHitEntity);
  system.runInterval(chuteTick, 2);
  system.runInterval(fireTick, 4);
  system.runInterval(scan, 40);
}
