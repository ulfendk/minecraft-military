// The body plan the soldiers are built from (taken from the family's Star Knights mod), made of
// blocks. `humanoid()` gives it human proportions.
//
// Coordinates are Bedrock geometry pixels (16 per block, y up, the being faces
// -z, +x is its left side). Bone names match the biped() animations in anim.mjs:
// root, body, chest, neck, head, jaw, arm_l/r, forearm_l/r, leg_l/r, shin_l/r,
// foot_l/r, tail, tail2, wing_l/r, and trail1..n when floating.

/** Even number of pixels, at least `min`. */
const even = (n, min = 2) => Math.max(min, Math.round(n / 2) * 2);

/**
 * Build a monster body. Returns { bones, at } where `at` holds anchor points
 * (y of the hips, chest top, head box...) for adding horns, crests and the like.
 */
export function giant(o = {}) {
  const {
    // Legs: thigh, shin and a flat foot. legW should be even.
    legW = 6, legGap = 2, thighH = 12, shinH = 11, footH = 3, footL = 9, shinW: shinWidth,
    // Hips, and the chest that leans forward from them.
    pelvisW = 14, pelvisH = 8, pelvisD = 9,
    chestW = 20, chestH = 18, chestD = 12, lean = 8,
    // Head: how far it sinks into the shoulders and how far it juts forward.
    headW = 10, headH = 10, headD = 9, headSink = 2, headFwd = 2, headMarks = [],
    jaw = null, // { w, h, d, open }
    // Arms hang from the shoulders; forearms end in a hand block.
    armW = 6, upperH = 16, foreW = armW, foreH = 15, handW = foreW + 2, handH = 6, armSplay = 6,
    shoulder = null, // { w, h } pads over the shoulders
    claws = null, // { n, len } claws under the hands
    // Floating instead of legs: trail segments [w, h, d] from the hips down.
    float = false, trail = [[12, 10, 9], [8, 8, 7], [4, 7, 4]], hover = 6,
    tail = null, // { w, l, tip? }
    wings = null, // { span, h }
  } = o;

  const shinW = shinWidth ?? even(legW - 2);
  const hipY = float ? hover + trail.reduce((s, [, h]) => s + h - 1, 0) + 3 : footH + shinH + thighH;
  const bodyTop = hipY - 3 + pelvisH;
  const chestTop = bodyTop - 2 + chestH;
  const headBottom = chestTop - headSink;
  const headFront = -headD / 2 - headFwd;
  const shoulderY = chestTop - 3;
  const ax = chestW / 2 + armW / 2 - 1;

  const bones = [
    { name: 'root', pivot: [0, 0, 0] },
    { name: 'body', parent: 'root', pivot: [0, hipY, 0], cubes: [{ origin: [-pelvisW / 2, hipY - 3, -pelvisD / 2], size: [pelvisW, pelvisH, pelvisD], mat: 'body' }] },
    { name: 'chest', parent: 'body', pivot: [0, bodyTop - 1, 0], rotation: [lean, 0, 0], cubes: [{ origin: [-chestW / 2, bodyTop - 2, -chestD / 2], size: [chestW, chestH, chestD], mat: 'body' }] },
    // The neck undoes the lean so the head looks straight ahead.
    { name: 'neck', parent: 'chest', pivot: [0, chestTop, -1], rotation: [-lean, 0, 0] },
    { name: 'head', parent: 'neck', pivot: [0, chestTop, -1], cubes: [{ origin: [-headW / 2, headBottom, headFront], size: [headW, headH, headD], mat: 'head', marks: headMarks }] },
  ];

  if (jaw) {
    const jw = jaw.w ?? headW - 2, jh = jaw.h ?? 3, jd = jaw.d ?? headD - 2;
    bones.push({
      name: 'jaw', parent: 'head', pivot: [0, headBottom + 1, headFront + jd], rotation: [jaw.open ?? 8, 0, 0],
      cubes: [{ origin: [-jw / 2, headBottom - jh + 1, headFront - (jaw.out ?? 0)], size: [jw, jh, jd], mat: 'jaw' }],
    });
  }

  // Arms
  for (const side of [1, -1]) {
    const s = side > 0 ? 'l' : 'r';
    const x = side * ax;
    const elbowY = shoulderY - upperH + 1;
    const wristY = elbowY - foreH;
    const armCubes = [{ origin: [x - armW / 2, elbowY - 1, -armW / 2], size: [armW, upperH + 2, armW], mat: 'limb' }];
    if (shoulder) {
      const sw = shoulder.w ?? armW + 4, sh = shoulder.h ?? 6;
      armCubes.push({ origin: [x - sw / 2, shoulderY - sh + 4, -sw / 2], size: [sw, sh, sw], mat: 'shoulder' });
    }
    const foreCubes = [
      { origin: [x - foreW / 2, wristY, -foreW / 2], size: [foreW, foreH, foreW], mat: 'limb' },
      { origin: [x - handW / 2, wristY - handH + 1, -handW / 2], size: [handW, handH, handW], mat: 'hand' },
    ];
    if (claws) {
      const n = claws.n ?? 3, len = claws.len ?? 3;
      for (let k = 0; k < n; k++) {
        const cx = x - handW / 2 + (k * (handW - 1)) / Math.max(1, n - 1);
        foreCubes.push({ origin: [cx, wristY - handH + 1 - len, -handW / 2], size: [1, len, 1], mat: 'claw' });
      }
    }
    bones.push(
      { name: `arm_${s}`, parent: 'chest', pivot: [x, shoulderY, 0], rotation: [-lean, 0, side * -armSplay], cubes: armCubes },
      { name: `forearm_${s}`, parent: `arm_${s}`, pivot: [x, elbowY, 0], rotation: [-10, 0, 0], cubes: foreCubes },
    );
  }

  // Legs, or a trail of wisps
  if (float) {
    let parent = 'body', top = hipY - 2;
    trail.forEach(([w, h, d], k) => {
      const name = `trail${k + 1}`;
      bones.push({ name, parent, pivot: [0, top, 0], cubes: [{ origin: [-w / 2, top - h, -d / 2], size: [w, h, d], mat: 'trail' }] });
      parent = name;
      top = top - h + 1;
    });
  } else {
    for (const side of [1, -1]) {
      const s = side > 0 ? 'l' : 'r';
      const x = side * (legGap / 2 + legW / 2);
      bones.push(
        { name: `leg_${s}`, parent: 'body', pivot: [x, hipY, 0], cubes: [{ origin: [x - legW / 2, footH + shinH - 1, -legW / 2], size: [legW, thighH + 1, legW], mat: 'limb' }] },
        { name: `shin_${s}`, parent: `leg_${s}`, pivot: [x, footH + shinH, 0], cubes: [{ origin: [x - shinW / 2, footH, -shinW / 2], size: [shinW, shinH, shinW], mat: 'limb' }] },
        { name: `foot_${s}`, parent: `shin_${s}`, pivot: [x, footH, 0], cubes: [{ origin: [x - legW / 2, 0, shinW / 2 + 1 - footL], size: [legW, footH, footL], mat: 'foot' }] },
      );
    }
  }

  if (tail) {
    const w = tail.w ?? 3, l = tail.l ?? 12, z = pelvisD / 2 - 1;
    const l1 = Math.ceil(l / 2), l2 = l - l1;
    bones.push(
      { name: 'tail', parent: 'body', pivot: [0, hipY, z], rotation: [45, 0, 0], cubes: [{ origin: [-w / 2, hipY - l1, z], size: [w, l1 + 1, w], mat: 'tail' }] },
      {
        name: 'tail2', parent: 'tail', pivot: [0, hipY - l1 + 1, z + w / 2], rotation: [-25, 0, 0],
        cubes: [
          { origin: [-(w - 1) / 2, hipY - l1 - l2 + 1, z + 0.5], size: [w - 1, l2, w - 1], mat: 'tail' },
          ...(tail.tip ? [{ origin: [-tail.tip / 2, hipY - l1 - l2 - tail.tip + 2, z + (w - 1) / 2 - 0.5], size: [tail.tip, tail.tip, 1], mat: 'tailtip' }] : []),
        ],
      },
    );
  }

  if (wings) {
    const span = wings.span ?? 18, h = wings.h ?? 16;
    const y = chestTop - 3, z = chestD / 2 - 1;
    for (const side of [1, -1]) {
      const s = side > 0 ? 'l' : 'r';
      const x0 = side > 0 ? 3 : -3 - span;
      bones.push({
        name: `wing_${s}`, parent: 'chest', pivot: [side * 3, y, z], rotation: [-15, side * 30, side * -20],
        cubes: [
          { origin: [x0, y - 1, z - 0.5], size: [span, 2, 2], mat: 'wingbone' },
          { origin: [x0, y - h + 1, z], size: [span, h - 1, 1], mat: 'wing' },
        ],
      });
    }
  }

  return {
    bones,
    at: { hipY, bodyTop, chestTop, headBottom, headTop: headBottom + headH, headFront, headW, headD, chestD, chestW, shoulderY, ax },
  };
}

