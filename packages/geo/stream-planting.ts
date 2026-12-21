import { segment, type Ground } from "./index.ts";
import { lateral, offsets } from "./library.ts";
import { paired } from "./north.ts";
import { rng } from "./random.ts";
import type { Paths } from "./paths.ts";
import type { Tree } from "./grove.ts";

// Share the actual path centre lines with the renderer. Tree clearances
// must include the short paths absent from the road data.
export const eastWalk = [
  [525, 418],
  [544, 445],
  [552, 454],
  [561, 471],
  [556, 491],
  [548, 513],
  [553, 543],
  [555, 576],
];
export function redWalk(channel: number[][]) {
  const normals = offsets(channel);
  return channel
    .slice(4, 50)
    .map((_, k) => lateral(channel, normals, k + 4, channel[k + 4][2] + 8.7));
}

export function plantingSide(way: string) {
  if (way === "630686709" || way === "630686710") return 1;
  if (way === "630686711" || way === "630686705") return -1;
  return 0;
}

// Interpret the five 07-树木 photographs in the existing bridge, kerb and
// stream frames. Stations describe an estimated planting rhythm, not GPS fixes.
export function streamPlanting(
  g: Ground,
  roads: Paths,
  old: Tree[],
  insert: (id: string, x: number, z: number, h: number, tone: number) => void,
  center?: number[],
) {
  const library = roads.library!;
  const channel = g.map.library!.channel;
  const normals = offsets(channel);
  const path = redWalk(channel);
  const requests: Tree[] = [];
  function plant(id: string, [x, z]: number[], h: number, tone: number) {
    // Resolve conflicts between proposed stations *before* clipping to a
    // regeneration disk. A missing neighbour cannot then move the whole row.
    if (
      requests.some((p) => Math.hypot(p.position[0] - x, p.position[1] - z) < 4)
    )
      return;
    requests.push({ id: "north:" + id, position: [x, z], scale: h, tone });
  }
  // 14:42:19 / 14:42:21. Opposite views of the south abutments.
  const [w, e] = paired.map((id) =>
    library.northBridges.find((b) => b.id === id),
  );
  if (w && e) {
    plant("willow:bridge:west", w.at(w.half + 0.52, -w.side - 3.54), 9.86, 3);
    plant("willow:bridge:east", e.at(e.half + 0.77, e.side + 3.14), 10.36, 1);
    plant("winter:rockery", w.at(w.half + 0.91, w.side + 6.32), 4.56, 2);
  }
  // 14:42:59 / 14:43:02. The two outside rows follow the divided road.
  for (const road of g.map.roads) {
    const side = plantingSide(road.id);
    if (!side) continue;
    const points = road.points;
    const r = rng(Number(road.id));
    let next = 2.8,
      station = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / len,
        uz = (b[1] - a[1]) / len;
      for (; next < len; next += 6.88 + 0.46 * r()) {
        const offset = side * Math.sign(ux) * (road.width * 0.5 + 1.84);
        const x = a[0] + next * ux - offset * uz,
          z = a[1] + next * uz + offset * ux;
        const h = 7.86 + 1.94 * r(),
          tone = Math.floor(r() * 5);
        // Some way IDs are also used for a disconnected piece south of the library.
        if (x > 290 && x < 482 && z > 300 && z < 370)
          plant("street:" + road.id + ":" + station, [x, z], h, tone);
        station++;
      }
      next -= len;
    }
  }
  // Behind the red path are a taller mixed screen and an open grass bank.
  for (let i = 4; i < 42; i += 2) {
    const r = rng(17051 + i * 83);
    plant(
      (i % 8 === 0 ? "winter" : "screen") + ":inner:" + i,
      lateral(channel, normals, i, channel[i][2] + 13.6 + r() * 1.5),
      7.6 + 3 * r(),
      Math.floor(5 * r()),
    );
  }
  // 14:39:45. Continue the editable riparian trees along the eastern reach.
  for (let i = 57; i < channel.length; i++) {
    for (const side of [-1, 1]) {
      if (i % 2 !== (side > 0 ? 0 : 1)) continue;
      const r = rng(600 + 31 * i + side);
      const type =
        i % 6 === 0 || i % 10 === 3
          ? "willow"
          : i % 5 === 0
            ? "winter"
            : "avenue";
      plant(
        type + ":bend:" + side + ":" + i,
        lateral(channel, normals, i, side * (channel[i][2] + 4.5 + 1.9 * r())),
        7.55 + 3.1 * r(),
        Math.floor(5 * r()),
      );
    }
  }
  for (const {
    id,
    position: [x, z],
    scale,
    tone,
  } of requests) {
    if (center && Math.hypot(center[0] - x, center[1] - z) >= 50) continue;
    if (x > 588 || g.distance(x, z) < 2.25 || library.gardens.blocked(x, z))
      continue;
    if (
      library.northBridges.some((b) => {
        const [s, l] = b.local(x, z);
        return Math.abs(l) < b.side + 1.04 && Math.abs(s) < b.half + 3.6;
      })
    )
      continue;
    if (
      [path, eastWalk].some((line) =>
        line.some((p, i) => i && segment(x, z, line[i - 1], p).d < 1.71),
      )
    )
      continue;
    if (
      old.some((t) => Math.hypot(t.position[0] - x, t.position[1] - z) < 3.07)
    )
      continue;
    insert(id, x, z, scale, tone);
  }
}
