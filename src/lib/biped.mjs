// Keyframed animations for the soldiers (bones from humanoid.mjs): walk, run, idle, a recoil
// when they fire and a swimming stroke. Plain keyframes, so GeckoLib on the Java edition reads
// the same files. Taken from the family's Star Knights mod.
//
// Rotation convention (Bedrock): +x pitches a bone's front (-z) downwards and swings a hanging
// leg backwards; +z rolls towards the right.
import { NS } from './constants.mjs';

const r = (n) => Math.round(n * 100) / 100;
const TAU = Math.PI * 2;

/** Sample f(phase in [0,1)) into n keyframes over `length` seconds (looping). */
function cycle(length, n, f) {
  const out = {};
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * length;
    out[r(t).toFixed(2)] = f((k % n) / n).map(r);
  }
  return out;
}

const sin = (phase, offset = 0) => Math.sin((phase + offset) * TAU);

/** Merge bone channels (later wins per channel). */
function bones(...parts) {
  const out = {};
  for (const p of parts) {
    for (const [bone, channels] of Object.entries(p)) {
      if (!bone || bone === 'undefined') continue;
      out[bone] = { ...(out[bone] ?? {}), ...channels };
    }
  }
  return out;
}

const loop = (length, b) => ({ loop: true, animation_length: length, bones: b });
const once = (length, b) => ({ animation_length: length, bones: b });

// ---------------------------------------------------------------- body plans

/**
 * Upright two-legged walkers (every monster built with giant.mjs): legs
 * (leg -> shin -> foot), long arms (arm -> forearm), a leaning chest, head, jaw and tail.
 * Arms swing opposite to the leg on the same side. Angles add to the model's rest pose.
 */
