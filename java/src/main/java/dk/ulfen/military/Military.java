package dk.ulfen.military;

import dk.ulfen.military.vehicle.ManualItem;
import dk.ulfen.military.vehicle.Parachutes;
import dk.ulfen.military.net.ControlPayload;
import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerTickEvents;
import net.fabricmc.fabric.api.networking.v1.ServerPlayConnectionEvents;

public class Military implements ModInitializer {
	public static final String MOD_ID = "military";

	@Override
	public void onInitialize() {
		ModRegistry.register();
		ControlPayload.register();
		// Everyone gets a Field Manual the first time they join.
		ServerPlayConnectionEvents.JOIN.register((handler, sender, server) -> ManualItem.giveOnce(handler.getPlayer()));
		// Falling players with a parachute get it opened.
		ServerTickEvents.END_SERVER_TICK.register(server -> server.getPlayerList().getPlayers().forEach(Parachutes::tick));
	}
}
