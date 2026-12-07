package dk.ulfen.military.client;

import dk.ulfen.military.ModRegistry;
import dk.ulfen.military.vehicle.VehicleEntity;
import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.Font;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;

/** A small panel in the corner with the instruments of the vehicle you drive, and its controls. */
public final class VehicleHud {
	public static boolean visible = true;

	private VehicleHud() {}

	public static void register() {
		HudElementRegistry.attachElementAfter(VanillaHudElements.HOTBAR, ModRegistry.id("instruments"), (g, delta) -> draw(g));
		// Vehicles are not animals: no hearts for them above the hotbar.
		HudElementRegistry.replaceElement(VanillaHudElements.MOUNT_HEALTH, vanilla -> (g, delta) -> {
			if (!(Minecraft.getInstance().player != null && Minecraft.getInstance().player.getVehicle() instanceof VehicleEntity)) vanilla.extractRenderState(g, delta);
		});
	}

	private static int shells(Minecraft mc) {
		int n = 0;
		var inv = mc.player.getInventory();
		for (int i = 0; i < inv.getContainerSize(); i++) {
			ItemStack st = inv.getItem(i);
			if (st.is(ModRegistry.SHELL_ITEM)) n += st.getCount();
		}
		return n;
	}

	private static void draw(GuiGraphicsExtractor g) {
		Minecraft mc = Minecraft.getInstance();
		VehicleEntity a = VehicleKeys.piloting(mc);
		if (a == null || mc.gui.hud.isHidden()) return;
		VehicleEntity station = null;
		if (a.spec.controls != null) {
			station = a;
			a = a.drone();
			if (a == null) return;
		}
		Font font = mc.font;
		int x = 6, y = 6, line = 11;
		double dx = a.getX() - a.xo, dy = a.getY() - a.yo, dz = a.getZ() - a.zo;
		String kmh = String.valueOf(Math.round(Math.sqrt(dx * dx + dz * dz) * 72));
		String alt = String.valueOf(Math.round(a.getY()));
		String climb = String.format("%.1f", dy * 20);
		Component main;
		if (station != null) {
			double dist = Math.sqrt(Math.pow(a.getX() - station.getX(), 2) + Math.pow(a.getZ() - station.getZ(), 2));
			main = Component.translatable("military.hud.drone", alt, String.valueOf(Math.round(dist)), Math.max(0, Math.round(100 - dist / a.spec.range * 100)) + "%");
			if (dist > a.spec.range - 2) main = main.copy().append(" ").append(Component.translatable("military.drone.range"));
		} else if (a.spec.isHeli()) {
			main = Component.translatable("military.hud.heli", kmh, alt, climb, Math.round(a.rotor() * 100) + "%");
		} else if (a.spec.isGround()) {
			main = Component.translatable("military.hud.ground", kmh);
		} else if (a.spec.isFixed()) {
			main = Component.empty();
		} else {
			main = Component.translatable("military.hud", kmh, alt, climb, Math.round(a.throttle() * 100) + "%");
		}
		if (a.spec.gun != null) {
			Component gun = Component.translatable("military.hud.gun", String.valueOf(shells(mc)), Component.translatable(a.loaded() ? "military.hud.loaded" : "military.hud.loading"));
			main = main.getString().isEmpty() ? gun : main.copy().append(" · ").append(gun);
		}
		boolean stalled = "wing".equals(a.spec.flight.kind) && a.spec.flight.stallSink >= 0.3 && !a.onGround()
			&& Math.sqrt(dx * dx + dz * dz) < a.spec.flight.stall * 0.9 && dy < -0.1;
		Component name = Component.translatable("entity.military." + a.spec.id);
		Component controls = Component.translatable("military.controls.java." + (station != null ? station.spec.id : a.spec.id));
		int width = Math.max(font.width(main), font.width(name)) + (stalled ? 40 : 0);
		var lines = visible ? font.split(controls, 260) : java.util.List.<net.minecraft.util.FormattedCharSequence>of();
		for (var l : lines) width = Math.max(width, font.width(l));
		g.fill(x - 3, y - 3, x + width + 4, y + (2 + lines.size()) * line + 1, 0x88000000);
		g.text(font, name, x, y, 0xFFB8D07A, true);
		if (stalled) g.text(font, Component.translatable("military.hud.stall"), x + font.width(name) + 8, y, 0xFFFF5555, true);
		y += line;
		g.text(font, main, x, y, 0xFFFFFFFF, true);
		y += line;
		for (var l : lines) {
			g.text(font, l, x, y, 0xFFCCCCCC, true);
			y += line;
		}
	}
}
