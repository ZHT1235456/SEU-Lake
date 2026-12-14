import * as T from "three";
import type { Water } from "three/addons/objects/Water.js";
import { boundary, type Ground } from "../../../packages/geo";
import { rng } from "../../../packages/geo/grove";
import type { WestLayout } from "../../../packages/geo/west";
import { batch } from "./land";
import shallow from "./shallow.glsl?raw";
const clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep;
type Rock = WestLayout["bank"]["rocks"][number];

// Periodic noise at eight scales, with narrow cracks at the middle octave.
function grain() {
  const size = 512,
    random = rng(348);
  const sum = new Float32Array(size * size),
    veins = new Float32Array(size * size);
  for (let oct = 0; oct < 8; oct++) {
    const n = 4 << oct,
      field = Float32Array.from({ length: n * n }, () => random() - 0.5);
    const get = (i: number, j: number) =>
      field[(i & (n - 1)) + n * (j & (n - 1))];
    for (let y = 0; y < size; y++) {
      const v = (y * n) / size,
        j = Math.floor(v),
        b = smooth(v - j, 0, 1);
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size,
          i = Math.floor(u),
          a = smooth(u - i, 0, 1);
        const q =
          (get(i, j) * (1 - a) + get(i + 1, j) * a) * (1 - b) +
          (get(i, j + 1) * (1 - a) + get(i + 1, j + 1) * a) * b;
        sum[y * size + x] += q * (oct === 7 ? 0.47 : 0.83 ** oct);
        if (oct === 2) veins[y * size + x] = q;
      }
    }
  }
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < sum.length; i++) {
    const crack = 1 - smooth(Math.abs(veins[i] + 0.052 * sum[i]), 0.002, 0.03);
    const grit = 145 + sum[i] * 82 + 55 * (random() - 0.5) - 60 * crack;
    data.set(
      [
        clamp(grit * 1.03, 0, 255),
        clamp(grit, 0, 255),
        clamp(grit * 0.985, 0, 255),
        255,
      ],
      4 * i,
    );
  }
  const texture = new T.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

