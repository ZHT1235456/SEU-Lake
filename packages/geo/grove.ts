import { streamPlanting } from "./stream-planting.ts";
import { rng } from "./random.ts";
import { segment, type Ground } from "./index.ts";
import { local, lateral, offsets } from "./library.ts";
import type { Paths } from "./paths.ts";
export type Tree = {
  id: string;
  position: number[];
  scale: number;
  tone: number;
};
export { rng } from "./random.ts";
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
  // Include neighbouring candidates when testing the spacing at the edge
  // of a local regeneration. Trim the extra ring after placement.
  const searchRadius = roads.library ? 56 : 50;
  function add(id: string, x: number, z: number, h: number, tone: number) {
    if (roads.library && x > 145 && z > 485) {
      const [u, v] = local(x, z);
      if (
        (Math.abs(u) < 200 && v > -47 && v < 159) ||
        (Math.abs(u) < 45 && v > -110 && v <= -47)
      )
        return;
    }
    if (
      g.site?.field &&
      id.startsWith("tree:") &&
      ((x > -115 && x < -54 && z > 136 && z < 264) ||
        (x > -8 && x < 72 && z > 130 && z < 217))
    )
      return;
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
      if (center && Math.hypot(x - center[0], z - center[1]) >= searchRadius)
        continue;
      const d = g.distance(x, z);
      if (
        d < 2 ||
        d > 320 ||
        r() > (d < 28 ? 0.89 : 0.46 + 0.26 * Math.sin(i * 0.48 + j * 0.24))
      )
        continue;
      if (x > -100 && x < 42 && z > 174 && z < 196) continue;
      if (roads.east && x > -7 && x < 100 && z > 205 && z < 441 && d < 9)
        continue;
      if (g.site) {
        const { bank, terrace } = g.site;
        const { along, inland } = bank.coordinates(x, z);
        if (Math.abs(along) < 17 && inland < 12 && inland > 0) continue;
        if (
          x > -7 &&
          x < terrace.front + 1 &&
          z > terrace.start - 3 &&
          z < terrace.end + 3
        )
          continue;
      }
      add("tree:" + i + ":" + j, x, z, 4 + 8 * r(), Math.floor(r() * 5));
    }
  if (roads.library && g.map.library) {
    // The north-side walk shows a near-continuous avenue behind an open
    // strip of grass. Keep a separate stable id for each bank and station.
    const chain = g.map.library.channel,
      edge = offsets(chain);
    for (let i = 1; i < 57; i++) {
      for (const side of [-1, 1]) {
        const rand = rng(3035 + 17 * i + side);
        const park = i > 34;
        const willow = side === 1 && [7, 14, 25, 32, 41, 48, 55].includes(i);
        if (!willow && side === 1 && i % 2 === 0 && !park) continue;
        if (i === 18 || i === 19) continue; // stone garden between the pair
        const distance = willow
          ? 4.18
          : side < 0
            ? 8.55 + rand() * 1.65
            : park
              ? 4.7 + rand() * 2.6
              : 6.48 + rand() * 0.4;
        const [x, z] = lateral(chain, edge, i, side * (chain[i][2] + distance));
        if (center && Math.hypot(x - center[0], z - center[1]) >= 53.1)
          continue;
        if (
          roads.library.northBridges.some((b) => {
            const [s, l] = b.local(x, z);
            return Math.abs(l) < b.side + 1.8 && Math.abs(s) < b.half + 6;
          }) ||
          g.distance(x, z) < 2.3
        )
          continue;
        if (
          trees.some(
            (t) =>
              !t.id.startsWith("north:") &&
              Math.hypot(t.position[0] - x, t.position[1] - z) < 2.65,
          )
        )
          continue;
        const form = willow
          ? "willow"
          : park && i % 3 !== 0
            ? "winter"
            : "avenue";
        add(
          "north:" + form + ":" + side + ":" + i,
          x,
          z,
          willow ? 7.4 + rand() * 2.2 : 7.3 + rand() * 4.7,
          Math.floor(5 * rand()),
        );
      }
    }
    streamPlanting(g, roads, trees.slice(), add, center);
  }
  if (g.site) {
    const { bank } = g.site;
    for (const [i, position] of bank.trees.entries())
      trees.push({
        id: "west:shore:" + i,
        position,
        scale: g.site.field
          ? [11.7, 12.1, 12.65, 10.36, 10.8][i]
          : 9.5 + i * 1.7,
        tone: (i % 3) + 1,
      });
    const [x, z] = bank.station(3.8, 12.5);
    if (g.site.field) add("west:north", -96, 158, 9, 1);
    else add("west:north", x, z, 9, 1);
  } else add("west:north", -83, 176, 9, 1);
  if (g.site?.field) add("west:south", -104, 211, 8, 2);
  else add("west:south", -87, 193, 8, 2);
  return center
    ? trees.filter(
        (t) =>
          Math.hypot(t.position[0] - center[0], t.position[1] - center[1]) < 50,
      )
    : trees;
}
