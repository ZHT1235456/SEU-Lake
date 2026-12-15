import { bridgeGardens, crossingHeight, northCrossing } from "./north.ts";
import { courses, ordinate } from "./crescent.ts";
import { segment, type Ground, type Point } from "./index.ts";

// Plan coordinates follow the long straight north bank of 月牙湾. The
// entrance, terrace, curved edges and axis of the forecourt share this frame.
export const bearing = Math.atan(0.0611);
const c = Math.cos(bearing),
  s = Math.sin(bearing);
export const place = (u: number, v: number) => [
  392.1 + u * c + v * s,
  607.95 - u * s + v * c,
];
export const local = (x: number, z: number) => [
  (x - 392.1) * c - (z - 607.95) * s,
  (x - 392.1) * s + (z - 607.95) * c,
];
export const libraryId = "300030310",
  poolId = "332132208",
  walkId = "630436309";
// Local footprint in metres. Use the same plinth for walking and rendering.
const signScale = 0.836;
export const mottoBase = {
  v: 10.748,
  scale: signScale,
  width: 19.38 * signScale,
  depth: 0.64 * signScale,
  height: 0.39 * signScale,
};
export const shoreline = {
  count: 7,
  run: 0.44,
  cap: 0.69,
  rise: 0.135,
  stripe: 1.95,
  drain: 3.0,
  width: 3.88,
};
export const hedges = [30, 42, 59, 77, 95, 112, 131, 151, 172];
export const terraceTop = 1.26,
  copingTop = 0.59,
  galleryTop = 5.68;
const clamp = (f: number) => Math.min(1, Math.max(0, f));
export function plazas(x: number, z: number, d: number, base: number) {
  if (x < 174 || z < 468) return base;
  const [u, v] = local(x, z);
  if (v < -130 || v > 180) return base;
  // Level the great lawn, but leave room for the channel on the eastern edge.
  const weight =
    clamp((x - 179) / 16) *
    clamp((v + 130) / 22) *
    clamp((180 - v) / 35) *
    clamp((z - 556) / 16 + clamp((162 - Math.abs(u)) / 28));
  const north =
    v <= (Math.abs(u) > 35 ? 3 : 18) &&
    v < 0.5 * (22 + Math.sqrt(Math.max(0, 28 * 28 - u * u)));
  const land =
    north && v < 17
      ? terraceTop - 0.125
      : 0.44 + 0.118 * clamp((v + 1) / 6) * clamp((65 - v) / 20);
  const rise = clamp((-v - 45) / 27) * clamp((140 - Math.abs(u)) / 20);
  const top =
    Math.min(land, (north ? 0.33 : 0.28) * d) + rise * 1.12 * clamp(d / 13);
  return base + weight * (top - base);
}

