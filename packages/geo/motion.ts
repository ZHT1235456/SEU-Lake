import { boundary, type Point, type Ground } from "./index.ts";
import type { Paths } from "./paths.ts";
export function nearest(
  x: number,
  z: number,
  valid: (x: number, z: number) => boolean,
) {
  if (valid(x, z)) return [x, z];
  for (let d = 0.5; d <= 1200; d += Math.max(0.5, d * 0.05)) {
    for (let i = 0; i < 64; i++) {
      const a = (i * Math.PI) / 32,
        X = x + d * Math.cos(a),
        Z = z + d * Math.sin(a);
      if (valid(X, Z)) return [X, Z];
    }
  }
  throw Error("场景内没有可用位置");
}
export function createBoat(g: Ground, roads: Paths) {
  const b = { x: 0, z: 0, yaw: -Math.PI / 2, speed: 0, turn: 0, exists: false };
  const track: Point[] = [];
  let accumulator = 0,
    step = 0;
  function edge(x: number, z: number) {
    const q = boundary(x, z, g.lake);
    let margin = -q.d - 0.95,
      nx = q.x,
      nz = q.z;
    for (const [a, c] of roads.piers) {
      const d = Math.hypot(x - a, z - c) - 1.7;
      if (d < margin) {
        margin = d;
        nx = a;
        nz = c;
      }
    }
    return { margin, nx, nz };
  }
  function launch(x: number, z: number) {
    const [X, Z] = nearest(
      x,
      z,
      (u, v) => edge(u, v).margin > 1.2 && !roads.deck(u, v),
    );
    const e = edge(X, Z);
    Object.assign(b, {
      x: X,
      z: Z,
      yaw: Math.atan2(e.nx - X, e.nz - Z),
      speed: 0,
      turn: 0,
      exists: true,
    });
    track.length = 0;
    accumulator = 0;
  }
  function advance(
    dt: number,
    throttle: number,
    steer: number,
    driving: boolean,
  ) {
    if (!b.exists) return;
    const h = 1 / 60;
    accumulator += dt;
    while (accumulator >= h - 1e-10) {
      accumulator -= h;
      b.turn += ((driving ? steer : 0) - b.turn) * 0.09;
      b.yaw += b.turn * h * 1.32;
      b.speed +=
        ((driving ? throttle * (throttle > 0 ? 6 : 2) : 0) - b.speed) *
        (driving ? 0.028 : 0.022);
      if (Math.abs(b.speed) < 0.012) b.speed = 0;
      let dx = -Math.sin(b.yaw) * b.speed * h,
        dz = -Math.cos(b.yaw) * b.speed * h;
      const hit = edge(b.x + dx, b.z + dz);
      if (hit.margin < 0) {
        const u = b.x - hit.nx,
          v = b.z - hit.nz,
          d = Math.hypot(u, v) || 1;
        const into = Math.min(0, (dx * u + dz * v) / d);
        dx -= (into * u) / d;
        dz -= (into * v) / d;
        if (Math.hypot(dx, dz) < Math.abs(b.speed * h) * 0.24) {
          dx = dz = b.speed = 0;
        } else b.speed *= 0.96;
      }
      if (edge(b.x + dx, b.z + dz).margin >= 0) {
        b.x += dx;
        b.z += dz;
      } else b.speed = 0;
      if (step++ % 4 === 0) {
        track.unshift([b.x, b.z, b.yaw, Math.abs(b.speed)]);
        track.length = Math.min(45, track.length);
      }
    }
  }
  return { b, track, advance, launch, edge };
}