// Preserve the collision outline. The visible edge retreats inwards.
function granite(rock: Rock) {
  const [cx, cz] = rock.centre;
  const vertices: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  const ring = rock.points.length * 12;
  const color = new T.Color(),
    damp = new T.Color(0x3f4a27),
    dark = new T.Color(0x756553);
  const variation = parseInt(rock.id.slice(1), 10);
  const boulder = variation > 2;
  const stone = boulder
    ? [0xdededd, 0xa4a29a, 0xebece6, 0xc8c6bd][variation % 4]
    : rock.id === "S1"
      ? 0xeeeef5
      : 0xfcfdff;
  function put(x: number, y: number, z: number, rough: number) {
    vertices.push(x, y, z);
    uv.push(x * 0.87 + y * 0.35, z * 0.87 + y * 0.85);
    const moss = 1 - smooth(y, 0.008, 0.112 + 0.027 * Math.sin(x * 31 + z * 5));
    color
      .setHex(stone)
      .lerp(dark, rough * 0.71)
      .lerp(damp, moss * 0.84)
      .multiplyScalar(
        0.83 +
          0.22 * Math.cos(x * 13 + y * 6) * Math.sin(z * 5 + x * 6) +
          (rock.id === "S1" ? 0.81 : 1.15) * smooth(y, 0.1, 0.2),
      );
    colors.push(color.r, color.g, color.b);
  }
  put(cx, rock.top, cz, 0);
  const rows = [
    ...Array.from({ length: 22 }, (_, i) => [(i + 1) / 24, 0]),
    [0.977, -0.047],
    [1, -0.107],
    [0.99, -0.165],
    [0.92, -0.246],
    [0.78, -0.382],
  ];
  for (const [k, [radius, offset]] of rows.entries()) {
    for (let u = 0; u < ring; u++) {
      const edge = Math.floor(u / 12),
        a = rock.points[edge],
        b = rock.points[(edge + 1) % rock.points.length];
      const inward =
        (0.008 + 0.019 * Math.sin(u * 29.8 + k * 0.2) ** 2) *
        smooth(radius, 0, 0.8);
      const x =
        cx +
        (T.MathUtils.lerp(a[0], b[0], (u % 12) / 12) - cx) * (radius - inward);
      const z =
        cz +
        (T.MathUtils.lerp(a[1], b[1], (u % 12) / 12) - cz) * (radius - inward);
      const dx = x - cx,
        dz = z - cz;
      const cut = Math.exp(
        -Math.abs(
          dx + 0.34 * dz + 0.055 * Math.cos(dz * 8) + 0.021 * Math.cos(dz * 19),
        ) * 45,
      );
      const fold =
        Math.sin(9 * dx + 14 * dz) * 0.007 +
        Math.sin(17 * dx - 19 * dz) * 0.005 +
        Math.cos(u * 181 + k * 83) * 0.005;
      const cleft = boulder
        ? 0.05 * Math.sin(variation + dx * 6 + dz * 2.35) +
          0.032 * Math.cos(variation + dz * 7.43) -
          0.085 * radius ** 3
        : 0;
      const y =
        rock.top + offset + fold - 0.026 * cut - 0.027 * radius ** 5 + cleft;
      put(x, y, z, clamp(cut + 0.24 * radius ** 3, 0, 1));
      const i = 1 + k * ring + u,
        j = 1 + k * ring + ((u + 1) % ring);
      if (k === 0) indices.push(0, i, j);
      else indices.push(i - ring, i, j, j, j - ring, i - ring);
    }
  }
  const geometry = new T.BufferGeometry();
  for (const [key, arr, n] of [
    ["position", vertices, 3],
    ["color", colors, 3],
    ["uv", uv, 2],
  ] as const)
    geometry.setAttribute(key, new T.Float32BufferAttribute(arr, n));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  if (geometry.getAttribute("normal").getY(0) < 0) {
    for (let i = 0; i < indices.length; i += 3)
      [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
  }
  return geometry;
}
// Three segments per blade. The far reeds use fewer, taller blades.
function planting(g: Ground, parent: T.Group, clock: { value: number }) {
  const { bank } = g.site!;
  const rnd = rng(801);
  const positions: number[] = [],
    colors: number[] = [],
    weights: number[] = [],
    indices: number[] = [];
  const c = new T.Color();
  function clump(
    x: number,
    z: number,
    h: number,
    count: number,
    reed: boolean,
  ) {
    const ground = g.height(x, z);
    const tone = (
      reed
        ? [0xb4b85b, 0x899d40, 0x9baf56]
        : [0x98b96a, 0x77ab49, 0x609750, 0xbec977, 0x617d3b]
    )[Math.floor(rnd() * (reed ? 3 : 5))];
    const luminosity = reed ? 0.74 + rnd() * 0.55 : 0.55 + rnd() * 1.55;
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2,
        dx = Math.sin(a),
        dz = Math.cos(a),
        l = h * (0.5 + 0.75 * rnd());
      const w = reed ? 0.019 : 0.004 + 0.009 * rnd();
      const lean = (reed ? 0.12 : 0.27) + rnd() * (reed ? 0.31 : 0.83);
      const ox = x + (rnd() - 0.5) * 0.115,
        oz = z + (rnd() - 0.5) * 0.115,
        start = positions.length / 3;
      for (const t of [0, 0.42, 0.79, 1]) {
        const bend = l * lean * t * t * 0.91;
        const y = ground - 0.025 + l * (t - 0.29 * t ** 3.5 * lean ** 2);
        const size = w * (1 - t * 0.98);
        for (const side of [-1, 1]) {
          positions.push(
            ox + bend * dx + size * dz * side,
            y,
            oz + bend * dz - size * dx * side,
          );
          c.setHex(tone).multiplyScalar(
            luminosity * (0.14 + t * (1.16 + side * 0.25)),
          );
          colors.push(c.r, c.g, c.b);
          weights.push(t * t * l);
        }
      }
      for (let v = start; v < start + 6; v += 2)
        indices.push(v, v + 1, v + 2, v + 2, v + 1, v + 3);
    }
  }
  for (let i = 0; i < 9300; i++) {
    const s = (rnd() - 0.5) * 13,
      d = 5.4 * rnd() ** 1.48;
    const [x, z] = bank.station(s, d);
    const path = Math.abs(s - 0.48 * d - 0.22 * Math.sin(2 * d));
    if (path < 0.13 + 0.34 * rnd() && d > 0.22 && rnd() > 0.12) continue;
    if (
      Math.abs(s) < 3 &&
      d < 1 &&
      bank.rocks.some((r) => boundary(x, z, r.points).d < -0.02)
    )
      continue;
    const h =
      (0.09 + 0.21 * rnd()) *
        (0.63 + 0.26 * Math.sin(3 * x) + 0.24 * Math.sin(z * 3.1)) +
      0.117 * Math.exp(-6 * (d - 0.38) ** 2);
    clump(x, z, h * 1.2, 5, false);
  }
  for (let i = 0; i < 720; i++) {
    const z = 136 + rnd() * 26;
    let x = -62;
    for (let j = 0; j < 3; j++) x += g.distance(x, z);
    x -= rnd() * 1.6;
    const d = g.distance(x, z);
    if (d > 0 && d < 1.85) clump(x, z, 0.3 + rnd() * 0.72, 6, true);
  }
  for (let i = 0; i < 1150; i++) {
    const z = 135 + 67 * rnd();
    let x = -3;
    for (let j = 0; j < 2; j++) x -= g.distance(x, z);
    x += rnd() * 1.45 + 0.1;
    if (g.distance(x, z) < 0 || Math.abs(z - 178) < 2) continue;
    clump(
      x,
      z,
      (0.65 + rnd() * 0.74) * (0.92 + 0.3 * Math.sin(z * 0.64)),
      6,
      true,
    );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute("flex", new T.Float32BufferAttribute(weights, 1));
  geo.setIndex(indices);
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = (s) => {
    s.uniforms.windPhase = clock;
    s.vertexShader =
      "uniform float windPhase; attribute float flex;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x+=flex*(.083*sin(windPhase*1.4+position.z*2.+position.x)+.032*sin(windPhase*2.1+position.z*4.));",
      );
  };
  const grass = new T.Mesh(geo, material);
  grass.name = "WaterlineGrass";
  parent.add(grass);
  return material;
}

