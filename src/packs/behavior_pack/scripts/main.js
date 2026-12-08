import { system, world } from '@minecraft/server';
import { setupDefences } from './defences.js';
import { setupDrone } from './drone.js';
import { forgetPlane, setupFlying } from './flying.js';
import { setupManual } from './manual.js';
import { setupParachutes } from './parachute.js';
import { setupPlacing } from './place.js';
import { selfTest } from './selftest.js';
import { setupSquad } from './squad.js';
import { LOG, NS, specOf } from './util.js';
import { setupWeapons } from './weapons.js';

setupPlacing(); // registers custom components at startup

world.afterEvents.worldLoad.subscribe(() => {
  setupFlying();
  setupWeapons();
  setupDrone();
  setupDefences();
  setupParachutes();
  setupManual();
  setupSquad();
  console.log(`${LOG} loaded`);
});

world.afterEvents.entityRemove.subscribe(({ removedEntityId, typeId }) => {
  if (specOf({ typeId })) forgetPlane(removedEntityId);
});

system.afterEvents.scriptEventReceive.subscribe((event) => {
  if (event.id === `${NS}:selftest`) selfTest(event.message);
});
