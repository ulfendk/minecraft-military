package dk.ulfen.military;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;
import dk.ulfen.military.block.BlockSpec;
import dk.ulfen.military.block.MilitaryBlock;
import dk.ulfen.military.vehicle.DroneView;
import dk.ulfen.military.vehicle.ManualItem;
import dk.ulfen.military.vehicle.ParachuteEntity;
import dk.ulfen.military.vehicle.ShellEntity;
import dk.ulfen.military.vehicle.ShellItem;
import dk.ulfen.military.soldier.Soldier;
import dk.ulfen.military.soldier.SoldierItem;
import dk.ulfen.military.soldier.SoldierSpec;
import dk.ulfen.military.soldier.TrainingRound;
import dk.ulfen.military.vehicle.VehicleEntity;
import dk.ulfen.military.vehicle.VehicleItem;
import dk.ulfen.military.vehicle.VehicleSpec;
import net.fabricmc.fabric.api.creativetab.v1.FabricCreativeModeTab;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.entity.EquipmentSlotGroup;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.entity.ai.attributes.AttributeModifier;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTab;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.component.ItemAttributeModifiers;
import net.minecraft.world.item.equipment.EquipmentAssets;
import net.minecraft.world.item.equipment.Equippable;
import net.minecraft.core.component.DataComponents;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.material.MapColor;
import org.jspecify.annotations.Nullable;

/** Everything the mod adds to the game registries. */
public final class ModRegistry {
	public static List<VehicleSpec> SPECS = List.of();
	public static List<BlockSpec> BLOCK_SPECS = List.of();
	public static final Map<String, EntityType<VehicleEntity>> TYPES = new LinkedHashMap<>();
	private static final Map<EntityType<?>, VehicleSpec> BY_TYPE = new HashMap<>();
	private static final Map<String, Item> ITEMS = new LinkedHashMap<>();
	public static final Map<String, Block> BLOCKS = new LinkedHashMap<>();

	public static EntityType<ParachuteEntity> PARACHUTE;
	public static EntityType<ShellEntity> SHELL;
	public static EntityType<DroneView> DRONE_VIEW;
	public static List<SoldierSpec> SOLDIERS;
	private static final Map<String, EntityType<Soldier>> SOLDIER_TYPES = new LinkedHashMap<>();
	private static final Map<EntityType<?>, SoldierSpec> SOLDIER_SPECS = new HashMap<>();
	public static EntityType<TrainingRound> ROUND;
	public static Item PARACHUTE_ITEM;
	public static Item SHELL_ITEM;
	public static Item MANUAL;

	private ModRegistry() {}

	public static Identifier id(String path) {
		return Identifier.fromNamespaceAndPath(Military.MOD_ID, path);
	}

	public static VehicleSpec spec(EntityType<?> type) {
		VehicleSpec s = BY_TYPE.get(type);
		if (s == null) throw new IllegalStateException("no vehicle spec for " + type);
		return s;
	}

	public static VehicleSpec spec(String id) {
		return BY_TYPE.get(TYPES.get(id));
	}

	public static EntityType<VehicleEntity> type(String id) {
		return TYPES.get(id);
	}

	/** The item that places a vehicle (or any of the mod's items by id). */
	public static Item placer(String id) {
		return ITEMS.get(id);
	}

	/** The station that flies a remote vehicle (the drone), if any. */
	public static @Nullable VehicleSpec stationFor(String droneId) {
		for (VehicleSpec s : SPECS) if (droneId.equals(s.controls)) return s;
		return null;
	}

	public static SoldierSpec soldier(EntityType<?> type) {
		SoldierSpec s = SOLDIER_SPECS.get(type);
		if (s == null) throw new IllegalStateException("no soldier spec for " + type);
		return s;
	}

	public static EntityType<Soldier> soldierType(String id) {
		return SOLDIER_TYPES.get(id);
	}

	/** An item from items.json. */
	record ItemSpec(String id, int stack, @Nullable String vehicle, @Nullable String soldier, @Nullable Wear wear) {}

	record Wear(String slot, int armor, boolean hat, @Nullable String pattern) {}

