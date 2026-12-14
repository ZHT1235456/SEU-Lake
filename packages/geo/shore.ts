import { boundary, segment, type Ground, type Point } from "./index.ts";
import type { trail } from "./trail.ts";
import type { promenade } from "./promenade.ts";

type Band = { a: Point; b: Point; radius: number; name: string };
export function shoreAccess(
  g: Ground,
  east: ReturnType<typeof trail>,
  west: ReturnType<typeof promenade>,
) {
  // Locations are inferred from the order of features in the December walk.
  // All bands follow the same shoreline and rail centrelines as their meshes.
  const rails: Band[] = [
    ...east.runs.map((r) => ({
      ...r,
      radius: 0.17,
      name: r.kind === "glass" ? "玻璃栏杆" : "木栏杆",
    })),
    ...west.rails.map((r) => ({ ...r, radius: 0.16, name: "栈道扶手" })),
    ...east.benches.map((r) => ({ ...r, radius: 0.48, name: "座椅" })),
  ];
  const fence = g.site?.fence;
  if (fence) rails.push({ ...fence, radius: 0.24, name: "岸边网栏" });
  const reeds: Band[] = [];
  const trees = g.site!.bank.trees;
  const clearOfTrunks = (x: number, z: number) =>
    trees.every((p) => Math.hypot(x - p[0], z - p[1]) > 0.92);
  function strip(
    from: number,
    to: number,
    at: (s: number) => Point,
    radius: number,
    name: string,
  ) {
    let a = at(from);
    for (let i = from + 1; i <= to; i++) {
      const b = at(i);
      if (trees.every((p) => segment(p[0], p[1], a, b).d > radius + 0.1))
        reeds.push({ a, b, radius, name });
      a = b;
    }
  }
  // 03:07–04:01. Leave a break at the tree and low opening before the brick path.
  strip(92, 203, (s) => east.at(s, 0.88), 0.83, "密苇带");
  // 16:01–17:01. The boardwalk itself stays open above the vegetation.
  const westEdge = g.lake.filter(
    ([x, z]) => x > -105 && x < -80 && z >= 191 && z < 272,
  );
  function reedBank(z: number) {
    const i = westEdge.findIndex((p) => p[1] < z);
    if (i <= 0) throw Error("缺少西岸栈道岸线");
    const p = westEdge[i - 1],
      q = westEdge[i];
    return p[0] + ((q[0] - p[0]) * (z - p[1])) / (q[1] - p[1]);
  }
  strip(199, 258, (z) => [reedBank(z) - 0.77, z], 0.89, "栈道外苇带");

  // 09:54–10:41. Estimated on the southern bend, with clear gaps between beds.
  const beds: Band[] = [],
    planters: Band[] = [];
  for (const [start, end] of [
    [-10, 4],
    [8, 24],
    [27, 45],
  ]) {
    const at = (x: number, d: number) => {
      const q = boundary(x, 465, g.lake);
      const z = q.z + d;
      return [q.x, z, g.height(q.x, z)];
    };
    for (let x = start; x < end; x++)
      beds.push({
        a: at(x, 0.7),
        b: at(x + 1, 0.7),
        radius: 0.85,
        name: "挺水植物",
      });
    for (let x = start + 0.35; x + 1.6 < end; x += 2.95)
      planters.push({
        a: at(x, 1.92),
        b: at(x + 1.6, 1.92),
        radius: 0.39,
        name: "临湖花箱",
      });
  }
  const soft = [...planters, ...beds, ...reeds];
  const all = [...rails, ...soft];
  function hit(x: number, z: number, list: Band[]) {
    for (const r of list) {
      if (
        x < Math.min(r.a[0], r.b[0]) - r.radius ||
        x > Math.max(r.a[0], r.b[0]) + r.radius ||
        z < Math.min(r.a[1], r.b[1]) - r.radius ||
        z > Math.max(r.a[1], r.b[1]) + r.radius
      )
        continue;
      if (segment(x, z, r.a, r.b).d <= r.radius) return r.name;
    }
    return "";
  }
  function blocked(x: number, z: number) {
    return hit(x, z, soft);
  }
  // Check the carry path, including narrow rails between valid endpoints.
  function crossing(x: number, z: number, X: number, Z: number) {
    const steps = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / 0.09));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        name = hit(x + (X - x) * t, z + (Z - z) * t, all);
      if (name) return name;
    }
    return "";
  }
  return {
    reeds,
    reedBank,
    clearOfTrunks,
    beds,
    planters,
    rails,
    blocked,
    crossing,
  };
}
