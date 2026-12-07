package dk.ulfen.military.vehicle;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.jspecify.annotations.Nullable;

/** Vehicle data generated from the shared specs by tools/build.mjs (resource /military/vehicles.json). */
public final class VehicleSpec {
	public String id;
	public String group;
	/** the item it drops when broken (null: the drone, which goes with its station) */
	public @Nullable String item;
	/** flown from its station, through its camera */
	public boolean remote;
	/** a drone station: the id of the drone it flies */
	public @Nullable String controls;
	/** how far a drone may fly from its station (blocks) */
	public double range;
	/** where a drone's camera is (blocks, entity space, +z forward) */
	public double @Nullable [] lens;
	public @Nullable Gun gun;
	public float scale;
	public float width;
	public float height;
	public float health;
	public float mass;
	public float camera;
	/** entity-space seat positions (blocks, +z forward) */
	public List<double[]> seats;
	/** hitting something faster than this (blocks/tick) damages the vehicle */
	public double crash;
	public Flight.Params flight;

	/** A gun: where the turret turns (entity space, blocks), the barrel's length, the shell. */
	public static final class Gun {
		public double[] pivot;
		public double length, speed;
		public float damage, splash;
	}

	public boolean isBalloon() {
		return "balloon".equals(flight.kind);
	}

	public boolean isHeli() {
		return "heli".equals(flight.kind);
	}

	public boolean isGround() {
		return "ground".equals(flight.kind);
	}

	public boolean isFixed() {
		return "fixed".equals(flight.kind);
	}

	public static List<VehicleSpec> load() {
		try (var in = VehicleSpec.class.getResourceAsStream("/military/vehicles.json")) {
			if (in == null) throw new IllegalStateException("missing /military/vehicles.json - run `npm run build` first");
			return new Gson().fromJson(new InputStreamReader(in, StandardCharsets.UTF_8), new TypeToken<List<VehicleSpec>>() {}.getType());
		} catch (java.io.IOException e) {
			throw new RuntimeException(e);
		}
	}
}
