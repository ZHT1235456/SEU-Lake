import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Dimensions are in metres. Local +X is the front, +Y is up, Z spans the bars.
// The tyre contact plane is shared by both models and the plaza shadows.
export type Point = [number, number, number];
type Paint = number | ((x: number, y: number, z: number) => T.Color);
type Section = [
  height: number,
  centreX: number,
  halfLength: number,
  halfWidth: number,
];

export const lettering = [
  "哈啰校园",
  "HELLO CAMPUS",
  "东南大学",
  "哈啰蓝鲸号",
  "鲸纹",
  "爪印",
  "扫码骑行",
  "规范停车",
] as const;
type Mark = (typeof lettering)[number];

export function bikeParts() {
  const solids: T.BufferGeometry[] = [],
    labels: T.BufferGeometry[] = [];
  // The snow preset reads this per-part weight. The fenders shelter the wheels.
  let snowWeight = 1;
  function exposure(value: number) {
    snowWeight = value;
  }
  function add(g: T.BufferGeometry, paint: Paint, x = 0, y = 0, z = 0) {
    g.translate(x, y, z);
    const { position: v, normal } = g.attributes;
    const solid = typeof paint === "number" ? new T.Color(paint) : null;
    const out = new T.BufferAttribute(new Float32Array(v.count * 3), 3);
    for (let i = 0; i < v.count; i++) {
      const c =
        typeof paint === "function"
          ? paint(v.getX(i), v.getY(i), v.getZ(i))
          : solid!;
      // Subtle shading under fenders, seat and moulded overhangs.
      const k = 0.82 + 0.26 * normal.getY(i) + 0.075 * normal.getX(i);
      out.setXYZ(i, c.r * k, c.g * k, c.b * k);
    }
    g.setAttribute("color", out);
    g.setAttribute(
      "snowExposure",
      new T.BufferAttribute(
        new Uint8Array(v.count).fill(Math.round(255 * snowWeight)),
        1,
        true,
      ),
    );
    g.deleteAttribute("uv");
    if (!g.index)
      g.setIndex(
        new T.BufferAttribute(
          Uint16Array.from({ length: v.count }, (_, i) => i),
          1,
        ),
      );
    solids.push(g);
  }
  function box(p: Point, size: Point, paint: Paint, r = 0.008, tilt = 0) {
    const g =
      r > 0
        ? new RoundedBoxGeometry(...size, r > 0.027 ? 2 : 1, r)
        : new T.BoxGeometry(...size);
    add(g.rotateZ(tilt), paint, ...p);
  }
  function rod(a: Point, b: Point, r: number, paint: Paint, n = 10) {
    const d = new T.Vector3(...b).sub(new T.Vector3(...a));
    const g = new T.CylinderGeometry(r, r, d.length(), n, 1, n <= 5);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        d.normalize(),
      ),
    );
    add(g, paint, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  }
  function tube(
    line: Point[],
    r: number,
    paint: Paint,
    segments = 3 * line.length,
    closed = false,
  ) {
    const spine = new T.CatmullRomCurve3(
      line.map((p) => new T.Vector3(...p)),
      closed,
    );
    add(
      new T.TubeGeometry(spine, segments, r, r > 0.012 ? 10 : 6, closed),
      paint,
    );
  }
  function ring(
    x: number,
    y: number,
    r: number,
    t: number,
    paint: Paint,
    z = 0,
  ) {
    add(
      new T.TorusGeometry(r, t, t > 0.01 ? 10 : 5, r > 0.12 ? 40 : 20),
      paint,
      x,
      y,
      z,
    );
  }

  function skin(rows: Point[][], paint: Paint, capped = false) {
    const width = rows[0].length,
      position = rows.flat(2),
      indices: number[] = [];
    for (let j = 1; j < rows.length; j++) {
      for (let i = 0; i < width; i++) {
        const a = (j - 1) * width + i,
          b = (j - 1) * width + ((i + 1) % width);
        indices.push(a, a + width, b, b, a + width, b + width);
      }
    }
    if (capped) {
      const last = (rows.length - 1) * width;
      for (let i = 1; i < width - 1; i++)
        indices.push(0, i, i + 1, last, last + i + 1, last + i);
    }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, paint);
  }
  // Horizontal sections give the front apron, seat and handlebar shroud their
  // changing width and sweep. The exponent blends ovals into rounded rectangles.
  function mould(sections: Section[], paint: Paint, power = 0.58) {
    const f = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), power);
    skin(
      sections.map(([y, x, a, b]) =>
        Array.from({ length: 40 }, (_, i): Point => {
          const t = (i * Math.PI) / 20;
          return [x + a * f(Math.cos(t)), y, b * f(Math.sin(t))];
        }),
      ),
      paint,
      true,
    );
  }
  // Rolled sheet follows the wheel with a lip on both sides and a darker underside.
  function fender(
    x: number,
    y: number,
    r: number,
    w: number,
    start: number,
    end: number,
    paint: Paint,
  ) {
    const profile = [
      [-1, -0.85],
      [-0.96, -0.35],
      [-0.78, -0.1],
      [0, 0],
      [0.78, -0.1],
      [0.96, -0.35],
      [1, -0.85],
      [0.83, -0.85],
      [0.66, -0.32],
      [0, -0.2],
      [-0.66, -0.32],
      [-0.83, -0.85],
    ];
    skin(
      Array.from({ length: 33 }, (_, j) => {
        const t = start + ((end - start) * j) / 32;
        return profile.map(([z, h]): Point => {
          const radius = r + h * w * 0.62;
          return [x + radius * Math.cos(t), y + radius * Math.sin(t), z * w];
        });
      }),
      paint,
    );
  }
  // Letters are typeset from a small atlas. No photographed decal, real code
  // or fleet number is used. Right and up are local unit vectors on the panel.
  function mark(
    name: Mark,
    p: Point,
    width: number,
    height: number,
    right: Point,
    up: Point,
  ) {
    const a = new T.Vector3(...right).normalize(),
      b = new T.Vector3(...up).normalize();
    const panel = new T.PlaneGeometry(width, height);
    panel.applyMatrix4(
      new T.Matrix4().makeBasis(a, b, new T.Vector3().crossVectors(a, b)),
    );
    panel.translate(...p);
    const uv = panel.attributes.uv,
      slot = lettering.indexOf(name);
    for (let i = 0; i < uv.count; i++)
      uv.setY(i, 1 - (slot + 1 - uv.getY(i)) / lettering.length);
    labels.push(panel);
  }
  function sideMark(
    name: Mark,
    p: Point,
    width: number,
    height: number,
    angle = 0,
  ) {
    const [x, y, z] = p,
      c = Math.cos(angle),
      s = Math.sin(angle);
    for (const d of [-1, 1])
      mark(name, [x, y, d * z], width, height, [d * c, d * s, 0], [-s, c, 0]);
  }
  function finish() {
    const body = mergeGeometries(solids),
      print = mergeGeometries(labels);
    body.computeBoundingBox();
    return { body, print };
  }
  return {
    exposure,
    add,
    box,
    rod,
    tube,
    ring,
    mould,
    fender,
    mark,
    sideMark,
    finish,
  };
}
