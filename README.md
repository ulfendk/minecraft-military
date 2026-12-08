# Military

A Minecraft **Bedrock Edition** add-on and **Java Edition** (Fabric) mod with a military theme: a fighter jet, a Chinook, a recon drone you fly through its camera, a tank, a jeep, a field cannon and an anti-aircraft gun, your own squad of soldiers, paratroopers and frogmen, camouflage uniforms and helmets, parachutes, and defences – barbed wire, sandbags, concrete barriers, tank traps, camouflage nets and a searchlight.

**No more violent than Minecraft itself.** Shells hit about as hard as an arrow from a fully drawn bow, with a small puff that pushes things away. They never break blocks or start fires, and there is no blood and there are no enemy soldiers. Your own soldiers only shoot at hostile mobs, with training rounds softer than a skeleton's arrow, and never at players or animals.

**Download and info: https://ulfendk.github.io/minecraft-military/** (på dansk: https://ulfendk.github.io/minecraft-military/da/) · part of [all our mods](https://ulfendk.github.io/minecraft-index/)

![All vehicles](https://ulfendk.github.io/minecraft-military/img/vehicles/tank.png)

## Features
- **Fighter jet**: needs a runway, climbs steeply, turns hard; its nose gun fires shells straight ahead.
- **Chinook**: a tandem-rotor transport helicopter for ten. Hover high up and let everyone jump with their parachutes.
- **Recon drone**: placing it also sets up its ground station. Sit down at the station and you fly the drone while seeing through its camera, up to 64 blocks away. Sneak to get up and your view comes back. Break the station to pack both away.
- **Tank**: tracks that turn on the spot, a turret that follows your look, a gun that fires every three seconds. It flattens barbed wire, but tank traps and concrete barriers stop it.
- **Jeep**, **field cannon** (turns 60° either way, lobs shells high) and **anti-aircraft gun** (all the way round, almost straight up, fires quickly).
- **Your squad**: a **soldier**, a **paratrooper** and a **frogman**, each crafted from a little gear and an emerald. Use one on the ground and they join you: they follow you, guard you against hostile mobs with training rounds and sit down (or follow again) when you use them with an empty hand. Feed them bread to heal them. Paratroopers drop in from the sky under a parachute and never take fall damage; frogmen breathe underwater and swim fast.
- **Shells**: four from two iron nuggets and gunpowder, carried in your inventory (none needed in creative).
- **Camouflage**: helmets, jackets, trousers and boots in woodland, desert and snow, and a pilot helmet with a tinted visor.
- **Parachutes**: carry one and it opens by itself when you fall or bail out (or straight away when you jump). Steer it with the movement keys.
- **Defences**: barbed wire slows and scratches like a sweet berry bush; sandbags, concrete barriers, tank traps, camouflage nets you can walk through, and a searchlight.
- A Field Manual for every player. English and Danish.

## Controls
Right-click a vehicle to get in; the first seat drives, aims and fires. Sneak to get out (in the air: bail out).

| | Bedrock | Java Edition |
| --- | --- | --- |
| Fighter jet | W/S throttle, look to climb, dive and turn, Jump or use a shell: fire | same, Space or right-click with a shell: fire |
| Chinook, recon drone | W flies where you look, S back, A/D sideways, Jump climbs | same, V descends |
| Tank | W/S drive, A/D turn, look to aim, Jump or use a shell: fire | same, Space or right-click with a shell: fire |
| Jeep | W/S drive, A/D steer | same |
| Field cannon, anti-aircraft gun | look to aim, Jump or use a shell: fire | same, Space or right-click with a shell: fire |

On Java, H shows or hides the vehicle panel. Soldiers: use one with an empty hand to make them stay or follow, and with bread to heal them.

## Install
1. Download `Military.mcaddon` from the [latest release](https://github.com/ulfendk/minecraft-military/releases/latest).
2. Open it on Windows, Android or iOS. Minecraft imports both packs.
3. In your world settings, turn on **Military** under *Behavior Packs*.

Requires Minecraft Bedrock 1.21.90 or newer.

### Java Edition
1. Install [Fabric Loader](https://fabricmc.net/use/installer/) for Minecraft 26.3.
2. Download `military-fabric-<version>.jar` from the [latest release](https://github.com/ulfendk/minecraft-military/releases/latest), plus [Fabric API](https://modrinth.com/mod/fabric-api) and [GeckoLib](https://modrinth.com/mod/geckolib).
3. Put all three in your `mods` folder.

## Development
Everything is generated from code: models, textures and animations come from the specs in `src/vehicles/`, the blocks from `src/blocks.mjs`, the helmets and uniforms from `src/armor.mjs`.

```sh
npm ci
npm run build      # writes build/behavior_pack, build/resource_pack and java/src/generated/resources
npm run validate   # static checks of the packs and the Java resources
npm test           # unit tests (motion model, specs)
npm run preview    # renders every vehicle to build/preview/*.png
npm run package    # dist/*.mcaddon and *.mcpack
npm run site       # the website, in build/site/
npm run test:server  # loads the packs in a Bedrock Dedicated Server and runs the selftest (needs Docker)

cd java                       # Java edition (needs JDK 25; run `npm run build` first)
./gradlew build runGameTest   # the Fabric mod jar in java/build/libs, and the server game tests
./gradlew runClient           # play it
```

The motion model is one deterministic step per tick, written once in JavaScript (`src/lib/flight.mjs`, which the Bedrock scripts run as `scripts/flight.js`) and line for line in Java (`dk.ulfen.military.vehicle.Flight`). It covers aircraft, ground vehicles and fixed guns, turrets and reloading. The build writes `flight_fixtures.json`, scripted runs through the JavaScript model, and a game test checks that the Java model gives the same numbers.

| Path | What it is |
| --- | --- |
| `src/vehicles/*.mjs` | One file per vehicle: model, materials, seats, motion parameters, gun, visuals, recipe, icon |
| `src/lib/flight.mjs` | The motion model |
| `src/lib/` | Generators: model + UV packing, parts, textures, camouflage, animations, entity JSON |
| `src/armor.mjs`, `src/blocks.mjs`, `src/gear.mjs` | Helmets and uniforms, defence blocks, the parachute |
| `src/soldiers.mjs`, `src/lib/humanoid.mjs`, `src/lib/biped.mjs`, `src/lib/soldier.mjs` | The squad: models, animations, Bedrock entities (the scripts in `scripts/squad.js` fire their rounds) |
| `src/packs/` | Hand-written pack files, including the Script API code in `behavior_pack/scripts/` |
| `src/lang.mjs`, `src/i18n.mjs` | In-game texts and website texts, English and Danish |
| `tools/` | Build, validation, preview renderer, packaging, website, server test, Java resources |
| `java/` | The Fabric mod (Java edition) |

### Releases
Bump `version` in `package.json`, add a section to `CHANGELOG.md`, then push a tag such as `v0.2.0`. The release workflow builds and tests both editions, publishes a GitHub Release with the files, and updates the website.

## Support

If you enjoy our mods, you can support us on [GitHub Sponsors](https://github.com/sponsors/ulfendk) or [Buy Me a Coffee](https://buymeacoffee.com/ulfendk).
