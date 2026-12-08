package dk.ulfen.military.client;

import com.geckolib.model.DefaultedEntityGeoModel;
import com.geckolib.renderer.GeoEntityRenderer;
import dk.ulfen.military.ModRegistry;
import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.minecraft.client.renderer.entity.EntityRenderers;
import net.minecraft.client.renderer.entity.NoopRenderer;
import net.minecraft.client.renderer.entity.ThrownItemRenderer;

public class MilitaryClient implements ClientModInitializer {
	@Override
	public void onInitializeClient() {
		MilitaryMolang.register();
		for (var spec : ModRegistry.SPECS) EntityRenderers.register(ModRegistry.type(spec.id), ctx -> new VehicleRenderer<>(ctx, spec));
		EntityRenderers.register(ModRegistry.PARACHUTE, ctx -> new GeoEntityRenderer<>(ctx, new DefaultedEntityGeoModel<>(ModRegistry.id("parachute"))));
		EntityRenderers.register(ModRegistry.SHELL, ThrownItemRenderer::new);
		EntityRenderers.register(ModRegistry.DRONE_VIEW, NoopRenderer::new);
		for (var s : ModRegistry.SOLDIERS) EntityRenderers.register(ModRegistry.soldierType(s.id()), ctx -> new SoldierRenderer(ctx, s.id()));
		EntityRenderers.register(ModRegistry.ROUND, NoopRenderer::new);
		VehicleKeys.register();
		VehicleHud.register();
		ClientTickEvents.END_CLIENT_TICK.register(DroneCamera::tick);
	}
}