	static void register() {
		SPECS = VehicleSpec.load();
		for (VehicleSpec s : SPECS) {
			ResourceKey<EntityType<?>> key = ResourceKey.create(Registries.ENTITY_TYPE, id(s.id));
			EntityType<VehicleEntity> type = EntityType.Builder.<VehicleEntity>of(VehicleEntity::new, MobCategory.MISC)
				.sized(s.width, s.height)
				.fireImmune()
				.clientTrackingRange(16)
				.updateInterval(1)
				.build(key);
			BY_TYPE.put(type, s);
			Registry.register(BuiltInRegistries.ENTITY_TYPE, key, type);
			TYPES.put(s.id, type);
			FabricDefaultAttributeRegistry.register(type, VehicleEntity.createAttributes(s));
		}

		ResourceKey<EntityType<?>> chuteKey = ResourceKey.create(Registries.ENTITY_TYPE, id("parachute"));
		PARACHUTE = Registry.register(BuiltInRegistries.ENTITY_TYPE, chuteKey, EntityType.Builder.<ParachuteEntity>of(ParachuteEntity::new, MobCategory.MISC)
			.sized(0.4F, 0.4F).fireImmune().noSave().clientTrackingRange(10).updateInterval(1).build(chuteKey));
		FabricDefaultAttributeRegistry.register(PARACHUTE, ParachuteEntity.createAttributes());
		ResourceKey<EntityType<?>> shellKey = ResourceKey.create(Registries.ENTITY_TYPE, id("shell"));
		SHELL = Registry.register(BuiltInRegistries.ENTITY_TYPE, shellKey, EntityType.Builder.<ShellEntity>of(ShellEntity::new, MobCategory.MISC)
			.sized(0.25F, 0.25F).clientTrackingRange(8).updateInterval(1).build(shellKey));
		// Soldiers, and the training round they fire.
		SOLDIERS = SoldierSpec.load();
		for (SoldierSpec s : SOLDIERS) {
			ResourceKey<EntityType<?>> key = ResourceKey.create(Registries.ENTITY_TYPE, id(s.id()));
			EntityType<Soldier> type = EntityType.Builder.<Soldier>of(Soldier::new, MobCategory.CREATURE)
				.sized(0.6F, 1.9F).eyeHeight(1.65F).clientTrackingRange(10).build(key);
			SOLDIER_SPECS.put(type, s);
			Registry.register(BuiltInRegistries.ENTITY_TYPE, key, type);
			SOLDIER_TYPES.put(s.id(), type);
			FabricDefaultAttributeRegistry.register(type, Soldier.createAttributes(s));
		}
		ResourceKey<EntityType<?>> roundKey = ResourceKey.create(Registries.ENTITY_TYPE, id("round"));
		ROUND = Registry.register(BuiltInRegistries.ENTITY_TYPE, roundKey, EntityType.Builder.<TrainingRound>of(TrainingRound::new, MobCategory.MISC)
			.noLootTable().sized(0.2F, 0.2F).clientTrackingRange(8).updateInterval(1).build(roundKey));
		ResourceKey<EntityType<?>> viewKey = ResourceKey.create(Registries.ENTITY_TYPE, id("drone_view"));
		DRONE_VIEW = Registry.register(BuiltInRegistries.ENTITY_TYPE, viewKey, EntityType.Builder.<DroneView>of(DroneView::new, MobCategory.MISC)
			.noLootTable().noSave().sized(0.1F, 0.1F).clientTrackingRange(16).updateInterval(1).build(viewKey));

		// Blocks, each with its item.
		BLOCK_SPECS = BlockSpec.load();
		for (BlockSpec b : BLOCK_SPECS) {
			BlockBehaviour.Properties p = BlockBehaviour.Properties.of().mapColor(MapColor.COLOR_GREEN).sound(sound(b.sound)).strength(b.hardness, b.hardness * 3);
			if (b.light > 0) p = p.lightLevel(st -> b.light);
			if (b.cutout || "none".equals(b.collision)) p = p.noOcclusion().isViewBlocking((st, l, pos, box) -> false).isSuffocating((st, l, pos) -> false);
			if ("none".equals(b.collision)) p = p.noCollision();
			if ("metal".equals(b.sound) || "stone".equals(b.sound)) p = p.requiresCorrectToolForDrops();
			ResourceKey<Block> key = ResourceKey.create(Registries.BLOCK, id(b.id));
			Block block = Registry.register(BuiltInRegistries.BLOCK, key, MilitaryBlock.create(b, p.setId(key)));
			BLOCKS.put(b.id, block);
		}

		// Items, in the order the build lists them.
		List<ItemSpec> items = loadItems();
		for (ItemSpec it : items) {
			Item.Properties p = new Item.Properties().stacksTo(it.stack());
			Item item;
			if (it.vehicle() != null) item = item(it.id(), props -> new VehicleItem(props, it.vehicle()), p);
			else if (it.soldier() != null) item = item(it.id(), props -> new SoldierItem(props, it.soldier()), p);
			else if (it.wear() != null) item = item(it.id(), Item::new, wear(it.id(), it.wear()));
			else if ("field_manual".equals(it.id())) item = item(it.id(), ManualItem::new, p);
			else if ("shell".equals(it.id())) item = item(it.id(), ShellItem::new, p);
			else item = item(it.id(), Item::new, p);
			ITEMS.put(it.id(), item);
		}
		PARACHUTE_ITEM = ITEMS.get("parachute");
		SHELL_ITEM = ITEMS.get("shell");
		MANUAL = ITEMS.get("field_manual");
		for (Map.Entry<String, Block> e : BLOCKS.entrySet()) {
			ITEMS.put(e.getKey(), item(e.getKey(), props -> new BlockItem(e.getValue(), props), new Item.Properties().useBlockDescriptionPrefix()));
		}

		CreativeModeTab tab = FabricCreativeModeTab.builder()
			.title(Component.translatable("itemGroup.military"))
			.icon(() -> new ItemStack(ITEMS.get("tank")))
			.displayItems((params, out) -> ITEMS.values().forEach(out::accept))
			.build();
		Registry.register(BuiltInRegistries.CREATIVE_MODE_TAB, ResourceKey.create(Registries.CREATIVE_MODE_TAB, id("military")), tab);
	}

