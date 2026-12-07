// Barbed wire: whoever walks into it is slowed right down and scratched now and then while they
// move, like in a sweet berry bush. People riding vehicles aren't (a tank flattens it:
// scripts/flying.js). Java does the same in WireBlock.
import { system, world } from '@minecraft/server';
import { WIRE } from './data.js';
import { blockAt } from './util.js';

const last = new Map();

function inWire(e) {
  const { x, y, z } = e.location;
  return [0.1, 0.9].some((dy) => WIRE.includes(blockAt(e.dimension, x, y + dy, z)?.typeId));
}

function living(e) {
  try {
    if (!e.getComponent('minecraft:health')) return false;
    if (e.getComponent('minecraft:riding')) return false;
    return !e.getComponent('minecraft:type_family')?.hasTypeFamily('inanimate');
  } catch {
    return false;
  }
}

function tick() {
  const seen = new Map();
  for (const player of world.getPlayers()) {
    let near = [];
    try { near = player.dimension.getEntities({ location: player.location, maxDistance: 32 }); } catch {}
    for (const e of near) seen.set(e.id, e);
  }
  const now = system.currentTick;
  for (const e of seen.values()) {
    if (!e.isValid || !living(e) || !inWire(e)) continue;
    try {
      e.addEffect('slowness', 20, { amplifier: 3, showParticles: false });
      const prev = last.get(e.id);
      const loc = e.location;
      const moved = prev && Math.hypot(loc.x - prev.x, loc.z - prev.z) > 0.05;
      let hurt = prev?.hurt ?? -99;
      if (moved && now - hurt >= 20) {
        e.applyDamage(1, { cause: 'contact' });
        hurt = now;
      }
      last.set(e.id, { x: loc.x, z: loc.z, hurt });
    } catch {}
  }
  if (now % 200 === 0) for (const id of last.keys()) if (!seen.has(id)) last.delete(id);
}

export function setupDefences() {
  system.runInterval(tick, 10);
}

export const isInWire = inWire;
