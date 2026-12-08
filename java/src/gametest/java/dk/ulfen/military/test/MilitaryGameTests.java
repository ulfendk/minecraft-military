package dk.ulfen.military.test;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import dk.ulfen.military.ModRegistry;
import dk.ulfen.military.soldier.Soldier;
import dk.ulfen.military.vehicle.Flight;
import dk.ulfen.military.vehicle.ParachuteEntity;
import dk.ulfen.military.vehicle.Parachutes;
import dk.ulfen.military.vehicle.ShellEntity;
import dk.ulfen.military.vehicle.VehicleEntity;
import dk.ulfen.military.vehicle.VehicleSpec;
import net.fabricmc.fabric.api.gametest.v1.GameTest;
import net.minecraft.core.BlockPos;
import net.minecraft.gametest.framework.GameTestHelper;
import net.minecraft.world.entity.EntityTypes;
import net.minecraft.world.entity.animal.pig.Pig;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.phys.Vec3;

/** Server-side checks run by `./gradlew runGameTest` (and in CI). */
public class MilitaryGameTests {
	private static VehicleEntity spawn(GameTestHelper helper, String id, BlockPos pos, float yaw) {
		VehicleEntity a = helper.spawn(ModRegistry.type(id), pos);
		a.snapTo(a.getX(), a.getY(), a.getZ(), yaw, 0);
		a.setYBodyRot(yaw);
		a.setYHeadRot(yaw);
		a.setFlight(Flight.State.initial(yaw));
		return a;
	}

	private static Flight.Input driver(double fwd, double side, double look, double lookYaw, boolean jump) {
		return new Flight.Input(true, fwd, side, jump, false, look, lookYaw);
	}

	/** Every vehicle can be placed and is still there, on the ground, two seconds later. */
	@GameTest(maxTicks = 100, structure = "military-test:empty_large")
	public void everyVehicleSpawns(GameTestHelper helper) {
		List<VehicleEntity> all = new ArrayList<>();
		int i = 0;
		for (VehicleSpec s : ModRegistry.SPECS) {
			all.add(spawn(helper, s.id, new BlockPos(4 + (i % 4) * 9, 1, 4 + (i / 4) * 12), 0));
			i++;
		}
		helper.runAfterDelay(40, () -> {
			for (VehicleEntity a : all) {
				if (!a.isAlive()) helper.fail("Vehicle vanished: " + a.spec.id);
				if (Math.abs(a.getY() - helper.absoluteVec(new Vec3(0, 1, 0)).y) > 0.1) helper.fail(a.spec.id + " did not stay parked: y " + a.getY());
			}
			helper.succeed();
		});
	}

	/** The Java motion model gives the same numbers as the JavaScript one (flight_fixtures.json). */
	@GameTest
	public void flightMatchesJs(GameTestHelper helper) {
		try (var in = MilitaryGameTests.class.getResourceAsStream("/military/flight_fixtures.json")) {
			var fixtures = JsonParser.parseReader(new InputStreamReader(in, StandardCharsets.UTF_8)).getAsJsonArray();
			for (JsonElement el : fixtures) {
				JsonObject fx = el.getAsJsonObject();
				VehicleSpec spec = ModRegistry.spec(fx.get("id").getAsString());
				Flight.State s = Flight.State.initial(10);
				int t = 0;
				for (JsonElement tickEl : fx.getAsJsonArray("ticks")) {
					JsonObject tick = tickEl.getAsJsonObject();
					JsonObject i = tick.getAsJsonObject("input"), e = tick.getAsJsonObject("env"), want = tick.getAsJsonObject("state");
					Flight.Input input = new Flight.Input(i.get("pilot").getAsBoolean(), i.get("fwd").getAsDouble(), i.get("side").getAsDouble(),
						i.get("jump").getAsBoolean(), i.get("down").getAsBoolean(), i.get("look").getAsDouble(), i.get("lookYaw").getAsDouble());
					Flight.Env env = new Flight.Env(e.get("onGround").getAsBoolean(), e.get("y").getAsDouble(), e.get("time").getAsDouble(),
						e.get("lift").getAsDouble(), e.get("hit").getAsBoolean());
					s = Flight.step(s, input, spec.flight, env);
					double[][] pairs = {
						{s.vx, want.get("vx").getAsDouble()}, {s.vy, want.get("vy").getAsDouble()}, {s.vz, want.get("vz").getAsDouble()},
						{s.speed, want.get("speed").getAsDouble()}, {s.yaw, want.get("yaw").getAsDouble()}, {s.pitch, want.get("pitch").getAsDouble()},
						{s.roll, want.get("roll").getAsDouble()}, {s.throttle, want.get("throttle").getAsDouble()}, {s.rotor, want.get("rotor").getAsDouble()},
						{s.heat, want.get("heat").getAsDouble()}, {s.impact, want.get("impact").getAsDouble()},
						{s.aimYaw, want.get("aimYaw").getAsDouble()}, {s.aimPitch, want.get("aimPitch").getAsDouble()}, {s.reload, want.get("reload").getAsDouble()},
					};
					String[] names = {"vx", "vy", "vz", "speed", "yaw", "pitch", "roll", "throttle", "rotor", "heat", "impact", "aimYaw", "aimPitch", "reload"};
					for (int k = 0; k < pairs.length; k++) {
						if (Math.abs(pairs[k][0] - pairs[k][1]) > 1e-6) helper.fail(spec.id + " tick " + t + ": " + names[k] + " is " + pairs[k][0] + " in Java, " + pairs[k][1] + " in JavaScript");
					}
					if (s.anchored != want.get("anchored").getAsBoolean() || s.burner != want.get("burner").getAsBoolean() || s.launch != want.get("launch").getAsInt()
						|| s.fired != want.get("fired").getAsBoolean()) {
						helper.fail(spec.id + " tick " + t + ": flags differ from JavaScript");
					}
					t++;
				}
			}
		} catch (java.io.IOException ex) {
			helper.fail(ex.toString());
		}
		helper.succeed();
	}

