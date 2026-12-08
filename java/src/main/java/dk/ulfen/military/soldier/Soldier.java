package dk.ulfen.military.soldier;

import com.geckolib.animatable.GeoEntity;
import com.geckolib.animatable.instance.AnimatableInstanceCache;
import com.geckolib.animatable.manager.AnimatableManager;
import com.geckolib.animation.AnimationController;
import com.geckolib.animation.RawAnimation;
import com.geckolib.animation.object.PlayState;
import com.geckolib.constant.DataTickets;
import com.geckolib.util.GeckoLibUtil;

import dk.ulfen.military.ModRegistry;
import dk.ulfen.military.vehicle.ParachuteEntity;
import dk.ulfen.military.vehicle.Parachutes;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvent;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.AgeableMob;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.TamableAnimal;
import net.minecraft.world.entity.ai.attributes.AttributeSupplier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.ai.goal.FloatGoal;
import net.minecraft.world.entity.ai.goal.FollowOwnerGoal;
import net.minecraft.world.entity.ai.goal.LookAtPlayerGoal;
import net.minecraft.world.entity.ai.goal.RandomLookAroundGoal;
import net.minecraft.world.entity.ai.goal.RandomStrollGoal;
import net.minecraft.world.entity.ai.goal.RangedAttackGoal;
import net.minecraft.world.entity.ai.goal.SitWhenOrderedToGoal;
import net.minecraft.world.entity.ai.goal.WaterAvoidingRandomStrollGoal;
import net.minecraft.world.entity.ai.goal.target.HurtByTargetGoal;
import net.minecraft.world.entity.ai.goal.target.NearestAttackableTargetGoal;
import net.minecraft.world.entity.animal.Animal;
import net.minecraft.world.entity.monster.Enemy;
import net.minecraft.world.entity.monster.RangedAttackMob;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.pathfinder.PathType;
import net.minecraft.world.phys.Vec3;
import org.jspecify.annotations.Nullable;

/**
 * One of your squad: a soldier, a paratrooper or a frogman. Placed from its item it belongs to
 * whoever placed it: it follows them, sits or follows again when they use it with an empty hand,
 * heals with bread, and fires training rounds at hostile mobs (never at players or animals).
 * Paratroopers open a parachute when they fall far and never take fall damage; frogmen breathe
 * underwater and swim fast. The Bedrock add-on does the same (src/lib/soldier.mjs, scripts/squad.js).
 */
public class Soldier extends TamableAnimal implements GeoEntity, RangedAttackMob {
	private final AnimatableInstanceCache geoCache = GeckoLibUtil.createInstanceCache(this);

	public Soldier(EntityType<? extends Soldier> type, Level level) {
		super(type, level);
		this.setTame(false, false);
		// Frogmen path through water as if it were land (they walk the bottom and swim up).
		if (spec().swims()) {
			this.setPathfindingMalus(PathType.WATER, 0.0F);
			this.setPathfindingMalus(PathType.WATER_BORDER, 0.0F);
		}
	}

	/** Its spec (looked up by type, so it also works while the constructor is still running). */
	public SoldierSpec spec() {
		return ModRegistry.soldier(this.getType());
	}

	public static AttributeSupplier.Builder createAttributes(SoldierSpec s) {
		return Animal.createAnimalAttributes()
			.add(Attributes.MAX_HEALTH, s.health())
			.add(Attributes.MOVEMENT_SPEED, s.speed())
			.add(Attributes.FOLLOW_RANGE, s.followRange())
			.add(Attributes.STEP_HEIGHT, 1.0)
			.add(Attributes.ATTACK_DAMAGE, 1.0);
	}

	// ---------------------------------------------------------------- goals

	@Override
	protected void registerGoals() {
		SoldierSpec s = spec();
		if (!s.swims()) this.goalSelector.addGoal(0, new FloatGoal(this));
		this.goalSelector.addGoal(1, new SitWhenOrderedToGoal(this));
		this.goalSelector.addGoal(3, new RangedAttackGoal(this, 1.0, Math.round(s.interval().get(0) * 20), Math.round(s.interval().get(1) * 20), s.range()));
		this.goalSelector.addGoal(5, new FollowOwnerGoal(this, 1.1, 10.0F, 3.0F));
		this.goalSelector.addGoal(8, s.swims() ? new RandomStrollGoal(this, 0.8) : new WaterAvoidingRandomStrollGoal(this, 0.8));
		this.goalSelector.addGoal(9, new LookAtPlayerGoal(this, Player.class, 8.0F));
		this.goalSelector.addGoal(10, new RandomLookAroundGoal(this));
		// Fights back when hurt (not against players or other soldiers), and guards against monsters.
		this.targetSelector.addGoal(1, new HurtByTargetGoal(this, Player.class, Soldier.class));
		this.targetSelector.addGoal(2, new NearestAttackableTargetGoal<>(this, Mob.class, 10, true, false, (e, level) -> e instanceof Enemy));
	}

	/** Only hostile mobs: never players, animals, villagers or other soldiers. */
	@Override
	public boolean canAttack(LivingEntity target) {
		return target instanceof Enemy && !(target instanceof Soldier) && super.canAttack(target);
	}

	@Override
	public boolean wantsToAttack(LivingEntity target, LivingEntity owner) {
		return target instanceof Enemy && !(target instanceof Soldier);
	}

