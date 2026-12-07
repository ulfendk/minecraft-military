// Guns: the tank, the cannons and the fighter jet fire shells. A shell is an engine projectile
// with gravity; when it hits, it deals the gun's damage (about an arrow's) to what it hit and
// gives a small puff that pushes things near it away, hurting them a little. It never breaks
// blocks and never starts fires. Java does the same in ShellEntity.
import { system, world } from '@minecraft/server';
import { aimOf, direction, toWorld } from './flight.js';
import { NS, ridersOf, sound, takeItem } from './util.js';

const SHELL_ITEM = `${NS}:shell`;
/** Shells in flight: id -> { damage, splash, owner, vehicle } */
const shells = new Map();

/** Fires the vehicle's gun if the gunner has a shell. Returns the shell entity, if any. */
export function fire(e, spec, s, gunner) {
  const g = spec.gun;
  if (!g) return undefined;
  if (gunner && !takeItem(gunner, SHELL_ITEM)) {
    try { gunner.onScreenDisplay.setActionBar({ translate: `${NS}.no_shells` }); } catch {}
    sound(e.dimension, 'random.click', e.location, 0.8, 0.6);
    return undefined;
  }
  const aim = aimOf(s, spec.flight);
  const d = direction(aim.yaw, aim.pitch);
  const p = toWorld(g.pivot, s.yaw);
  const loc = e.location;
  const at = { x: loc.x + p.x + d.x * g.length, y: loc.y + p.y + d.y * g.length, z: loc.z + p.z + d.z * g.length };
  let shell;
  try {
    shell = e.dimension.spawnEntity(`${NS}:shell`, at);
    const proj = shell.getComponent('minecraft:projectile');
    if (gunner) proj.owner = gunner;
    // A jet's shells also carry the jet's own speed.
    const carry = spec.flight.kind === 'wing' ? 1 : 0;
    proj.shoot({ x: d.x * g.speed + s.vx * carry, y: d.y * g.speed + s.vy * carry, z: d.z * g.speed + s.vz * carry }, { uncertainty: 0 });
  } catch {
    try { shell?.remove(); } catch {}
    return undefined;
  }
  shells.set(shell.id, { damage: g.damage, splash: g.splash, owner: gunner, vehicle: e.id });
  sound(e.dimension, 'random.explode', at, 0.5, 1.9);
  try { e.dimension.spawnParticle('minecraft:basic_smoke_particle', at); } catch {}
  return shell;
}

/** Can be pushed and hurt by a shell's puff: living things, not vehicles, items or shells. */
function hurtable(t) {
  if (!t?.isValid) return false;
  try {
    if (!t.getComponent('minecraft:health')) return false;
    const f = t.getComponent('minecraft:type_family');
    return !(f?.hasTypeFamily('inanimate'));
  } catch {
    return false;
  }
}

function splash(dim, at, info, direct) {
  sound(dim, 'random.explode', at, 0.8, 1.5);
  try { dim.spawnParticle('minecraft:large_explosion', at); } catch {}
  let near = [];
  try { near = dim.getEntities({ location: at, maxDistance: info.splash }); } catch {}
  for (const t of near) {
    if (t.id === direct?.id || t.id === info.owner?.id || !hurtable(t)) continue;
    // The gun's own crew is safe.
    if (t.getComponent('minecraft:riding')?.entityRidingOn?.id === info.vehicle) continue;
    const dx = t.location.x - at.x, dz = t.location.z - at.z;
    const dist = Math.hypot(dx, t.location.y - at.y, dz);
    const k = Math.max(0, 1 - dist / info.splash);
    if (k <= 0) continue;
    try {
      t.applyDamage(Math.max(1, Math.round(2 * k)), { cause: 'entityExplosion', ...(info.owner?.isValid ? { damagingEntity: info.owner } : {}) });
      const len = Math.hypot(dx, dz) || 1;
      t.applyKnockback({ x: (dx / len) * 0.6 * k, z: (dz / len) * 0.6 * k }, 0.25 * k);
    } catch {}
  }
}

function onHitEntity(ev) {
  let id;
  try { id = ev.projectile.id; } catch { return; }
  const info = shells.get(id);
  if (!info) return;
  shells.delete(id);
  const target = ev.getEntityHit()?.entity;
  if (target?.isValid && !ridersOf(target).some((r) => r.id === info.owner?.id)) {
    try {
      target.applyDamage(info.damage, { cause: 'projectile', ...(info.owner?.isValid ? { damagingEntity: info.owner } : {}) });
    } catch {}
  }
  splash(ev.dimension, ev.location, info, target);
}

function onHitBlock(ev) {
  let id;
  try { id = ev.projectile.id; } catch { return; }
  const info = shells.get(id);
  if (!info) return;
  shells.delete(id);
  splash(ev.dimension, ev.location, info, undefined);
}

/** Shells that hit nothing (out over the void, or unloaded) are forgotten after a while. */
function sweep() {
  for (const id of shells.keys()) {
    try {
      if (!world.getEntity(id)?.isValid) shells.delete(id);
    } catch {
      shells.delete(id);
    }
  }
}

export function setupWeapons() {
  world.afterEvents.projectileHitEntity.subscribe(onHitEntity);
  world.afterEvents.projectileHitBlock.subscribe(onHitBlock);
  system.runInterval(sweep, 200);
}

export const shellsInFlight = () => shells.size;
