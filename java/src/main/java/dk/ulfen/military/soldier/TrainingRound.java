package dk.ulfen.military.soldier;

import net.minecraft.core.particles.DustParticleOptions;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.network.syncher.SynchedEntityData;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.ThrowableProjectile;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.HitResult;
import net.minecraft.world.phys.Vec3;

/**
 * A soldier's training round: small and fast with a little drop, drawn as a short yellow tracer.
 * It hurts hostile mobs only (less than a skeleton's arrow), and passes by players, animals and
 * other soldiers. The Bedrock add-on does the same (scripts/squad.js).
 */
public class TrainingRound extends ThrowableProjectile {
	private static final int LIFETIME = 60;
	private static final int TRACER = 0xFFE070;
	private float damage = 3;
	private double gravity = 0.01;

	public TrainingRound(EntityType<? extends TrainingRound> type, Level level) {
		super(type, level);
	}

	public void setup(float damage, double gravity) {
		this.damage = damage;
		this.gravity = gravity;
	}

	@Override
	protected void defineSynchedData(SynchedEntityData.Builder builder) {}

	@Override
	protected double getDefaultGravity() {
		return this.gravity;
	}

	/** What a round may hit at all: not players, not soldiers. */
	@Override
	protected boolean canHitEntity(Entity target) {
		if (target instanceof Player || target instanceof Soldier) return false;
		return super.canHitEntity(target);
	}

	@Override
	public void tick() {
		Vec3 before = position();
		super.tick();
		if (this.isRemoved()) return;
		if (this.level() instanceof ServerLevel) {
			if (this.tickCount > LIFETIME) discard();
		} else {
			Vec3 d = position().subtract(before);
			int n = Math.max(2, (int) (d.length() * 2));
			for (int k = 0; k < n; k++) {
				Vec3 p = before.add(d.scale((double) k / n));
				this.level().addParticle(new DustParticleOptions(TRACER, 0.6F), p.x, p.y, p.z, 0, 0, 0);
			}
		}
	}

	@Override
	protected void onHitEntity(EntityHitResult hit) {
		super.onHitEntity(hit);
		if (this.level() instanceof ServerLevel level && hit.getEntity() instanceof Enemy) {
			hit.getEntity().hurtServer(level, damageSources().thrown(this, getOwner()), this.damage);
		}
	}

	@Override
	protected void onHit(HitResult result) {
		super.onHit(result);
		if (this.level() instanceof ServerLevel level && !this.isRemoved()) {
			level.sendParticles(ParticleTypes.SMOKE, getX(), getY(), getZ(), 2, 0.05, 0.05, 0.05, 0.01);
			discard();
		}
	}
}
