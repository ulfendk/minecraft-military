package dk.ulfen.military.block;

import java.util.EnumMap;
import java.util.Map;

import dk.ulfen.military.vehicle.VehicleEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.InsideBlockEffectApplier;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.item.context.BlockPlaceContext;
import net.minecraft.world.level.BlockGetter;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.HorizontalDirectionalBlock;
import net.minecraft.world.level.block.Mirror;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.phys.Vec3;
import net.minecraft.world.phys.shapes.CollisionContext;
import net.minecraft.world.phys.shapes.Shapes;
import net.minecraft.world.phys.shapes.VoxelShape;

/**
 * A defence block: its outline and collision come from its spec, it may face the player who
 * places it, and barbed wire slows and scratches whoever walks into it (like a sweet berry
 * bush; the Bedrock add-on does the same in scripts/defences.js). People in vehicles are safe,
 * and a tank flattens it.
 */
public class MilitaryBlock extends Block {
	/** The spec of the block being built (the constructor runs before fields are set). */
	private static final ThreadLocal<BlockSpec> BUILDING = new ThreadLocal<>();

	public final BlockSpec spec;
	private final Map<Direction, VoxelShape> outline = new EnumMap<>(Direction.class);
	private final Map<Direction, VoxelShape> collision = new EnumMap<>(Direction.class);

	public static MilitaryBlock create(BlockSpec spec, BlockBehaviour.Properties props) {
		BUILDING.set(spec);
		try {
			return new MilitaryBlock(spec, props);
		} finally {
			BUILDING.remove();
		}
	}

	private MilitaryBlock(BlockSpec spec, BlockBehaviour.Properties props) {
		super(props);
		this.spec = spec;
		for (Direction d : Direction.Plane.HORIZONTAL) {
			outline.put(d, box(spec.outline, d, false));
			collision.put(d, switch (spec.collision) {
				case "none" -> Shapes.empty();
				case "tall" -> box(spec.outline, d, true);
				case "shape" -> shape(spec, d);
				default -> box(spec.outline, d, false);
			});
		}
		if (spec.facing) this.registerDefaultState(this.stateDefinition.any().setValue(HorizontalDirectionalBlock.FACING, Direction.NORTH));
	}

	/** A box in pixels (facing north), turned to face d; tall: fence-high and the full height. */
	private static VoxelShape box(double[] o, Direction d, boolean tall) {
		double x0 = o[0], z0 = o[2], x1 = o[3], z1 = o[5];
		double y0 = tall ? 0 : o[1], y1 = tall ? 24 : o[4];
		return switch (d) {
			case EAST -> Block.box(16 - z1, y0, x0, 16 - z0, y1, x1);
			case SOUTH -> Block.box(16 - x1, y0, 16 - z1, 16 - x0, y1, 16 - z0);
			case WEST -> Block.box(z0, y0, 16 - x1, z1, y1, 16 - x0);
			default -> Block.box(x0, y0, z0, x1, y1, z1);
		};
	}

	private static VoxelShape shape(BlockSpec spec, Direction d) {
		VoxelShape out = Shapes.empty();
		if (spec.shape != null) for (double[] c : spec.shape) out = Shapes.or(out, box(c, d, false));
		return out;
	}

	private Direction facing(BlockState state) {
		return spec.facing ? state.getValue(HorizontalDirectionalBlock.FACING) : Direction.NORTH;
	}

	@Override
	protected void createBlockStateDefinition(StateDefinition.Builder<Block, BlockState> builder) {
		BlockSpec s = BUILDING.get();
		if (s != null && s.facing) builder.add(HorizontalDirectionalBlock.FACING);
	}

	@Override
	public BlockState getStateForPlacement(BlockPlaceContext ctx) {
		BlockState st = this.defaultBlockState();
		return spec.facing ? st.setValue(HorizontalDirectionalBlock.FACING, ctx.getHorizontalDirection().getOpposite()) : st;
	}

	@Override
	protected BlockState rotate(BlockState state, Rotation rotation) {
		return spec.facing ? state.setValue(HorizontalDirectionalBlock.FACING, rotation.rotate(state.getValue(HorizontalDirectionalBlock.FACING))) : state;
	}

	@Override
	protected BlockState mirror(BlockState state, Mirror mirror) {
		return spec.facing ? state.rotate(mirror.getRotation(state.getValue(HorizontalDirectionalBlock.FACING))) : state;
	}

	@Override
	protected VoxelShape getShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext ctx) {
		return outline.get(facing(state));
	}

	@Override
	protected VoxelShape getCollisionShape(BlockState state, BlockGetter level, BlockPos pos, CollisionContext ctx) {
		return collision.get(facing(state));
	}

	@Override
	protected void entityInside(BlockState state, Level level, BlockPos pos, Entity entity, InsideBlockEffectApplier effects, boolean intersects) {
		if (!spec.wire || !(entity instanceof LivingEntity living) || entity.getVehicle() instanceof VehicleEntity) return;
		entity.makeStuckInBlock(state, new Vec3(0.5, 0.6, 0.5));
		if (level instanceof ServerLevel server && (entity.xOld != entity.getX() || entity.zOld != entity.getZ())) {
			double dx = Math.abs(entity.getX() - entity.xOld), dz = Math.abs(entity.getZ() - entity.zOld);
			if (dx >= 0.003 || dz >= 0.003) living.hurtServer(server, level.damageSources().sweetBerryBush(), 1.0F);
		}
	}
}
