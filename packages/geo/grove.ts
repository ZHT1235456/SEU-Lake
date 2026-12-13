import { segment, type Ground } from "./index.ts";
import type { Paths } from "./paths.ts";
export type Tree = {
  id: string;
  position: number[];
  scale: number;
  tone: number;
};
export function rng(n: number) {
  return () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function grove(g: Ground, roads: Paths, center?: number[]) {
  const byCell = new Map<string, Paths["strips"]>();
  for (const s of roads.strips) {
    const x = Math.floor(s.a[0] / 32),
      z = Math.floor(s.a[1] / 32);
    for (let i = x - 1; i <= x + 1; i++)
      for (let j = z - 1; j <= z + 1; j++) {
        const k = i + "," + j;
        if (!byCell.has(k)) byCell.set(k, []);
        byCell.get(k)!.push(s);
      }
  }
  const trees: Tree[] = [];
  function add(id: string, x: number, z: number, h: number, tone: number) {
    if (g.height(x, z) < 0.47 || g.building(x, z, 2)) return;
    if (
      byCell
        .get(Math.floor(x / 32) + "," + Math.floor(z / 32))
        ?.some((s) => segment(x, z, s.a, s.b).d < s.width * 0.5 + 1.4)
    )
      return;
    trees.push({ id, position: [x, z], scale: h, tone });
  }
  for (let i = -43; i < 43; i++)
    for (let j = -35; j < 64; j++) {
      const r = rng(Math.imul(i, 73856093) ^ Math.imul(j, 19349663));
      const x = (i + r()) * 13,
        z = (j + r()) * 13;
      if (center && Math.hypot(x - center[0], z - center[1]) >= 50) continue;
      const d = g.distance(x, z);
      if (
        d < 2 ||
        d > 320 ||
        r() > (d < 28 ? 0.89 : 0.46 + 0.26 * Math.sin(i * 0.48 + j * 0.24))
      )
        continue;
      if (x > -100 && x < 42 && z > 174 && z < 196) continue;
      add("tree:" + i + ":" + j, x, z, 4 + 8 * r(), Math.floor(r() * 5));
    }
  add("west:north", -83, 176, 9, 1);
  add("west:south", -87, 193, 8, 2);
  return trees;
}
