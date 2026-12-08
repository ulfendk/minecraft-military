package dk.ulfen.military.soldier;

import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.List;

import com.google.gson.Gson;
import com.google.gson.reflect.TypeToken;

/** A soldier from soldiers.json (generated from src/soldiers.mjs, like the Bedrock entity). */
public record SoldierSpec(String id, float health, float speed, float followRange, boolean chute, boolean swims,
		List<Float> interval, float range, Round round, Sounds sounds, List<String> animations) {

	/** The training round: damage (below a skeleton's arrow), speed, spread, gravity. */
	public record Round(float damage, float speed, float spread, float gravity) {}

	public record Sounds(String hurt, String death, String step) {}

	public static List<SoldierSpec> load() {
		try (var in = SoldierSpec.class.getResourceAsStream("/military/soldiers.json")) {
			if (in == null) throw new IllegalStateException("missing /military/soldiers.json - run `npm run build` first");
			return new Gson().fromJson(new InputStreamReader(in, StandardCharsets.UTF_8), new TypeToken<List<SoldierSpec>>() {}.getType());
		} catch (java.io.IOException e) {
			throw new RuntimeException(e);
		}
	}
}
