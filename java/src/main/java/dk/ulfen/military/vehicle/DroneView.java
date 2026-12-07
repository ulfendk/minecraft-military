package dk.ulfen.military.vehicle;

import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;

/**
 * An invisible, client-side stand-in at the drone's camera that the game renders from while you
 * fly the drone from its station (the same trick as the security cameras in Security Gear).
 */
public class DroneView extends Entity {
	public DroneView(EntityType<? extends DroneView> type, Level level) {
		super(type, level);
		this.noPhysics = true;
		this.setNoGravity(true);
		this.setInvisible(true);
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {}

	@Override
	public boolean hurtServer(ServerLevel level, DamageSource source, float damage) {
		return false;
	}

	/** Set by the client: the look of the player flying the drone (yaw, pitch at a partial tick). */
	public static java.util.function.@org.jspecify.annotations.Nullable Function<Float, float[]> look;

	@Override
	public float getViewYRot(float partial) {
		return look != null ? look.apply(partial)[0] : super.getViewYRot(partial);
	}

	@Override
	public float getViewXRot(float partial) {
		return look != null ? look.apply(partial)[1] : super.getViewXRot(partial);
	}

	@Override
	public boolean isPickable() {
		return false;
	}

	@Override
	protected void readAdditionalSaveData(ValueInput input) {}

	@Override
	protected void addAdditionalSaveData(ValueOutput output) {}
}