export function foreshore(
  scene: T.Scene,
  g: Ground,
  trees: { group: T.Group; clock: { value: number } },
  water: Water,
  surface: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>,
) {
  const site = g.site!;
  const { bank, bridge, terrace } = site;
  const texture = grain();
  const graniteMaterial = new T.MeshStandardMaterial({
    map: texture,
    bumpMap: texture,
    bumpScale: 0.008,
    roughness: 0.84,
    vertexColors: true,
  });
  for (const rock of bank.rocks) {
    const mesh = scene.getObjectByName(rock.id) as T.Mesh;
    mesh.geometry.dispose();
    for (const mat of [mesh.material].flat()) mat.dispose();
    mesh.geometry = granite(rock);
    mesh.material = graniteMaterial;
  }
  surface.material.map?.dispose();
  surface.material.map = texture;
  const soilColors = surface.geometry.getAttribute("color");
  const pts = surface.geometry.getAttribute("position");
  const tint = new T.Color(),
    dry = new T.Color(0xe0d0be);
  for (let i = 0; i < pts.count; i++) {
    if (
      Math.abs(pts.getX(i) - bank.centre.x) > 18 ||
      Math.abs(pts.getZ(i) - bank.centre.z) > 18
    )
      continue;
    const { along, inland } = bank.coordinates(pts.getX(i), pts.getZ(i));
    const worn =
      1 -
      smooth(
        Math.abs(along - 0.48 * inland - 0.22 * Math.sin(2 * inland)),
        0.22,
        0.82,
      );
    const local =
      (1 - smooth(Math.abs(along), 5, 8)) *
      (1 - smooth(Math.abs(inland), 5, 7)) *
      smooth(inland, 0, 0.9);
    tint
      .fromBufferAttribute(soilColors, i)
      .lerp(dry, local * worn * 0.85)
      .multiplyScalar(1 + local * 0.74);
    soilColors.setXYZ(i, tint.r, tint.g, tint.b);
  }
  const blades = planting(g, trees.group, trees.clock);
  const details = batch(scene, new T.BoxGeometry(), 1600);
  const box = details.put;
  if (site.fence) {
    const {
      a: [x, z],
      b: [X, Z],
    } = site.fence;
    const len = Math.hypot(X - x, Z - z),
      yaw = Math.atan2(X - x, Z - z);
    const h = g.height(x, z),
      H = g.height(X, Z),
      angle = -Math.atan2(H - h, len);
    const bar = (t: number, w: number, paint: number) => {
      const ax = x + t * (X - x),
        az = z + t * (Z - z),
        y = h + t * (H - h);
      box(ax, y + 0.81, az, w, 1.72, w, paint, yaw);
    };
    for (let i = 0; i <= 5; i++) bar(i / 5, 0.057, 0x506055);
    for (let i = 1; i < 69; i++) bar(i / 69, 0.006, 0x62625a);
    for (let j = 0; j <= 13; j++) {
      const size = j === 13 ? 0.036 : 0.007;
      box(
        (X + x) / 2,
        (h + H) / 2 + 0.05 + j * 0.12,
        (Z + z) / 2,
        size,
        size,
        Math.hypot(len, H - h),
        j === 13 ? 0x6d4e39 : 0x524b3e,
        yaw,
        angle,
      );
    }
  }
  if (site.skyline) {
    const { x, z, width, depth, top, bottom } = site.skyline;
    box(x, (bottom + top) / 2, z, width, top - bottom, depth, 0x586c7a);
    box(x, top, z, width + 0.48, 0.7, depth + 0.5, 0x4d5761);
    const r = rng(122);
    for (let j = 0; j < 24; j++) {
      const X = x - width / 2 + ((j + 0.5) * width) / 24;
      for (let k = 0; k < 5; k++)
        box(
          X,
          bottom + (k + 0.5) * 2.65,
          z - depth / 2 - 0.11,
          width / 24 - 0.056,
          2.55,
          0.18,
          [0xc6e0f6, 0x90a9c6, 0xedf0d6, 0x7593ac][Math.floor(r() * 4)],
        );
    }
  }
  if (!site.field) {
    const yaw = Math.atan2(bridge.dx, bridge.dz);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const p = bridge.axis(
          2.4 + (i * (bridge.length - 5)) / 6,
          side * (bridge.width / 2 - 0.42),
        );
        box(p[0], bridge.deck + 2.2, p[1], 0.066, 4.4, 0.066, 0xd0d0c4);
        box(p[0], bridge.deck + 4.42, p[1], 0.13, 0.09, 0.59, 0xdeddd3, yaw);
      }
    }
    const { front, start, end, top, edge } = terrace;
    for (let y = 3.6; y < top; y += 1.42)
      box(
        front + 0.12,
        y,
        (start + end) / 2,
        0.22,
        0.069,
        end - start,
        0x56646c,
      );
    for (let z = start; z < end; z += 1.2)
      box(front - 0.021, top / 2, z, 0.11, top, 0.07, 0x272c31);
    for (let i = 0; i < 5; i++)
      box(
        edge - 0.015,
        top - 0.79 + 0.14 * i,
        (start + end) / 2,
        0.09,
        0.124,
        end - start,
        0xd8d8d0,
      );
    for (let z = start; z <= end; z += 0.43)
      box(edge + 0.08, top + 0.68, z, 0.049, 0.79, 0.033, 0x657278);
    const screen = scene.getObjectByName("CurtainWall") as T.InstancedMesh;
    const panes = screen.material as T.MeshLambertMaterial;
    panes.onBeforeCompile = (s) => {
      s.vertexShader =
        "varying vec3 paneWorld;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\npaneWorld=(modelMatrix * instanceMatrix *vec4(transformed,1.)).xyz;",
        );
      s.fragmentShader =
        "varying vec3 paneWorld;\n" +
        s.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\nfloat band=smoothstep(6.,19.,paneWorld.y+2.2*sin(2.8*paneWorld.z)); diffuseColor.rgb*=mix(vec3(.38,.41,.44),vec3(2.73,2.97,3.32),band);",
        );
    };
  }
  const u = water.material.uniforms;
  u.shoreOrigin = { value: new T.Vector2(bank.centre.x, bank.centre.z) };
  u.inland = { value: new T.Vector2(-1, bank.centre.k).normalize() };
  u.daylight = { value: 1 };
  water.material.fragmentShader =
    "uniform vec2 shoreOrigin,inland; uniform float daylight;\n" +
    water.material.fragmentShader.replace(
      "vec3 outgoingLight = albedo;",
      shallow,
    );
  return {
    revision: "west-m11.2",
    update(season: number, day: number, cover: number) {
      blades.color
        .setHex([0xc89c67, 0xcdffae, 0xffffff, 0xeeb46a][season])
        .multiplyScalar(0.06 + day * (0.96 - cover * 0.38));
      u.daylight.value = day;
      u.size.value = 6.8;
    },
  };
}
