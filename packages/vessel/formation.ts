import { atRest, hydrodynamics, type State } from "./hydrodynamics.ts";

export const patterns = ["楔形", "横队", "纵队"] as const;
export type Pattern = (typeof patterns)[number];
// Synthetic centroids in the same east/south metre frame as the lake mesh.
const a = { x: -54, z: 359 },
  b = { x: -34, z: 166 };
const length = Math.hypot(b.x - a.x, b.z - a.z);
const dx = (b.x - a.x) / length,
  dz = (b.z - a.z) / length;
const heading = Math.atan2(dx, -dz);
const speed = 1.53,
  ramp = 5,
  duration = length / speed + ramp;
const transition = 13;
export const course = {
  a,
  b,
  length,
  speed,
  ramp,
  duration,
  stop: Math.ceil(duration) + 6,
  latestChange: duration - ramp - transition,
};
function along(t: number) {
  if (t <= ramp) return (speed * t * t) / (2 * ramp);
  if (t < duration - ramp) return speed * (t - ramp / 2);
  return length - (speed * Math.max(duration - t, 0) ** 2) / (2 * ramp);
}
export function progress(frame: Frame) {
  const travelled =
    frame.boats.reduce(
      (sum, boat) => sum + (boat.x - a.x) * dx + (boat.z - a.z) * dz,
      0,
    ) / frame.boats.length;
  return clamp(travelled / length, 0, 1);
}
export const sampleHz = 10,
  historySeconds = course.stop;
const stepHz = 60,
  dt = 1 / stepHz,
  axis = [0, -1, 1, -2, 2];
const model = hydrodynamics(),
  p = model.parameters;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const { sin, cos, hypot } = Math;
const smoothing = (t: number) => t * t * (3 - 2 * t);
const rad = 180 / Math.PI;
function slot(i: number, pattern: Pattern) {
  return {
    side: pattern === "纵队" ? 0 : axis[i] * 2.55,
    aft:
      pattern === "横队"
        ? 0
        : pattern === "纵队"
          ? i * 2.45
          : Math.abs(axis[i]) * 2.48,
  };
}
type Point = { x: number; z: number };
export type Sample = Point & {
  east: number;
  north: number;
  heading: number;
  speed: number;
  r: number;
  u: number;
  v: number;
  port: number;
  starboard: number;
  error: number;
  target: Point;
};
export type Frame = {
  t: number;
  pattern: Pattern;
  blend: number;
  boats: Sample[];
  separation: number;
};
const norm = (a: number) => Math.atan2(sin(a), cos(a));
const dist = (a: Point, b: Point) => hypot(a.x - b.x, a.z - b.z);
function sample(s: State, target: Point): Sample {
  return {
    x: s.x,
    z: s.z,
    east: s.x,
    north: -s.z,
    heading: (((-s.yaw * rad) % 360) + 360) % 360,
    speed: hypot(s.u, s.v),
    r: s.r * rad,
    u: s.u,
    v: s.v,
    port: s.port,
    starboard: s.starboard,
    error: dist(s, target),
    target,
  };
}
// Synthetic manoeuvre in still water. A shared moving reference defines slots,
// but each boat integrates its own momentum and two actuator states.
function follow(s: State, goal: Point, next: Point) {
  const east = (next.x - goal.x) / dt + 0.52 * (goal.x - s.x);
  const north = (goal.z - next.z) / dt + 0.52 * (s.z - goal.z);
  // At the berth hold the final bearing. A small overshoot calls for
  // reverse thrust along the course, not a U-turn towards the waypoint.
  const demand = hypot(east, north);
  const slow = demand < 0.4;
  const speed = slow ? dx * east - dz * north : Math.min(demand, 2.23);
  const bearing = slow ? heading : Math.atan2(east, north);
  const r = clamp(1.55 * norm(bearing + s.yaw), -0.8, 0.8);
  const f =
    (p.linearSurge * speed +
      p.quadraticSurge * speed * Math.abs(speed) +
      29 * (speed - s.u)) *
    0.5;
  const delta =
    ((p.linearYaw + p.quadraticYaw * Math.abs(r)) * r + 6.4 * (r - s.r)) /
    (2 * p.armM);
  const thrust = (n: number) =>
    clamp(n / (n > 0 ? p.thrustForwardN : p.thrustReverseN), -1, 1);
  return model.step(
    s,
    { port: thrust(f + delta), starboard: thrust(f - delta) },
    dt,
  );
}

