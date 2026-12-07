package dk.ulfen.military.vehicle;

import dk.ulfen.military.ModRegistry;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.projectile.throwableitemprojectile.ThrowableItemProjectile;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * A shell from a tank, a cannon or the fighter jet. It hits what it meets with the gun's damage
 * (about an arrow's), then gives a small puff that pushes things near it away and hurts them a
 * little. It never breaks blocks and never starts fires. The Bedrock add-on does the same
 * (scripts/weapons.js).
 */
public class ShellEntity extends ThrowableItemProjectile {
	/** Shared with the Bedrock projectile (src/lib/flight.mjs SHELL). */
	public static final double GRAVITY = 0.03;

	private float damage = 4, splash = 2;
	private int vehicle = -1;
	private @Nullable Entity hitDirect;

	public ShellEntity(EntityType<? extends ShellEntity> type, Level level) {
		super(type, level);
	}

	public ShellEntity(Level level, double x, double y, double z, float damage, float splash, int vehicle) {
		super(ModRegistry.SHELL, x, y, z, level, new net.minecraft.world.item.ItemStack(ModRegistry.SHELL_ITEM));
		this.damage = damage;
		this.splash = splash;
		this.vehicle = vehicle;
	}

	@Override
	protected Item getDefaultItem() {
		return ModRegistry.SHELL_ITEM;
	}

	@Override
	protected double getDefaultGravity() {
		return GRAVITY;
	}

	@Override
	protected boolean canHitEntity(Entity target) {
		// Not the gun it came out of, nor anyone riding it.
		if (target.getId() == vehicle || (target.getVehicle() != null && target.getVehicle().getId() == vehicle)) return false;
		return super.canHitEntity(target);
	}

	@Override
	protected void onHitEntity(EntityHitResult hit) {
		super.onHitEntity(hit);
		if (!(this.level() instanceof ServerLevel level)) return;
		hitDirect = hit.getEntity();
		hitDirect.hurtServer(level, this.damageSources().thrown(this, this.getOwner()), damage);
	}

	@Override
	protected void onHit(HitResult hit) {
		super.onHit(hit);
		if (!(this.level() instanceof ServerLevel level)) return;
		Vec3 at = hit.getLocation();
		level.playSound(null, at.x, at.y, at.z, SoundEvents.GENERIC_EXPLODE.value(), SoundSource.NEUTRAL, 0.8F, 1.5F);
		level.sendParticles(ParticleTypes.EXPLOSION, at.x, at.y, at.z, 1, 0, 0, 0, 0);
		level.sendParticles(ParticleTypes.LARGE_SMOKE, at.x, at.y, at.z, 6, 0.3, 0.3, 0.3, 0.02);
		Entity owner = this.getOwner();
		for (LivingEntity t : level.getEntitiesOfClass(LivingEntity.class, new net.minecraft.world.phys.AABB(at, at).inflate(splash))) {
			if (t == hitDirect || t == owner || t instanceof VehicleEntity || t instanceof ParachuteEntity) continue;
			if (t.getVehicle() != null && t.getVehicle().getId() == vehicle) continue;
			double d = t.position().distanceTo(at);
			double k = Math.max(0, 1 - d / splash);
			if (k <= 0) continue;
			t.hurtServer(level, this.damageSources().explosion(this, owner), (float) Math.max(1, Math.round(2 * k)));
			Vec3 away = new Vec3(t.getX() - at.x, 0, t.getZ() - at.z);
			if (away.lengthSqr() > 1e-4) away = away.normalize();
			t.push(away.x * 0.6 * k, 0.25 * k, away.z * 0.6 * k);
			t.needsSync = true;
		}
		this.discard();
	}
}
