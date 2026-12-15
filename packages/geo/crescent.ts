import type { Point, PoolArc } from "./index.ts";

// One continuous offset for each tread, the pool coping and the paving.
// The straight returns intersect a concentric circle. Offsetting individual
// mitres instead makes the outer paving fold back on itself at both corners.
export function courses(line: Point[], arc: PoolArc, north: boolean) {
  const first = 1,
    last = line.length - (north ? 3 : 2);
  const [cx, cz] = arc.center;
  const stations = [0];
  for (let i = 1; i < line.length; i++)
    stations.push(
      stations[i - 1] +
        Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]),
    );

  function row(distance: number) {
    if (distance === 0) return line;
    const radius = arc.radius + (north ? -distance : distance);
    const straight = (a: number, b: number, idx: number) => {
      const x = line[b][0] - line[a][0],
        z = line[b][1] - line[a][1];
      const length = Math.hypot(x, z);
      const ux = x / length,
        uz = z / length;
      const p = [line[idx][0] + uz * distance, line[idx][1] - ux * distance];
      if (idx !== first && idx !== last) return p;
      const along = (p[0] - cx) * ux + (p[1] - cz) * uz;
      const cross = (p[0] - cx) * uz - (p[1] - cz) * ux;
      const offset =
        Math.sign(along) * Math.sqrt(radius * radius - cross * cross) - along;
      return [p[0] + ux * offset, p[1] + uz * offset];
    };
    const start = straight(0, first, first),
      end = straight(last, line.length - 1, last);
    const angle = ([x, z]: Point) => Math.atan2(z - cz, x - cx);
    const a = angle(start),
      range = angle(end) - a;
    return line.map((_, i) => {
      if (i <= first) return i === first ? start : straight(0, first, i);
      if (i >= last)
        return i === last ? end : straight(last, line.length - 1, i);
      const theta = a + (range * (i - first)) / (last - first);
      return [cx + radius * Math.cos(theta), cz + radius * Math.sin(theta)];
    });
  }
  return { line, row, stations };
}
export type Courses = ReturnType<typeof courses>;

// Each parallel course runs monotonically along the local U axis, so the
// walking surface can use the actual mesh edges, including both junctions.
export function ordinate(
  line: Point[],
  local: (x: number, z: number) => Point,
) {
  const points = line.map(([x, z]) => local(x, z));
  if (points[0][0] > points.at(-1)![0]) points.reverse();
  for (let i = 1; i < points.length; i++)
    if (points[i][0] <= points[i - 1][0]) throw Error("池沿横向折返");
  return (u: number) => {
    let lo = 0,
      hi = points.length - 1;
    if (u < points[0][0] || u > points[hi][0]) return NaN;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid][0] < u) lo = mid;
      else hi = mid;
    }
    const a = points[lo],
      b = points[hi];
    return a[1] + ((b[1] - a[1]) * (u - a[0])) / (b[0] - a[0]);
  };
}
