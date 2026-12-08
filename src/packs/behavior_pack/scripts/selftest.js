import { BlockPermutation, ItemStack, system, world } from '@minecraft/server';
import { ITEMS, WIRE } from './data.js';
import { droneOf, stationOf } from './drone.js';
import { flightOf, track } from './flying.js';
import { initial } from './flight.js';
import { spawnVehicle } from './place.js';
import { trackSoldier } from './squad.js';
import { hurt, LOG, NS, SPECS, vehicleOf } from './util.js';
import { fire, shellsInFlight } from './weapons.js';

/**
 * Used by tools/bds-test.sh: checks that every vehicle, item and block exists, then: a parked
 * tank stays put, the field cannon fires a shell that lands without breaking anything, the
 * drone comes with a linked station, barbed wire can be placed, a soldier hits a husk, and a
 * paratrooper dropped from high up opens a parachute. Message = space-separated
 * expected entity ids.
 */
export function selfTest(message) {
  const expected = message.split(/\s+/).filter(Boolean);
  const dim = world.getDimension('overworld');
  const counts = {};
  for (const e of dim.getEntities()) {
    if (e.typeId.startsWith(`${NS}:`)) counts[e.typeId] = (counts[e.typeId] ?? 0) + 1;
  }
  const missing = expected.filter((id) => !counts[`${NS}:${id}`]);
  for (const id of ITEMS) {
    try {
      new ItemStack(id, 1);
    } catch {
      missing.push(id);
    }
  }
  console.log(`${LOG} selftest found ${JSON.stringify(counts)}`);

  // Barbed wire on the ground.
  try {
    dim.getBlock({ x: -20, y: -60, z: -20 }).setPermutation(BlockPermutation.resolve(WIRE[0]));
    if (dim.getBlock({ x: -20, y: -60, z: -20 }).typeId !== WIRE[0]) missing.push('barbed wire placed');
  } catch (e) {
    missing.push(`barbed wire (${e})`);
  }

  // A cannon fires: a shell flies and lands, and the stone it hits is still there.
  dim.runCommand('fill -40 -61 -60 -30 -55 -60 stone');
  const cannon = dim.spawnEntity(`${NS}:field_cannon`, { x: -34.5, y: -60, z: -40.5 });
  cannon.setRotation({ x: 0, y: 180 }); // facing north (-z), towards the wall
  track(cannon);
  let shellFired = false;
  system.runTimeout(() => {
    const s = { ...initial(180), aimPitch: 0 };
    shellFired = !!fire(cannon, SPECS[`${NS}:field_cannon`], s, undefined);
  }, 5);

  // The drone comes with its station.
  const drone = spawnVehicle(dim, 'recon_drone', { x: -10.5, y: -60, z: -40.5 }, 0);
  track(drone);

  // A parked tank stays where it is.
  const tank = dim.spawnEntity(`${NS}:tank`, { x: -50.5, y: -60, z: -10.5 });
  track(tank);

  // A soldier and a husk: the soldier's training rounds hit it.
  const soldier = dim.spawnEntity(`${NS}:soldier`, { x: -25.5, y: -60, z: -25.5 });
  const husk = dim.spawnEntity('minecraft:husk', { x: -25.5, y: -60, z: -33.5 });
  // A paratrooper dropped from 20 blocks up.
  const para = dim.spawnEntity(`${NS}:paratrooper`, { x: -40.5, y: -40, z: -20.5 });
  trackSoldier(para);
  trackSoldier(soldier);

  // Hurting from scripts works with and without an attacker (shells, training rounds).
  {
    const dummy = dim.spawnEntity('minecraft:husk', { x: 20.5, y: -60, z: -30.5 });
    const h0 = dummy.getComponent('minecraft:health').currentValue;
    hurt(dummy, 2, undefined);
    system.runTimeout(() => {
      if (!dummy.isValid) return;
      hurt(dummy, 3, soldier);
      system.runTimeout(() => {
        const h = dummy.isValid ? dummy.getComponent('minecraft:health').currentValue : 0;
        if (h > h0 - 3) missing.push(`script damage (${h0} -> ${h})`);
        try { dummy.remove(); } catch {}
      }, 2);
    }, 12);
  }

  const stats = { rounds: 0, hits: [] };
  const onSpawn = world.afterEvents.entitySpawn.subscribe(({ entity }) => { try { if (entity.typeId === `${NS}:round`) stats.rounds++; } catch {} });
  const onHit = world.afterEvents.projectileHitEntity.subscribe((ev) => { try { stats.hits.push(`${ev.source?.typeId}->${ev.getEntityHit()?.entity?.typeId}`); } catch {} });
  const onBlock = world.afterEvents.projectileHitBlock.subscribe((ev) => { try { const l = ev.location; stats.hits.push(`${ev.projectile?.typeId}@block(${l.x.toFixed(1)},${l.y.toFixed(1)},${l.z.toFixed(1)})`); } catch (e) { stats.hits.push(`block?${e}`); } });
  let chute = false;
  const watch = system.runInterval(() => {
    if (para.isValid && vehicleOf(para)?.typeId === `${NS}:parachute`) chute = true;
  }, 2);

  system.runTimeout(() => {
    system.clearRun(watch);
    if (!chute) missing.push('paratrooper parachute');
    const hp = husk.isValid ? husk.getComponent('minecraft:health').currentValue : 0;
    world.afterEvents.entitySpawn.unsubscribe(onSpawn);
    world.afterEvents.projectileHitEntity.unsubscribe(onHit);
    world.afterEvents.projectileHitBlock.unsubscribe(onBlock);
    if (hp >= 20) missing.push(`soldier hit the husk (hp ${hp}, rounds ${stats.rounds}, hits ${stats.hits.join(',') || 'none'}, husk at ${husk.isValid ? Math.round(husk.location.z) : '-'})`);
    if (!soldier.isValid) missing.push('soldier still there');
    if (!shellFired) missing.push('cannon fired');
    if (dim.getBlock({ x: -35, y: -60, z: -60 })?.typeId !== 'minecraft:stone') missing.push('wall still standing');
    if (shellsInFlight() !== 0) missing.push(`shell landed (${shellsInFlight()} still flying)`);
    const st = stationOf(drone);
    if (!st || droneOf(st)?.id !== drone.id) missing.push('drone linked to its station');
    if (!flightOf(tank) || Math.abs(tank.location.y + 60) > 0.2 || Math.abs(tank.location.x + 50.5) > 0.2) missing.push(`tank parked (${tank.location.x.toFixed(2)}, ${tank.location.y.toFixed(2)})`);
  }, 140);
  system.runTimeout(() => {
    console.log(missing.length ? `${LOG} selftest FAIL missing: ${missing.join(' ')}` : `${LOG} selftest PASS`);
  }, 150);
}
