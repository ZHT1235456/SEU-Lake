import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { segment, type Ground } from "../../../packages/geo";
import { plantingSide } from "../../../packages/geo/stream-planting";
import { rng } from "../../../packages/geo/grove";

// 14:42:59 — low square surrounds and short plants at the whitewashed
// roots. The complete bed is one instance, including the tufts.
export function treeBed() {
  const parts: T.BufferGeometry[] = [];
  function slab(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    tint: number,
  ) {
    const slab = new T.BoxGeometry(w, h, d).translate(x, y, z).toNonIndexed();
    const color = new T.Color(tint);
    const count = slab.attributes.position.count;
    const colors = new T.Float32BufferAttribute(new Float32Array(3 * count), 3);
    for (let i = 0; i < count; i++) colors.setXYZ(i, color.r, color.g, color.b);
    slab.setAttribute("color", colors);
    slab.deleteAttribute("uv");
    parts.push(slab);
  }
  slab(1.25, 0.21, 1.25, 0, -0.046, 0, 0x574736);
  for (const sign of [-1, 1]) {
    slab(0.095, 0.26, 1.44, 0.672 * sign, -0.032, 0, 0x918e80);
    slab(1.25, 0.26, 0.095, 0, -0.032, 0.672 * sign, 0x9a978b);
  }
  const r = rng(7015);
  const positions: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 29; i++) {
    const a = i * 2.3999,
      d =
        (0.318 + 0.167 * r()) /
        Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    for (let j = 0; j < 12; j++) {
      const q = j * 2.4 + r(),
        u = Math.cos(q),
        v = Math.sin(q),
        w = 0.017 + r() * 0.026;
      const l = 0.07 + 0.129 * r(),
        h = 0.104 + r() * 0.21;
      const c = new T.Color(
        [0x788233, 0x9b903b, 0x6e7d28, 0x536232][Math.floor(r() * 4)],
      );
      positions.push(
        x + w * v,
        0.052,
        z - w * u,
        x - w * v,
        0.052,
        z + w * u,
        x + u * l,
        h,
        z + v * l,
      );
      colors.push(
        c.r * 0.5,
        c.g * 0.5,
        c.b * 0.5,
        c.r * 0.5,
        c.g * 0.5,
        c.b * 0.5,
        c.r,
        c.g,
        c.b,
      );
    }
  }
  const tufts = new T.BufferGeometry();
  tufts.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  tufts.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  tufts.computeVertexNormals();
  parts.push(tufts);
  return mergeGeometries(parts);
}

export function verge(g: Ground, [x, z]: number[]) {
  if (x < 290 || x > 482 || z < 300 || z > 370) return;
  let yaw = 0,
    nearest = Infinity;
  for (const road of g.map.roads) {
    const side = plantingSide(road.id);
    if (!side) continue;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1],
        b = road.points[i],
        edge = segment(x, z, a, b);
      const d = edge.d - road.width / 2;
      if ((z - edge.z) * side > 0 && d < 2.87 && d < nearest) {
        nearest = d;
        yaw = Math.atan2(a[1] - b[1], b[0] - a[0]);
      }
    }
  }
  if (Number.isFinite(nearest)) return yaw;
}
export function bedAngles(g: Ground, x: number, z: number, yaw: number) {
  const rise = (u: number, v: number) =>
    Math.atan(
      (g.height(x + 0.65 * u, z + 0.65 * v) -
        g.height(x - 0.65 * u, z - 0.65 * v)) /
        1.3,
    );
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  return [yaw, -rise(s, c), rise(c, -s)] as const;
}
