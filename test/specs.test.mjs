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

test('soldiers: gentle rounds, placed from items, animations for every bone they move', async () => {
  const { ROUND, SOLDIERS } = await import('../src/soldiers.mjs');
  const { buildSoldierEntity, buildRoundEntity } = await import('../src/lib/soldier.mjs');
  // Softer than a skeleton's arrow (2 to 5).
  assert.ok(ROUND.damage <= 4);
  const list = items(vehicles, SOLDIERS);
  for (const s of SOLDIERS) {
    assert.ok(list.some((i) => i.soldier === s.id && i.recipe), `${s.id} has a crafted item`);
    assert.ok(STRINGS.da.names[s.id] && STRINGS.da.info[s.id], `${s.id} has Danish texts`);
    const e = buildSoldierEntity(s)['minecraft:entity'];
    assert.equal(e.description.is_spawnable, false, 'soldiers do not spawn by themselves');
    assert.ok(!e.components['minecraft:shooter'], 'the script fires, not the engine');
    const families = e.components['minecraft:type_family'].family;
    assert.ok(families.includes('military_soldier') && !families.includes('monster'));
    const geo = buildGeometry(`geometry.military.${s.id}`, s.model);
    const bones = new Set(geo.geometry['minecraft:geometry'][0].bones.map((b) => b.name));
    for (const [name, a] of Object.entries(s.anims)) for (const b of Object.keys(a.bones)) assert.ok(bones.has(b), `${s.id}.${name} moves missing bone ${b}`);
  }
  // The round itself does no damage: the scripts decide whom it hurts.
  assert.equal(buildRoundEntity()['minecraft:entity'].components['minecraft:projectile'].on_hit.impact_damage.damage, 0);
});
