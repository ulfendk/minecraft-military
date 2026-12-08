// Soldier spec -> Bedrock files: the entity (behaviour pack), its client entity and animation
// controllers (resource pack), and the training round they fire. The scripts (scripts/squad.js)
// make a placed soldier yours, pick hostile mobs in sight and fire the rounds at them, deal the
// rounds' damage and open the paratrooper's parachute. (The engine's own mob shooting aims at
// the target's feet, so a round mostly hits the ground in front of it.)
import { NS } from './constants.mjs';
import { ROUND } from '../soldiers.mjs';

const group = (name) => `${NS}:${name}`;
const fam = (value, operator = '==') => ({ test: 'is_family', subject: 'other', operator, value });

/** Movement on land, or (the frogman) on land and in water. */
function movement(s) {
  if (s.swims) {
    return {
      'minecraft:movement.amphibious': { max_turn: 20 },
      'minecraft:underwater_movement': { value: 0.15 },
      'minecraft:navigation.generic': { can_path_over_water: true, can_swim: true, can_walk: true, can_breach: true, can_sink: false, avoid_damage_blocks: true },
      'minecraft:breathable': { total_supply: 15, suffocate_time: 0, breathes_water: true, breathes_air: true },
    };
  }
  return {
    'minecraft:movement.basic': {},
    'minecraft:navigation.walk': { can_path_over_water: true, avoid_water: true, avoid_damage_blocks: true, can_open_doors: true },
    'minecraft:behavior.float': { priority: 0 },
    'minecraft:breathable': { total_supply: 15, suffocate_time: 0 },
  };
}

export function buildSoldierEntity(s) {
  const families = [s.id, NS, 'military_soldier', 'mob'];
  const damage = [
    // Training rounds never hurt soldiers, and paratroopers never get hurt by falling.
    { on_damage: { filters: { test: 'is_family', subject: 'damager', value: 'military_soldier' } }, deals_damage: 'no' },
    ...(s.chute ? [{ cause: 'fall', deals_damage: 'no' }] : []),
  ];
  return {
    format_version: '1.21.90',
    'minecraft:entity': {
      description: { identifier: `${NS}:${s.id}`, spawn_category: 'creature', is_spawnable: false, is_summonable: true },
      component_groups: {
        // Not anyone's yet (summoned by a command): an emerald makes them yours.
        [group('wild')]: {
          'minecraft:tameable': { probability: 1, tame_items: ['minecraft:emerald'], tame_event: { event: group('on_tame'), target: 'self' } },
        },
        [group('tame')]: {
          'minecraft:is_tamed': {},
          'minecraft:sittable': {},
          'minecraft:leashable': {},
          'minecraft:behavior.stay_while_sitting': { priority: 1 },
          'minecraft:behavior.follow_owner': { priority: 5, speed_multiplier: 1.1, start_distance: 10, stop_distance: 3, can_teleport: true },
        },
      },
      components: {
        'minecraft:type_family': { family: families },
        'minecraft:collision_box': { width: 0.6, height: 1.9 },
        'minecraft:health': { value: s.health, max: s.health },
        'minecraft:movement': { value: s.speed },
        'minecraft:jump.static': {},
        'minecraft:follow_range': { value: s.followRange, max: s.followRange },
        'minecraft:nameable': {},
        'minecraft:physics': {},
        'minecraft:pushable': { is_pushable: true, is_pushable_by_piston: true },
        'minecraft:persistent': {},
        'minecraft:conditional_bandwidth_optimization': {},
        'minecraft:damage_sensor': { triggers: damage },
        'minecraft:healable': { items: [{ item: 'minecraft:bread', heal_amount: 6 }, { item: 'minecraft:cooked_beef', heal_amount: 8 }] },
        'minecraft:loot': { table: `loot_tables/entities/${NS}_${s.id}.json` },
        ...movement(s),
        'minecraft:behavior.random_stroll': { priority: 8, speed_multiplier: 0.8 },
        'minecraft:behavior.look_at_player': { priority: 9, look_distance: 8, probability: 0.02 },
        'minecraft:behavior.random_look_around': { priority: 10 },
      },
      events: {
        'minecraft:entity_spawned': { add: { component_groups: [group('wild')] } },
        [group('on_tame')]: { remove: { component_groups: [group('wild')] }, add: { component_groups: [group('tame')] } },
      },
    },
  };
}

/** A defeated soldier drops a little of their gear. */
export const buildSoldierLoot = (s) => ({
  pools: [{ rolls: 1, entries: [{ type: 'item', name: s.chute ? `${NS}:parachute` : 'minecraft:iron_nugget', weight: 1, functions: [{ function: 'set_count', count: { min: 1, max: s.chute ? 1 : 3 } }] }] }],
});

/**
 * The training round: a small, fast projectile with a little drop. It does no damage of its
 * own; the script deals ROUND.damage to what it hits (never to players or soldiers).
 */
