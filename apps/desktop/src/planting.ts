import * as T from "three";
import { segment, type Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { rng } from "../../../packages/geo/grove";
import { batch } from "./land";

// December walk 04:28, 14:11 and 17:17. The position of each ornamental
// plant is an estimate. Keep this layer separate from the editable grove.
export function shorelinePlanting(
  group: T.Group,
  g: Ground,
  roads: Paths,
  clock: { value: number },
) {
  const random = rng(4191);
  const east = roads.east!,
    bank = g.site!.bank;
  const lanes = roads.strips.filter(
    ({ a, b, width }) =>
      Math.min(a[1], b[1]) - width < 410 &&
      Math.max(a[1], b[1]) + width > 125 &&
      Math.min(a[0], b[0]) - width < 100 &&
      Math.max(a[0], b[0]) + width > -125,
  );
  function paved(x: number, z: number) {
    return lanes.some(
      ({ a, b, width }) =>
        Math.abs(z - a[1]) < Math.abs(b[1] - a[1]) + width &&
        Math.abs(x - a[0]) < Math.abs(b[0] - a[0]) + width &&
        segment(x, z, a, b).d < width / 2 + 0.23,
    );
  }
  // A fan of fine bent leaves. Vertex tint darkens the roots and leaves
  // the tips translucent in backlight. Vanish below the ground at distance.
  const tuft = new T.BufferGeometry(),
    xyz: number[] = [],
    tones: number[] = [];
  for (let j = 0; j < 13; j++) {
    const a = j * 2.4 + random() * 0.4,
      u = Math.sin(a),
      v = Math.cos(a);
    const h = 0.38 + random() * 0.75,
      w = 0.019 + random() * 0.028;
    const blade = (t: number, k: number) => {
      const d = 0.21 + 0.33 * t * t;
      xyz.push(
        u * d + v * w * (1 - t) * k,
        h * t - 0.08 - 0.165 * t * t * t,
        v * d - u * w * (1 - t) * k,
      );
      const tint = 0.17 + t * (0.88 + 0.34 * random());
      tones.push(tint * 0.91, tint, tint * 0.67);
    };
    blade(0, -1);
    blade(0, 1);
    blade(0.57, -1);
    blade(0, 1);
    blade(0.57, 1);
    blade(0.57, -1);
    blade(0.57, -1);
    blade(0.57, 1);
    blade(1, 0);
  }
  tuft.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  tuft.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.windTime = clock;
    s.vertexShader =
      "uniform float windTime;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float visibility=1.-smoothstep(13.,31.,distance(cameraPosition,root));
      transformed.x+=.10*position.y*position.y*sin(windTime*2.3+root.z*2.8-root.x*.81);
      transformed.y=(position.y+.3)*visibility-.3;
    `,
      );
  };
  const patches: T.InstancedMesh[] = [];
  for (let section = 0; section < 18; section++) {
    const west = section < 5,
      n = west ? 1100 : 400;
    const patch = batch(group, tuft, n, mat);
    patch.mesh.name = "岸坡草丛";
    for (let i = 0; i < n; i++) {
      const station = west
        ? -23 + 11 * (section + random())
        : 80 + (section - 5 + random()) * 24;
      const near = west
        ? 0.66 + random() * 10.8
        : east.center(station) + (east.width(station) + 0.26 + random() * 2.75);
      const [x, z] = west
        ? bank.station(station, near)
        : east.at(station, near);
      const y = g.height(x, z);
      if (
        y < 0.14 ||
        g.building(x, z) ||
        paved(x, z) ||
        roads.path?.sample(x, z) !== undefined
      )
        continue;
      if (west && near < 8 && Math.abs(station - 0.42 * near) < 0.8) continue;
      const vigor =
        0.52 +
        0.25 * Math.sin(z * 1.72 + x * 0.42) +
        0.22 * Math.sin(x * 3.1 - z * 0.87);
      const shade =
        random() < 0.1
          ? 0xb7a675
          : vigor < 0.37
            ? 0x687738
            : random() < 0.53
              ? 0x778938
              : 0x87994e;
      const w = 0.085 + 0.14 * random(),
        h = 0.06 + (0.045 + vigor * 0.08) * random();
      patch.put(x, y - 0.009, z, w, h, w, shade, random() * 6.28);
    }
    patch.mesh.computeBoundingSphere();
    patches.push(patch.mesh);
  }

  // Bunched drooping branchlets over the lawn by the south return.
  const wood = batch(group, new T.CylinderGeometry(0.23, 0.56, 1, 7), 210);
  const sprays = batch(group, new T.PlaneGeometry(), 2000, curtain());
  const axis = new T.Vector3(0, 1, 0);
  const stem = (a: T.Vector3, b: T.Vector3, d: number) => {
    const p = a.clone().lerp(b, 0.5),
      ab = b.clone().sub(a);
    const e = new T.Euler().setFromQuaternion(
      new T.Quaternion().setFromUnitVectors(axis, ab.clone().normalize()),
      "YXZ",
    );
    wood.put(p.x, p.y, p.z, d, a.distanceTo(b), d, 0x483d30, e.y, e.x, e.z);
  };
  for (const [x, z, h] of [
    [19, 185, 8.6],
    [27, 191, 9.8],
    [34, 197, 7.5],
    [16, 213, 9.1],
    [18, 224, 7.7],
    [12, 141, 6.5],
  ]) {
    if (g.building(x, z) || paved(x, z) || g.distance(x, z) < 2) continue;
    const root = new T.Vector3(x, g.height(x, z) - 0.11, z);
    const fork = root.clone().add(new T.Vector3(-0.54, 0.43 * h, 0.12));
    stem(root, fork, 0.51);
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        radius = (0.17 + random() * 0.27) * h;
      const tip = fork
        .clone()
        .add(
          new T.Vector3(
            radius * Math.sin(a),
            (0.14 + random() * 0.37) * h,
            radius * Math.cos(a),
          ),
        );
      const elbow = fork.clone().lerp(tip, 0.53);
      elbow.y += 0.74;
      stem(fork, elbow, 0.17);
      stem(elbow, tip, 0.103);
      for (let k = 0; k < 10; k++) {
        const p = elbow.clone().lerp(tip, 0.56 + random() * 0.63);
        const len = (0.21 + random() * 0.54) * (p.y - root.y);
        sprays.put(
          p.x + random() - 0.5,
          p.y - len * 0.45,
          p.z + random() - 0.5,
          1.1 + random() * 1.92,
          len,
          1,
          [0xa5ab58, 0x7c8e3a, 0x6a813e, 0x889642][(i + k) % 4],
          a + random() * 3,
          0.12 * random(),
          (random() - 0.5) * 0.35,
        );
      }
    }
  }
  function curtain() {
    const c = document.createElement("canvas");
    c.width = 192;
    c.height = 384;
    const ctx = c.getContext("2d")!;
    for (let i = 0; i < 37; i++) {
      const end = 139 + random() * 241,
        dx = random() * 162 - 81;
      ctx.strokeStyle = "#77694f";
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(96, 7);
      for (let y = 0; y < end; y += 4) {
        const u =
          96 +
          dx * (1 - Math.exp(-y / 31)) +
          0.017 * y * Math.sin(0.04 * y + i);
        ctx.lineTo(u, y + 5);
        const k = Math.floor(130 + random() * 119);
        ctx.fillStyle = "rgb(" + k + "," + k + "," + k + ")";
        ctx.save();
        ctx.translate(u, y + 4);
        ctx.rotate((y % 8 ? 1 : -1) * 0.63);
        ctx.fillRect(-1.7, 0, 3.4, 6 + random() * 10);
        ctx.restore();
      }
      ctx.stroke();
    }
    return new T.MeshLambertMaterial({
      map: new T.CanvasTexture(c),
      side: T.DoubleSide,
      alphaTest: 0.33,
    });
  }
  function tint(season: number, day: number) {
    mat.color
      .setHex([0xfff2da, 0xd4ffce, 0xe1ffdb, 0xffc991][season])
      .multiplyScalar(0.47 + 0.84 * day);
    sprays.mesh.material.color.setHex(
      [0xc7b57d, 0xe0ffbd, 0xf1ffdb, 0xffce95][season],
    );
    sprays.mesh.material.alphaTest = [0.53, 0.36, 0.28, 0.44][season];
  }
  return {
    tint,
    update(camera: T.Camera) {
      for (const patch of patches)
        patch.visible =
          patch.boundingSphere!.distanceToPoint(camera.position) < 32;
    },
  };
}
