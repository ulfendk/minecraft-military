package dk.ulfen.military.client;

import com.mojang.blaze3d.platform.InputConstants;
import dk.ulfen.military.ModRegistry;
import dk.ulfen.military.vehicle.VehicleEntity;
import dk.ulfen.military.net.ControlPayload;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.keymapping.v1.KeyMappingHelper;
import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.KeyMapping;
import net.minecraft.client.Minecraft;
import org.jspecify.annotations.Nullable;

/**
 * The keys vanilla doesn't have: V makes the helicopter and the drone descend, H shows or hides
 * the vehicle panel. Everything else is W/A/S/D, jump and the mouse. Both can be rebound.
 */
public final class VehicleKeys {
	public static final KeyMapping.Category CATEGORY = KeyMapping.Category.register(ModRegistry.id("military"));
	public static KeyMapping DOWN;
	public static KeyMapping HUD;

	private static boolean lastDown;
	private static int quiet;

	private VehicleKeys() {}

	public static void register() {
		DOWN = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.military.down", InputConstants.KEY_V, CATEGORY));
		HUD = KeyMappingHelper.registerKeyMapping(new KeyMapping("key.military.hud", InputConstants.KEY_H, CATEGORY));
		ClientTickEvents.END_CLIENT_TICK.register(VehicleKeys::tick);
	}

	/** The aircraft the local player flies (seat 0), if any. */
	public static @Nullable VehicleEntity piloting(Minecraft mc) {
		if (mc.player != null && mc.player.getVehicle() instanceof VehicleEntity a && a.pilot() == mc.player) return a;
		return null;
	}

	private static void tick(Minecraft mc) {
		while (HUD.consumeClick()) VehicleHud.visible = !VehicleHud.visible;
		VehicleEntity a = piloting(mc);
		// At the drone's station, the descend key flies the drone.
		if (a != null && a.spec.controls != null) a = a.drone();
		if (a == null || !a.spec.isHeli()) {
			lastDown = false;
			return;
		}
		boolean down = DOWN.isDown();
		// Send while held (the server lets go when packets stop coming).
		if (down || down != lastDown || ++quiet > 20) {
			quiet = 0;
			lastDown = down;
			ClientPlayNetworking.send(new ControlPayload(a.getId(), down));
		}
	}
}
