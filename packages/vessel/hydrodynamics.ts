import defaults from "./hydro.json" with { type: "json" };

// Planar relative-motion model, SI units. u is forward, v is starboard,
// r is clockwise. Three.js uses east, up, south and counterclockwise yaw.
// Parameters are a simulation hypothesis, not measurements of the user’s boat.
export type Coefficients = typeof defaults;
export type State = {
  x: number;
  z: number;
  yaw: number;
  u: number;
  v: number;
  r: number;
  port: number;
  starboard: number;
};
export type Current = { east: number; north: number };
export const still: Readonly<Current> = { east: 0, north: 0 };
export function atRest(x = 0, z = 0, yaw = 0): State {
  return { x, z, yaw, u: 0, v: 0, r: 0, port: 0, starboard: 0 };
}
const limit = (x: number) => Math.max(-1, Math.min(1, x));
export function mixControls(throttle: number, left: number) {
  // Leave thrust headroom to steer at full throttle.
  const delta = 0.56 * limit(left),
    base = limit(throttle) * (1 - Math.abs(delta));
  return { port: base - delta, starboard: base + delta };
}
export function groundVelocity(s: State, current = still) {
  const sn = Math.sin(s.yaw),
    cs = Math.cos(s.yaw);
  return {
    east: current.east - s.u * sn + s.v * cs,
    north: current.north + s.u * cs + s.v * sn,
  };
}
export function setVelocity(
  s: State,
  east: number,
  north: number,
  current = still,
) {
  const sn = Math.sin(s.yaw),
    cs = Math.cos(s.yaw);
  s.u = -(east - current.east) * sn + (north - current.north) * cs;
  s.v = (east - current.east) * cs + (north - current.north) * sn;
}

export function hydrodynamics(parameters: Coefficients = defaults) {
  const p = Object.freeze({ ...parameters });
  for (const [key, value] of Object.entries(p)) {
    if (key === "id" || key === "calibration") continue;
    if (!Number.isFinite(value) || Number(value) < 0)
      throw Error("水动力参数无效 " + key);
  }
  for (const key of Object.keys(defaults)) {
    if (!Object.hasOwn(p, key)) throw Error("缺少水动力参数 " + key);
  }
  if (!p.massKg || !p.yawInertiaKgM2 || !p.responseSeconds)
    throw Error("质量、转动惯量与响应时间必须大于零");
  const m1 = p.massKg + p.addedSurgeKg,
    m2 = p.massKg + p.addedSwayKg,
    inertia = p.yawInertiaKgM2 + p.addedYawKgM2;
  const resistance = (q: number, a: number, b: number) =>
    q * (a + b * Math.abs(q));
  const thrust = (input: number) =>
    limit(input) * (input >= 0 ? p.thrustForwardN : p.thrustReverseN);
  function rates(
    s: State,
    cmd: { port: number; starboard: number },
    current = still,
  ): State {
    const { u, v, r, port, starboard } = s;
    const { east, north } = groundVelocity(s, current);
    // Diagonal rigid + added mass at the assumed centre of mass.
    // The three power contributions from C(nu) cancel exactly.
    return {
      x: east,
      z: -north,
      yaw: -r,
      u:
        (port +
          starboard +
          m2 * v * r -
          resistance(u, p.linearSurge, p.quadraticSurge)) /
        m1,
      v: (-m1 * u * r - resistance(v, p.linearSway, p.quadraticSway)) / m2,
      r:
        ((port - starboard) * p.armM +
          (m1 - m2) * u * v -
          resistance(r, p.linearYaw, p.quadraticYaw)) /
        inertia,
      port: (thrust(cmd.port) - port) / p.responseSeconds,
      starboard: (thrust(cmd.starboard) - starboard) / p.responseSeconds,
    };
  }
  const axes = Object.keys(atRest()) as (keyof State)[];
  function stage(s: State, k: State, t: number) {
    const out = atRest();
    for (const i of axes) out[i] = s[i] + k[i] * t;
    return out;
  }
  // Integrate the pose and the two actuator states at the same RK4 stages.
  function step(
    s: State,
    cmd: { port: number; starboard: number },
    h = 1 / 60,
    current = still,
  ): State {
    if (
      !(h > 0 && h <= Math.min(0.05, p.responseSeconds)) ||
      ![current.east, current.north, cmd.port, cmd.starboard].every(
        Number.isFinite,
      )
    )
      throw Error("水动力步长、流速或输入无效");
    const a = rates(s, cmd, current),
      b = rates(stage(s, a, h / 2), cmd, current),
      c = rates(stage(s, b, h / 2), cmd, current),
      d = rates(stage(s, c, h), cmd, current);
    const out = atRest();
    for (const i of axes)
      out[i] = s[i] + (h * (a[i] + 2 * b[i] + 2 * c[i] + d[i])) / 6;
    return out;
  }
  function energy(s: State) {
    return 0.5 * (m1 * s.u * s.u + m2 * s.v * s.v + inertia * s.r * s.r);
  }
  return { parameters: p, step, energy, rates };
}
