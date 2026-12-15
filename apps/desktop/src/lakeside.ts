import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rng } from "../../../packages/geo/grove";
import { boundary, segment, type Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { batch } from "./land";

// The whole canopy is a single instanced mesh. Three tiers overlap, but their
// normals follow the crown so it still reads as a volume in angled sunlight.
export function crown() {
  const r = rng(485),
    sheets: T.BufferGeometry[] = [];
  const c = document.createElement("canvas");
  c.width = c.height = 384;
  const pen = c.getContext("2d")!;
  for (let group = 0; group < 52; group++) {
    const t = 2.4 * group,
      a = 144 * Math.sqrt(r()),
      x = 192 + Math.cos(t) * a,
      y = 192 + Math.sin(t) * a * 0.93;
    pen.strokeStyle = "#635744";
    pen.lineWidth = 1.6;
    pen.beginPath();
    pen.moveTo(190, 242);
    pen.quadraticCurveTo(x, 225, x, y);
    pen.stroke();
    for (let i = 0; i < 132; i++) {
      const d = Math.sqrt(r()) * 46,
        theta = 2 * Math.PI * r();
      const l = Math.floor(230 - (80 * y) / 384 + 60 * r() - d * 0.32);
      pen.fillStyle = "rgb(" + l + "," + l + "," + l + ")";
      pen.beginPath();
      pen.ellipse(
        x + Math.cos(theta) * d,
        y + Math.sin(theta) * d,
        2.3 + 4.9 * r(),
        1.7 + 2.5 * r(),
        theta * 0.2 + r() * 3,
        0,
        Math.PI * 2,
      );
      pen.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  for (let i = 0; i < 16; i++) {
    const theta = i * 2.4,
      t = i / 15,
      a = (0.13 + 0.12 * r()) * (1 - t ** 3);
    const face = new T.PlaneGeometry(0.45 + 0.16 * r(), 0.39 + 0.15 * r());
    face
      .rotateZ((r() - 0.5) * 1.23)
      .rotateX(t * 0.88 + 0.48 * r() - 0.41)
      .rotateY(theta);
    face.translate(a * Math.sin(theta), -0.22 + 0.49 * t, a * Math.cos(theta));
    const p = face.getAttribute("position"),
      n = face.getAttribute("normal");
    const colors = [];
    for (let j = 0; j < p.count; j++) {
      const u = new T.Vector3().fromBufferAttribute(p, j).normalize();
      n.setXYZ(j, u.x, u.y, u.z);
      const shade = 0.49 + 0.67 * t + 0.14 * r() + p.getY(j) * 0.34;
      colors.push(shade, shade, shade * 0.97);
    }
    face.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
    sheets.push(face);
  }
  const branches: T.BufferGeometry[] = [];
  const up = new T.Vector3(0, 1, 0);
  branches.push(
    new T.CylinderGeometry(0.006, 0.021, 0.7, 6, 1, true).translate(0, 0.34, 0),
  );
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4;
    const u = new T.Vector3(
      Math.cos(angle) * 0.2,
      0.13 + 0.07 * r(),
      Math.sin(angle) * 0.2,
    );
    const stem = new T.CylinderGeometry(0.003, 0.011, u.length(), 4, 1, true);
    stem
      .translate(0, u.length() / 2, 0)
      .applyQuaternion(
        new T.Quaternion().setFromUnitVectors(up, u.normalize()),
      );
    stem.translate(0, 0.265 + 0.047 * i, 0);
    branches.push(stem);
  }
  return {
    map,
    wood: mergeGeometries(branches),
    leaves: mergeGeometries(sheets),
  };
}

// Sample fixed patches by lake segment. No accumulated random sequence across
// sections, so an edited patch cannot change stones on the opposite shore.
export function lakeside(
  scene: T.Scene,
  group: T.Group,
  g: Ground,
  roads: Paths,
  wind: { value: number },
) {
  const bank = g.site!.bank;
  const beds = new Map<
    string,
    { x: number; z: number; y: number; size: number; seed: number }[]
  >();
  for (let i = 0; i < g.lake.length; i++) {
    const a = g.lake[i],
      b = g.lake[(i + 1) % g.lake.length];
    const r = rng(621 + i * 7141),
      len = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const n = Math.max(1, Math.round(len / 0.71));
    for (let j = 0; j < n; j++) {
      const t = (j + 0.3 + 0.4 * r()) / n,
        X = T.MathUtils.lerp(a[0], b[0], t),
        Z = T.MathUtils.lerp(a[1], b[1], t);
      if ((X > -102 && X < 18 && Z > 133 && Z < 211) || len < 0.01) continue;
      const d = 0.06 + r() ** 2 * 1.58;
      const dx = ((b[1] - a[1]) * d) / len,
        dz = ((a[0] - b[0]) * d) / len;
      const side = boundary(X + dx, Z + dz, g.lake).d > 0 ? 1 : -1;
      const x = X + dx * side,
        z = Z + dz * side;
      if (g.distance(x, z) < 0.02 || g.building(x, z, 0.2) || roads.deck(x, z))
        continue;
      if (
        roads.strips.some(
          (s) =>
            Math.abs(s.a[0] - x) < 13 &&
            Math.abs(s.a[1] - z) < 13 &&
            segment(x, z, s.a, s.b).d < s.width / 2 + 0.22,
        )
      )
        continue;
      const k = Math.floor(x / 100) + "," + Math.floor(z / 100);
      if (!beds.has(k)) beds.set(k, []);
      beds.get(k)!.push({
        x,
        z,
        y: g.height(x, z),
        seed: r() * 1e8,
        size:
          0.23 +
          0.7 * (0.5 + 0.5 * Math.sin(0.36 * x - 0.12 * z)) ** 2 +
          0.12 * r(),
      });
    }
  }
  const stoneGeo = new T.DodecahedronGeometry(1);
  const plantGeo = new T.BufferGeometry(),
    points = [],
    colors = [];
  const r = rng(775);
  for (let j = 0; j < 29; j++) {
    const a = 2 * Math.PI * r(),
      s = Math.sin(a),
      c = Math.cos(a),
      length = 0.4 + 0.68 * r(),
      dx = (r() - 0.5) * 0.67,
      dz = (r() - 0.5) * 0.67;
    for (const t of [0, 0.67])
      for (const [v, k] of [
        [t, -1],
        [t, 1],
        [t === 0 ? 0.67 : 1, -1],
        [t, 1],
        [t === 0 ? 0.67 : 1, 1],
        [t === 0 ? 0.67 : 1, -1],
      ]) {
        const w = 0.022 * (1 - v * 0.94) * k,
          curve = v * v * 0.4;
        points.push(
          dx + s * curve + c * w,
          v * length - 0.044,
          dz + c * curve - s * w,
        );
        colors.push(0.1 + 0.56 * v, 0.13 + 0.53 * v, 0.03 + 0.13 * v);
      }
  }
  plantGeo.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  plantGeo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  plantGeo.computeVertexNormals();
  const blades = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const limit = { value: 112 };
  blades.onBeforeCompile = (s) => {
    s.uniforms.clock = wind;
    s.uniforms.farBed = limit;
    s.vertexShader =
      "uniform float clock,farBed;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvec3 foot=instanceMatrix[3].xyz; transformed.x+=.094*position.y*position.y*sin(clock+foot.x+foot.z);transformed.y*=1.-smoothstep(.67*farBed,farBed,distance(foot,cameraPosition));",
      );
  };
  const stoneMat = new T.MeshLambertMaterial();
  const clusters: { patch: T.Group; sphere: T.Sphere }[] = [];
  for (const entries of beds.values()) {
    const patch = new T.Group();
    group.add(patch);
    patch.name = "Reedbed";
    const grass = batch(patch, plantGeo, entries.length * 3, blades),
      rocks = batch(patch, stoneGeo, entries.length * 2, stoneMat);
    for (const { x, y, z, seed, size } of entries) {
      const draw = rng(seed);
      for (let j = 0; j < 2; j++) {
        const width = 0.04 + 0.18 * draw();
        rocks.put(
          x + (draw() - 0.5) * 0.36,
          y,
          z + (draw() - 0.5) * 0.36,
          width,
          width * 0.48,
          width * 0.78,
          draw() > 0.5 ? 0x938a76 : 0x625c52,
          draw() * 6,
        );
      }
      for (let j = 0; j < 3; j++)
        grass.put(
          x + (draw() - 0.5) * 0.46,
          y,
          z + (draw() - 0.5) * 0.46,
          0.65,
          size * (0.58 + 0.64 * draw()),
          0.65,
          draw() < 0.5 ? 0x9bbd63 : 0xe1e897,
          draw() * 6,
        );
    }
    grass.mesh.computeBoundingSphere();
    clusters.push({ patch, sphere: grass.mesh.boundingSphere! });
  }
  // Rail posts and light coping on secondary spans follow the walking surface.
  const spans = roads.bridges.filter(
    (s) => s.id !== g.site!.bridge.id && !roads.library?.managed(s.id),
  );
  const rails = batch(scene, new T.BoxGeometry(), spans.length * 5);
  for (const { a, b, width } of spans) {
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]),
      len = Math.hypot(a[0] - b[0], a[1] - b[1]),
      slope = -Math.atan2(b[2] - a[2], len);
    for (const f of [-0.48, 0.48]) {
      const dx = Math.cos(yaw) * width * f,
        dz = -Math.sin(yaw) * width * f;
      rails.put(
        a[0] + dx,
        a[2] + 0.48,
        a[1] + dz,
        0.18,
        0.99,
        0.18,
        0xbebeb7,
        yaw,
      );
      rails.put(
        (a[0] + b[0]) / 2 + dx,
        (a[2] + b[2]) / 2 + 0.918,
        (a[1] + b[1]) / 2 + dz,
        0.155,
        0.092,
        Math.hypot(len, b[2] - a[2]) + 0.032,
        0xe2e0cd,
        yaw,
        slope,
      );
    }
  }
  const west = group.getObjectByName("WaterlineGrass") as T.Mesh;
  return {
    beds: beds.size,
    plants: [...beds.values()].reduce((s, a) => s + a.length * 3, 0),
    update(camera: T.Camera, quality: number) {
      limit.value = [73, 128, 218][quality] ?? 128;
      for (const { patch, sphere } of clusters)
        patch.visible =
          sphere.distanceToPoint(camera.position) < limit.value + 5;
      west.visible =
        Math.hypot(
          camera.position.x - bank.centre.x,
          camera.position.z - bank.centre.z,
          camera.position.y,
        ) <
        limit.value + 55;
    },
    season(i: number, day: number) {
      blades.color
        .setHex([0xbba178, 0xe6ffcc, 0xffffff, 0xe5b069][i])
        .multiplyScalar(0.93 + 0.36 * day);
    },
  };
}
