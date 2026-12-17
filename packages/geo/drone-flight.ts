import { segment, type Ground } from "./index.ts";
import type { Paths } from "./paths.ts";
import type { Tree } from "./grove.ts";
import { droneSite } from "./drone.ts";

type Point3 = { x: number; y: number; z: number };
export type FlightInput = {
  forward: number;
  right: number;
  turn: number;
  lift: number;
  fast: boolean;
};
type Phase = "parked" | "rising" | "flying" | "landing" | "stored";
const [homeX, homeY, homeZ] = droneSite.foot;
const dt = 1 / 60;
const radius = 0.34;
const coast = Math.exp(-dt * 7);

// Local scene coordinates in metres. These rates tune the virtual viewer,
// not a measured airframe. y is the skid height, +Z faces the front bracket.
export function createDroneFlight(
  g: Ground,
  roads: Paths,
  trees: () => Tree[] = () => [],
) {
  const water = g.site?.bank.waterLevel ?? 0;
  const pose = {
    x: homeX,
    y: homeY,
    z: homeZ,
    yaw: droneSite.bearing,
    vx: 0,
    vy: 0,
    vz: 0,
    pitch: 0,
    roll: 0,
    spin: 0,
    spool: 0,
    phase: "parked" as Phase,
    floor: homeY,
    notice: "",
  };
  let remainder = 0,
    target = homeY;
  const inside = (x: number, z: number) =>
    x >= -575 && x <= 589 && z >= -475 && z <= 875;
  // Keep the skids above the same 56 mm paving layer as land.ts. Index
  // only ordinary strips. Bridges and steps already have a walk height.
  const paving = new Map<number, Paths["strips"]>();
  const cell = (x: number, z: number) =>
    Math.floor(x / 16) * 1024 + Math.floor(z / 16);
  for (const strip of roads.strips) {
    if (
      strip.bridge ||
      strip.kind === "steps" ||
      roads.library?.managed(strip.id)
    )
      continue;
    const { a, b, width } = strip;
    const reach = width / 2 + Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let i = -Math.ceil(reach / 16); i <= Math.ceil(reach / 16); i++)
      for (let j = -Math.ceil(reach / 16); j <= Math.ceil(reach / 16); j++) {
        const key = cell(a[0] + 16 * i, a[1] + 16 * j);
        if (!paving.has(key)) paving.set(key, []);
        paving.get(key)!.push(strip);
      }
  }
  // Use the walkable geometry at the surface, including stairs, bridges,
  // and terraces. Over water the same query supplies a floor for overflight.
  function surface(x: number, z: number) {
    if (Math.hypot(x - homeX, z - homeZ) <= 0.38) return homeY;
    let y = Math.max(
      water,
      roads.walk(x, z) ??
        roads.library?.footway(x, z) ??
        Math.max(roads.deck(x, z), g.height(x, z)),
    );
    for (const strip of paving.get(cell(x, z)) ?? []) {
      const { a, b, width } = strip;
      if (
        Math.abs(a[0] - x) > width / 2 + 2 ||
        Math.abs(a[1] - z) > width / 2 + 2
      )
        continue;
      const p = segment(x, z, a, b);
      if (p.d <= width / 2 && p.t > 0 && p.t < 1) {
        y = Math.max(y, g.height(x, z) + 0.056);
        break;
      }
    }
    return y;
  }
  function obstacle(x: number, z: number) {
    const wall = g.building(x, z, radius);
    let top = wall ? g.height(x, z) + wall.height + 2.4 : -Infinity;
    for (const tree of trees()) {
      const [a, b] = tree.position;
      if (Math.abs(x - a) > tree.scale || Math.abs(z - b) > tree.scale)
        continue;
      if (Math.hypot(x - a, z - b) < tree.scale * 0.28 + radius)
        top = Math.max(top, g.height(a, b) + tree.scale);
    }
    return top;
  }
  function landing(x: number, z: number) {
    if (!inside(x, z)) return "请选择校园范围内的地面";
    if (obstacle(x, z) > -Infinity) return "请避开建筑和树木";
    const y = surface(x, z);
    for (const [dx, dz] of [
      [0, 0],
      [radius, 0],
      [-radius, 0],
      [0, radius],
      [0, -radius],
    ]) {
      const a = x + dx,
        b = z + dz;
      if (!roads.deck(a, b) && g.distance(a, b) < 0.15)
        return "水面或岸边不能降落";
      if (roads.walk(a, b) === null || Math.abs(surface(a, b) - y) > 0.075)
        return "请选择平坦的空地";
    }
    return { x, y, z };
  }
  // The first intersection is significant. Never pick through a building
  // or a lake to reach a more distant piece of dry ground.
  function pick(origin: Point3, dir: Point3) {
    if (dir.y >= -0.0001) return "请向下看，选择地面";
    const end = (origin.y - water + 1) / -dir.y;
    let prev = 0;
    for (let t = 0; t <= Math.min(end, 3600);) {
      const x = origin.x + t * dir.x,
        z = origin.z + t * dir.z,
        y = origin.y + t * dir.y;
      if (!inside(x, z) && t > 20) break;
      const wall = g.building(x, z, 0);
      if (wall && y <= g.height(x, z) + wall.height + 2.4) return "请避开建筑";
      const gap = y - surface(x, z);
      if (gap <= 0) {
        let lo = prev,
          hi = t;
        for (let i = 0; i < 13; i++) {
          const mid = (lo + hi) / 2;
          if (
            origin.y + mid * dir.y >
            surface(origin.x + mid * dir.x, origin.z + mid * dir.z)
          )
            lo = mid;
          else hi = mid;
        }
        return landing(origin.x + hi * dir.x, origin.z + hi * dir.z);
      }
      prev = t;
      t += Math.max(
        0.06,
        Math.min(gap * 0.75, gap > 60 ? gap - 55 : gap > 8 ? 2 : 0.55),
      );
    }
    return "请选择画面内的地面";
  }
  function stop() {
    pose.vx = pose.vy = pose.vz = pose.pitch = pose.roll = 0;
    pose.spool = pose.spin = remainder = 0;
    pose.notice = "";
  }
  function place(x: number, z: number) {
    if (airborne()) return "请先降落或收回无人机";
    const site = landing(x, z);
    if (typeof site === "string") return site;
    stop();
    Object.assign(pose, site, {
      yaw: droneSite.bearing,
      phase: "parked",
      floor: site.y,
    });
    return "";
  }
  function retrieve() {
    stop();
    pose.phase = "stored";
  }
  function takeoff() {
    if (pose.phase !== "parked") return;
    const check = landing(pose.x, pose.z);
    if (typeof check === "string") {
      pose.notice = check;
      return;
    }
    target = pose.y + 1.8;
    pose.phase = "rising";
    pose.notice = "";
  }
  function land() {
    if (!airborne()) return;
    if (pose.phase === "landing") {
      pose.phase = "flying";
      pose.vy = 0;
      return;
    }
    const site = landing(pose.x, pose.z);
    if (typeof site === "string") {
      pose.notice = site;
      return;
    }
    pose.vx = pose.vz = pose.vy = 0;
    target = site.y;
    pose.phase = "landing";
    pose.notice = "";
  }
  function airborne() {
    return pose.phase !== "stored" && pose.phase !== "parked";
  }
  function step(input?: FlightInput) {
    const a = pose;
    a.spool = Math.min(1, a.spool + dt * 3);
    a.spin = (a.spin + dt * 42 * a.spool) % (Math.PI * 2);
    if (a.phase === "rising" || a.phase === "landing") {
      a.pitch *= coast;
      a.roll *= coast;
      const dy = target - a.y;
      const rising = a.phase === "rising";
      const speed = Math.min(
        rising ? 1.8 : 2.6,
        Math.max(0.18, 3 * Math.abs(dy)),
      );
      a.vy = Math.sign(dy) * speed * a.spool;
      if (Math.abs(dy) <= Math.abs(a.vy * dt)) {
        a.y = target;
        a.vy = 0;
        if (rising) a.phase = "flying";
        else {
          a.phase = "parked";
          a.floor = target;
          stop();
        }
      } else a.y += a.vy * dt;
      return;
    }
    const forward = input?.forward ?? 0,
      right = input?.right ?? 0,
      lift = input?.lift ?? 0;
    const speed =
      (input?.fast ? 10 : 4) / Math.max(1, Math.hypot(forward, right));
    a.yaw += (input?.turn ?? 0) * dt * 1.6;
    const s = Math.sin(a.yaw),
      c = Math.cos(a.yaw);
    a.vx = coast * a.vx + (1 - coast) * speed * (s * forward - c * right);
    a.vz = coast * a.vz + (1 - coast) * speed * (c * forward + s * right);
    a.vy = coast * a.vy + (1 - coast) * lift * (input?.fast ? 5 : 2);
    if (forward || right || lift) a.notice = "";
    if (Math.hypot(a.vx, a.vz) > 0.001) {
      const x = a.x + a.vx * dt,
        z = a.z + a.vz * dt;
      const y = surface(x, z);
      if (!inside(x, z) || a.y < y + 0.13 || a.y < obstacle(x, z) + 0.12) {
        a.vx = a.vz = 0;
        a.notice = "前方受阻，请升高或转向";
      } else {
        a.x = x;
        a.z = z;
        a.floor = y;
      }
    } else a.vx = a.vz = 0;
    if (Math.abs(a.vy) > 0.001) {
      const lower = Math.max(a.floor + 0.22, obstacle(a.x, a.z) + 0.12);
      a.y = Math.min(1150, Math.max(lower, a.y + a.vy * dt));
      if (a.y === lower || a.y === 1150) a.vy = 0;
    } else a.vy = 0;
    a.pitch = coast * a.pitch + (1 - coast) * 0.033 * (a.vx * s + a.vz * c);
    a.roll = coast * a.roll + (1 - coast) * 0.033 * (a.vz * s - a.vx * c);
  }
  function advance(seconds: number, input?: FlightInput) {
    remainder += Math.max(0, Math.min(0.1, seconds));
    while (remainder + 1e-10 >= dt && airborne()) {
      remainder -= dt;
      step(input);
    }
    if (!airborne()) remainder = 0;
  }
  return {
    pose,
    airborne,
    takeoff,
    land,
    place,
    retrieve,
    advance,
    pick,
    surface,
    obstacle,
  };
}
export type DroneFlight = ReturnType<typeof createDroneFlight>;
