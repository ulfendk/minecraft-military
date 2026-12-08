// Drives every vehicle near a player, every tick: reads the driver's input, runs the shared
// motion model (flight.js, the same as the Java edition's Flight.java) and moves the entity.
// The vehicle entities have no gravity and no input component of their own.
import { ItemStack, system, world } from '@minecraft/server';
import { direction, initial, NO_INPUT, step } from './flight.js';
import { BARRIERS, WIRE } from './data.js';
import { pilotOfDrone, stationOf } from './drone.js';
import { fire } from './weapons.js';
import { blockAt, countItem, isGround, LOG, nearPlayers, NS, pilotOf, ridersOf, sound, specOf, vehicleOf } from './util.js';

const SAVED = `${NS}:flight`;
/** vehicle id -> { s, last, intended, savedAt, lift, liftAt, props, asleep, tutorial } */
const planes = new Map();
let tracked = [];

function stateOf(e, spec) {
  let p = planes.get(e.id);
  if (p) return p;
  let s;
  try {
    const saved = e.getDynamicProperty(SAVED);
    if (typeof saved === 'string') s = { ...initial(e.getRotation().y), ...JSON.parse(saved) };
  } catch {}
  s ??= initial(e.getRotation().y);
  p = { s, last: e.location, intended: 0, savedAt: 0, lift: 0, liftAt: -99, props: {}, asleep: false };
  planes.set(e.id, p);
  return p;
}

export const flightOf = (e) => planes.get(e.id)?.s;
export const forgetPlane = (id) => planes.delete(id);
/** Using a shell while sitting at the gun fires it too (for touch screens and controllers). */
export function requestFire(e) {
  const spec = specOf(e);
  if (!spec?.gun) return false;
  stateOf(e, spec).fireRequest = true;
  if (!tracked.some((t) => t.id === e.id)) tracked.push(e);
  return true;
}

const isWater = (b) => b?.typeId === 'minecraft:water' || b?.typeId === 'minecraft:flowing_water';

/**
 * Standing on something: any of the blocks just under the hitbox's centre and corners. An
 * aircraft on floats also stands on water.
 */
function onGround(e, spec) {
  const { x, y, z } = e.location;
  const h = spec.width / 2 - 0.05;
  for (const [dx, dz] of [[0, 0], [h, h], [h, -h], [-h, h], [-h, -h]]) {
    const b = blockAt(e.dimension, x + dx, y - 0.06, z + dz);
    if (isGround(b) || (spec.flight.floats && isWater(b))) return true;
  }
  return false;
}

/** Floats pushed under the surface come back up. */
const submerged = (e, spec) => spec.flight.floats && isWater(blockAt(e.dimension, e.location.x, e.location.y + 0.25, e.location.z));

/**
 * Rising air under an aircraft: warm air over campfires and lava, and over sand in the
 * daytime, fading out with height. Blocks per tick.
 */
export function thermalAt(dim, loc) {
  for (let d = 1; d <= 48; d++) {
    const b = blockAt(dim, loc.x, loc.y - d, loc.z);
    if (!b) return 0;
    if (b.isAir) continue;
    const id = b.typeId;
    const fade = (range) => Math.max(0, 1 - d / range);
    if (id.includes('campfire')) return 0.16 * fade(40);
    if (id === 'minecraft:lava' || id === 'minecraft:magma') return 0.12 * fade(48);
    if (id === 'minecraft:sand' || id === 'minecraft:red_sand') {
      const t = world.getTimeOfDay();
      return t > 1000 && t < 11000 ? 0.06 * fade(48) : 0;
    }
    return 0;
  }
  return 0;
}

function readInput(pilot) {
  if (!pilot) return NO_INPUT;
  try {
    const mv = pilot.inputInfo.getMovementVector();
    const r = pilot.getRotation();
    return {
      pilot: true,
      fwd: Math.abs(mv.y) < 0.3 ? 0 : Math.sign(mv.y),
      side: Math.abs(mv.x) < 0.3 ? 0 : Math.sign(mv.x),
      jump: pilot.inputInfo.getButtonState('Jump') === 'Pressed',
      down: false,
      look: r.x,
      lookYaw: r.y,
    };
  } catch {
    return NO_INPUT;
  }
}

function setProp(e, p, name, value, eps) {
  const old = p.props[name];
  if (old !== undefined && (typeof value === 'boolean' ? old === value : Math.abs(old - value) < eps)) return;
  p.props[name] = value;
  try {
    e.setProperty(`${NS}:${name}`, value);
  } catch {}
}

