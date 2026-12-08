package dk.ulfen.military.vehicle;

import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;

/** A shell. Using one while sitting at a gun fires the gun (the same as Space). */
public class ShellItem extends Item {
	public ShellItem(Item.Properties props) {
		super(props);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (player.getVehicle() instanceof VehicleEntity v && v.spec.gun != null && v.pilot() == player) {
			if (!level.isClientSide()) v.requestFire();
			return InteractionResult.SUCCESS;
		}
		return InteractionResult.PASS;
	}
}
