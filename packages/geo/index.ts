import { refineBank, type WestLayout } from "./west.ts";
import { plazas } from "./library.ts";
export type Point = number[];
export type Shape = { id: string; points: Point[] };
export type PoolArc = { center: Point; radius: number; maxOffset: number };
export type MapData = {
  library?: {
    revision: string;
    northCount: number;
    channel: Point[];
    inner: PoolArc;
    outer: PoolArc;
  };
  origin: number[];
  scale: number[];
  west: Point;
  buildings: (Shape & { height: number; name: string })[];
  roads: (Shape & { bridge: boolean; width: number; kind: string })[];
  water: Shape[];
  lakeId: string;
  tiles: (number | string)[][];
  version: string;
};
export function project(m: MapData, [lon, lat]: Point) {
  return [(lon - m.origin[0]) * m.scale[0], (m.origin[1] - lat) * m.scale[1]];
}
export function geographic(m: MapData, x: number, z: number) {
  return [m.origin[0] + x / m.scale[0], m.origin[1] - z / m.scale[1]];
}
export function segment(x: number, z: number, [a, b]: Point, [c, d]: Point) {
  const u = c - a,
    v = d - b,
    t = Math.max(
      0,
      Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)),
    );
  const px = a + t * u,
    pz = b + t * v;
  return { x: px, z: pz, t, d: Math.sqrt((px - x) ** 2 + (pz - z) ** 2) };
}
// Negative inside, positive outside. Nearest point is returned even on a vertex.
export function boundary(x: number, z: number, p: Point[]) {
  let inside = false,
    best = { x: 0, z: 0, d: Infinity, t: 0 };
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const a = p[j],
      b = p[i];
    if (
      a[1] > z != b[1] > z &&
      x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1])
    )
      inside = !inside;
    if (
      (x < a[0] - best.d && x < b[0] - best.d) ||
      (x > a[0] + best.d && x > b[0] + best.d) ||
      (z < a[1] - best.d && z < b[1] - best.d) ||
      (z > a[1] + best.d && z > b[1] + best.d)
    )
      continue;
    const q = segment(x, z, a, b);
    if (q.d < best.d) best = q;
  }
  if (inside) best.d *= -1;
  return best;
}
export function ground(m: MapData, input: Int32Array, site?: WestLayout) {
  const raw = site ? refineBank(input, site) : input;
  const lake = m.water.find((w) => w.id === m.lakeId)!.points;
  const extent = {
    left: Infinity,
    right: -Infinity,
    top: Infinity,
    bottom: -Infinity,
  };
  for (let i = 0; i < input.length; i += 2) {
    const x = input[i] / 1000,
      z = input[i + 1] / 1000;
    extent.left = Math.min(extent.left, x);
    extent.right = Math.max(extent.right, x);
    extent.top = Math.min(extent.top, z);
    extent.bottom = Math.max(extent.bottom, z);
  }
  function shoreAt(x: number, z: number) {
    let wet = boundary(x, z, lake);
    for (const w of m.water) {
      if (w.points === lake) continue;
      const q = boundary(x, z, w.points);
      if (q.d < wet.d) wet = q;
    }
    return wet;
  }
  const distance = (x: number, z: number) => shoreAt(x, z).d;
  const xyz = new Float32Array((raw.length / 2) * 3),
    shore = new Float32Array(raw.length / 2);
  const grid = new Map<number, number[]>();
  const key = (x: number, z: number) => x * 10000 + z;
  const cache = new Map<number, number>();
  for (let i = 0; i < raw.length; i += 2) {
    const x = raw[i] / 1000,
      z = raw[i + 1] / 1000,
      k = raw[i] * 3000000 + raw[i + 1];
    const s = cache.get(k) ?? Math.max(0, distance(x, z));
    cache.set(k, s);
    const y =
      Math.min(2.42, 0.22 * s) +
      Math.min(1, s / 16) *
        (0.23 * Math.sin(x * 0.08) * Math.cos(z * 0.17) +
          0.21 * Math.sin(0.13 * z)) +
      Math.min(1, s / 65) * 1.1 * Math.sin(x * 0.04) * Math.sin(0.035 * z);
    const h = m.library ? plazas(x, z, s, y) : y;
    xyz.set([x, site ? site.bank.height(x, z, s, h) : h, z], i * 1.5);
    shore[i / 2] = s;
    if (i % 6 === 4) {
      const a = Math.floor((raw[i - 4] + raw[i - 2] + raw[i]) / 60000),
        b = Math.floor((raw[i - 3] + raw[i - 1] + raw[i + 1]) / 60000);
      const id = key(a, b);
      if (!grid.has(id)) grid.set(id, []);
      grid.get(id)!.push(i * 1.5 - 6);
    }
  }
  // The refined grass banks have thousands of triangles in one 20 m tile.
  // Index their AABBs once at 2 m spacing for planting and walking. Preserve
  // both the original tile and insertion order at seams. The 1 mm expansion
  // covers the barycentric tolerance on the longest edge in a tile.
  const detail = new Map<number, number[]>();
  for (const group of grid.values()) {
    if (group.length < 128) continue;
    for (const j of group) {
      const x0 = Math.floor(
        (Math.min(xyz[j], xyz[j + 3], xyz[j + 6]) - 0.001) / 2,
      );
      const x1 = Math.floor(
        (Math.max(xyz[j], xyz[j + 3], xyz[j + 6]) + 0.001) / 2,
      );
      const z0 = Math.floor(
        (Math.min(xyz[j + 2], xyz[j + 5], xyz[j + 8]) - 0.001) / 2,
      );
      const z1 = Math.floor(
        (Math.max(xyz[j + 2], xyz[j + 5], xyz[j + 8]) + 0.001) / 2,
      );
      for (let u = x0; u <= x1; u++)
        for (let v = z0; v <= z1; v++) {
          if (grid.get(key(Math.floor(u / 10), Math.floor(v / 10))) !== group)
            continue;
          const cell = key(u, v);
          if (!detail.has(cell)) detail.set(cell, []);
          detail.get(cell)!.push(j);
        }
    }
  }
  function height(x: number, z: number) {
    const candidates =
      detail.get(key(Math.floor(x / 2), Math.floor(z / 2))) ??
      grid.get(key(Math.floor(x / 20), Math.floor(z / 20))) ??
      [];
    for (const j of candidates) {
      const u = x - xyz[j],
        v = z - xyz[j + 2],
        a = xyz[j + 3] - xyz[j],
        b = xyz[j + 5] - xyz[j + 2],
        c = xyz[j + 6] - xyz[j],
        d = xyz[j + 8] - xyz[j + 2];
      const det = a * d - b * c,
        s = (u * d - v * c) / det,
        t = (v * a - u * b) / det;
      if (s >= -1e-5 && t >= -1e-5 && s + t <= 1.00001)
        return xyz[j + 1] * (1 - s - t) + xyz[j + 4] * s + xyz[j + 7] * t;
    }
    return 0;
  }
  const walls = [
    ...m.buildings,
    ...(site ? [site.facade, ...site.supports] : []),
  ].map((b) => {
    const xs = b.points.map((p) => p[0]),
      zs = b.points.map((p) => p[1]);
    return {
      ...b,
      x0: Math.min(...xs),
      x1: Math.max(...xs),
      z0: Math.min(...zs),
      z1: Math.max(...zs),
    };
  });
  function building(x: number, z: number, r = 0.35) {
    return walls.find(
      (w) =>
        x > w.x0 - r &&
        x < w.x1 + r &&
        z > w.z0 - r &&
        z < w.z1 + r &&
        boundary(x, z, w.points).d < r,
    );
  }
  return {
    extent,
    map: m,
    lake,
    xyz,
    shore,
    height,
    distance,
    building,
    site,
    shoreAt,
  };
}
export type Ground = ReturnType<typeof ground>;