	/** With the stick pulled back at flying speed, the fighter jet climbs. */
	@GameTest(maxTicks = 100, structure = "military-test:empty_large")
	public void jetClimbs(GameTestHelper helper) {
		VehicleEntity a = spawn(helper, "fighter_jet", new BlockPos(20, 6, 2), 0);
		Flight.State s = Flight.State.initial(0);
		s.speed = 2.2;
		s.throttle = 1;
		a.setFlight(s);
		a.testInput = driver(1, 0, -30, 0, false);
		double y0 = a.getY();
		helper.runAfterDelay(15, () -> {
			if (a.getY() < y0 + 2) helper.fail("climbed only " + (a.getY() - y0));
			a.discard();
			helper.succeed();
		});
	}

	/** The tank drives forward, and climbs a one-block step. */
	@GameTest(maxTicks = 200, structure = "military-test:empty_large")
	public void tankDrivesAndClimbs(GameTestHelper helper) {
		for (int x = 10; x < 30; x++) for (int z = 24; z < 38; z++) helper.setBlock(new BlockPos(x, 1, z), Blocks.STONE);
		VehicleEntity a = spawn(helper, "tank", new BlockPos(20, 1, 10), 0);
		a.testInput = driver(1, 0, 0, 0, false);
		double z0 = a.getZ();
		helper.runAfterDelay(160, () -> {
			if (a.getZ() < z0 + 15) helper.fail("drove only " + (a.getZ() - z0));
			if (a.getY() < helper.absoluteVec(new Vec3(0, 2, 0)).y - 0.1) helper.fail("did not climb the step (y " + a.getY() + ")");
			helper.succeed();
		});
	}

	/** A tank trap stops a tank: it can't climb it. */
	@GameTest(maxTicks = 200, structure = "military-test:empty_large")
	public void tankTrapStopsTank(GameTestHelper helper) {
		for (int x = 10; x < 30; x++) helper.setBlock(new BlockPos(x, 1, 20), ModRegistry.BLOCKS.get("tank_trap"));
		VehicleEntity a = spawn(helper, "tank", new BlockPos(20, 1, 10), 0);
		a.testInput = driver(1, 0, 0, 0, false);
		helper.runAfterDelay(160, () -> {
			if (a.getZ() > helper.absoluteVec(new Vec3(0, 0, 20)).z) helper.fail("drove over the tank traps (z " + a.getZ() + ")");
			if (a.getY() > helper.absoluteVec(new Vec3(0, 1.1, 0)).y) helper.fail("climbed the tank traps");
			helper.succeed();
		});
	}

