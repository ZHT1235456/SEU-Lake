import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
export function batch(
  scene: T.Object3D,
  geometry: T.BufferGeometry,
  max: number,
  material = new T.MeshLambertMaterial(),
) {
  const mesh = new T.InstancedMesh(geometry, material, max);
  scene.add(mesh);
  mesh.count = 0;
  const obj = new T.Object3D(),
    c = new T.Color();
  function put(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    yaw = 0,
    pitch = 0,
    roll = 0,
  ) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(pitch, yaw, roll, "YXZ");
    obj.updateMatrix();
    mesh.setMatrixAt(mesh.count, obj.matrix);
    mesh.setColorAt(mesh.count++, c.setHex(color));
  }
  return { mesh, put };
}
export function land(scene: T.Scene, g: Ground, paths: Paths) {
  const horizon = new T.Mesh(
    new T.PlaneGeometry(6000, 6000),
    new T.MeshLambertMaterial({ color: 0x748545 }),
  );
  horizon.rotation.x = -Math.PI / 2;
  horizon.position.y = -0.15;
  scene.add(horizon);
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.BufferAttribute(g.xyz, 3));
  const colors = new Float32Array(g.xyz.length);
  const color = new T.Color(),
    soil = new T.Color(0x9a744f),
    grass = new T.Color(0x81934a);
  g.shore.forEach((s, i) => {
    const x = g.xyz[i * 3],
      z = g.xyz[i * 3 + 2];
    color
      .setHex(0x43362b)
      .lerp(soil, Math.min(1, s))
      .lerp(grass, T.MathUtils.smoothstep(s, 1.3, 4))
      .multiplyScalar(
        0.86 + 0.13 * Math.cos(x * 0.42 + z * 0.33) + 0.1 * Math.sin(z * 0.22),
      )
      .toArray(colors, i * 3);
  });
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const surface = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  surface.receiveShadow = true;
  scene.add(surface);
  const walls = g.map.buildings.map((b) => {
    const shape = new T.Shape(b.points.map(([x, z]) => new T.Vector2(x, -z)));
    return new T.ExtrudeGeometry(shape, {
      depth: b.height + 2.4,
      bevelEnabled: false,
    }).rotateX(-Math.PI / 2);
  });
  const blocks = new T.Mesh(
    mergeGeometries(walls),
    new T.MeshLambertMaterial({ color: 0xcabba7 }),
  );
  blocks.castShadow = blocks.receiveShadow = true;
  scene.add(blocks);
  const { put } = batch(
    scene,
    new T.BoxGeometry(),
    paths.strips.length * 4 + paths.piers.length,
  );
  for (const { a, b, width, bridge, kind } of paths.strips) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      dy = b[2] - a[2],
      x = a[0] + dx / 2,
      z = a[1] + dz / 2,
      y = a[2] + dy / 2;
    const len = Math.hypot(dx, dz, dy),
      yaw = Math.atan2(dx, dz),
      pitch = -Math.asin(dy / len);
    const h = bridge ? 0.32 : 0.11;
    put(
      x,
      y - h / 2,
      z,
      width,
      h,
      len + 0.09,
      bridge ? 0xaaa08d : kind === "footway" ? 0xb4a98e : 0x666767,
      yaw,
      kind === "steps" ? 0 : pitch,
    );
    if (bridge)
      for (const side of [-1, 1])
        put(
          x + side * Math.cos(yaw) * width * 0.48,
          y + 0.45,
          z - side * Math.sin(yaw) * width * 0.48,
          0.12,
          0.9,
          len + 0.05,
          0x80796d,
          yaw,
          pitch,
        );
  }
  for (const [x, z, y] of paths.piers) put(x, y * 0.5, z, 1, y, 1, 0x786e65);
  return { surface, blocks };
}