export function biped(o = {}) {
  const B = {
    body: 'body', chest: 'chest', head: 'head', jaw: 'jaw',
    legL: 'leg_l', legR: 'leg_r', shinL: 'shin_l', shinR: 'shin_r', footL: 'foot_l', footR: 'foot_r',
    armL: 'arm_l', armR: 'arm_r', foreL: 'forearm_l', foreR: 'forearm_r',
    tail: 'tail', tail2: 'tail2', earL: 'ear_l', earR: 'ear_r',
    ...(o.bones ?? {}),
  };
  const n = 8;
  const swing = o.swing ?? 28;

  const stride = (len, amp, lean = 0) => bones(
    { [B.legL]: { rotation: cycle(len, n, (p) => [amp * sin(p), 0, 0]) } },
    { [B.legR]: { rotation: cycle(len, n, (p) => [amp * sin(p, 0.5), 0, 0]) } },
    // The knee bends while the leg comes forward, and the foot stays flat-ish.
    { [B.shinL]: { rotation: cycle(len, n, (p) => [amp * 0.9 * Math.max(0, sin(p, 0.25)), 0, 0]) } },
    { [B.shinR]: { rotation: cycle(len, n, (p) => [amp * 0.9 * Math.max(0, sin(p, 0.75)), 0, 0]) } },
    { [B.footL]: { rotation: cycle(len, n, (p) => [-amp * 0.5 * sin(p), 0, 0]) } },
    { [B.footR]: { rotation: cycle(len, n, (p) => [-amp * 0.5 * sin(p, 0.5), 0, 0]) } },
    { [B.armL]: { rotation: cycle(len, n, (p) => [-amp * 0.8 * sin(p), 0, 0]) } },
    { [B.armR]: { rotation: cycle(len, n, (p) => [-amp * 0.8 * sin(p, 0.5), 0, 0]) } },
    { [B.foreL]: { rotation: cycle(len, n, (p) => [-10 - 10 * Math.max(0, -sin(p)), 0, 0]) } },
    { [B.foreR]: { rotation: cycle(len, n, (p) => [-10 - 10 * Math.max(0, -sin(p, 0.5)), 0, 0]) } },
    { [B.body]: { position: cycle(len, n, (p) => [0, -0.8 * Math.abs(sin(p)), 0]), rotation: cycle(len, n, (p) => [0, 4 * sin(p), 0]) } },
    { [B.chest]: { rotation: cycle(len, n, (p) => [lean + 2 * sin(p * 2), -3 * sin(p), 0]) } },
    { [B.tail]: { rotation: cycle(len, n, (p) => [0, 10 * sin(p), 0]) } },
  );

  const walkLen = o.walkLength ?? 1.1;
  const runLen = o.runLength ?? 0.6;
  return {
    walk: loop(walkLen, stride(walkLen, swing)),
    run: loop(runLen, stride(runLen, swing * 1.5, 12)),
    idle: loop(3, bones(
      // Heavy breathing and a slow sway of the arms and tail.
      { [B.chest]: { rotation: cycle(3, n, (p) => [2 * sin(p), 0, 0]), scale: cycle(3, n, (p) => [1 + 0.02 * sin(p), 1, 1 + 0.03 * sin(p)]) } },
      { [B.armL]: { rotation: cycle(3, n, (p) => [3 * sin(p, 0.2), 0, -2 - 2 * sin(p)]) } },
      { [B.armR]: { rotation: cycle(3, n, (p) => [3 * sin(p, 0.7), 0, 2 + 2 * sin(p)]) } },
      { [B.tail]: { rotation: cycle(3, n, (p) => [0, 12 * sin(p), 0]) } },
      { [B.tail2]: { rotation: cycle(3, n, (p) => [0, 10 * sin(p, -0.2), 0]) } },
      { [B.earL]: { rotation: cycle(3, n, (p) => [0, 0, 6 * Math.max(0, sin(p * 2, 0.1))]) } },
      { [B.jaw]: { rotation: cycle(3, n, (p) => [4 + 4 * Math.max(0, sin(p)), 0, 0]) } },
    )),
    // Raise both clawed arms, then rake them down.
    attack: once(0.6, bones({
      [B.armL]: { rotation: { '0.0': [0, 0, 0], '0.2': [-120, 0, -15], '0.35': [10, 0, 0], '0.6': [0, 0, 0] } },
      [B.armR]: { rotation: { '0.0': [0, 0, 0], '0.25': [-120, 0, 15], '0.4': [10, 0, 0], '0.6': [0, 0, 0] } },
      [B.chest]: { rotation: { '0.0': [0, 0, 0], '0.2': [-10, 0, 0], '0.38': [15, 0, 0], '0.6': [0, 0, 0] } },
      [B.jaw]: { rotation: { '0.0': [0, 0, 0], '0.2': [30, 0, 0], '0.45': [30, 0, 0], '0.6': [0, 0, 0] } },
    })),
    // Straighten up, throw the head back and howl at the moon.
    howl: once(3.0, bones({
      [B.chest]: { rotation: { '0.0': [0, 0, 0], '0.5': [-25, 0, 0], '2.5': [-25, 0, 0], '3.0': [0, 0, 0] } },
      [B.head]: { rotation: { '0.0': [0, 0, 0], '0.5': [-45, 0, 0], '2.5': [-50, 0, 0], '3.0': [0, 0, 0] } },
      [B.jaw]: { rotation: { '0.0': [0, 0, 0], '0.5': [35, 0, 0], '2.5': [35, 0, 0], '3.0': [0, 0, 0] } },
      [B.armL]: { rotation: { '0.0': [0, 0, 0], '0.5': [10, 0, -25], '2.5': [10, 0, -25], '3.0': [0, 0, 0] } },
      [B.armR]: { rotation: { '0.0': [0, 0, 0], '0.5': [10, 0, 25], '2.5': [10, 0, 25], '3.0': [0, 0, 0] } },
    })),
  };
}
/** The soldier set: the biped gait with the rifle arm held still, a recoil, and swimming. */
export function soldierAnims(model) {
  const names = new Set(model.bones.map((b) => b.name));
  const base = biped({ swing: 26, walkLength: 0.9, runLength: 0.55 });
  const out = { idle: base.idle, walk: base.walk, run: base.run };
  for (const a of Object.values(out)) for (const b of ['arm_r', 'forearm_r', 'tail', 'tail2', 'ear_l', 'ear_r', 'jaw']) delete a.bones[b];
  out.attack = once(0.3, bones({
    arm_r: { rotation: { '0.0': [0, 0, 0], '0.05': [-8, 0, 0], '0.3': [0, 0, 0] } },
    chest: { rotation: { '0.0': [0, 0, 0], '0.05': [-3, 0, 0], '0.3': [0, 0, 0] } },
  }));
  // Lying forward in the water with a flutter kick.
  const n = 8;
  out.swim = loop(0.8, bones(
    { body: { rotation: cycle(0.8, n, () => [70, 0, 0]), position: cycle(0.8, n, () => [0, -8, 0]) } },
    { leg_l: { rotation: cycle(0.8, n, (p) => [18 * sin(p), 0, 0]) } },
    { leg_r: { rotation: cycle(0.8, n, (p) => [18 * sin(p, 0.5), 0, 0]) } },
    { arm_l: { rotation: cycle(0.8, n, (p) => [-150 + 10 * sin(p), 0, -10]) } },
    { head: { rotation: cycle(0.8, n, () => [-55, 0, 0]) } },
  ));
  for (const a of Object.values(out)) for (const b of Object.keys(a.bones)) if (!names.has(b)) delete a.bones[b];
  return out;
}

/** One soldier's animations as a Bedrock (and GeckoLib) animation file. */
export function soldierAnimationFile(id, anims) {
  const out = {};
  for (const [name, a] of Object.entries(anims)) out[`animation.${NS}.${id}.${name}`] = a;
  return { format_version: '1.8.0', animations: out };
}