	/** The field cannon fires a shell that hurts a pig no more than a bow does, and breaks no blocks. */
	@GameTest(maxTicks = 120, structure = "military-test:empty_large")
	public void cannonFiresGently(GameTestHelper helper) {
		for (int x = 15; x < 26; x++) for (int y = 1; y < 6; y++) helper.setBlock(new BlockPos(x, y, 30), Blocks.STONE);
		VehicleEntity cannon = spawn(helper, "field_cannon", new BlockPos(20, 1, 6), 0);
		Pig pig = helper.spawn(EntityTypes.PIG, new BlockPos(20, 1, 28));
		pig.setNoAi(true);
		float h0 = pig.getHealth();
		ShellEntity shell = cannon.fire(helper.getLevel(), Flight.State.initial(0), null);
		if (shell == null) helper.fail("the cannon did not fire");
		helper.runAfterDelay(60, () -> {
			for (int x = 15; x < 26; x++) for (int y = 1; y < 6; y++) helper.assertBlockPresent(Blocks.STONE, new BlockPos(x, y, 30));
			float lost = h0 - pig.getHealth();
			if (lost > 6.01F) helper.fail("the pig lost " + lost + " health; a bow does at most 6");
			if (!pig.isAlive()) helper.fail("the pig died");
			helper.succeed();
		});
	}

	/** A fire request (what using a shell at the gun sends) fires the cannon once it is loaded. */
	@GameTest(maxTicks = 60, structure = "military-test:empty_large")
	public void shellUseFires(GameTestHelper helper) {
		// A wall catches the shell, so it stays out of the other tests.
		for (int x = 15; x < 26; x++) for (int y = 1; y < 8; y++) helper.setBlock(new BlockPos(x, y, 12), Blocks.STONE);
		VehicleEntity cannon = spawn(helper, "field_cannon", new BlockPos(20, 1, 6), 0);
		cannon.testInput = driver(0, 0, 0, 0, false);
		helper.runAfterDelay(2, cannon::requestFire);
		helper.succeedWhen(() -> {
			if (cannon.flight().reload == 0) helper.fail("the cannon did not fire");
		});
	}

	private static Soldier soldier(GameTestHelper helper, String id, BlockPos pos) {
		return helper.spawn(ModRegistry.soldierType(id), pos);
	}

	/** A soldier fires at a hostile mob, softer than arrows, and leaves the pig next to it alone. */
	@GameTest(maxTicks = 200, structure = "military-test:empty_large")
	public void soldierGuardsGently(GameTestHelper helper) {
		Soldier s = soldier(helper, "soldier", new BlockPos(20, 1, 6));
		var husk = helper.spawn(EntityTypes.HUSK, new BlockPos(20, 1, 16));
		husk.setNoAi(true);
		Pig pig = helper.spawn(EntityTypes.PIG, new BlockPos(22, 1, 10));
		pig.setNoAi(true);
		float h0 = husk.getHealth();
		helper.succeedWhen(() -> {
			if (pig.getHealth() < pig.getMaxHealth()) helper.fail("the soldier hurt the pig");
			if (s.getTarget() == pig) helper.fail("the soldier went after the pig");
			float lost = h0 - husk.getHealth();
			if (lost <= 0) helper.fail("the husk was not hit yet");
			if (lost > 4.01F) helper.fail("one volley took " + lost + " health; rounds must hit softer than arrows");
		});
	}

	/** A paratrooper falling from high up opens a parachute and lands unhurt. */
	@GameTest(maxTicks = 400, structure = "military-test:empty_large")
	public void paratrooperLandsUnderCanopy(GameTestHelper helper) {
		Soldier p = soldier(helper, "paratrooper", new BlockPos(20, 22, 20));
		boolean[] opened = {false};
		helper.onEachTick(() -> {
			if (Parachutes.hasChute(helper.getLevel(), p)) opened[0] = true;
		});
		helper.succeedWhen(() -> {
			if (!p.onGround()) helper.fail("still in the air");
			if (!opened[0]) helper.fail("never opened a parachute");
			if (p.getHealth() < p.getMaxHealth()) helper.fail("hurt by the landing");
		});
	}

	/** A frogman keeps all their air underwater. */
	@GameTest(maxTicks = 120, structure = "military-test:empty_large")
	public void frogmanBreathesUnderwater(GameTestHelper helper) {
		for (int x = 18; x < 23; x++) for (int y = 1; y < 6; y++) for (int z = 18; z < 23; z++) helper.setBlock(new BlockPos(x, y, z), Blocks.WATER);
		Soldier f = soldier(helper, "frogman", new BlockPos(20, 2, 20));
		helper.runAfterDelay(100, () -> {
			if (!f.isInWater()) helper.fail("not in the water");
			if (f.getAirSupply() < f.getMaxAirSupply()) helper.fail("ran short of air: " + f.getAirSupply());
			helper.succeed();
		});
	}