export function buildRoundEntity() {
  return {
    format_version: '1.21.90',
    'minecraft:entity': {
      description: { identifier: `${NS}:round`, is_spawnable: false, is_summonable: true },
      component_groups: { [group('expire')]: { 'minecraft:instant_despawn': {} } },
      components: {
        'minecraft:type_family': { family: ['round', NS, 'projectile'] },
        'minecraft:collision_box': { width: 0.2, height: 0.2 },
        'minecraft:projectile': {
          // impact_damage (of nothing) makes the round collide with entities at all.
          on_hit: { impact_damage: { damage: 0, knockback: false, destroy_on_hit: true }, remove_on_hit: {} },
          power: ROUND.speed,
          gravity: ROUND.gravity,
          inertia: 1,
          liquid_inertia: 0.6,
          uncertainty_base: ROUND.spread,
          uncertainty_multiplier: 0,
          anchor: 1,
          offset: [0, -0.1, 0],
          reflect_on_hurt: false,
          should_bounce: false,
        },
        'minecraft:physics': {},
        'minecraft:pushable': { is_pushable: false, is_pushable_by_piston: false },
        'minecraft:timer': { looping: false, time: 3, time_down_event: { event: group('expire') } },
        'minecraft:conditional_bandwidth_optimization': { default_values: { max_optimized_distance: 80, max_dropped_ticks: 3, use_motion_prediction_hints: true } },
      },
      events: { [group('expire')]: { add: { component_groups: [group('expire')] } } },
    },
  };
}

// ---------------------------------------------------------------- resource pack

const anim = (s, name) => `animation.${NS}.${s.id}.${name}`;

export function buildSoldierControllers(s) {
  const swim = s.swims ? [{ swimming: 'query.is_in_water' }] : [];
  const move = {
    initial_state: 'default',
    states: {
      default: { animations: ['idle'], transitions: [...swim, { running: 'query.ground_speed > 4' }, { walking: 'query.ground_speed > 0.4' }], blend_transition: 0.2 },
      walking: { animations: ['walk'], transitions: [...swim, { running: 'query.ground_speed > 4' }, { default: 'query.ground_speed <= 0.4' }], blend_transition: 0.2 },
      running: { animations: ['run'], transitions: [...swim, { walking: 'query.ground_speed <= 4' }], blend_transition: 0.2 },
      ...(s.swims ? { swimming: { animations: ['swim'], transitions: [{ default: '!query.is_in_water' }], blend_transition: 0.3 } } : {}),
    },
  };
  const attack = {
    initial_state: 'default',
    states: {
      default: { transitions: [{ attacking: 'variable.attack_time > 0' }] },
      attacking: { animations: ['attack'], transitions: [{ default: 'query.all_animations_finished' }] },
    },
  };
  return {
    format_version: '1.10.0',
    animation_controllers: {
      [`controller.animation.${NS}.${s.id}.move`]: move,
      [`controller.animation.${NS}.${s.id}.attack`]: attack,
    },
  };
}

/** Turns the head towards what the soldier looks at (Bedrock only; GeckoLib turns the head itself). */
export const LOOK_ANIMATION = {
  format_version: '1.8.0',
  animations: {
    [`animation.${NS}.soldier_look`]: { loop: true, bones: { head: { rotation: ['query.target_x_rotation', 'query.target_y_rotation', 0] } } },
  },
};

export function buildSoldierClient(s, egg) {
  const animations = { look: `animation.${NS}.soldier_look` };
  for (const name of Object.keys(s.anims)) animations[name] = anim(s, name);
  animations.move_controller = `controller.animation.${NS}.${s.id}.move`;
  animations.attack_controller = `controller.animation.${NS}.${s.id}.attack`;
  return {
    format_version: '1.10.0',
    'minecraft:client_entity': {
      description: {
        identifier: `${NS}:${s.id}`,
        materials: { default: 'entity_alphatest' },
        textures: { default: `textures/entity/${NS}/${s.id}` },
        geometry: { default: `geometry.${NS}.${s.id}` },
        animations,
        scripts: { animate: ['move_controller', 'attack_controller', 'look'] },
        render_controllers: [`controller.render.${NS}.soldier`],
        spawn_egg: { base_color: egg[0], overlay_color: egg[1] },
        enable_attachables: false,
      },
    },
  };
}

export const SOLDIER_RENDER_CONTROLLER = {
  format_version: '1.8.0',
  render_controllers: {
    [`controller.render.${NS}.soldier`]: { geometry: 'Geometry.default', materials: [{ '*': 'Material.default' }], textures: ['Texture.default'] },
  },
};

/** Sound events mapped onto vanilla sounds. */
export const soldierSounds = (s) => ({
  volume: 1.0, pitch: s.sounds.pitch,
  events: { hurt: s.sounds.hurt, death: s.sounds.death, step: s.sounds.step },
});