export function formation() {
  let pattern: Pattern = "楔形",
    start = -30,
    step = 0,
    debt = 0;
  const state: State[] = [],
    frames: Frame[] = [];
  let source = axis.map((_, i) => slot(i, pattern));
  function placement(i: number, t: number) {
    const to = slot(i, pattern),
      from = source[i],
      k = smoothing(clamp((t - start) / transition, 0, 1));
    return {
      side: from.side + (to.side - from.side) * k,
      aft: from.aft + (to.aft - from.aft) * k,
    };
  }
  function target(i: number, t: number) {
    const { side, aft } = placement(i, t);
    // Centre the reference on the pack during reconfiguration, so the
    // rearmost member need not make up four spacings at full speed.
    const center =
      axis.reduce((sum, _, j) => sum + placement(j, t).aft, 0) / axis.length;
    const forward = along(t) + center - aft;
    return {
      x: a.x + dx * forward - dz * side,
      z: a.z + dz * forward + dx * side,
    };
  }
  function read(): Frame {
    const t = step / stepHz,
      boats = state.map((s, i) => sample(s, target(i, t)));
    let separation = Infinity;
    for (let i = 1; i < boats.length; i++)
      for (let j = 0; j < i; j++)
        separation = Math.min(separation, dist(boats[i], boats[j]));
    return {
      t,
      pattern,
      boats,
      separation,
      blend: clamp((t - start) / transition, 0, 1),
    };
  }
  function reset() {
    step = debt = state.length = frames.length = 0;
    start = -30;
    source = axis.map((_, i) => slot(i, pattern));
    for (let i = 0; i < axis.length; i++) {
      const q = target(i, 0);
      state.push(atRest(q.x, q.z, -heading));
    }
    frames.push(read());
  }
  function change(to: Pattern) {
    if (pattern === to || step / stepHz >= course.latestChange) return;
    const t = step / stepHz;
    source = axis.map((_, i) => placement(i, t));
    start = t;
    pattern = to;
  }
  function advance(
    seconds: number,
    tick?: (states: ReadonlyArray<Readonly<State>>, step: number) => void,
  ) {
    if (!Number.isFinite(seconds) || seconds < 0) throw Error("无效编队时间");
    debt += Math.min(seconds, course.stop - step / stepHz);
    while (step < course.stop * stepHz && debt >= dt - 1e-10) {
      debt -= dt;
      for (let i = 0; i < state.length; i++) {
        state[i] = follow(
          state[i],
          target(i, step / stepHz),
          target(i, (step + 1) / stepHz),
        );
      }
      step++;
      tick?.(state, step);
      if (step % (stepHz / sampleHz) === 0) {
        frames.push(read());
        if (frames.length > historySeconds * sampleHz + 1) frames.shift();
      }
    }
  }
  reset();
  return {
    reset,
    change,
    advance,
    read,
    frames,
    get done() {
      return step === course.stop * stepHz;
    },
    get pattern() {
      return pattern;
    },
    get state() {
      return state as readonly State[];
    },
    get time() {
      return step * dt;
    },
    get blend() {
      return clamp((step * dt - start) / transition, 0, 1);
    },
    get trackAge() {
      return (step % 4) * dt + debt;
    },
  };
}

export function exportTracks(frames: readonly Frame[]) {
  const rows = [
    "source,simulation_s,formation,boat,east_m,north_m,target_east_m,target_north_m,heading_deg,sog_mps,u_mps,v_mps,yaw_degps,port_N,starboard_N,slot_error_m,min_separation_m",
  ];
  for (const { t, pattern, boats, separation } of frames)
    boats.forEach((b, i) =>
      rows.push(
        [
          "sim",
          t,
          pattern,
          "USV-0" + (i + 1),
          ...[
            b.east,
            b.north,
            b.target.x,
            -b.target.z,
            b.heading,
            b.speed,
            b.u,
            b.v,
            b.r,
            b.port,
            b.starboard,
            b.error,
            separation,
          ].map((n) => n.toFixed(5)),
        ].join(","),
      ),
    );
  return "\ufeff" + rows.join("\r\n") + "\r\n";
}
