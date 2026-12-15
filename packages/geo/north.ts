import type { Ground, Point } from "./index.ts";
import { rng } from "./random.ts";
import type { Span } from "./library.ts";

// Stones and flower boxes occupy the same bank coordinates in the mesh
// and walking tests. A single toe line per corner bounds the water side.
type Rock = {
  x: number;
  z: number;
  y: number;
  w: number;
  d: number;
  h: number;
  angle: number;
  seed: number;
};
type Trough = { x: number; z: number; y: number; angle: number };
export function bridgeGardens(g: Ground, bridges: NorthCrossing[]) {
  const rocks: Rock[] = [],
    pots: Trough[] = [];
  const toes: { id: string; points: Point[] }[] = [];
  for (const bridge of bridges) {
    const { id, at, side, half, wide, angle } = bridge;
    for (const end of [-1, 1])
      for (const hand of [-1, 1]) {
        const seed = Number(id) + 91 * end + 317 * hand;
        const r = rng(seed);
        const inside =
          hand === (id === paired[0] ? 1 : id === paired[1] ? -1 : 0);
        const run = inside ? 5.23 : wide ? 3.52 : 2.25;
        const toesAt: Point[] = [];
        for (let i = 0; i <= Math.ceil(run / 0.85); i++) {
          const offset = Math.min(run, i * 0.85);
          const l = (side + offset) * hand;
          // Search along the bridge axis since the channel is oblique at
          // the two outer bridges. Do not place the rocks out in the stream.
          let bank = 0;
          for (; bank < half + 1; bank += 0.12) {
            const [x, z] = at(end * bank, l);
            if (g.distance(x, z) > 0.07) break;
          }
          if (bank >= half + 1) continue;
          toesAt.push(at(end * (bank - 0.26), l));
          if (offset === run) break;
          const levels =
            offset < 0.1
              ? 3
              : inside
                ? r() < 0.35
                  ? 2
                  : 3
                : offset > run * 0.63
                  ? 1
                  : 2;
          let bed = -0.21;
          for (let j = 0; j < levels; j++) {
            const width = 0.76 + 0.68 * r(),
              depth = 0.79 + r() * 0.51;
            const u = Math.max(
                width * 0.45,
                offset + 0.31 + (j % 2) * 0.35 + 0.37 * (r() - 0.5),
              ),
              v = bank + 0.28 + j * (0.39 + 0.18 * r());
            const [x, z] = at(end * v, hand * (side + u));
            if (g.distance(x, z) < -0.16) break;
            const height = 0.39 + 0.42 * r() + (j === 0 ? 0.17 : 0);
            const y = bed + height * 0.48;
            bed += 0.755 * height;
            if (g.height(x, z) > y + height * 0.38) continue;
            rocks.push({
              x,
              z,
              y,
              w: width,
              d: depth,
              h: height,
              angle: angle + (r() - 0.5) * 0.88,
              seed: seed + i * 43 + j * 7,
            });
          }
        }
        if (toesAt.length > 1) {
          const back = toesAt.map(([x, z]) => {
            const [s, l] = bridge.local(x, z);
            return at(s + end * 0.86, l);
          });
          toes.push({
            id: "S-" + id + "-" + end + "-" + hand,
            points: [...toesAt, ...back.reverse()],
          });
        }
        if (!wide || inside) continue;
        const [x, z] = at(end * (half + 2.85), hand * (side + 0.62));
        pots.push({ x, z, y: g.height(x, z), angle });
      }
  }
  function blocked(x: number, z: number) {
    if (x < 282 || x > 597 || z < 325 || z > 498) return false;
    // Entries are small enough to check only inside their local bank.
    return (
      pots.some((p) => Math.abs(x - p.x) < 0.62 && Math.abs(z - p.z) < 0.62) ||
      rocks.some(
        (p) =>
          Math.abs(p.x - x) < 0.86 &&
          Math.abs(p.z - z) < 0.86 &&
          (p.x - x) ** 2 + (p.z - z) ** 2 <
            (0.39 * Math.min(p.w, p.d) + 0.11) ** 2,
      )
    );
  }
  return { rocks, pots, toes, blocked };
}
export type BridgeGardens = ReturnType<typeof bridgeGardens>;

