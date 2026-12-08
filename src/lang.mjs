// In-game texts (.lang files on Bedrock; tools/java.mjs converts them for Java).
import { NS } from './lib/constants.mjs';
import { STRINGS } from './i18n.mjs';

export const LOCALES = ['en_US', 'da_DK'];

/** How to drive each kind of vehicle (the tutorial line and the manual): [Bedrock, Java] x [en, da]. */
export const CONTROLS = {
  jet: [
    ['W/S: throttle · look up or down to climb or dive · turn by looking (or A/D) · Jump or use a shell: fire · Sneak: get out (in the air: bail out)',
      'W/S: gas · kig op eller ned for at stige eller dykke · drej ved at kigge (eller A/D) · Hop eller brug en granat: skyd · Snig: stig ud (i luften: spring ud)'],
    ['W/S: throttle · look up or down to climb or dive · turn by looking (or A/D) · Space or right-click with a shell: fire · Shift: get out (in the air: bail out)',
      'W/S: gas · kig op eller ned for at stige eller dykke · drej ved at kigge (eller A/D) · Mellemrum eller højreklik med en granat: skyd · Shift: stig ud (i luften: spring ud)'],
  ],
  heli: [
    ['Wait for the rotors · W: fly where you look (look down to descend) · S: back · A/D: sideways · Jump: climb · Sneak: get out',
      'Vent på rotorerne · W: flyv derhen du kigger (kig ned for at gå ned) · S: baglæns · A/D: sidelæns · Hop: stig · Snig: stig ud'],
    ['Wait for the rotors · W: fly where you look · S: back · A/D: sideways · Space: climb · V: descend · Shift: get out',
      'Vent på rotorerne · W: flyv derhen du kigger · S: baglæns · A/D: sidelæns · Mellemrum: stig · V: gå ned · Shift: stig ud'],
  ],
  drone: [
    ['You see through the drone camera · W: fly where you look (look down to descend) · S: back · A/D: sideways · Jump: climb · Sneak: stop flying',
      'Du ser gennem dronens kamera · W: flyv derhen du kigger (kig ned for at gå ned) · S: baglæns · A/D: sidelæns · Hop: stig · Snig: stop'],
    ['You see through the drone camera · W: fly where you look · S: back · A/D: sideways · Space: climb · V: descend · Shift: stop flying',
      'Du ser gennem dronens kamera · W: flyv derhen du kigger · S: baglæns · A/D: sidelæns · Mellemrum: stig · V: gå ned · Shift: stop'],
  ],
  tank: [
    ['W/S: drive · A/D: turn (also on the spot) · look to aim the turret · Jump or use a shell: fire · Sneak: get out',
      'W/S: kør · A/D: drej (også på stedet) · kig for at sigte med tårnet · Hop eller brug en granat: skyd · Snig: stig ud'],
    ['W/S: drive · A/D: turn (also on the spot) · look to aim the turret · Space or right-click with a shell: fire · Shift: get out',
      'W/S: kør · A/D: drej (også på stedet) · kig for at sigte med tårnet · Mellemrum eller højreklik med en granat: skyd · Shift: stig ud'],
  ],
  car: [
    ['W/S: drive and reverse · A/D: steer · Sneak: get out', 'W/S: kør og bak · A/D: styr · Snig: stig ud'],
    ['W/S: drive and reverse · A/D: steer · Shift: get out', 'W/S: kør og bak · A/D: styr · Shift: stig ud'],
  ],
  gun: [
    ['Look to aim · Jump or use a shell: fire · Sneak: get up', 'Kig for at sigte · Hop eller brug en granat: skyd · Snig: rejs dig'],
    ['Look to aim · Space or right-click with a shell: fire · Shift: get up', 'Kig for at sigte · Mellemrum eller højreklik med en granat: skyd · Shift: rejs dig'],
  ],
};

/** Which controls a vehicle uses. */
export const controlsOf = (a) => {
  const f = a.flight;
  if (a.remote || a.controls) return 'drone';
  if (f.kind === 'heli') return 'heli';
  if (f.kind === 'ground') return f.reloadTicks > 0 ? 'tank' : 'car';
  if (f.kind === 'fixed') return 'gun';
  return 'jet';
};

