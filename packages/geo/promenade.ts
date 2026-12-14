import type { Ground, Point } from "./index.ts";
import { segment } from "./index.ts";

// Modelled as a chain of landings, straight runs and two staircases. Positions
// are hypotheses on the existing west shore, not positions from the video GPS.
export function promenade(g: Ground) {
  const start = [-110.65, 258.03],
    end = [-96.4, 202.05];
  const points = [
    [...start, g.height(start[0], start[1]) + 0.142],
    [-99.92, 251.2, 1.07],
    [-99.42, 250.1, 1.07],
    [-98.1, 236, 1.07],
    [-96.5, 224.4, 1.07],
    [-91.1, 211.5, 1.07],
    [-90.99, 207.12, 1.07],
    [-89.39, 205.14, 1.07],
    [-89.93, 203.75, 1.23],
    [...end, g.height(end[0], end[1]) + 0.06],
  ];
  // The nearer handrail is visible in both the 16:58 and 17:01 views.
  const width = 2.22,
    railHeight = 1.11;
  const runs = points.slice(1).map((b, i) => {
    const a = points[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      l = Math.hypot(dx, dz),
      yaw = Math.atan2(dx, dz);
    const steps = Math.max(1, Math.ceil(Math.abs(a[2] - b[2]) / 0.145));
    function at(t: number, d = 0): Point {
      return [
        a[0] + dx * t + (dz / l) * d,
        a[1] + dz * t - (dx / l) * d,
        a[2] + (b[2] - a[2]) * t,
      ];
    }
    const height = (k: number) => at((k + 0.5) / steps)[2];
    return { a, b, i, l, yaw, at, height, steps };
  });
  const rails = [] as { a: Point; b: Point }[];
  for (const sign of [-1, 1]) {
    let last: Point | undefined;
    for (const r of runs) {
      // Intersect the two offset lines at each bend. Connecting their
      // independent ends would leave a triangular loop on the inner rail.
      const side = sign * width * 0.5;
      const a = last ?? r.at(0, side),
        b = r.at(1, side);
      if (r.i + 1 < runs.length) {
        const inset = side * Math.tan((runs[r.i + 1].yaw - r.yaw) * 0.5);
        b[0] -= Math.sin(r.yaw) * inset;
        b[1] -= Math.cos(r.yaw) * inset;
      }
      rails.push({ a, b });
      last = b;
    }
  }
  // A level flagstone walk and the flight up from the garden are visible
  // before the longer descent. Their length and rise remain provisional.
  const lower = [-117.6, 264.7],
    sx = start[0] - lower[0],
    sz = start[1] - lower[1];
  const length = Math.hypot(sx, sz),
    stair = 1.75;
  const axis = {
    yaw: Math.atan2(sx, sz),
    l: length,
    at: (t: number, d = 0) => [
      start[0] + t * sx + (d * sz) / length,
      start[1] + t * sz - (d * sx) / length,
    ],
  };
  const startTop = points[0][2];
  const low = g.height(lower[0], lower[1]);
  const count = Math.max(1, Math.ceil((startTop - low) / 0.14));
  const sections = Array.from({ length: count + 14 }, (_, i) => {
    const step = i < count;
    const l = step ? stair / count : (length - stair) / 14;
    const offset = step ? (i + 0.5) * l : stair + (i - count + 0.5) * l;
    const h = step ? low + ((startTop - low) * (i + 1)) / count : startTop;
    const [x, z] = axis.at((offset - length) / axis.l);
    return {
      x,
      z,
      h,
      l,
      yaw: axis.yaw,
      lo: offset - l / 2,
      hi: offset + l / 2,
    };
  });
  function sample(x: number, z: number) {
    const dx = x - lower[0],
      dz = z - lower[1];
    const along = dx * Math.sin(axis.yaw) + dz * Math.cos(axis.yaw);
    const side = dx * Math.cos(axis.yaw) - dz * Math.sin(axis.yaw);
    if (along >= 0 && along < length && Math.abs(side) < width / 2) {
      if (along > length - 0.175 && Math.abs(side) > width / 2 - 0.16)
        return null;
      return sections.find((r) => r.hi > along)?.h ?? startTop;
    }
    if (x < -113 || x > -84 || z < 201 || z > 261) return;
    if (rails.some((r) => segment(x, z, r.a, r.b).d < 0.16)) return null;
    let best = width * 0.5,
      top: number | undefined;
    for (const r of runs) {
      const s = segment(x, z, r.a, r.b);
      if (s.d > best) continue;
      const along =
        ((x - r.a[0]) * (r.b[0] - r.a[0]) + (z - r.a[1]) * (r.b[1] - r.a[1])) /
        r.l;
      if ((r.i === 0 && along < 0) || (r.i === runs.length - 1 && along > r.l))
        continue;
      best = s.d;
      top = r.height(Math.min(r.steps - 1, Math.floor(s.t * r.steps)));
    }
    return top;
  }
  return { runs, width, railHeight, rails, sample, sections, entry: axis };
}
