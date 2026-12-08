// The Field Manual: pages on parachutes, shells, camouflage and defences, and one per vehicle
// with what it is and how to drive it.
import { ItemStack, system, world } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { VEHICLES } from './data.js';
import { NS } from './util.js';

const GIVEN = `${NS}:manual_given`;
const nameOf = (a) => ({ translate: `entity.${NS}:${a.id}.name` });
const TOPICS = [
  ['parachute', `textures/items/${NS}/parachute`],
  ['shells', `textures/items/${NS}/shell`],
  ['gear', `textures/items/${NS}/woodland_helmet`],
  ['defences', `textures/blocks/${NS}/barbed_wire`],
  ['squad', `textures/ui/${NS}/soldier`],
];
const PAGES = VEHICLES.filter((a) => a.item === a.id);

function openIndex(player) {
  const form = new ActionFormData().title({ translate: `${NS}.manual.title` }).body({ translate: `${NS}.manual.intro` });
  for (const [t, icon] of TOPICS) form.button({ translate: `${NS}.manual.${t}` }, icon);
  for (const a of PAGES) form.button(nameOf(a), `textures/ui/${NS}/${a.id}`);
  form.show(player).then((res) => {
    if (res.canceled || res.selection === undefined) return;
    if (res.selection < TOPICS.length) {
      const t = TOPICS[res.selection][0];
      return back(player, { translate: `${NS}.manual.${t}` }, [{ translate: `${NS}.manual.${t}_text` }]);
    }
    openEntry(player, PAGES[res.selection - TOPICS.length]);
  });
}

function back(player, title, body) {
  new ActionFormData().title(title).body({ rawtext: body }).button({ translate: `${NS}.manual.back` }).show(player).then((res) => {
    if (!res.canceled) openIndex(player);
  });
}

function openEntry(player, a) {
  const f = a.flight;
  const top = f.kind === 'heli' || f.kind === 'ground' || f.thrust > 0 ? f.maxSpeed : null;
  const body = [{ translate: `${NS}.info.${a.id}` }, { text: '\n\n§2' }, { translate: `${NS}.controls.${a.id}` }, { text: '§r' }];
  if (a.seats.length) body.push({ text: '\n\n' }, { translate: `${NS}.manual.seats`, with: [String(a.seats.length)] });
  if (top) body.push({ text: '\n' }, { translate: `${NS}.manual.speed`, with: [String(Math.round(top * 72))] });
  back(player, nameOf(a), body);
}

export function setupManual() {
  world.afterEvents.itemUse.subscribe(({ itemStack, source }) => {
    if (itemStack?.typeId !== `${NS}:field_manual`) return;
    source.playSound('item.book.page_turn');
    system.run(() => openIndex(source));
  });
  // Everyone gets a manual the first time they join a world with the add-on.
  world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn || player.getDynamicProperty(GIVEN)) return;
    player.setDynamicProperty(GIVEN, true);
    system.runTimeout(() => {
      try {
        player.getComponent('minecraft:inventory')?.container?.addItem(new ItemStack(`${NS}:field_manual`, 1));
        player.sendMessage({ translate: `${NS}.manual.welcome` });
      } catch {
        // Player left before the timeout.
      }
    }, 60);
  });
}