/** Messages and HUD texts: key -> [English, Danish]. %s / %1$s are filled in at runtime. */
const UI = {
  [`action.interact.${NS}.board`]: ['Get in', 'Stig ind'],
  [`action.interact.${NS}.control`]: ['Fly the drone', 'Flyv dronen'],
  [`${NS}.hud`]: ['%1$s km/h · altitude %2$s · climb %3$s m/s · throttle %4$s', '%1$s km/t · højde %2$s · stig %3$s m/s · gas %4$s'],
  [`${NS}.hud.heli`]: ['rotor %4$s · %1$s km/h · altitude %2$s · climb %3$s m/s', 'rotor %4$s · %1$s km/t · højde %2$s · stig %3$s m/s'],
  [`${NS}.hud.ground`]: ['%1$s km/h', '%1$s km/t'],
  [`${NS}.hud.drone`]: ['DRONE · altitude %1$s · %2$s m from the station · signal %3$s', 'DRONE · højde %1$s · %2$s m fra stationen · signal %3$s'],
  [`${NS}.hud.gun`]: ['shells %1$s · %2$s', 'granater %1$s · %2$s'],
  [`${NS}.hud.loaded`]: ['§aloaded§r', '§aladt§r'],
  [`${NS}.hud.loading`]: ['§eloading§r', '§elader§r'],
  [`${NS}.hud.stall`]: ['§cSTALL§r', '§cSTALL§r'],
  [`${NS}.no_shells`]: ['No shells! Craft them from iron nuggets and gunpowder.', 'Ingen granater! Lav dem af jernklumper og krudt.'],
  [`${NS}.crash`]: ['Crash! The vehicle is damaged', 'Styrt! Køretøjet er beskadiget'],
  [`${NS}.no_room`]: ['Not enough room here', 'Ikke plads nok her'],
  [`${NS}.drone.lost`]: ['No signal: the drone is gone', 'Intet signal: dronen er væk'],
  [`${NS}.drone.range`]: ['§eWeak signal: the drone won\'t go further from its station§r', '§eSvagt signal: dronen kan ikke komme længere fra stationen§r'],
  [`${NS}.parachute.hint`]: ['Jump to open your parachute!', 'Hop for at åbne din faldskærm!'],
  [`${NS}.parachute.none`]: ['No parachute! Craft one from wool and string before you jump.', 'Ingen faldskærm! Lav en af uld og snor, før du springer.'],
  [`${NS}.parachute.packed`]: ['Parachute packed away again', 'Faldskærmen er pakket sammen igen'],
  [`${NS}.manual.title`]: ['Field Manual', 'Felthåndbog'],
  [`${NS}.manual.intro`]: [
    'Place a vehicle and right-click it to get in. Sneak to get out; in the air you bail out, so carry a parachute. Guns need shells in your inventory. Pick a page to read more.',
    'Stil et køretøj, og højreklik på det for at stige ind. Snig for at stige ud; i luften springer du ud, så hav en faldskærm med. Kanoner skal have granater i din inventar. Vælg en side for at læse mere.',
  ],
  [`${NS}.manual.parachute`]: ['Parachutes', 'Faldskærme'],
  [`${NS}.manual.parachute_text`]: [
    'Carry a parachute anywhere in your inventory. When you fall (or bail out of an aircraft) it opens by itself after a moment, or straight away when you jump. Steer it with the movement keys. Once you land it is packed away again.',
    'Hav en faldskærm et sted i din inventar. Når du falder (eller springer ud af et fly), åbner den af sig selv efter et øjeblik, eller med det samme når du hopper. Styr den med bevægelsestasterne. Når du lander, bliver den pakket sammen igen.',
  ],
  [`${NS}.manual.shells`]: ['Shells', 'Granater'],
  [`${NS}.manual.shells_text`]: [
    'The tank, the cannons and the fighter jet fire shells: craft four from two iron nuggets and gunpowder, and carry them in your inventory (in creative you need none). Fire with Jump, or hold a shell and use it while you sit at the gun. A shell hits about as hard as an arrow from a fully drawn bow and gives a small puff that pushes things away. It never breaks blocks or starts fires.',
    'Kampvognen, kanonerne og jagerflyet skyder med granater: lav fire af to jernklumper og krudt, og hav dem i din inventar (i kreativ behøver du ingen). Skyd med Hop, eller hold en granat og brug den, mens du sidder ved kanonen. En granat rammer omtrent lige så hårdt som en pil fra en fuldt spændt bue og giver et lille pust, der skubber ting væk. Den ødelægger aldrig blokke og starter ingen ild.',
  ],
  [`${NS}.manual.gear`]: ['Camouflage and helmets', 'Camouflage og hjelme'],
  [`${NS}.manual.gear_text`]: [
    'Helmets, jackets, trousers and boots come in woodland, desert and snow camouflage, made from iron or leather and a dye. They protect you like leather armour, the helmets a little more. The pilot helmet has a tinted visor.',
    'Hjelme, jakker, bukser og støvler findes i skov-, ørken- og snecamouflage og laves af jern eller læder og et farvestof. De beskytter som læderrustning, hjelmene lidt mere. Pilothjelmen har et tonet visir.',
  ],
  [`${NS}.manual.defences`]: ['Defences', 'Forsvar'],
  [`${NS}.manual.defences_text`]: [
    'Barbed wire slows down and scratches anyone who walks into it, like a sweet berry bush, but a tank flattens it. Tank traps and concrete barriers are too high for vehicles to climb. Sandbags make walls, camouflage nets hide what is behind them (you can walk through them), and the searchlight lights up the night.',
    'Pigtråd bremser og river alle, der går ind i den, som en sød bærbusk, men en kampvogn kører den flad. Kampvognsspærringer og betonbarrierer er for høje til, at køretøjer kan klatre over dem. Sandsække bliver til mure, camouflagenet skjuler det, der er bag dem (man kan gå igennem dem), og projektøren lyser natten op.',
  ],
  [`${NS}.manual.squad`]: ['Your squad', 'Din deling'],
  [`${NS}.manual.squad_text`]: [
    'Craft a soldier, paratrooper or frogman and use it on the ground: they join your squad. They follow you, guard you against hostile mobs with training rounds (softer than a skeleton\'s arrow) and never go after players or animals. Use them with an empty hand to make them sit or follow again, and feed them bread to heal them. Paratroopers drop in from the sky; frogmen swim and breathe underwater.',
    'Lav en soldat, faldskærmssoldat eller frømand, og brug den på jorden: Så slutter de sig til din deling. De følger efter dig, beskytter dig mod monstre med øvelsesskud (blødere end en skeletpil) og går aldrig efter spillere eller dyr. Brug dem med en tom hånd for at få dem til at sidde eller følge med igen, og giv dem brød for at hele dem. Faldskærmssoldater kommer dalende fra himlen; frømænd svømmer og trækker vejret under vand.',
  ],
  [`${NS}.squad.joined`]: ['%s joined your squad', '%s er med i din deling'],
  [`${NS}.squad.sit`]: ['%s: staying here', '%s: bliver her'],
  [`${NS}.squad.follow`]: ['%s: following you', '%s: følger med dig'],
  [`${NS}.manual.back`]: ['Back', 'Tilbage'],
  [`${NS}.manual.seats`]: ['Seats: %s', 'Pladser: %s'],
  [`${NS}.manual.speed`]: ['Top speed: %s km/h', 'Tophastighed: %s km/t'],
  [`${NS}.manual.welcome`]: [
    '§6You received a Field Manual!§r Use it to read about the vehicles, the guns and the gear.',
    '§6Du har fået en felthåndbog!§r Brug den til at læse om køretøjerne, kanonerne og udstyret.',
  ],
  [`key.category.${NS}.${NS}`]: ['Military', 'Militær'],
  [`key.${NS}.down`]: ['Descend (helicopter, drone)', 'Gå ned (helikopter, drone)'],
  [`key.${NS}.hud`]: ['Show/hide vehicle controls', 'Vis/skjul knapper til køretøjet'],
};

