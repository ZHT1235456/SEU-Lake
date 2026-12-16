import {
  atRest,
  groundVelocity,
  hydrodynamics,
  mixControls,
  setVelocity,
  type Current,
} from "../vessel/hydrodynamics.ts";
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
export type TrackSample = [
  x: number,
  z: number,
  yaw: number,
  speed: number,
  effort?: number,
  tick?: number,
  portN?: number,
  starboardN?: number,
];
// Effort only drives the visual aeration. A free-rolling hull still displaces water.
export const propEffort = (s: { port: number; starboard: number }) =>
  Math.min(1, (Math.abs(s.port) + Math.abs(s.starboard)) / 72);
export const trackHz = 15;
export const trackSeconds = 4;
export type Steering = "simple" | "hydro";
export function createBoat(
  g: Ground,
  roads: Paths,
  shape?: Profile,
  initial: Steering = "simple",
) {
  const b = { x: 0, z: 0, yaw: -Math.PI / 2, speed: 0, turn: 0, exists: false };
  const track: TrackSample[] = [];
  const solver = hydrodynamics();
  let model = initial;
  let fluid = atRest();
  const current = { east: 0, north: 0 };
  function configure(mode: Steering, flow: Current = { east: 0, north: 0 }) {
    if (
      ![flow.east, flow.north].every(
        (n) => Number.isFinite(n) && Math.abs(n) <= 1,
      )
    )
      throw Error("试验水流超出范围");
    if (mode !== model) {
      if (mode === "hydro") {
        fluid = { ...atRest(b.x, b.z, b.yaw), u: b.speed, r: -b.turn * 1.32 };
      } else {
        b.speed = fluid.u;
        b.turn = -fluid.r / 1.32;
      }
      model = mode;
    }
    // A changed flow invalidates the stationary-current assumption of the trail.
    if (current.east !== flow.east || current.north !== flow.north)
      track.length = 0;
    current.east = model === "hydro" ? flow.east : 0;
    current.north = model === "hydro" ? flow.north : 0;
  }
  let contact = "";
  let accumulator = 0,
    step = 0;
  const radius = shape?.radius ?? 0.95;
  const shoreAt =
    g.shoreAt ?? ((x: number, z: number) => boundary(x, z, g.lake));
  const barriers = [
    ...(roads.obstructions ?? []),
    ...(roads.library?.limits ?? []),
  ];
  function sample(x: number, z: number) {
    const q = shoreAt(x, z);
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
    for (const blocker of x > 130 && z > 320
      ? barriers
      : (roads.obstructions ?? [])) {
      const q = boundary(x, z, blocker.points);
      if (q.d - radius < margin) {
        margin = q.d - radius;
        obstacle = blocker.id.startsWith("S") ? "岸石" : "桥墩";
        nx = q.x;
        nz = q.z;
      }
    }
    const box = g.extent;
    if (box) {
      const gap = Math.min(
        x - box.left,
        box.right - x,
        z - box.top,
        box.bottom - z,
      );
      if (gap - radius < margin) {
        obstacle = "地图边界";
        margin = gap - radius;
        nx = x;
        nz = z;
        if (gap === x - box.left) nx = box.left;
        else if (gap === box.right - x) nx = box.right;
        else if (gap === z - box.top) nz = box.top;
        else nz = box.bottom;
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
      const q = shoreAt(x, z);
      if (q.d > 6 || roads.walk(x, z) === null)
        return { reason: "请走到距水边 6 米内的陆地" };
      const d = Math.max(q.d, 0.001);
      const [X, Z] = onBank
        ? bank.station(local.along, -2.1)
        : [q.x + (2.1 * (q.x - x)) / d, q.z + (2.1 * (q.z - z)) / d];
      const barrier = roads.access?.crossing(x, z, X, Z);
      if (barrier) return { reason: barrier + "挡住了下水路线，请沿岸移动" };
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
    return place(plan(x, z, fromShore));
  }
  function launchAt(x: number, z: number) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return "坐标无效";
    if (roads.deck(x, z)) return "桥面下不能放艇";
    const q = shoreAt(x, z),
      yaw = Math.atan2(q.x - x, q.z - z);
    const hit = edge(x, z, yaw);
    if (hit.margin < (shape?.clearance ?? 0.25))
      return hit.obstacle + "附近无法放艇，请选择开阔水面";
    return place({ x, z, yaw, reason: "" });
  }
  function place(next: ReturnType<typeof plan>) {
    if (next.x === undefined) return next.reason;
    Object.assign(b, {
      x: next.x,
      z: next.z,
      yaw: next.yaw,
      speed: 0,
      turn: 0,
      exists: true,
    });
    fluid = atRest(b.x, b.z, b.yaw);
    track.length = 0;
    accumulator = 0;
    step = 0;
    contact = "";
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
      contact = "";
      let dx: number, dz: number;
      if (model === "hydro") {
        const cmd = mixControls(driving ? throttle : 0, driving ? steer : 0);
        fluid = solver.step(
          { ...fluid, x: b.x, z: b.z, yaw: b.yaw },
          cmd,
          h,
          current,
        );
        if (edge(b.x, b.z, fluid.yaw).margin >= 0) b.yaw = fluid.yaw;
        else {
          contact = edge(b.x, b.z, fluid.yaw).obstacle;
          fluid.yaw = b.yaw;
          fluid.r = 0;
        }
        // Suppress millimetre-scale visual creep only in the interactive client.
        // No dead band is used by the standalone integrator or its trial records.
        if (
          !cmd.port &&
          !cmd.starboard &&
          Math.hypot(fluid.u, fluid.v) < 0.012 &&
          Math.abs(fluid.r) < 0.002 &&
          Math.abs(fluid.port) + Math.abs(fluid.starboard) < 0.01
        ) {
          fluid = atRest(
            b.x + current.east * h,
            b.z - current.north * h,
            b.yaw,
          );
        }
        dx = fluid.x - b.x;
        dz = fluid.z - b.z;
      } else {
        b.turn += ((driving ? steer : 0) - b.turn) * 0.09;
        const heading = b.yaw + b.turn * h * 1.32;
        if (!shape || edge(b.x, b.z, heading).margin >= 0) b.yaw = heading;
        else {
          contact = edge(b.x, b.z, heading).obstacle;
          b.turn = 0;
        }
        b.speed +=
          ((driving ? throttle * (throttle > 0 ? 6 : 2) : 0) - b.speed) *
          (driving ? 0.028 : 0.022);
        if (Math.abs(b.speed) < 0.012) b.speed = 0;
        dx = -Math.sin(b.yaw) * b.speed * h;
        dz = -Math.cos(b.yaw) * b.speed * h;
      }
      const proposed = Math.hypot(dx, dz);
      const hit = edge(b.x + dx, b.z + dz);
      if (hit.margin < 0) {
        contact = hit.obstacle;
        if (model === "simple") {
          // Preserve the original scalar-speed controller and its recorded trials.
          const u = b.x - hit.nx,
            v = b.z - hit.nz,
            d = Math.hypot(u, v) || 1;
          const into = Math.min(0, (dx * u + dz * v) / d);
          dx -= (into * u) / d;
          dz -= (into * v) / d;
          if (
            Math.hypot(dx, dz) < proposed * 0.24 ||
            edge(b.x + dx, b.z + dz).margin < 0
          )
            dx = dz = b.speed = 0;
          else b.speed *= 0.96;
        } else {
          // Approach contact before projecting velocity onto the local tangent.
          let lo = 0,
            hi = 1;
          if (edge(b.x, b.z).margin > 0.0001) {
            for (let i = 0; i < 10; i++) {
              const t = (lo + hi) / 2;
              if (edge(b.x + t * dx, b.z + t * dz).margin >= 0) lo = t;
              else hi = t;
            }
          }
          b.x += lo * dx;
          b.z += lo * dz;
          const surface = edge(b.x, b.z);
          const u = b.x - surface.nx,
            v = b.z - surface.nz,
            d = Math.hypot(u, v) || 1;
          const into = Math.min(0, (dx * u + dz * v) / d);
          dx -= (into * u) / d;
          dz -= (into * v) / d;
          // Inelastic impact with an assumed friction coefficient.
          const tangent = Math.hypot(dx, dz);
          const friction = tangent
            ? Math.max(0, 1 + (0.18 * into) / tangent)
            : 0;
          dx *= friction;
          dz *= friction;

          if (edge(b.x + dx * (1 - lo), b.z + dz * (1 - lo)).margin < 0)
            dx = dz = b.speed = 0;
          if (model === "hydro") setVelocity(fluid, dx / h, -dz / h, current);
          dx *= 1 - lo;
          dz *= 1 - lo;
        }
      }
      b.x += dx;
      b.z += dz;
      if (model === "hydro") {
        fluid.x = b.x;
        fluid.z = b.z;
        b.speed = fluid.u;
        b.turn = -fluid.r / 1.32;
      }
      if (step++ % (60 / trackHz) === 0) {
        const speed =
          model === "hydro"
            ? Math.sign(fluid.u || 1) * Math.hypot(fluid.u, fluid.v)
            : b.speed;
        track.unshift([
          b.x,
          b.z,
          b.yaw,
          speed,
          model === "hydro"
            ? propEffort(fluid)
            : driving
              ? Math.abs(throttle)
              : 0,
          (step - 1) / (60 / trackHz),
          model === "hydro" ? fluid.port : undefined,
          model === "hydro" ? fluid.starboard : undefined,
        ]);
        track.length = Math.min(trackSeconds * trackHz, track.length);
      }
    }
  }
  return {
    b,
    track,
    advance,
    launch,
    launchAt,
    reset() {
      if (b.exists) place({ x: b.x, z: b.z, yaw: b.yaw, reason: "" });
    },
    retrieve() {
      place({ x: 0, z: 0, yaw: 0, reason: "" });
      b.exists = false;
    },
    get contact() {
      return contact;
    },
    edge,
    plan,
    shape,
    configure,
    current,
    get model() {
      return model;
    },
    get state() {
      return { ...fluid };
    },
    get groundSpeed() {
      if (model === "simple") return Math.abs(b.speed);
      const { east, north } = groundVelocity(fluid, current);
      return Math.hypot(east, north);
    },
    get trackAge() {
      return step ? ((step - 1) % (60 / trackHz)) / 60 + accumulator : 0;
    },
  };
}