	@Override
	public void performRangedAttack(LivingEntity target, float power) {
		if (!(this.level() instanceof ServerLevel level)) return;
		SoldierSpec.Round r = spec().round();
		TrainingRound round = new TrainingRound(ModRegistry.ROUND, level);
		round.setOwner(this);
		round.setup(r.damage(), r.gravity());
		Vec3 from = this.getEyePosition().add(this.getViewVector(1.0F).scale(0.6)).add(0, -0.3, 0);
		round.setPos(from.x, from.y, from.z);
		Vec3 to = target.position().add(0, target.getBbHeight() * 0.6, 0).subtract(from);
		round.shoot(to.x, to.y + to.horizontalDistance() * r.gravity() * 2, to.z, r.speed(), r.spread());
		level.addFreshEntity(round);
		level.playSound(null, this, SoundEvents.CROSSBOW_SHOOT, SoundSource.NEUTRAL, 0.6F, 1.6F);
		this.triggerAnim("action", "attack");
	}

	// ---------------------------------------------------------------- orders, food

	@Override
	public InteractionResult mobInteract(Player player, InteractionHand hand) {
		ItemStack held = player.getItemInHand(hand);
		if (!this.isTame() && held.is(Items.EMERALD)) {
			if (this.level() instanceof ServerLevel) {
				held.consume(1, player);
				enlist(player);
			}
			return InteractionResult.SUCCESS;
		}
		if (this.isTame() && this.isOwnedBy(player)) {
			if (isFood(held) && this.getHealth() < this.getMaxHealth()) {
				if (this.level() instanceof ServerLevel) {
					held.consume(1, player);
					this.heal(6);
					this.level().broadcastEntityEvent(this, (byte) 7);
				}
				return InteractionResult.SUCCESS;
			}
			if (held.isEmpty()) {
				if (this.level() instanceof ServerLevel) {
					boolean sit = !this.isOrderedToSit();
					this.setOrderedToSit(sit);
					this.jumping = false;
					this.navigation.stop();
					this.setTarget(null);
					player.sendOverlayMessage(Component.translatable(sit ? "military.squad.sit" : "military.squad.follow", this.getDisplayName()));
				}
				return InteractionResult.SUCCESS;
			}
		}
		return super.mobInteract(player, hand);
	}

	/** Makes this soldier one of `player`'s squad. */
	public void enlist(Player player) {
		this.tame(player);
		this.setOrderedToSit(false);
		this.navigation.stop();
		this.setTarget(null);
		this.level().broadcastEntityEvent(this, (byte) 7);
		player.sendSystemMessage(Component.translatable("military.squad.joined", this.getDisplayName()));
	}

	@Override
	public boolean isFood(ItemStack stack) {
		return stack.is(Items.BREAD) || stack.is(Items.COOKED_BEEF);
	}

	@Override
	public boolean canFallInLove() {
		return false;
	}

	@Override
	public @Nullable AgeableMob getBreedOffspring(ServerLevel level, AgeableMob partner) {
		return null;
	}

	@Override
	public boolean removeWhenFarAway(double distance) {
		return false;
	}

	// ---------------------------------------------------------------- parachutes and water

	@Override
	public void aiStep() {
		super.aiStep();
		if (!(this.level() instanceof ServerLevel level)) return;
		SoldierSpec s = spec();
		if (s.chute() && !this.onGround() && !this.isPassenger() && !this.isInWater() && this.getDeltaMovement().y < -0.3
				&& Parachutes.drop(level, this, 8) >= 5 && !Parachutes.hasChute(level, this)) {
			ParachuteEntity.deploy(level, this);
		}
		if (s.swims() && this.isInWater() && this.tickCount % 20 == 0) {
			this.addEffect(new MobEffectInstance(MobEffects.DOLPHINS_GRACE, 40, 0, false, false));
		}
	}

	@Override
	public boolean causeFallDamage(double fallDistance, float damageModifier, DamageSource source) {
		return !spec().chute() && super.causeFallDamage(fallDistance, damageModifier, source);
	}

	@Override
	public boolean canBreatheUnderwater() {
		return spec().swims();
	}

	// ---------------------------------------------------------------- sounds

	private static SoundEvent sound(String id) {
		return BuiltInRegistries.SOUND_EVENT.getValue(Identifier.parse(id));
	}

	@Override
	protected SoundEvent getHurtSound(DamageSource source) {
		return sound(spec().sounds().hurt());
	}

	@Override
	protected SoundEvent getDeathSound() {
		return sound(spec().sounds().death());
	}

	@Override
	protected void playStepSound(BlockPos pos, BlockState state) {
		this.playSound(sound(spec().sounds().step()), 0.4F, 1.0F);
	}

	// ---------------------------------------------------------------- animations

	private String animation(String name) {
		return "animation.military." + spec().id() + "." + name;
	}

	@Override
	public void registerControllers(AnimatableManager.ControllerRegistrar controllers) {
		controllers.add(new AnimationController<>("move", 4, state -> {
			if (spec().swims() && this.isInWater()) return state.setAndContinue(RawAnimation.begin().thenLoop(animation("swim")));
			Vec3 v = state.getDataOrDefault(DataTickets.VELOCITY, Vec3.ZERO);
			double speed = Math.sqrt(v.x * v.x + v.z * v.z) * 20;
			String anim = speed > 4 ? "run" : speed > 0.4 ? "walk" : "idle";
			return state.setAndContinue(RawAnimation.begin().thenLoop(animation(anim)));
		}));
		controllers.add(new AnimationController<>("action", 2, state -> PlayState.STOP)
			.triggerableAnim("attack", RawAnimation.begin().thenPlay(animation("attack"))));
	}

	@Override
	public AnimatableInstanceCache getAnimatableInstanceCache() {
		return this.geoCache;
	}
}
