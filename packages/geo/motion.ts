import { boundary, type Ground } from "./index.ts";
import type { Paths } from "./paths.ts";
import type { Profile } from "../vessel/profile.ts";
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
// Signed speed lets the wake distinguish forward motion from reversing.
export type TrackSample = [x: number, z: number, yaw: number, speed: number];
export const trackHz = 15;
export const trackSeconds = 3.6;
export function createBoat(g: Ground, roads: Paths, shape?: Profile) {
  const b = { x: 0, z: 0, yaw: -Math.PI / 2, speed: 0, turn: 0, exists: false };
  const track: TrackSample[] = [];
  let accumulator = 0,
    step = 0;
  const radius = shape?.radius ?? 0.95;
  function sample(x: number, z: number) {
    const q = boundary(x, z, g.lake);
    let margin = -q.d - radius,
      obstacle = "岸线",
      nx = q.x,
      nz = q.z;
    for (const [a, c] of roads.piers) {
      const d = Math.hypot(x - a, z - c) - (radius + 0.75);
      if (d < margin) {
        obstacle = "桥墩";
        margin = d;
        nx = a;
        nz = c;
      }
    }
    for (const blocker of roads.obstructions ?? []) {
      const q = boundary(x, z, blocker.points);
      if (q.d - radius < margin) {
        margin = q.d - radius;
        obstacle = blocker.id.startsWith("S") ? "岸石" : "桥墩";
        nx = q.x;
        nz = q.z;
      }
    }
    return { margin, nx, nz, obstacle };
  }
  function edge(x: number, z: number, yaw = b.yaw) {
    let result = sample(x, z);
    if (!shape) return result;
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw);
    for (const depth of shape.probes) {
      if (depth === 0) continue;
      const dx = depth * sin,
        dz = depth * cos;
      const probe = sample(x + dx, z + dz);
      if (probe.margin < result.margin)
        result = { ...probe, nx: probe.nx - dx, nz: probe.nz - dz };
    }
    return result;
  }
  function plan(x: number, z: number, fromShore = false) {
    const bank = g.site?.bank;
    const local = bank?.coordinates(x, z);
    const onBank =
      bank &&
      local &&
      local.inland >= 0 &&
      local.inland <= 6 &&
      local.along >= bank.zone[0] &&
      local.along <= bank.zone[1];
    if (shape && fromShore) {
      if (roads.deck(x, z)) return { reason: "桥面不能放艇，请移至岸边" };
      const q = boundary(x, z, g.lake);
      if (q.d > 6 || roads.walk(x, z) === null)
        return { reason: "请走到距水边 6 米内的陆地" };
      const d = Math.max(q.d, 0.001);
      const [X, Z] = onBank
        ? bank.station(local.along, -2.1)
        : [q.x + (2.1 * (q.x - x)) / d, q.z + (2.1 * (q.z - z)) / d];
      const yaw = Math.atan2(x - X, z - Z);
      if (roads.deck(X, Z)) return { reason: "前方为桥面投影，请沿岸移动" };
      const hit = edge(X, Z, yaw);
      if (hit.margin < shape.clearance)
        return { reason: hit.obstacle + "附近净空不足，请沿岸移动" };
      return { reason: "", x: X, z: Z, yaw };
    }
    const [X, Z] = nearest(
      ...((onBank ? bank.station(local.along, -2.9) : [x, z]) as [
        number,
        number,
      ]),
      (u, v) =>
        sample(u, v).margin >
          (shape ? shape.clearance + shape.length * 0.5 : 1.2) &&
        !roads.deck(u, v),
    );
    const e = sample(X, Z);
    return { reason: "", x: X, z: Z, yaw: Math.atan2(e.nx - X, e.nz - Z) };
  }
  function launch(x: number, z: number, fromShore = false) {
    const next = plan(x, z, fromShore);
    if (next.x === undefined) return next.reason;
    Object.assign(b, {
      x: next.x,
      z: next.z,
      yaw: next.yaw,
      speed: 0,
      turn: 0,
      exists: true,
    });
    track.length = 0;
    accumulator = 0;
    step = 0;
    return "";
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
      const heading = b.yaw + b.turn * h * 1.32;
      if (!shape || edge(b.x, b.z, heading).margin >= 0) b.yaw = heading;
      else b.turn = 0;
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
      if (step++ % (60 / trackHz) === 0) {
        track.unshift([b.x, b.z, b.yaw, b.speed]);
        track.length = Math.min(trackSeconds * trackHz, track.length);
      }
    }
  }
  return {
    b,
    track,
    advance,
    launch,
    edge,
    plan,
    shape,
    get trackAge() {
      return step ? ((step - 1) % (60 / trackHz)) / 60 + accumulator : 0;
    },
  };
}
