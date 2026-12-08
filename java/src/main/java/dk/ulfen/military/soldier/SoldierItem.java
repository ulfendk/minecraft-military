package dk.ulfen.military.soldier;

import dk.ulfen.military.ModRegistry;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.UseOnContext;
import net.minecraft.world.level.Level;
import org.jspecify.annotations.Nullable;

/**
 * Places a soldier on the clicked block, where they join the squad of whoever placed them. A
 * paratrooper drops in from up to 24 blocks above it instead, if the sky is open.
 */
public class SoldierItem extends Item {
	private final String id;

	public SoldierItem(Item.Properties props, String id) {
		super(props);
		this.id = id;
	}

	/** Air from `pos` up to `max` blocks, with room for a standing soldier at every step. */
	static int openSky(Level level, BlockPos pos, int max) {
		int up = 0;
		while (up < max && level.getBlockState(pos.above(up + 1)).isAir() && level.getBlockState(pos.above(up + 2)).isAir()) up++;
		return up;
	}

	/** Creates a soldier of `id` at `pos` (not yet added to the level). */
	public static @Nullable Soldier make(ServerLevel level, String id, BlockPos pos, float yaw) {
		Soldier s = ModRegistry.soldierType(id).create(level, EntitySpawnReason.SPAWN_ITEM_USE);
		if (s == null) return null;
		int up = s.spec().chute() ? openSky(level, pos, 24) : 0;
		s.snapTo(pos.getX() + 0.5, pos.getY() + up, pos.getZ() + 0.5, yaw, 0);
		s.setYBodyRot(yaw);
		s.setYHeadRot(yaw);
		return s;
	}

	@Override
	public InteractionResult useOn(UseOnContext ctx) {
		if (ctx.getClickedFace() == Direction.DOWN) return InteractionResult.FAIL;
		if (!(ctx.getLevel() instanceof ServerLevel level)) return InteractionResult.SUCCESS;
		BlockPos pos = ctx.getClickedPos().relative(ctx.getClickedFace());
		float yaw = ctx.getPlayer() != null ? ctx.getPlayer().getYRot() + 180 : ctx.getRotation();
		Soldier s = make(level, id, pos, yaw);
		if (s == null) return InteractionResult.FAIL;
		level.addFreshEntity(s);
		if (ctx.getPlayer() != null) s.enlist(ctx.getPlayer());
		level.playSound(null, pos, SoundEvents.ARMOR_EQUIP_LEATHER.value(), SoundSource.NEUTRAL, 0.8F, 1.0F);
		ctx.getItemInHand().consume(1, ctx.getPlayer());
		return InteractionResult.SUCCESS_SERVER;
	}
}