/** Add cubes to a bone of a model (horns, crests, crystals...). Returns the model. */
export function addCubes(model, boneName, cubes) {
  const b = model.bones.find((x) => x.name === boneName);
  if (!b) throw new Error(`No bone "${boneName}"`);
  b.cubes = [...(b.cubes ?? []), ...cubes];
  return model;
}

/**
 * A human-sized biped, about 30 pixels (1.9 blocks) tall with the defaults. Takes the
 * same options as giant(); `scale` multiplies the defaults for taller or shorter folk.
 */
export function humanoid(o = {}) {
  const s = o.scale ?? 1;
  const n = (v) => Math.max(1, Math.round(v * s));
  return giant({
    legW: n(4), shinW: n(4), legGap: 0, thighH: n(6), shinH: n(6), footH: 1, footL: n(5),
    pelvisW: n(8), pelvisH: n(4), pelvisD: n(4),
    chestW: n(8), chestH: n(10), chestD: n(4), lean: 0,
    headW: 8, headH: 8, headD: 8, headSink: 0, headFwd: 0,
    armW: n(3), upperH: n(6), foreW: n(3), foreH: n(5), handW: n(3), handH: 2, armSplay: 3,
    ...o,
  });
}

const find = (model, name) => model.bones.find((b) => b.name === name);