/** Lang entries for one locale as [key, value] pairs. */
export function langEntries(locale, { vehicles, soldiers, items, blocks, description, version }) {
  const i = Math.max(0, LOCALES.indexOf(locale));
  const da = locale === 'da_DK' ? STRINGS.da : null;
  const pick = (pair) => pair[i] ?? pair[0];
  const out = [];
  out.push(['pack.description', da
    ? `Militær: jagerfly, Chinook, rekognosceringsdrone, kampvogn, jeep, kanoner, soldater, faldskærmssoldater, frømænd, camouflage, hjelme, faldskærme, pigtråd og sandsække (v${version})`
    : `${description} (v${version})`]);
  for (const a of vehicles) {
    out.push([`entity.${NS}:${a.id}.name`, da?.names[a.id] ?? a.name]);
    out.push([`${NS}.info.${a.id}`, da?.info[a.id] ?? a.info]);
    const c = CONTROLS[controlsOf(a)];
    out.push([`${NS}.controls.${a.id}`, pick(c[0])]);
    out.push([`${NS}.controls.java.${a.id}`, pick(c[1])]);
  }
  for (const s of soldiers ?? []) {
    out.push([`entity.${NS}:${s.id}.name`, da?.names[s.id] ?? s.name]);
    out.push([`${NS}.info.${s.id}`, da?.info[s.id] ?? s.info]);
  }
  out.push([`entity.${NS}:round.name`, da ? 'Øvelsesskud' : 'Training round']);
  out.push([`entity.${NS}:parachute.name`, da ? 'Faldskærm' : 'Parachute']);
  out.push([`entity.${NS}:shell.name`, da ? 'Granat' : 'Shell']);
  for (const item of items) out.push([`item.${NS}:${item.id}.name`, da?.names[item.id] ?? item.name]);
  for (const b of blocks) out.push([`tile.${NS}:${b.id}.name`, da?.names[b.id] ?? b.name]);
  for (const [key, pair] of Object.entries(UI)) out.push([key, pick(pair)]);
  return out;
}