export type Run = {
  a: Point;
  b: Point;
  width: number;
  id: string;
  kind: string;
  bridge: boolean;
};
export type Span = {
  id: string;
  points: Point[];
  width: number;
  h: number;
  type: "glass" | "slab" | "ford";
  edge: Point[];
};
// Lateral vectors of a mitred strip. At a corner the inner and outer trim
// both meet on the bisector. No overlapping cubes at the six bends.
export function offsets(line: Point[]) {
  const normals = line.slice(1).map(([x, z], j) => {
    const dx = x - line[j][0],
      dz = z - line[j][1],
      len = Math.hypot(dx, dz);
    return [-dz / len, dx / len];
  });
  return line.map((_, j) => {
    const a = normals[Math.max(0, j - 1)],
      b = normals[Math.min(normals.length - 1, j)];
    const divisor = Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    return [(a[0] + b[0]) / divisor, (a[1] + b[1]) / divisor];
  });
}
export function lateral(
  points: Point[],
  edge: Point[],
  k: number,
  offset: number,
) {
  const p = points[k],
    e = edge[k];
  return [p[0] + e[0] * offset, p[1] + e[1] * offset];
}
export function outline(
  span: Pick<Span, "points" | "edge" | "width">,
  delta = 0,
) {
  const side = (d: number) =>
    span.points.map((_, k) => lateral(span.points, span.edge, k, d));
  const d = span.width / 2 + delta;
  return [...side(-d), ...side(d).reverse()];
}
export function foreSteps() {
  const list: { u: number; v: number; w: number; d: number; y: number }[] = [];
  function series(
    u: number,
    w: number,
    v: number,
    d: number,
    n: number,
    y: number,
    top: number,
  ) {
    for (let i = 0; i < n; i++)
      list.push({
        u,
        v: v - d * (i + 0.5),
        w,
        d,
        y: y + ((top - y) * (i + 1)) / n,
      });
  }
  series(0, 31, -37, 0.52, 11, 1.26, 2.91);
  list.push({ u: 0, v: -48.86, w: 31, d: 12.28, y: 2.91 });
  series(0, 23, -55, 0.68, 18, 2.91, galleryTop);
  list.push({ u: 0, v: -83.14, w: 23, d: 31.8, y: galleryTop });
  for (const u of [-86, 86, -51, 51]) series(u, 5.4, -37, 0.52, 9, 1.26, 2.61);
  return list;
}
// Grass banks either side of the three flights seen at 03:36 and 04:08.
// Breaks in the profile double as mesh rows and walking interpolation knots.
export const slopes = [
  [15.5, 48.3],
  [53.7, 83.3],
  [88.7, 121],
];
export const profile = [
  [37, terraceTop],
  [41.68, 2.61],
  [42.72, 2.91],
  [54, 2.91],
  [64, 4.36],
  [75, 4.36],
  [88, 2.255],
];
export function bankLevel(distance: number) {
  for (let j = 1; j < profile.length; j++) {
    const [a, y] = profile[j - 1],
      [b, h] = profile[j];
    // World to local rotation can move a boundary point by a few ulps.
    if (distance >= a - 1e-6 && distance <= b + 1e-6)
      return y + (h - y) * clamp((distance - a) / (b - a));
  }
  return undefined;
}
// Estimate the plane and supports once for both walking and rendering.
export function libraryPlan(g: Ground) {
  const meta = g.map.library!;
  const pool = g.map.water.find((w) => w.id === poolId)!.points;
  const north = pool.slice(0, meta.northCount);
  const south = pool.slice(meta.northCount);
  const stone = courses(north, meta.inner, true);
  const walk = courses(south, meta.outer, false);
  const edges = Array.from({ length: shoreline.count }, (_, j) =>
    ordinate(stone.row(shoreline.run * (j + 1)), local),
  );
  const topEdge = ordinate(north, local),
    bottomEdge = ordinate(south, local);
  const cap = ordinate(walk.row(shoreline.cap), local),
    grass = ordinate(walk.row(shoreline.width), local);
  const mouths: { u: number; half: number }[] = [];
  const stairs = foreSteps();
  const spans: Span[] = [],
    piers: Point[] = [],
    limits: { id: string; points: Point[] }[] = [];
  const ridge: Point[] = [];
  for (let i = 0; i < 102; i++) {
    const t = i / 94,
      x = 153 + 87 * t,
      z = 505.8 + 11 * Math.sin(Math.PI * t) + 0.12 * (x - 153);
    if (g.distance(x, z) < -0.52) ridge.push([x, z]);
  }
  if (ridge.length > 1)
    limits.push({
      id: "S-ridge",
      points: outline({ points: ridge, edge: offsets(ridge), width: 3.6 }),
    });
  const hidden = new Set<string>();
  const rail: { a: Point; b: Point }[] = [];
  const roads = g.map.roads;
  for (const r of roads) {
    if (!r.bridge) continue;
    const [x, z] = r.points[0];
    const type =
      r.id === walkId
        ? "glass"
        : x > 200 && z > 580
          ? "slab"
          : x > 280 && z > 330 && z < 500
            ? "ford"
            : null;
    if (!type) continue;
    const h =
      type === "glass" ? 1.04 : type === "slab" ? 0.58 : crossingHeight(r.kind);
    const width =
      type === "glass"
        ? 6.65
        : type === "slab"
          ? 3.66
          : r.kind === "cycleway"
            ? 6.3
            : 2.8;
    const points = r.points.map((p) => p.slice());
    // A low level span extends to dry land. Use the same extension for
    // the deck and the obstruction blocking the lower-clearance culverts.
    if (type === "slab") {
      const u = local(x, z)[0];
      mouths.push({ u, half: width / 2 });
      points.splice(0, 2, place(u, -1.3), place(u, bottomEdge(u) + 0.3));
    } else {
      for (const k of [0, points.length - 1]) {
        const a = points[k],
          b = points[k === 0 ? 1 : k - 1];
        const len = Math.hypot(a[0] - b[0], a[1] - b[1]);
        const dx = (a[0] - b[0]) / len,
          dz = (a[1] - b[1]) / len;
        // A narrow spit at the south landing slopes back into the lake.
        // Stop at the crest if the next sample heads downhill again.
        const land = type === "glass" ? 4.5 : 3.7;
        for (let n = 0; n < 50; n++) {
          const distance = g.distance(a[0], a[1]);
          const X = a[0] + 0.24 * dx,
            Z = a[1] + 0.24 * dz;
          if (distance >= land || (distance > 1 && g.distance(X, Z) < distance))
            break;
          a[0] = X;
          a[1] = Z;
        }
      }
    }
    const span = {
      id: r.id,
      points,
      width,
      h,
      type,
      edge: offsets(points),
    } as Span;
    spans.push(span);
    hidden.add(r.id);
    if (type !== "glass") limits.push({ id: r.id, points: outline(span) });
    else
      for (const d of [-width * 0.5 + 0.12, width * 0.5 - 0.12]) {
        for (let i = 1; i < points.length; i++) {
          const a = lateral(points, span.edge, i - 1, d),
            b = lateral(points, span.edge, i, d);
          rail.push({ a, b });
          const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6.2);
          for (let k = 0; k < n; k++) {
            const t = (k + 0.5) / n;
            const q = lateral(points, span.edge, i - 1, d * 0.67),
              p = lateral(points, span.edge, i, d * 0.67);
            const X = q[0] + (p[0] - q[0]) * t,
              Z = q[1] + (p[1] - q[1]) * t;
            if (g.distance(X, Z) < 0) piers.push([X, Z, h]);
          }
        }
      }
  }
  const northBridges = spans
    .filter((s) => s.type === "ford")
    .map((s) => northCrossing(s, g));
  for (const { sill, id, at } of northBridges) {
    if (!sill) continue;
    // The gaps around the three blocks are not passable in this model.
    const d = sill.pitch + sill.run / 2;
    const l = sill.l - sill.thickness / 2;
    limits.push({
      id,
      points: [
        at(-d, l),
        at(d, l),
        at(d, l + sill.thickness),
        at(-d, l + sill.thickness),
      ],
    });
  }
  const gardens = bridgeGardens(g, northBridges);
  limits.push(...gardens.toes);
  const clearWay = new Set([
    "630100650",
    "630100649",
    "630100651",
    "630957172",
    "630100655",
    "630100658",
    "300030303",
    "851764313",
    "633558642",
    "630100660",
    "630100663",
    "630100664",
    "630100667",
    "630100668",
    "630100661",
    "630100657",
    "630100662",
  ]);
  // Reserve the forecourt for the stair flights, terrace and stone walkway.
  const managed = (id: string) => hidden.has(id) || clearWay.has(id);
  const footway = (x: number, z: number) => {
    if (x > 273 && z > 321 && z < 496) {
      for (const bridge of northBridges) {
        const y = bridge.floor(x, z);
        if (y !== undefined) return y;
      }
    }
    if (x < 184 || z < 488) return undefined;
    const [u, v] = local(x, z);
    if (Math.abs(u) > 194.95 || v > 43 || v < -100) return undefined;
    if (u > 145 && v < -23.98) return undefined;
    if (v < -37) {
      for (const t of stairs)
        if (
          Math.abs(u - t.u) <= t.w / 2 &&
          Math.abs(v - t.v) <= t.d / 2 + 0.0001
        )
          return t.y;
      // Past the side flights the landings join the profile of the banks.
      if (Math.abs(u) >= slopes[0][0] && Math.abs(u) <= slopes.at(-1)![1])
        return bankLevel(-v);
      return undefined;
    }
    if (v < -4.1 && Math.abs(u) < 193.95) return terraceTop;
    if (v < -4.15 || v > 41) return undefined;
    if (v <= topEdge(u)) {
      for (let j = 0; j < edges.length; j++)
        if (v >= edges[j](u)) return (terraceTop * (j + 1)) / shoreline.count;
      return terraceTop;
    }
    if (v >= bottomEdge(u) && v <= grass(u))
      return (
        copingTop +
        (v < cap(u) && !mouths.some((m) => Math.abs(u - m.u) < m.half)
          ? shoreline.rise
          : 0)
      );
    return undefined;
  };
  const blocked = (x: number, z: number) => {
    if (
      x < 263 &&
      z < 520 &&
      rail.some((r) => segment(x, z, r.a, r.b).d < 0.26)
    )
      return true;
    if (z < 565) return gardens.blocked(x, z);
    const [u, v] = local(x, z);
    if (
      Math.abs(u) < mottoBase.width / 2 + 0.17 &&
      Math.abs(v - mottoBase.v) < mottoBase.depth / 2 + 0.2
    )
      return true;
    return (
      Math.abs(v + 2.56) < 2.76 &&
      hedges.some((at) => Math.abs(Math.abs(u) - at) < 2.4)
    );
  };
  return {
    spans,
    northBridges,
    gardens,
    piers,
    stairs,
    rail,
    limits,
    managed,
    north,
    south,
    stone,
    walk,
    mouths,
    footway,
    ridge,
    blocked,
  };
}
