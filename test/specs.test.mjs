import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadVehicles, ORDER } from '../src/lib/vehicles.mjs';
import { buildGeometry } from '../src/lib/model.mjs';
import { aircraftAnimation } from '../src/lib/anim.mjs';
import { runtimeRecord } from '../src/lib/behavior.mjs';
import { flightFixtures } from '../tools/java.mjs';
import { STRINGS } from '../src/i18n.mjs';
import { items } from '../src/items.mjs';
import { parachute } from '../src/gear.mjs';
import { blocks } from '../src/blocks.mjs';
import { HELMETS } from '../src/armor.mjs';

const vehicles = await loadVehicles();

test('all vehicles load, in the display order', () => {
  assert.deepEqual(vehicles.map((a) => a.id), ORDER);
});

for (const a of [...vehicles, parachute]) {
  test(`${a.id}: model packs into a texture and animates only existing bones`, () => {
    const geo = buildGeometry(`geometry.military.${a.id}`, a.model);
    assert.ok(geo.width <= 512 && geo.height <= 512);
    const bones = new Set(a.model.bones.map((b) => b.name));
    for (const anim of Object.values(aircraftAnimation(a, 'bedrock').animations)) {
      for (const b of Object.keys(anim.bones)) assert.ok(bones.has(b), `animates missing bone ${b}`);
    }
  });
}

test('the drone has a station that flies it, and only the station has no item of its own', () => {
  const drone = vehicles.find((a) => a.remote);
  const station = vehicles.find((a) => a.controls === drone.id);
  assert.ok(station && drone.range > 0 && drone.lens);
  assert.equal(runtimeRecord(station).item, drone.id, 'breaking the station gives the drone back');
  const placers = items(vehicles).filter((i) => i.vehicle).map((i) => i.id);
  assert.ok(!placers.includes(station.id) && placers.includes(drone.id));
});

for (const h of Object.values(HELMETS)) {
  test(`${h.name}: model packs into a texture`, () => {
    const geo = buildGeometry('geometry.military.helmet', h.model);
    assert.ok(geo.width <= 128);
  });
}

test('every thing has a Danish name and every vehicle a Danish description', () => {
  const da = STRINGS.da;
  for (const a of vehicles) {
    assert.ok(da.names[a.id], `name for ${a.id}`);
    assert.ok(da.info[a.id], `info for ${a.id}`);
  }
  for (const i of items(vehicles)) assert.ok(da.names[i.id], `name for ${i.id}`);
  for (const b of blocks) assert.ok(da.names[b.id], `name for ${b.id}`);
});

test('every item and block can be crafted, except the manual (shapeless)', () => {
  for (const i of items(vehicles)) if (i.id !== 'field_manual') assert.ok(i.recipe, i.id);
  for (const b of blocks) assert.ok(b.recipe, b.id);
});

test('flight fixtures cover every vehicle', () => {
  const fx = flightFixtures(vehicles.map(runtimeRecord));
  assert.equal(fx.length, vehicles.length);
  assert.ok(fx.every((f) => f.ticks.length === 240));
  assert.ok(fx.some((f) => f.ticks.some((t) => t.state.fired)), 'some vehicle fires in the fixtures');
});
