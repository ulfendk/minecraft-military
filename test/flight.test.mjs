import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadVehicles } from '../src/lib/vehicles.mjs';
import { aimOf, direction, initial, NO_INPUT, normalize, PARACHUTE, step, takeoff, toWorld } from '../src/lib/flight.mjs';

const specs = await loadVehicles();
const byId = Object.fromEntries(specs.map((a) => [a.id, normalize(a.flight)]));
const env = (y, extra = {}) => ({ onGround: y <= 64, y, time: 0, lift: 0, hit: false, ...extra });
const pilot = (over = {}) => ({ ...NO_INPUT, pilot: true, lookYaw: 0, ...over });

/** Runs `ticks` steps from state s at height y; input may be a function of the tick. */
function run(f, s, y, ticks, input, extraEnv = {}) {
  let maxY = y, fired = 0;
  for (let t = 0; t < ticks; t++) {
    s = step(s, typeof input === 'function' ? input(t) : input, f, env(y, extraEnv));
    y = Math.max(64, y + s.vy);
    maxY = Math.max(maxY, y);
    if (s.fired) fired++;
  }
  return { s, y, maxY, fired };
}

test('the fighter jet takes off within a long runway and climbs', () => {
  const r = takeoff(byId.fighter_jet);
  assert.ok(r && r.dist < 200, `take-off run ${r?.dist}`);
  const up = run(byId.fighter_jet, { ...initial(0), speed: 3, throttle: 1 }, 150, 100, pilot({ fwd: 1, look: -30 }));
  assert.ok(up.y > 200, `climbed to ${up.y}`);
});

test('the Chinook and the drone climb, hover hands off and fly where the pilot looks', () => {
  for (const id of ['chinook', 'recon_drone']) {
    const f = byId[id];
    const up = run(f, initial(0), 64, 300, (t) => pilot({ jump: t > 100 && t < 160 }));
    assert.ok(up.y > 75, `${id} climbed to ${up.y}`);
    const hover = run(f, up.s, up.y, 200, pilot());
    assert.ok(Math.abs(hover.y - up.y) < 0.5 && hover.s.speed < 0.01, `${id} hovers`);
    const turn = run(f, hover.s, hover.y, 100, pilot({ lookYaw: 90, fwd: 1 }));
    assert.ok(Math.abs(turn.s.yaw - 90) < 1, `${id} yaw ${turn.s.yaw}`);
  }
});

test('the tank drives, reverses slower, and turns on the spot; the jeep only turns while rolling', () => {
  const tank = byId.tank;
  const fwd = run(tank, initial(0), 64, 200, pilot({ fwd: 1 }));
  assert.ok(Math.abs(fwd.s.speed - tank.maxSpeed) < 1e-6 && fwd.s.vz > 0, 'full speed south');
  const back = run(tank, initial(0), 64, 200, pilot({ fwd: -1 }));
  assert.ok(back.s.vz < 0 && back.s.speed < fwd.s.speed, 'reverses slower');
  const spin = run(tank, initial(0), 64, 20, pilot({ side: 1 }));
  assert.ok(spin.s.yaw < -20 && spin.s.speed === 0, `tank turned on the spot to ${spin.s.yaw}`);
  const jeep = run(byId.jeep, initial(0), 64, 20, pilot({ side: 1 }));
  assert.equal(jeep.s.yaw, 0, 'the jeep does not turn standing still');
});

test('ground vehicles and guns fall when there is nothing under them, and land', () => {
  for (const id of ['tank', 'jeep', 'field_cannon', 'drone_station']) {
    let s = initial(0), y = 70;
    for (let t = 0; t < 100; t++) {
      s = step(s, NO_INPUT, byId[id], env(y));
      y = Math.max(64, y + s.vy);
    }
    assert.equal(y, 64, `${id} at ${y}`);
  }
});

test('turrets follow the look within their traverse and elevation, then the gun fires on jump after reloading', () => {
  const f = byId.field_cannon;
  const aimed = run(f, initial(0), 64, 200, pilot({ lookYaw: 170, look: -80 }));
  assert.equal(aimed.s.aimYaw, f.traverse, 'stops at its traverse');
  assert.equal(aimed.s.aimPitch, f.maxElev, 'stops at its elevation');
  const tank = run(byId.tank, initial(0), 64, 100, pilot({ lookYaw: -120, look: 10 }));
  assert.equal(tank.s.aimYaw, -120);
  assert.equal(tank.s.aimPitch, -6);
  // Jump held for 10 seconds: one shot per press only; pressing every tick: one per reload.
  assert.equal(run(byId.tank, initial(0), 64, 200, pilot({ jump: true })).fired, 1);
  assert.equal(run(byId.tank, initial(0), 64, 200, (t) => pilot({ jump: t % 2 === 0 })).fired, Math.ceil(200 / byId.tank.reloadTicks));
  assert.equal(run(byId.jeep, initial(0), 64, 200, (t) => pilot({ jump: t % 2 === 0 })).fired, 0, 'the jeep has no gun');
});

test('a jet fires along its nose; turrets along their aim', () => {
  const s = { ...initial(90), pitch: 10, aimYaw: 30, aimPitch: 5 };
  assert.deepEqual(aimOf(s, byId.fighter_jet), { yaw: 90, pitch: 10 });
  assert.deepEqual(aimOf(s, byId.tank), { yaw: 120, pitch: 5 });
  const d = direction(90, 0);
  assert.ok(Math.abs(d.x + 1) < 1e-9 && Math.abs(d.z) < 1e-9, 'yaw 90 is west');
  const w = toWorld([0, 1, 2], 90);
  assert.ok(Math.abs(w.x + 2) < 1e-9 && Math.abs(w.z) < 1e-9, 'forward at yaw 90 is west');
});

test('no gun hits harder than a fully drawn bow', () => {
  for (const a of specs) if (a.gun) assert.ok(a.gun.damage <= 6 && a.gun.splash <= 3, a.id);
});

test('nobody at the controls: aircraft come down without crashing', () => {
  for (const id of ['fighter_jet', 'chinook', 'recon_drone']) {
    const f = byId[id];
    let s = { ...initial(0), speed: f.maxSpeed * 0.7, throttle: 0.7, rotor: 1 }, y = 120, landed = false;
    for (let t = 0; t < 20 * 120 && !landed; t++) {
      s = step(s, NO_INPUT, f, env(y));
      y = Math.max(64, y + s.vy);
      landed = y <= 64;
    }
    assert.ok(landed, `${id} never came down`);
  }
});

test('the parachute sinks slower than a crash', () => {
  assert.ok(PARACHUTE.sink < 0.2 && PARACHUTE.minFall > 2);
});