function crash(e, spec, p, impact) {
  const dmg = Math.round((impact - spec.crash) * 40 + 8);
  sound(e.dimension, 'random.explode', e.location, 0.6, 1.6);
  for (const r of ridersOf(e)) {
    try {
      r.applyDamage(Math.round((impact - spec.crash) * 12 + 2), { cause: 'flyIntoWall' });
      if (r.typeId === 'minecraft:player') r.onScreenDisplay.setActionBar({ translate: `${NS}.crash` });
    } catch {}
  }
  try {
    const health = e.getComponent('minecraft:health');
    const left = health.currentValue - dmg;
    if (left > 0) health.setCurrentValue(left);
    else {
      // Wrecked: everyone out, and the aircraft drops as its item.
      for (const r of ridersOf(e)) e.getComponent('minecraft:rideable')?.ejectRider(r);
      e.dimension.spawnItem(new ItemStack(e.typeId, 1), e.location);
      forgetPlane(e.id);
      e.remove();
    }
  } catch {}
}

const kmh = (blocksPerTick) => Math.round(blocksPerTick * 72);

function hud(pilot, e, spec, s) {
  const f = spec.flight;
  const alt = String(Math.round(e.location.y));
  const climb = (s.vy * 20).toFixed(1);
  const parts = [];
  const line = (key, ...args) => parts.push({ translate: key, with: { rawtext: args.map((t) => ({ text: String(t) })) } });
  if (spec.remote) {
    const st = stationOf(e);
    const dist = st ? Math.hypot(e.location.x - st.location.x, e.location.z - st.location.z) : 0;
    line(`${NS}.hud.drone`, alt, Math.round(dist), `${Math.max(0, Math.round(100 - (dist / spec.range) * 100))}%`);
    if (dist > spec.range - 2) parts.push({ text: ' ' }, { translate: `${NS}.drone.range` });
  } else if (f.kind === 'heli') line(`${NS}.hud.heli`, kmh(s.speed), alt, climb, `${Math.round(s.rotor * 100)}%`);
  else if (f.kind === 'ground') line(`${NS}.hud.ground`, kmh(s.speed));
  else if (f.kind === 'wing') {
    if (!(f.stallSink < 0.3) && s.speed < f.stall * 0.9 && !s.onGround) parts.push({ translate: `${NS}.hud.stall` }, { text: ' ' });
    line(`${NS}.hud`, kmh(s.speed), alt, climb, `${Math.round(s.throttle * 100)}%`);
  }
  if (spec.gun) {
    if (parts.length) parts.push({ text: ' · ' });
    parts.push({ translate: `${NS}.hud.gun`, with: { rawtext: [{ text: String(countItem(pilot, `${NS}:shell`)) }, { translate: `${NS}.hud.${s.reload > 0 ? 'loading' : 'loaded'}` }] } });
  }
  if (!parts.length) return;
  try { pilot.onScreenDisplay.setActionBar({ rawtext: parts }); } catch {}
}

/**
 * A ground vehicle that runs into a step one block high climbs it, unless it is a tank trap or
 * a barrier (or there is no room above).
 */
function climb(e, spec, s) {
  const d = direction(s.throttle >= 0 ? s.yaw : s.yaw + 180, 0);
  const reach = spec.width / 2 + 0.4;
  const { x, y, z } = e.location;
  const fx = x + d.x * reach, fz = z + d.z * reach;
  const step = blockAt(e.dimension, fx, y + 0.5, fz);
  if (!isGround(step) || BARRIERS.includes(step.typeId)) return;
  for (let h = 1; h <= Math.ceil(spec.height) + 1; h++) {
    const b = blockAt(e.dimension, fx, y + h + 0.5, fz);
    if (b && !b.isAir && isGround(b)) return;
  }
  try { e.teleport({ x: x + d.x * 0.3, y: Math.floor(y + 0.5) + 1.01, z: z + d.z * 0.3 }, { keepVelocity: false }); } catch {}
}

/** Tanks flatten barbed wire (it drops as an item). */
function crush(e, spec) {
  const r = spec.width / 2;
  const { x, y, z } = e.location;
  for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) {
    const b = blockAt(e.dimension, x + dx, y + 0.2, z + dz);
    if (!b || !WIRE.includes(b.typeId)) continue;
    try {
      const loc = b.location;
      b.setType('minecraft:air');
      e.dimension.spawnItem(new ItemStack(WIRE[0], 1), { x: loc.x + 0.5, y: loc.y + 0.5, z: loc.z + 0.5 });
      sound(e.dimension, 'random.break', loc, 0.6, 0.8);
    } catch {}
  }
}

