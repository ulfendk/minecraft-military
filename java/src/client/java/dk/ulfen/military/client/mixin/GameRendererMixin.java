package dk.ulfen.military.client.mixin;

import dk.ulfen.military.client.DroneCamera;
import net.minecraft.client.renderer.GameRenderer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/** No hand in front of the lens while looking through the drone's camera. */
@Mixin(GameRenderer.class)
public class GameRendererMixin {
	@Inject(method = "renderItemInHand", at = @At("HEAD"), cancellable = true)
	private void military$hideHandInDroneView(CallbackInfo ci) {
		if (DroneCamera.active()) ci.cancel();
	}
}
