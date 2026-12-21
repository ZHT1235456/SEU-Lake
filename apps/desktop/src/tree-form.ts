import { Vector3 } from "three";
import type { Tree } from "../../../packages/geo/grove.ts";
import { rng } from "../../../packages/geo/random.ts";

// The same local skeleton drives bark, branch forks, leaf clusters and willow
// curtains. World position does not affect its random stream or proportions.
type Limb = { a: Vector3; b: Vector3; diameter: number };
type Shoot = { tip: Vector3; angle: number; size: number };
export function treeKind({ id, tone }: Tree, onVerge = false) {
  const willow = id.startsWith("north:willow:");
  const row = onVerge || id.startsWith("north:street:");
  const low = id === "north:winter:rockery";
  const winter =
    id.startsWith("north:winter:") ||
    (!row && !id.startsWith("north:") && tone === 2);
  return { willow, row, low, winter };
}
export function treeForm(tree: Tree, kind = treeKind(tree)) {
  const { id, scale: h } = tree;
  const { willow, row, low, winter } = kind;
  const seed = [...id].reduce(
    (s, c) => Math.imul(s ^ c.charCodeAt(0), 16777619),
    2166136261,
  );
  const r = rng(seed);
  const phase = 2 * Math.PI * r(),
    lean = (r() - 0.5) * (willow ? 0.22 : 0.18);
  const diameter = h * (willow ? 0.051 : row ? 0.035 : 0.032 + 0.009 * r());
  const rise =
    h *
    (low ? 0.14 : willow ? 0.36 : row ? 0.38 + 0.055 * r() : 0.32 + 0.12 * r());
  const spread =
    h *
    (low
      ? 0.34
      : willow
        ? 0.36
        : row
          ? 0.393 + 0.076 * r()
          : 0.335 + 0.093 * r());
  // Matches the trunk's local centreline, including lean and the root flare.
  const spine = (t: number) => {
    const u = diameter * bendAt(t);
    const x = u * Math.cos(lean) - rise * t * Math.sin(lean);
    return new Vector3(
      x * Math.cos(phase),
      rise * t * Math.cos(lean) + u * Math.sin(lean) - 0.115,
      -x * Math.sin(phase),
    );
  };
  const limbs: Limb[] = [],
    shoots: Shoot[] = [],
    hearts: Shoot[] = [],
    understorey: Shoot[] = [],
    sprays: Shoot[] = [];
  function extend(
    from: Vector3,
    a: number,
    d: number,
    level: number,
    w: number,
  ) {
    const b = new Vector3(
      from.x + Math.sin(a) * d,
      level,
      from.z + Math.cos(a) * d,
    );
    limbs.push({ a: from, b, diameter: w });
    return b;
  }
  const n = willow ? 6 : 5;
  const rr = rng(seed ^ 9540891);
  for (let i = 0; i < n; i++) {
    const a = phase + i * 2.4 + 0.71 * (r() - 0.5);
    const foot = spine(
      i === 0 ? 1 : low ? 0.25 + 0.63 * r() : 0.64 + 0.31 * r(),
    );
    const length = spread * (i === 0 ? 0.29 : 0.54 + 0.51 * r());
    const level =
      h * (i === 0 ? 0.846 : willow ? 0.49 + 0.348 * r() : 0.592 + 0.211 * r());
    const w = diameter * (i === 0 ? 0.65 : 0.38 + 0.18 * r());
    const knee = extend(
      foot,
      a + 0.72 * (r() - 0.5),
      length * (0.19 + 0.26 * r()),
      foot.y + 0.39 * (level - foot.y),
      w,
    );
    const knuckle = extend(
      knee,
      a - 0.24,
      length * 0.32,
      foot.y + 0.72 * (level - foot.y),
      w * 0.64,
    );
    const end = extend(knuckle, a + 0.31, length * 0.33, level, w * 0.38);
    hearts.push({ tip: end, angle: a, size: 0.83 + 0.32 * r() });
    if (low)
      for (const tip of [knee, knuckle]) {
        understorey.push({ tip, angle: a - 0.78, size: 1 });
        understorey.push({ tip, angle: a + 0.57, size: 1 });
      }
    // One high leader, two uneven lateral sprays and an outboard tip.
    for (let j = 0; j < 4; j++) {
      const b =
        a +
        (j === 0 ? -1.17 : j === 1 ? 1.25 : j === 2 ? -0.49 : 0.36) +
        0.47 * (r() - 0.5);
      const src = j === 0 ? knee : j === 1 ? knuckle : end;
      const target = Math.min(
        0.935 * h,
        Math.max(level + h * (j < 2 ? -0.156 : 0.008), src.y) +
          h * (0.017 + 0.126 * r()),
      );
      const d = spread * (j < 2 ? 0.38 + 0.29 * r() : 0.11 + 0.18 * r());
      const elbow = extend(
        src,
        b - 0.29 * r(),
        d * 0.52,
        src.y + 0.55 * (target - src.y) + (willow ? 0.028 * h : 0),
        w * (j < 2 ? 0.31 : 0.19),
      );
      const tip = extend(
        elbow,
        b + 0.33,
        d * 0.48,
        target,
        w * (j < 2 ? 0.15 : 0.093),
      );
      shoots.push({ tip, angle: b, size: 0.76 + 0.41 * r() });
      if (willow) {
        // The 14:42 close-up has droppers along each arm as well as at
        // its ends. Keep those attachment points in the skeleton.
        for (const node of [elbow, tip]) {
          const side = b + (rr() - 0.5) * 2.92;
          const fork = extend(
            node,
            side,
            spread * (0.097 + 0.184 * rr()),
            node.y + (0.081 * rr() - 0.047) * h,
            w * 0.07,
          );
          sprays.push({ tip: fork, angle: side, size: 0.39 + 0.59 * rr() });
          sprays.push({ tip: node, angle: b, size: 0.46 + 0.69 * rr() });
        }
      }
      if (winter) {
        const fork = extend(
          elbow,
          b - 1.13,
          0.2 * spread,
          Math.min(0.988 * h, target + 0.044 * h),
          w * 0.09,
        );
        extend(
          fork,
          b - 0.6,
          0.09 * spread,
          Math.min(h, fork.y + 0.037 * h),
          w * 0.05,
        );
      }
    }
  }
  return {
    willow,
    row,
    low,
    winter,
    diameter,
    rise,
    spread,
    phase,
    lean,
    limbs,
    shoots,
    hearts,
    understorey,
    sprays,
    seed,
  };
}

export function bendAt(t: number) {
  return 0.21 * t * t - 0.123 * Math.sin(t * 5.6);
}