	private static List<ItemSpec> loadItems() {
		try (var in = ModRegistry.class.getResourceAsStream("/military/items.json")) {
			if (in == null) throw new IllegalStateException("missing /military/items.json - run `npm run build` first");
			return new Gson().fromJson(new InputStreamReader(in, StandardCharsets.UTF_8), new TypeToken<List<ItemSpec>>() {}.getType());
		} catch (java.io.IOException e) {
			throw new RuntimeException(e);
		}
	}

	/** Helmets show their own model on the head; jackets, trousers and boots a camouflage layer. */
	private static Item.Properties wear(String id, Wear w) {
		EquipmentSlot slot = switch (w.slot()) {
			case "chest" -> EquipmentSlot.CHEST;
			case "legs" -> EquipmentSlot.LEGS;
			case "feet" -> EquipmentSlot.FEET;
			default -> EquipmentSlot.HEAD;
		};
		Equippable.Builder eq = Equippable.builder(slot).setEquipSound(SoundEvents.ARMOR_EQUIP_LEATHER);
		if (!w.hat() && w.pattern() != null) eq.setAsset(ResourceKey.create(EquipmentAssets.ROOT_ID, id(w.pattern())));
		return new Item.Properties().stacksTo(1).durability(200)
			.component(DataComponents.EQUIPPABLE, eq.build())
			.attributes(ItemAttributeModifiers.builder()
				.add(Attributes.ARMOR, new AttributeModifier(id(id + "_armor"), w.armor(), AttributeModifier.Operation.ADD_VALUE), EquipmentSlotGroup.bySlot(slot))
				.build());
	}

	private static SoundType sound(String s) {
		return switch (s) {
			case "metal" -> SoundType.METAL;
			case "stone" -> SoundType.STONE;
			case "sand" -> SoundType.SAND;
			case "wool" -> SoundType.WOOL;
			default -> SoundType.STONE;
		};
	}

	private static <T extends Item> T item(String name, Function<Item.Properties, T> factory, Item.Properties props) {
		ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, id(name));
		return Registry.register(BuiltInRegistries.ITEM, key, factory.apply(props.setId(key)));
	}
}
