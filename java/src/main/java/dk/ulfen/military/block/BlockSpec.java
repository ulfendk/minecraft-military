package dk.ulfen.military.block;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import org.jspecify.annotations.Nullable;

/** A defence block, generated from src/blocks.mjs (resource /military/blocks.json). */
public final class BlockSpec {
	public String id;
	public String sound;
	public float hardness;
	public int light;
	public boolean facing;
	/** full, none, shape (the cubes) or tall (a fence-high box no vehicle climbs) */
	public String collision;
	/** slows and scratches like a sweet berry bush; tanks crush it */
	public boolean wire;
	public boolean cutout;
	/** the outline, in block pixels: x0, y0, z0, x1, y1, z1 (facing north) */
	public double[] outline;
	public double @Nullable [][] shape;

	public static List<BlockSpec> load() {
		try (var in = BlockSpec.class.getResourceAsStream("/military/blocks.json")) {
			if (in == null) throw new IllegalStateException("missing /military/blocks.json - run `npm run build` first");
			return new Gson().fromJson(new InputStreamReader(in, StandardCharsets.UTF_8), new TypeToken<List<BlockSpec>>() {}.getType());
		} catch (java.io.IOException e) {
			throw new RuntimeException(e);
		}
	}
}
