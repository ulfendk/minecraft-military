package dk.ulfen.military.client;

import dk.ulfen.military.ModRegistry;
import dk.ulfen.military.vehicle.DroneView;
import dk.ulfen.military.vehicle.VehicleEntity;
import net.minecraft.client.Minecraft;
import net.minecraft.network.chat.Component;
import net.minecraft.util.Mth;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * Seeing through the recon drone's camera: while you sit at its ground station the game renders
 * from an invisible stand-in at the drone's lens, turned the way you look (your body stays at
 * the station). Sneak gets you up and your view back. The same trick as the security cameras in
 * Security Gear.
 */
public final class DroneCamera {
	private static @Nullable DroneView view;

	private DroneCamera() {}

	public static boolean active() {
		return view != null;
	}

	/** The drone the local player is flying from its station, if any. */
	public static @Nullable VehicleEntity flying(Minecraft mc) {
		if (mc.player != null && mc.player.getVehicle() instanceof VehicleEntity st && st.spec.controls != null) return st.drone();
		return null;
	}

	public static void tick(Minecraft mc) {
		VehicleEntity drone = flying(mc);
		if (drone == null || mc.level == null) {
			if (view != null) stop(mc);
			if (mc.player != null && mc.player.getVehicle() instanceof VehicleEntity st && st.spec.controls != null && mc.player.tickCount % 20 == 0) {
				mc.player.sendOverlayMessage(Component.translatable("military.drone.lost"));
			}
			return;
		}
		if (view == null) {
			view = new DroneView(ModRegistry.DRONE_VIEW, mc.level);
			// The view turns with the player's own look, smoothly every frame.
			DroneView.look = partial -> new float[] {mc.player.getViewYRot(partial), mc.player.getViewXRot(partial)};
			follow(mc, drone, true);
			mc.setCameraEntity(view);
		} else {
			follow(mc, drone, false);
		}
	}

	/** Every tick: the stand-in moves to the lens (the renderer interpolates between ticks). */
	private static void follow(Minecraft mc, VehicleEntity drone, boolean snap) {
		double[] lens = drone.spec.lens != null ? drone.spec.lens : new double[] {0, 0, 0};
		Vec3 at = drone.position().add(new Vec3(lens[0], lens[1], lens[2]).yRot(-drone.getYRot() * Mth.DEG_TO_RAD));
		float yaw = mc.player.getYRot(), pitch = mc.player.getXRot();
		if (snap) view.snapTo(at.x, at.y - view.getEyeHeight(), at.z, yaw, pitch);
		else {
			view.setOldPosAndRot();
			view.setPos(at.x, at.y - view.getEyeHeight(), at.z);
			view.setYRot(yaw);
			view.setXRot(pitch);
		}
		view.setYHeadRot(yaw);
	}

	private static void stop(Minecraft mc) {
		view = null;
		DroneView.look = null;
		if (mc.player != null) mc.setCameraEntity(mc.player);
	}
}