function fly(e, now) {
  const spec = specOf(e);
  if (!spec) return;
  const p = stateOf(e, spec);
  const pilot = spec.remote ? pilotOfDrone(e) : pilotOf(e);
  const ground = onGround(e, spec);
  const s0 = p.s;
  // Parked with nobody aboard: leave it be.
  if (!pilot && ground && s0.speed < 0.02 && Math.abs(s0.vy) < 0.02 && s0.rotor < 0.02 && s0.heat < 0.02) {
    if (!p.asleep) {
      p.asleep = true;
      p.s = { ...s0, vx: 0, vy: 0, vz: 0, speed: 0, rotor: 0, heat: 0, throttle: 0, burner: false, anchored: true };
      try { e.clearVelocity(); } catch {}
      setProp(e, p, 'rotor', 0, 0.01);
      setProp(e, p, 'throttle', 0, 0.01);
      setProp(e, p, 'burner', false);
      setProp(e, p, 'pitch', 0, 0.5);
      setProp(e, p, 'roll', 0, 0.5);
    }
    return;
  }
  p.asleep = false;

  const loc = e.location;
  // Ran into something: it moved much less than it was pushed last tick.
  const moved = Math.hypot(loc.x - p.last.x, loc.z - p.last.z);
  const ground0 = spec.flight.kind === 'ground';
  const hit = p.intended > (ground0 ? 0.05 : 0.3) && moved < p.intended * 0.3;
  if (hit && ground0 && ground) climb(e, spec, s0);
  if (now - p.liftAt >= 10) {
    p.liftAt = now;
    p.lift = thermalAt(e.dimension, loc);
  }
  const input = readInput(pilot);
  const env = { onGround: ground, y: loc.y, time: now, lift: p.lift, hit };
  const s = step(s0, input, spec.flight, env);
  if (p.fireRequest) {
    p.fireRequest = false;
    if (pilot && spec.flight.reloadTicks > 0 && !s.fired && s.reload === 0) {
      s.fired = true;
      s.reload = spec.flight.reloadTicks;
    }
  }
  if (submerged(e, spec)) s.vy = Math.max(s.vy, 0.1);
  // The drone stays within range of its station: it won't fly any further out.
  if (spec.remote) {
    const st = stationOf(e);
    if (st) {
      const ox = loc.x + s.vx - st.location.x, oz = loc.z + s.vz - st.location.z;
      const dist = Math.hypot(ox, oz);
      if (dist > spec.range) {
        const out = (s.vx * ox + s.vz * oz) / dist;
        if (out > 0) {
          s.vx -= (out * ox) / dist;
          s.vz -= (out * oz) / dist;
        }
      }
    }
  }
  s.onGround = ground;
  p.s = s;
  p.last = loc;
  p.intended = Math.hypot(s.vx, s.vz);
  try {
    e.clearVelocity();
    e.applyImpulse({ x: s.vx, y: s.vy, z: s.vz });
    e.setRotation({ x: 0, y: s.yaw });
  } catch {}

  setProp(e, p, 'pitch', Math.max(-60, Math.min(60, s.pitch)), 0.5);
  setProp(e, p, 'roll', Math.max(-60, Math.min(60, s.roll)), 0.5);
  setProp(e, p, 'rotor', s.rotor, 0.03);
  setProp(e, p, 'throttle', s.throttle, 0.03);
  setProp(e, p, 'aim_yaw', s.aimYaw, 0.5);
  setProp(e, p, 'aim_pitch', s.aimPitch, 0.5);

  // Out of shells: leave the message up for a moment.
  if (s.fired && !fire(e, spec, s, pilot)) p.hudAfter = now + 30;
  if (spec.flight.tracks && now % 4 === 0 && s.speed > 0.01) crush(e, spec);
  if (s.impact > spec.crash) crash(e, spec, p, s.impact);

  if (pilot && now % 5 === 0 && !(p.hudAfter > now)) hud(pilot, e, spec, s);
  if (pilot && !p.tutorial && !spec.remote) {
    p.tutorial = true;
    try { pilot.sendMessage({ rawtext: [{ text: '§e' }, { translate: `entity.${NS}:${spec.id}.name` }, { text: ':§r ' }, { translate: `${NS}.controls.${spec.id}` }] }); } catch {}
  }
  if (!pilot) p.tutorial = false;
  if (now - p.savedAt > 40) {
    p.savedAt = now;
    try { e.setDynamicProperty(SAVED, JSON.stringify(s)); } catch {}
  }
}

function tick() {
  const now = system.currentTick;
  if (now % 20 === 0) {
    const all = new Map(nearPlayers({ families: ['military_vehicle'] }, 128).map((e) => [e.id, e]));
    for (const e of tracked) if (e.isValid && alwaysFly.has(e.id)) all.set(e.id, e);
    tracked = [...all.values()];
  }
  for (const e of tracked) {
    if (!e.isValid) continue;
    try {
      fly(e, now);
    } catch (err) {
      if (now % 200 === 0) console.warn(`${LOG} ${err}`);
    }
  }
}

/** Drives a vehicle even when no player is near (the selftest on a dedicated server). */
const alwaysFly = new Set();
export function track(e) {
  alwaysFly.add(e.id);
  if (!tracked.some((t) => t.id === e.id)) tracked.push(e);
}

/** A driver's own vehicle is never "tracked" too late: start driving it the tick they get in. */
export function setupFlying() {
  system.runInterval(tick, 1);
  world.afterEvents.itemUse.subscribe(({ itemStack, source }) => {
    if (itemStack?.typeId !== `${NS}:shell`) return;
    const v = vehicleOf(source);
    if (v && pilotOf(v)?.id === source.id) requestFire(v);
  });
  world.afterEvents.playerInteractWithEntity.subscribe(({ target }) => {
    if (specOf(target) && !tracked.some((t) => t.id === target.id)) tracked.push(target);
  });
}
