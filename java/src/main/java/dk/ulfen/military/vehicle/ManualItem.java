package dk.ulfen.military.vehicle;

import java.util.ArrayList;
import java.util.List;

import dk.ulfen.military.ModRegistry;
import net.minecraft.ChatFormatting;
import net.minecraft.core.component.DataComponents;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.server.network.Filterable;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.WrittenBookContent;
import net.minecraft.world.level.Level;

/** The Field Manual: a book on parachutes, shells, gear and defences, and a page per vehicle. */
public class ManualItem extends Item {
	private static final String GIVEN = "military.manual_given";
	private static final String[] TOPICS = {"parachute", "shells", "gear", "defences", "squad"};

	public ManualItem(Item.Properties props) {
		super(props.component(DataComponents.WRITTEN_BOOK_CONTENT, content()));
	}

	private static Filterable<Component> page(Component title, Component body) {
		return Filterable.passThrough(Component.empty().append(title.copy().withStyle(ChatFormatting.BOLD)).append("\n\n").append(body));
	}

	private static WrittenBookContent content() {
		List<Filterable<Component>> pages = new ArrayList<>();
		pages.add(page(Component.translatable("military.manual.title"), Component.translatable("military.manual.intro")));
		for (String t : TOPICS) pages.add(page(Component.translatable("military.manual." + t), Component.translatable("military.manual." + t + "_text")));
		for (VehicleSpec s : ModRegistry.SPECS) {
			if (!s.id.equals(s.item)) continue;
			Component name = Component.translatable("entity.military." + s.id);
			pages.add(page(name, Component.translatable("military.info." + s.id)));
			Component controls = Component.translatable("military.controls.java." + s.id);
			if (!s.seats.isEmpty()) controls = controls.copy().append("\n\n").append(Component.translatable("military.manual.seats", s.seats.size()));
			pages.add(page(name, controls));
		}
		return new WrittenBookContent(Filterable.passThrough("Field Manual"), "Military", 0, pages, true);
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (player instanceof ServerPlayer sp) sp.openItemGui(player.getItemInHand(hand), hand);
		return InteractionResult.SUCCESS;
	}

	/** Gives a player the manual the first time they join a world with the mod. */
	public static void giveOnce(ServerPlayer player) {
		if (player.entityTags().contains(GIVEN)) return;
		player.addTag(GIVEN);
		player.getInventory().add(new ItemStack(ModRegistry.MANUAL));
		player.sendSystemMessage(Component.translatable("military.manual.welcome"));
	}
}
