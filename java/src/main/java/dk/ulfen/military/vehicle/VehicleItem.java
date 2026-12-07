package dk.ulfen.military.vehicle;

import dk.ulfen.military.ModRegistry;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.util.Mth;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.EntitySpawnReason;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.context.UseOnContext;
import org.jspecify.annotations.Nullable;

/**
 * Places a vehicle on the clicked block, facing the same way as the player. The recon drone
 * comes with its ground station: the station where you clicked, the drone two blocks in front.
 */
public class VehicleItem extends Item {
	private final String id;

	public VehicleItem(Item.Properties props, String id) {
		super(props);
		this.id = id;
	}

	private static @Nullable VehicleEntity make(ServerLevel level, String id, double x, double y, double z, float yaw) {
		VehicleEntity a = ModRegistry.type(id).create(level, EntitySpawnReason.SPAWN_ITEM_USE);
		if (a == null) return null;
		a.snapTo(x, y, z, yaw, 0);
		a.setYBodyRot(yaw);
		a.setYHeadRot(yaw);
		a.setFlight(Flight.State.initial(yaw));
		return level.noCollision(a, a.getBoundingBox()) ? a : null;
	}

	@Override
	public InteractionResult useOn(UseOnContext ctx) {
		if (ctx.getClickedFace() == Direction.DOWN) return InteractionResult.FAIL;
		if (!(ctx.getLevel() instanceof ServerLevel level)) return InteractionResult.SUCCESS;
		var pos = ctx.getClickedPos().relative(ctx.getClickedFace());
		float yaw = ctx.getPlayer() != null ? ctx.getPlayer().getYRot() : ctx.getRotation();
		double x = pos.getX() + 0.5, y = pos.getY(), z = pos.getZ() + 0.5;
		VehicleSpec spec = ModRegistry.spec(id);
		VehicleSpec station = spec.remote ? ModRegistry.stationFor(id) : null;
		VehicleEntity a, st = null;
		if (station != null) {
			st = make(level, station.id, x, y, z, yaw);
			a = make(level, id, x - Mth.sin(yaw * Mth.DEG_TO_RAD) * 2, y, z + Mth.cos(yaw * Mth.DEG_TO_RAD) * 2, yaw);
		} else {
			a = make(level, id, x, y, z, yaw);
		}
		if (a == null || (station != null && st == null)) {
			if (ctx.getPlayer() != null) ctx.getPlayer().sendOverlayMessage(Component.translatable("military.no_room"));
			return InteractionResult.FAIL;
		}
		if (st != null) level.addFreshEntity(st);
		level.addFreshEntity(a);
		if (st != null) VehicleEntity.link(st, a);
		level.playSound(null, pos, SoundEvents.ARMOR_EQUIP_IRON.value(), a.getSoundSource(), 0.8F, 1.0F);
		ctx.getItemInHand().consume(1, ctx.getPlayer());
		return InteractionResult.SUCCESS_SERVER;
	}
}
