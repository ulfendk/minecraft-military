package dk.ulfen.military.client;

import com.geckolib.model.DefaultedEntityGeoModel;
import com.geckolib.renderer.GeoEntityRenderer;

import dk.ulfen.military.ModRegistry;
import dk.ulfen.military.soldier.Soldier;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;

/**
 * Draws a soldier from its GeckoLib files (geckolib/models/entity/<id>.geo.json and the same
 * animations and texture as the Bedrock add-on).
 */
public class SoldierRenderer extends GeoEntityRenderer<Soldier, LivingEntityRenderState> {
	public SoldierRenderer(EntityRendererProvider.Context context, String id) {
		super(context, new DefaultedEntityGeoModel<>(ModRegistry.id(id)));
		this.shadowRadius = 0.4F;
	}
}
