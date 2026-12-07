// The recon drone. It is flown from its ground station: whoever sits at the station flies the
// drone (scripts/flying.js asks pilotOfDrone) and sees through its camera, a free camera at
// the lens turned the way they look. Sneak gets them up and their view back. Breaking the
// station packs the drone away too.
import { system, world } from '@minecraft/server';
import { toWorld } from './flight.js';
import { entityById, NS, ridersOf, specOf } from './util.js';

export const STATION_OF = `${NS}:station`;
export const DRONE_OF = `${NS}:drone`;
/** player id -> drone id, for everyone looking through a drone camera. */
const viewers = new Map();

export const droneOf = (station) => {
  try { return entityById(station.getDynamicProperty(DRONE_OF)); } catch { return undefined; }
};
export const stationOf = (drone) => {
  try { return entityById(drone.getDynamicProperty(STATION_OF)); } catch { return undefined; }
};

/** Ties a drone to its station, both ways. */
export function link(station, drone) {
  station.setDynamicProperty(DRONE_OF, drone.id);
  drone.setDynamicProperty(STATION_OF, station.id);
}

/** Whoever sits at the drone's station flies it. */
export function pilotOfDrone(drone) {
  const station = stationOf(drone);
  const r = station && ridersOf(station)[0];
  return r?.typeId === 'minecraft:player' ? r : undefined;
}

function lens(drone) {
  const spec = specOf(drone);
  const p = toWorld(spec?.lens ?? [0, 0, 0], drone.getRotation().y);
  return { x: drone.location.x + p.x, y: drone.location.y + p.y, z: drone.location.z + p.z };
}

function stopViewing(player) {
  viewers.delete(player.id);
  try { player.camera.clear(); } catch {}
}

function tick() {
  // Everyone at a station looks through its drone.
  for (const player of world.getPlayers()) {
    let station;
    try { station = player.getComponent('minecraft:riding')?.entityRidingOn; } catch {}
    const drone = station && specOf(station)?.controls ? droneOf(station) : undefined;
    if (station && specOf(station)?.controls && !drone) {
      if (viewers.has(player.id)) stopViewing(player);
      if (system.currentTick % 20 === 0) try { player.onScreenDisplay.setActionBar({ translate: `${NS}.drone.lost` }); } catch {}
      continue;
    }
    if (!drone) {
      if (viewers.has(player.id)) stopViewing(player);
      continue;
    }
    const first = !viewers.has(player.id);
    viewers.set(player.id, drone.id);
    const r = player.getRotation();
    try {
      player.camera.setCamera('minecraft:free', {
        location: lens(drone),
        rotation: { x: r.x, y: r.y },
        ...(first ? {} : { easeOptions: { easeTime: 0.1, easeType: 'Linear' } }),
      });
    } catch {}
  }
}

/** Breaking the station packs the drone away with it. */
function onDie({ deadEntity }) {
  try {
    if (!specOf(deadEntity)?.controls) return;
    droneOf(deadEntity)?.remove();
  } catch {}
}

export function setupDrone() {
  system.runInterval(tick, 2);
  world.afterEvents.entityDie.subscribe(onDie);
  world.afterEvents.playerLeave.subscribe(({ playerId }) => viewers.delete(playerId));
}
