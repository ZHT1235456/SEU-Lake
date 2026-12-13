import { segment, type Ground, type Point } from "./index.ts";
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
  for (const r of g.map.roads) {
    const p = r.points;
    for (let i = 1; i < p.length; i++) {
      const [ax, az] = p[i - 1],
        [bx, bz] = p[i],
        len = Math.hypot(bx - ax, bz - az);
      const n = Math.ceil(len / (r.bridge ? 3 : r.kind === "steps" ? 0.4 : 2));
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
  const bridges = strips.filter((s) => s.bridge);
  function deck(x: number, z: number) {
    let top = 0;
    for (const s of bridges) {
      const q = segment(x, z, s.a, s.b);
      if (q.d <= s.width * 0.5)
        top = Math.max(top, s.a[2] + q.t * (s.b[2] - s.a[2]));
    }
    return top;
  }
  function walk(x: number, z: number) {
    if (Math.abs(x) > 575 || z < -475 || z > 875 || g.building(x, z))
      return null;
    const y = deck(x, z);
    if (!y && g.distance(x, z) < 0.4) return null;
    return Math.max(g.height(x, z), y);
  }
  return { strips, bridges, piers, deck, walk };
}
export type Paths = ReturnType<typeof paths>;