/**
 * Put a rifle in the right hand: the arm raised to aim forward, the barrel along the forearm.
 * Materials: gun, gun_dark (and `stock`, the wooden butt).
 */
export function holdRifle(model, { length = 14, side = 'r' } = {}) {
  const fore = find(model, `forearm_${side}`);
  const arm = find(model, `arm_${side}`);
  const hand = fore.cubes.find((c) => c.mat === 'hand') ?? fore.cubes[fore.cubes.length - 1];
  const [hx, hy, hz] = hand.origin;
  const [hw, hh, hd] = hand.size;
  const cx = hx + hw / 2, cy = hy + hh / 2, cz = hz + hd / 2;
  // Raised to the front: the forearm's -y points forward, +z points down.
  arm.rotation[0] = -80;
  fore.rotation[0] = 0;
  fore.cubes.push(
    { origin: [cx - 1, hy - length + 2, cz - 1.5], size: [2, length - 2, 3], mat: 'gun' },
    { origin: [cx - 0.5, hy - length + 1, cz - 1], size: [1, 1, 2], mat: 'gun_dark' },
    { origin: [cx - 1, cy - 1, cz + 1.5], size: [2, 2, 3], mat: 'gun_dark' },
    { origin: [cx - 1, cy + 1, cz - 1.5], size: [2, 4, 3], mat: 'stock' },
  );
  return model;
}
