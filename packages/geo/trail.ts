import { segment, type Ground, type Point } from "./index.ts";

// Along-shore sighting order is from the walk. The longitudinal stations
// between the atrium and southern bend are inferred, without a GPS track.
export function trail(g: Ground) {
  const pts = g.lake;
  const start = pts.findIndex(
    ([x, z]) => x > -9 && x < -3 && z > 124 && z < 128,
  );
  const end = pts.findIndex(([x, z]) => x > 79 && x < 86 && z > 435 && z < 440);
  if (start < 0 || end <= start) throw Error("缺少东岸折线");
  const coast = pts.slice(start, end + 1);
  const met = [0];
  for (let i = 1; i < coast.length; i++)
    met.push(
      met[i - 1] +
        Math.hypot(
          coast[i][0] - coast[i - 1][0],
          coast[i][1] - coast[i - 1][1],
        ),
    );
  const total = met.at(-1)!;
  function shore(s: number) {
    const i = Math.max(
      1,
      met.findIndex((m) => s <= m),
    );
    const t = (s - met[i - 1]) / (met[i] - met[i - 1]),
      p = coast[i - 1],
      q = coast[i];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  }
  function axis(s: number) {
    const p = shore(Math.max(0.01, s - 6)),
      q = shore(Math.min(total, s + 6)),
      c = shore(s);
    const yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    return { x: c[0], z: c[1], yaw };
  }
  function at(s: number, d: number) {
    const { x, z, yaw } = axis(s);
    const X = x + Math.cos(yaw) * d,
      Z = z - Math.sin(yaw) * d;
    return [X, Z, g.height(X, Z)];
  }
  const width = (s: number) =>
    s < 88 ? 3.34 : s > 291 && s < 319 ? 3.2 : 1.31;
  const center = (s: number) =>
    s < 88 ? 5.31 : 3.98 + 0.44 * Math.sin(s * 0.094);
  const runs = [] as { a: Point; b: Point; kind: string }[];
  for (const [lo, hi, kind] of [
    [20, 71, "glass"],
    [177, 209, "wood"],
    [294, 316, "glass"],
  ] as const) {
    const d = kind === "wood" ? 1.92 : 1.53;
    for (let s = lo; s < hi; s++)
      runs.push({ a: at(s, d), b: at(s + 1, d), kind });
  }
  const benches = [113, 120, 127, 134, 142, 154, 163, 216, 225, 298, 310].map(
    (s) => {
      const { yaw } = axis(s);
      const d = center(s) + width(s) + 0.33;
      return { s, yaw, a: at(s - 1.65, d), b: at(s + 1.65, d), p: at(s, d) };
    },
  );
  function blocked(x: number, z: number) {
    if (x < -7 || z < 137 || z > 448 || x > 100) return false;
    return (
      runs.some(({ a, b, kind }) => {
        const q = segment(x, z, a, b);
        if (q.d < 0.17) return true;
        // +d on this shore always points inland. A landing search must not
        // place a pedestrian on the narrow strip behind a waterside railing.
        const width = kind === "wood" ? 1.92 : 1.53;
        if (q.d > width + 0.08) return false;
        const u = b[0] - a[0],
          v = b[1] - a[1];
        const along = ((x - q.x) * u + (z - q.z) * v) / Math.hypot(u, v);
        return Math.abs(along) < 0.13 && (x - q.x) * v - (z - q.z) * u < 0;
      }) || benches.some(({ a, b }) => segment(x, z, a, b).d < 0.48)
    );
  }
  return { at, axis, center, width, total, runs, benches, blocked };
}
