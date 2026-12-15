import { boundary, segment, type Ground, type Point } from "./index.ts";
import { shoreAccess } from "./shore.ts";
import { trail } from "./trail.ts";
import { promenade } from "./promenade.ts";
import { libraryPlan, outline } from "./library.ts";
export function paths(g: Ground) {
  const strips: {
    a: Point;
    b: Point;
    width: number;
    bridge: boolean;
    kind: string;
    id: string;
  }[] = [];
  const piers: Point[] = [];
  const library = g.map.library ? libraryPlan(g) : null;
  const footprints = library?.spans.map((span) => ({
    span,
    points: outline(span),
    floor: library.northBridges.find((b) => b.id === span.id)?.floor,
  }));
  if (library) piers.push(...library.piers);
  const site = g.site;
  const path = site?.field ? promenade(g) : null;
  const east = site?.field ? trail(g) : null;
  const access = east && path ? shoreAccess(g, east, path) : null;
  const ramps: { a: Point; b: Point; width: number }[] = [];
  const obstructions = site ? [...site.bridge.piers, ...site.bank.rocks] : [];
  const treads: { lo: number; hi: number; y: number }[] = [];
  if (site) {
    const { edge, start, stepRun, width, top, count } = site.terrace;
    const base =
      site.field?.foot ?? g.height(edge + width / 2, start - stepRun);
    for (let k = 0; k < count; k++) {
      treads.push({
        lo: start - stepRun * (1 - k / count),
        hi: start - stepRun * (1 - (k + 1) / count),
        y: base + ((top - base) * (k + 1)) / count,
      });
    }
  }
  for (const r of g.map.roads) {
    if (library?.managed(r.id)) {
      const span = library.spans.find((s) => s.id === r.id);
      if (span)
        for (let i = 1; i < span.points.length; i++) {
          strips.push({
            a: [...span.points[i - 1], span.h],
            b: [...span.points[i], span.h],
            width: span.width,
            bridge: true,
            kind: r.kind,
            id: r.id,
          });
        }
      continue;
    }
    if (site && r.id === site.bridge.id) {
      const { axis, length, deck, width } = site.bridge;
      const start = [...axis(0), deck],
        end = [...axis(length), deck];
      const foot = (t: number) => {
        const p = axis(t);
        return [...p, g.height(p[0], p[1]) + 0.06];
      };
      ramps.push(
        { a: foot(-19), b: start, width },
        { a: end, b: foot(length + 19), width },
      );
      if (site.field) {
        for (const [i, lo, hi] of [
          [0, -18, 0],
          [1, length, length + 18],
        ])
          obstructions.push({
            id: "A-ramp-" + i,
            points: [
              axis(lo, -width / 2),
              axis(hi, -width / 2),
              axis(hi, width / 2),
              axis(lo, width / 2),
            ],
          });
      }
      for (const { a, b } of [ramps[0], { a: start, b: end }, ramps[1]])
        strips.push({ a, b, width, bridge: true, kind: r.kind, id: r.id });
      continue;
    }
    // The mapped centreline plus its inferred 6 m width covered the grass
    // and the limewashed trees at 17:46–17:50. Adjust only two internal
    // vertices of this section. Keep the original junctions and map intact.
    const p =
      site?.field && r.id === "630686733"
        ? r.points.map(([x, z]) =>
            x === -95.538 && z === 146.945
              ? [-97.86, 144.12]
              : x === -80.118 && z === 135.413
                ? [-80.95, 134.38]
                : [x, z],
          )
        : r.points;
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1],
        [bx, bz] = p[i],
        len = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(len / (r.kind === "steps" ? 0.4 : r.bridge ? 3 : 2));
      let prev: Point = [];
      for (let j = 0; j <= n; j++) {
        const t = j / n,
          x = ax + (bx - ax) * t,
          z = az + (bz - az) * t;
        const edge = Math.min(
          i === 1 ? t * len : Infinity,
          i === p.length - 1 ? (1 - t) * len : Infinity,
        );
        const y = g.height(x, z) + 0.06;
        const q = [x, z, r.bridge ? y + (2.95 - y) * Math.min(1, edge / 7) : y];
        if (j > 0)
          strips.push({
            a: prev,
            b: q,
            width: r.width,
            bridge: r.bridge,
            kind: r.kind,
            id: r.id,
          });
        if (r.bridge && j % 4 === 2 && edge > 5 && g.distance(x, z) < -1)
          piers.push(q);
        prev = q;
      }
    }
  }
  const steps = strips.filter((s) => s.kind === "steps");
  const bridges = strips.filter((s) => s.bridge);
  function deck(x: number, z: number) {
    if (footprints && x > 115 && z > 305) {
      for (const entry of footprints)
        if (boundary(x, z, entry.points).d <= 0.0001)
          return entry.floor?.(x, z) ?? entry.span.h;
    }
    let top = 0;
    for (const s of bridges) {
      if (library?.managed(s.id)) continue;
      const q = segment(x, z, s.a, s.b);
      const len = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
      const along =
        ((x - s.a[0]) * (s.b[0] - s.a[0]) + (z - s.a[1]) * (s.b[1] - s.a[1])) /
        len;
      if (q.d <= s.width * 0.5 && along >= -0.045 && along <= len + 0.045)
        top = Math.max(top, s.a[2] + q.t * (s.b[2] - s.a[2]));
    }
    return top;
  }
  function walk(x: number, z: number) {
    const onPath = path?.sample(x, z);
    if (onPath !== undefined) return onPath;
    if (east?.blocked(x, z) || access?.blocked(x, z)) return null;
    if (site?.fence && segment(x, z, site.fence.a, site.fence.b).d < 0.24)
      return null;
    if (
      x < -575 ||
      x > (library ? 589 : 575) ||
      z < -475 ||
      z > 875 ||
      g.building(x, z)
    )
      return null;
    const y = deck(x, z);
    if (library && x > 115 && z > 305) {
      if (library.blocked(x, z)) return null;
      if (y > 0) return y;
      const margin = g.distance(x, z);
      if (margin < 0.24) return null;
      const top = library.footway(x, z);
      if (top !== undefined) return top;
    }
    if (!y && g.distance(x, z) < (site?.bank.walkMargin ?? 0.4)) return null;
    if (site) {
      const { edge, front, start, end, top, width } = site.terrace;
      if (site.field) {
        const u = site.terrace;
        for (const step of u.lowerSteps)
          if (
            x >= step.x &&
            x < step.x + step.width &&
            z >= step.north &&
            z <= step.south
          )
            return step.y;
        // Keep the two guardrails clear and follow the deck around the south corner.
        if (x >= edge - 1.3 && x < edge && z >= start + 2.6 && z <= end + 6.2)
          return site.field.lower;
        const atFront = x >= edge && x <= front && z >= start && z <= end;
        const atSide =
          x > front &&
          x <= site.field.returnEnd &&
          z >= site.field.front[2] &&
          z <= end;
        if (atFront || atSide) {
          if (
            x < edge + 0.26 ||
            z > end - 0.26 ||
            (z < start + 0.23 && x > edge + width - 0.15) ||
            x > site.field.returnEnd - 0.2
          )
            return null;
          return top;
        }
      } else if (x >= edge && x <= front && z >= start && z <= end) return top;
      if (x >= edge && x <= edge + width) {
        const stair = treads.find((t) => z >= t.lo && z < t.hi);
        if (stair)
          return site.field && Math.min(x - edge, edge + width - x) < 0.23
            ? null
            : stair.y;
      }
      for (const rock of site.bank.rocks)
        if (boundary(x, z, rock.points).d <= 0)
          return Math.max(rock.top, g.height(x, z));
    }
    for (const s of steps) {
      const q = segment(x, z, s.a, s.b);
      if (q.d <= s.width / 2 && q.t > 0 && q.t < 1)
        return (s.a[2] + s.b[2]) / 2;
    }
    return Math.max(g.height(x, z), y);
  }
  // A sprint at 10 Hz travels further than a handrail is thick.
  function step(x: number, z: number, y: number, X: number, Z: number) {
    const n = Math.max(1, Math.ceil(Math.hypot(X - x, Z - z) / 0.1));
    for (let i = 1; i <= n; i++) {
      const h = walk(x + ((X - x) * i) / n, z + ((Z - z) * i) / n);
      if (h === null || Math.abs(h - y) > 0.46) return null;
      y = h;
    }
    return y;
  }
  return {
    library,
    access,
    step,
    east,
    path,
    strips,
    bridges,
    piers,
    deck,
    walk,
    obstructions,
    ramps,
    treads,
  };
}
export type Paths = ReturnType<typeof paths>;