// Distinctive details in the 12:12, 13:32, 14:18 and 20:45 views. These
// proportions use the mapped centre lines. No surveyed deck elevations.
export const westSill = "912640890";
export const paired = ["912640886", "912640888"];
export const crossingHeight = (kind: string) =>
  kind === "cycleway" ? 1.38 : 1.31;

export function northCrossing(span: Span, g: Ground) {
  const {
    id,
    width,
    h,
    points: [a, b],
  } = span;
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    length = Math.hypot(dx, dz);
  // From north to south on the broad roads and west to east in the park.
  const wide = width > 4;
  const sign = Math.sign(Math.abs(dz) > Math.abs(dx) ? dz : dx);
  const ex = (sign * dx) / length,
    ez = (sign * dz) / length;
  const x = (a[0] + b[0]) * 0.5,
    z = (a[1] + b[1]) * 0.5;
  const angle = Math.atan2(ex, ez);
  const at = (s: number, l: number): Point => [
    x + s * ex + l * ez,
    z + s * ez - l * ex,
  ];
  const local = (X: number, Z: number) => [
    (X - x) * ex + (Z - z) * ez,
    (X - x) * ez - (Z - z) * ex,
  ];
  const half = length * 0.5,
    side = width * 0.5;
  // The visible facing sits between the rubble abutments. The horizontal
  // slab continues to the dry landing, where a paved apron meets the path.
  const face = half - (wide ? 2.35 : 2.13);
  const depth = wide ? 0.66 : 0.62;
  const rim = wide ? 0.135 : 0.083;
  const apronWidth = (s: number) => {
    const t = Math.max(0, Math.min(1, (Math.abs(s) - half) / 4.8));
    return side - (side - 1.4) * t * t * (3 - 2 * t);
  };
  const ends = [-1, 1];
  const aprons = ends.map((end) => {
    const triangles: Point[][] = [];
    let prev: Point[] = [];
    for (let j = 0; j <= 10; j++) {
      const t = j / 10,
        s = end * (half + 4.8 * t);
      const w = apronWidth(s);
      const row: Point[] = [];
      for (let k = 0; k <= 8; k++) {
        const l = w * (k / 4 - 1),
          [X, Z] = at(s, l);
        const ground = g.height(X, Z);
        const lip = 0.115 - 0.053 * t;
        const level =
          j === 0 ? h : Math.max(ground + lip, h + (ground + lip - h) * t);
        row.push([s, l, level]);
        if (k && j) {
          triangles.push(
            [prev[k - 1], prev[k], row[k - 1]],
            [row[k - 1], prev[k], row[k]],
          );
        }
      }
      prev = row;
    }
    return triangles;
  });
  function floor(X: number, Z: number) {
    if (Math.abs(X - x) > 16 || Math.abs(Z - z) > 16) return;
    const [s, l] = local(X, Z);
    if (Math.abs(l) > side + 0.0001 || Math.abs(s) > half + 4.8001) return;
    if (Math.abs(s) <= half + 0.0001)
      return h + (Math.abs(l) > side - 0.21 && Math.abs(s) < face ? rim : 0);
    for (const [a, b, c] of aprons[s < 0 ? 0 : 1]) {
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        ex = c[0] - a[0],
        ey = c[1] - a[1];
      const det = dx * ey - dy * ex;
      const u = ((s - a[0]) * ey - (l - a[1]) * ex) / det;
      const v = ((l - a[1]) * dx - (s - a[0]) * dy) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001)
        return a[2] + (b[2] - a[2]) * u + (c[2] - a[2]) * v;
    }
  }
  const sill =
    id === westSill
      ? { l: -side - 0.64, thickness: 0.32, run: 1.28, pitch: 1.71 }
      : null;
  return {
    id,
    x,
    z,
    h,
    angle,
    at,
    local,
    wide,
    half,
    side,
    face,
    rim,
    depth,
    aprons,
    apronWidth,
    floor,
    sill,
  };
}
export type NorthCrossing = ReturnType<typeof northCrossing>;