	/** Barbed wire slows a pig walking into it; a tank driving over it flattens it. */
	@GameTest(maxTicks = 200, structure = "military-test:empty_large")
	public void barbedWire(GameTestHelper helper) {
		BlockPos wire = new BlockPos(20, 1, 20);
		helper.setBlock(wire, ModRegistry.BLOCKS.get("barbed_wire"));
		Pig pig = helper.spawn(EntityTypes.PIG, wire);
		pig.setNoAi(true);
		helper.runAfterDelay(5, () -> {
			if (pig.getDeltaMovement().horizontalDistance() > 0.2) helper.fail("not slowed");
			pig.discard();
		});
		VehicleEntity tank = spawn(helper, "tank", new BlockPos(20, 1, 8), 0);
		helper.runAfterDelay(10, () -> tank.testInput = driver(1, 0, 0, 0, false));
		helper.succeedWhen(() -> helper.assertBlockNotPresent(ModRegistry.BLOCKS.get("barbed_wire"), wire));
	}

	/** The drone comes with its station; whoever sits there flies it, and it stays within range. */
	@GameTest(maxTicks = 300, structure = "military-test:empty_large")
	public void droneFliesFromItsStation(GameTestHelper helper) {
		VehicleEntity station = spawn(helper, "drone_station", new BlockPos(4, 1, 4), 0);
		VehicleEntity drone = spawn(helper, "recon_drone", new BlockPos(4, 1, 6), 0);
		VehicleEntity.link(station, drone);
		if (station.drone() != drone || drone.station() != station) helper.fail("not linked");
		// Fly it with a test pilot: climb, then go flat out away from the station.
		drone.testInput = driver(0, 0, 0, 0, true);
		double y0 = drone.getY();
		helper.runAfterDelay(80, () -> {
			if (drone.getY() < y0 + 3) helper.fail("the drone climbed only " + (drone.getY() - y0));
			drone.testInput = driver(1, 0, 0, 0, false);
		});
		helper.runAfterDelay(280, () -> {
			double d = Math.hypot(drone.getX() - station.getX(), drone.getZ() - station.getZ());
			if (d > drone.spec.range + 1.5) helper.fail("the drone flew " + d + " blocks from its station");
			station.breakApart(helper.getLevel(), false);
			if (drone.isAlive()) helper.fail("breaking the station left the drone behind");
			helper.succeed();
		});
	}

	/** Getting out in the air leaves you at the aircraft's height (to bail out), not on the ground. */
	@GameTest(maxTicks = 60, structure = "military-test:empty_large")
	public void bailOutInTheAir(GameTestHelper helper) {
		VehicleEntity a = spawn(helper, "chinook", new BlockPos(20, 14, 20), 0);
		Flight.State s = Flight.State.initial(0);
		s.rotor = 1;
		a.setFlight(s);
		a.testInput = driver(0, 0, 0, 0, false);
		Pig pig = helper.spawn(EntityTypes.PIG, new BlockPos(20, 1, 22));
		pig.startRiding(a, true, true);
		helper.runAfterDelay(5, () -> {
			pig.stopRiding();
			if (pig.getY() < a.getY() - 1) helper.fail("dismounted to the ground (" + pig.getY() + ") from " + a.getY());
			helper.succeed();
		});
	}

	/** A parachute holds its owner's fall to parachute speed, and is packed away on landing. */
	@GameTest(maxTicks = 300, structure = "military-test:empty_large")
	public void parachuteHoldsTheFall(GameTestHelper helper) {
		Pig pig = helper.spawn(EntityTypes.PIG, new BlockPos(20, 20, 20));
		ParachuteEntity chute = ParachuteEntity.deploy(helper.getLevel(), pig);
		if (chute == null) helper.fail("no parachute");
		// The average sink over ten ticks (a single tick's speed depends on which entity ticks first).
		double[] y20 = new double[1];
		helper.runAfterDelay(20, () -> y20[0] = pig.getY());
		helper.runAfterDelay(30, () -> {
			double sink = (y20[0] - pig.getY()) / 10;
			if (sink > Flight.PARACHUTE_SINK + 0.05) helper.fail("falling at " + sink + " blocks per tick");
			if (!chute.isAlive()) helper.fail("the parachute closed in the air");
		});
		helper.succeedWhen(() -> {
			if (!pig.onGround()) helper.fail("still in the air");
			if (chute.isAlive()) helper.fail("the parachute is still open on the ground");
			if (pig.getHealth() < pig.getMaxHealth()) helper.fail("the pig was hurt by the landing");
		});
	}
}
