import * as T from "three";
import type { Water } from "three/addons/objects/Water.js";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { rng } from "../../../packages/geo/grove";
import { batch } from "./land";
import { garden } from "./garden";
import { hall } from "./hall";
import { stonework } from "./stonework";

type Textures = Record<string, T.Texture>;
function planeTrees(group: T.Group, g: Ground, tex: Textures, roads: Paths) {
  const draw = rng(1459);
  const wood = (sample: T.Texture, n: number) => {
    const mat = new T.MeshLambertMaterial({ map: sample });
    const white = sample === tex.paint;
    const woodGeo = new T.CylinderGeometry(
      0.45,
      0.52,
      1,
      white ? 22 : 12,
      white ? 8 : 1,
    );
    if (white) {
      // Uneven root flare, thinning toward the edge of the limewash.
      const p = woodGeo.getAttribute("position");
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          z = p.getZ(i),
          t = p.getY(i) + 0.5;
        const u = Math.atan2(z, x);
        const k =
          1 +
          0.017 * Math.cos(u * 9 + t * 4) +
          0.012 * Math.sin(15 * u - t * 3) +
          (0.26 + 0.18 * Math.sin(6 * u) + 0.13 * Math.cos(3 * u)) *
            Math.exp(-13 * t);
        p.setXYZ(i, x * k, p.getY(i), z * k);
      }
      woodGeo.computeVertexNormals();
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.bark = { value: tex.bark };
        shader.fragmentShader =
          "uniform sampler2D bark;\n" +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            `
          vec2 q=vMapUv;
          vec3 grit=texture2D(map,q*vec2(4.7,2.3)).rgb;
          vec3 wood=texture2D(bark,q*vec2(2.7,1.4)).rgb;
          float edge=.10+.021*sin(q.x*32.)+.021*sin(q.x*11.);
          float paint=smoothstep(edge,edge+.053,q.y+.16*(grit.r-.4))*
            (1.-smoothstep(.94,.959,q.y+.09*(grit.r-.4)+.007*sin(q.x*102.)));
          vec3 stripe=texture2D(map,q*vec2(2.,1.)+.008*grit.rg).rgb;
          vec3 whitewash=mix(stripe,grit,.48)*1.64+1.8*(grit-.4);
          diffuseColor.rgb*=mix(wood*2.25+.053*grit,clamp(whitewash,.054,1.54),paint);
        `,
          );
      };
    }
    const b = batch(group, woodGeo, n, mat);
    b.mesh.receiveShadow = b.mesh.castShadow = true;
    return (a: T.Vector3, z: T.Vector3, w: number, tint = 0xffffff) => {
      const d = z.clone().sub(a),
        m = a.clone().lerp(z, 0.5);
      const q = new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        d.clone().normalize(),
      );
      const e = new T.Euler().setFromQuaternion(q, "YXZ");
      b.put(m.x, m.y, m.z, w, d.length() + 0.025, w, tint, e.y, e.x, e.z);
    };
  };
  const base = wood(tex.paint, 400),
    branch = wood(tex.bark, 2100);
  const tip = batch(group, new T.CylinderGeometry(0.19, 0.54, 1, 4), 15500);
  // Compound clusters on a branched skeleton, sparse in winter.
  const leaves = document.createElement("canvas");
  leaves.width = leaves.height = 256;
  const ctx = leaves.getContext("2d")!;
  for (let i = 0; i < 36; i++) {
    const t = draw() * 6.28,
      d = Math.sqrt(draw()) * 110;
    const u = Math.sin(t) * d,
      v = Math.cos(t) * d;
    ctx.strokeStyle = "#4b3e2c";
    ctx.lineWidth = 0.97;
    ctx.beginPath();
    ctx.moveTo(128, 148);
    ctx.quadraticCurveTo(128 + u * 0.5, 140 + v * 0.3, 128 + u, 128 + v);
    ctx.stroke();
    for (let j = 0; j < 29; j++) {
      const a = draw() * 6.28,
        k = 180 + draw() * 75;
      ctx.fillStyle = "rgb(" + k + "," + k + "," + k * 0.92 + ")";
      ctx.beginPath();
      ctx.ellipse(
        128 + u + Math.sin(a) * draw() * 29,
        128 + v + Math.cos(a) * draw() * 22,
        1.4 + draw() * 4,
        0.9 + draw() * 2,
        draw() * 3,
        0,
        6.29,
      );
      ctx.fill();
    }
  }
  const mat = new T.MeshLambertMaterial({
    map: new T.CanvasTexture(leaves),
    alphaTest: 0.46,
    side: T.DoubleSide,
  });
  const canopy = batch(group, new T.PlaneGeometry(), 2000, mat);
  // The cutout is sampled from the upper branches against cloud. Feather
  // UV boundaries to avoid duplicating a rectangular silhouette.
  const fineMat = new T.MeshLambertMaterial({
    map: tex.branches,
    side: T.DoubleSide,
    alphaTest: 0.33,
  });
  fineMat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <map_fragment>",
      `
      vec3 spray=texture2D(map,vMapUv).rgb;
      float twig=1.-smoothstep(.038,.36,spray.g);
      vec2 q=vMapUv*2.-1.;
      diffuseColor.a*=twig*(1.-smoothstep(.57,1.0,dot(q,q)));
      diffuseColor.rgb*=.49+spray.r;
    `,
    );
  };
  const crowns = batch(group, new T.PlaneGeometry(), 2000, fineMat);
  const places = [
    [-92.65, 193.94, 0.47],
    [-91.83, 188.75, 0.51],
    [-91.56, 185.8, 0.42],
    [-90, 178.5, 0.51],
    [-87.1, 169.5, 0.42],
    [-91.4, 162.7, 0.43],
    [-87.1, 154.1, 0.48],
    [-83.2, 146.4, 0.45],
    [-73.6, 143.5, 0.5],
    [-107.5, 209.5, 0.39],
    [-111, 225, 0.42],
    [-111, 237, 0.55],
    [-116, 249, 0.37],
  ];
  for (let i = 0; i < 15; i++)
    places.push([-79 + draw() * 32, 102 + draw() * 17, 0.21 + draw() * 0.27]);
  for (let i = 0; i < 12; i++) {
    const [x, z] = roads.east!.at(89 + i * 5.2, 9.5 + draw() * 6);
    places.push([x, z, 0.27 + draw() * 0.17]);
  }
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 33; i++) {
      const x = (j === 0 ? -11 : j === 1 ? -80 : -30) + draw() * 38,
        z = (j === 0 ? 96 : j === 1 ? 103 : 60) + draw() * 21;
      if (g.distance(x, z) < 1 || g.building(x, z)) continue;
      const h = 7 + draw() * 8;
      for (let k = 0; k < 4; k++)
        crowns.put(
          x + (draw() - 0.5) * 4,
          g.height(x, z) + h * (0.42 + 0.156 * k),
          z + (draw() - 0.5) * 6,
          7 + draw() * 6,
          5 + draw() * 7,
          1,
          k % 2 ? 0x725642 : 0x434332,
          draw() * 3,
          0.31 * draw(),
          draw() - 0.5,
        );
    }
  }
  for (const [x, z, w] of places) {
    const y = g.height(x, z),
      a = new T.Vector3(x, y - 0.11, z);
    const h = 1.51 + draw() * 0.26,
      lean = x === -92.65 ? 0.145 : (draw() - 0.5) * 0.14;
    const at = (k: number) => new T.Vector3(x + k * lean, y + k, z + k * 0.045);
    base(a, at(h), w * 1.13);
    // Buttress roots follow the local ground normal instead of a flat foot.
    for (let i = 0; i < 6; i++) {
      const u = x + w * 0.94 * Math.sin(i * 2.4),
        v = z + w * 0.91 * Math.cos(i * 2.4),
        H = g.height(u, v);
      base(at(0.092), new T.Vector3(u, H - 0.123, v), w * 0.37, 0x72654c);
    }
    branch(at(h - 0.011), at(3.52), w * 1.05);
    for (let i = 0; i < 5; i++) {
      const angle = i * 2.4 + draw() * 0.49,
        side = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const start = at(2.75 + draw() * 0.68),
        end = start.clone().addScaledVector(side, 0.66 + draw() * 1.47);
      end.y += 1.9 + draw() * 2.55;
      branch(start, end, w * (0.35 + draw() * 0.25), 0xc9b69d);
      for (let j = 0; j < 5; j++) {
        const a = start.clone().lerp(end, 0.54 + draw() * 0.46),
          b = a.clone().addScaledVector(side, 0.37 + draw() * 1.91);
        b.x += draw() - 0.5;
        b.z += draw() - 0.5;
        b.y += 0.65 + draw() * 2.1;
        branch(a, b, 0.049 + draw() * 0.066, 0xe2d8bc);
        for (let k = 0; k < 9; k++) {
          const v = b
            .clone()
            .sub(a)
            .multiplyScalar(0.35 + draw() * 0.26);
          v.x += draw() * 1.65 - 0.82;
          v.y += 0.16 + draw() * 0.73;
          v.z += draw() * 1.24 - 0.62;
          const q = new T.Quaternion().setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            v.clone().normalize(),
          );
          const e = new T.Euler().setFromQuaternion(q, "YXZ");
          const p = b.clone().addScaledVector(v, 0.32);
          tip.put(
            p.x,
            p.y,
            p.z,
            0.031,
            v.length() * 1.36,
            0.03,
            0x382921,
            e.y,
            e.x,
            e.z,
          );
        }
        crowns.put(
          b.x,
          b.y + 0.55,
          b.z,
          3.62,
          3.36,
          1,
          [0x4a3630, 0x6b4c3e, 0x393323][j % 3],
          angle + j * 0.38,
          0.26,
          draw() - 0.5,
        );
        canopy.put(
          b.x,
          b.y + 0.31,
          b.z,
          2.8 + draw(),
          2.4 + draw(),
          1,
          [0x70754a, 0x6c644b, 0x484d26, 0x4b552c][Math.floor(draw() * 4)],
          angle + draw(),
          draw() - 0.5,
        );
      }
    }
  }
  return mat;
}

function wetland(
  group: T.Group,
  g: Ground,
  roads: Paths,
  wind: { value: number },
) {
  const random = rng(629),
    pos: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    flex: number[] = [];
  const color = new T.Color();
  function reed(x: number, z: number, y: number, h: number, broad: boolean) {
    const a = random() * 6.28,
      dx = Math.sin(a),
      dz = Math.cos(a),
      lean = (0.11 + random() ** 1.9) * h;
    const w = (0.5 + random()) * (broad ? 0.104 : 0.014);
    const c = broad
      ? [0x64673a, 0x403e19, 0x738352, 0x574132]
      : [0xaf8957, 0xddc9a2, 0x90754f, 0xdac898];
    const hue = c[Math.floor(random() * 4)];
    const k = pos.length / 3;
    for (const t of [0, 0.31, 0.62, 0.85, 1]) {
      const turn = lean * t ** 1.68;
      for (const s of [-1, 1]) {
        const offset =
          s * w * (broad ? Math.sin(t * Math.PI) ** 0.62 : 1 - 0.66 * t);
        pos.push(
          x + dx * turn + dz * offset,
          y + h * (t - (0.52 * lean * t ** 3) / h),
          z + dz * turn - dx * offset,
        );
        color.setHex(hue).multiplyScalar(0.16 + t * (1.44 + 0.43 * s));
        colors.push(color.r, color.g, color.b);
        flex.push(t * t * h);
      }
    }
    for (let i = k; i < k + 8; i += 2)
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    if (!broad && random() < (x < -79 && z < 214 ? 0.31 : 0.14)) {
      const x0 = x + dx * lean,
        z0 = z + dz * lean,
        y0 = y + h - 0.52 * lean;
      // Keep a connected stem down the centre of the seed head at any wind phase.
      let last = k + 8;
      for (let j = 0; j < 7; j++) {
        const d = j / 7;
        const u = x0 + 0.14 * dx * d,
          v = z0 + 0.15 * dz * d,
          b = y0 + 0.31 * d;
        const tipX = (random() - 0.5) * 0.093,
          tipZ = (random() - 0.5) * 0.087;
        const node = pos.length / 3;
        pos.push(
          u - 0.006,
          b,
          v,
          u + 0.006,
          b,
          v + 0.008,
          u + 0.03 * dx + tipX,
          b + 0.096,
          v + 0.03 * dz + tipZ,
        );
        const pale = 0.09 + random() * 0.38;
        for (let a = 0; a < 3; a++) {
          colors.push(pale, pale * 0.83, pale * 0.63);
          flex.push(h);
        }
        indices.push(
          last,
          last + 1,
          node,
          node,
          last + 1,
          node + 1,
          node,
          node + 1,
          node + 2,
        );
        // A sheath of finer, alternating filaments around the larger panicle.
        if (x < -79 && z < 214) {
          for (let side = -1; side <= 1; side += 2) {
            const whisker = pos.length / 3;
            const span = (1 - d * 0.73) * side;
            pos.push(
              u + span * (0.057 * dz + tipX),
              b + 0.066 + tipZ,
              v + span * (0.062 * dx + tipZ),
            );
            colors.push(0.97 * pale, 0.73 * pale, 0.48 * pale);
            flex.push(h);
            indices.push(node, node + 1, whisker);
          }
        }
        last = node;
      }
    }
  }
  for (let i = 0; i < 740; i++) {
    const z = 137 + random() * 70,
      x = -6.32 + random() * 2.9;
    if (z < 153 || Math.sin(z * 0.47) < -0.81) continue;
    if (g.distance(x, z) > 1.28) continue;
    const y = g.height(x, z);
    for (let j = 0; j < 12; j++)
      reed(
        x + random() * 0.33,
        z + random() * 0.26,
        y - 0.08,
        0.65 + random() * 1.45,
        false,
      );
  }
  for (let i = 0; i < 1140; i++) {
    const s = 92 + random() * 111;
    const [x, z, y] = roads.east!.at(s, 0.14 + random() * 1.51);
    for (let j = 0; j < 6; j++)
      reed(
        x + random() * 0.31,
        z + random() * 0.28,
        y - 0.056,
        0.74 + random() * 1.58,
        false,
      );
  }
  for (let i = 0; i < 940; i++) {
    const z = 198.5 + random() * 60;
    const x =
      (z < 224.376
        ? -82.597 - (z - 195.501) * 0.378
        : -93.504 - (z - 224.376) * 0.1276) -
      random() * 2.37;
    const y = g.height(x, z);
    if (roads.path?.sample(x, z) !== undefined) continue;
    for (let j = 0; j < 9; j++)
      reed(
        x + 0.33 * random(),
        z + 0.44 * random(),
        y - 0.06,
        0.71 + random() * 1.62,
        z > 217 && Math.cos(z * 0.57) > 0.05,
      );
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("flex", new T.Float32BufferAttribute(flex, 1));
  geometry.setIndex(indices);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.phase = wind;
    s.vertexShader =
      "uniform float phase;attribute float flex;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n transformed.x+=flex*(.056*sin(phase*1.72+position.x*.6+position.z)+.031*sin(phase*3.+position.z*2.1));",
      );
  };
  const patch = new T.Mesh(geometry, mat);
  patch.name = "Reeds · winter shoreline";
  group.add(patch);
  return mat;
}

function groundCover(g: Ground, group: T.Group) {
  const r = rng(742),
    pos: number[] = [],
    tints: number[] = [],
    c = new T.Color();
  function point(x: number, y: number, z: number, m: number) {
    pos.push(x, y, z);
    tints.push(c.r * m, c.g * m, c.b * m);
  }
  // Curled, tapered individual leaves sit on the actual triangulated bank.
  for (let i = 0; i < 13900; i++) {
    const z = 146 + r() * 56,
      x = -63 - 0.423 * (z - 149) - r() * 19;
    const y = g.height(x, z);
    if (y < 0.17 || r() > 0.68 + 0.31 * Math.sin(x * 0.91 + z * 0.61)) continue;
    const a = r() * 6.28,
      w = 0.027 + r() * 0.051,
      u = Math.cos(a) * w,
      v = Math.sin(a) * w;
    const q = g.height(x + u, z + v) + 0.012,
      h = g.height(x - u, z - v) + 0.008;
    const b = g.height(x + v * 0.63, z - u * 0.63) + 0.018,
      d = g.height(x - v * 0.5, z + u * 0.5) + 0.014;
    const mid = y + 0.008;
    c.setHex(
      [
        0xd19959, 0x927140, 0x705134, 0xa2885a, 0xb69838, 0x8d5340, 0xe2c487,
        0x64462e,
      ][Math.floor(r() * 8)],
    );
    for (const s of [-1, 1]) {
      point(x - u, h, z - v, 0.63);
      point(x + u, q, z + v, 1.36);
      point(
        x + v * 0.53 * s,
        s === 1 ? b : d,
        z - u * 0.53 * s,
        1.11 + 0.46 * s,
      );
      point(x - u, h, z - v, 0.64);
      point(x + 0.1 * u, mid + 0.016, z + 0.1 * v, 1.6);
      point(x + v * 0.11 * s, mid + 0.014, z - u * 0.11 * s, 1.48);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  const mesh = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  mesh.name = "December · fallen leaves";
  group.add(mesh);
  return mesh;
}

export function fieldwork(
  scene: T.Scene,
  g: Ground,
  roads: Paths,
  surface: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>,
  group: T.Group,
  tex: Textures,
  wind: { value: number },
  water: Water,
) {
  const site = g.site!;
  // Give the wet crevices a darker value. This material is shared by the
  // individual collision stones. Their silhouettes and heights are unchanged.
  const rocks = scene.getObjectByName(site.bank.rocks[0].id) as T.Mesh<
    T.BufferGeometry,
    T.MeshStandardMaterial
  >;
  rocks.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #include <map_fragment>
      float vein=texture2D(map,vMapUv*2.44).g;
      float grain=texture2D(map,vMapUv*.84).r;
      diffuseColor.rgb*=vec3(.81,.83,.76)*(.17+.92*smoothstep(.12,.64,grain*.69+vein*.31));
    `,
    );
  };
  stonework(scene, g, roads, tex);
  hall(scene, g, roads, tex);
  const beds = garden(scene, g, roads, tex);
  const leaves = planeTrees(group, g, tex, roads),
    reeds = wetland(group, g, roads, wind),
    fall = groundCover(g, group);
  // A spray of leaves with separate petal centres. One instanced draw,
  // with the base under the soil rather than a floating flower head.
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const brush = canvas.getContext("2d")!,
    prng = rng(1511);
  for (let i = 0; i < 53; i++) {
    const a = prng() * Math.PI * 2,
      r = prng() * 49;
    const m = 90 + i * 3;
    brush.fillStyle = "rgb(" + m + "," + m + "," + m + ")";
    brush.beginPath();
    brush.ellipse(
      64 + Math.sin(a) * r,
      64 + Math.cos(a) * r,
      11,
      5,
      a * 1.2,
      0,
      Math.PI * 2,
    );
    brush.fill();
  }
  const petals = batch(
    group,
    new T.PlaneGeometry(),
    30000,
    new T.MeshLambertMaterial({
      map: new T.CanvasTexture(canvas),
      alphaTest: 0.41,
      side: T.DoubleSide,
    }),
  );
  const noise = rng(1007),
    axis = roads.path!.entry;
  for (let i = 0; i < 7900; i++) {
    const entry = i < 3700;
    const s = entry ? -noise() * axis.l : 4.2 + noise() * 24;
    const d = entry
      ? (1.23 + noise() * 2.84) * (noise() > 0.5 ? -1 : 1)
      : 0.74 + noise() * 4.46 + 0.52 * Math.sin(s);
    const [x, z] = entry ? axis.at(s / axis.l, d) : site.bank.station(s, d);
    const h = g.height(x, z);
    if (h < 0.1 || roads.path!.sample(x, z) !== undefined) continue;
    const y = h + 0.066 + noise() * 0.096;
    for (let k = 0; k < 2; k++)
      petals.put(
        x,
        y - 0.065,
        z,
        0.21,
        0.2,
        1,
        [0x797c45, 0x927046, 0xadad68, 0x808447][i % 4],
        noise() * 5 + k * 1.7,
        -0.8,
      );
    petals.put(
      x,
      y + 0.008,
      z,
      0.079 + noise() * 0.042,
      0.101,
      1,
      [0xeb8c96, 0xde6866, 0xf0bfa8, 0xf1bf71, 0xe8a3aa, 0xb44f63][i % 6],
      noise() * 4,
      -0.95 - noise(),
    );
  }
  const season = { value: 0 };
  surface.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      leafFall: season,
      meadow: { value: tex.meadow },
      litter: { value: tex.litter },
      flowers: { value: tex.flowers },
      bedSample: { value: tex.autumn },
    });
    shader.vertexShader =
      "varying vec3 slope;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n slope=position;",
      );
    shader.fragmentShader =
      "varying vec3 slope;uniform sampler2D meadow,litter,flowers,bedSample;uniform float leafFall;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
     #include <map_fragment>
     vec2 p=slope.xz;
     float local=(1.-smoothstep(32.,57.,abs(p.x+87.)))*(1.-smoothstep(46.,90.,abs(p.y-188.)));
     if(local>.001){
       float edge=dot(p-vec2(-73.36,174.),normalize(vec2(-1.,-.424)));
       vec2 q=p+.021*sin(p.yx*4.32)+.035*sin(p*2.37);
       vec3 turf=texture2D(meadow,q*vec2(.186,.248)).rgb;
       vec3 fallen=texture2D(litter,mat2(.71,.71,-.71,.71)*q*.21).rgb;
       float autumn=.61+.23*sin(p.x*.45-p.y*.54)+.22*cos(p.x*1.12+p.y*.47);
       vec3 soil=mix(turf*vec3(1.13,1.35,1.1),fallen*1.32,clamp(leafFall*autumn,.0,.84));
       float bloom=1.-smoothstep(1.41,3.13,abs(edge-3.11+.72*cos(p.y*.58)+.34*sin(q.x*4.1)));
       bloom*=smoothstep(167.4,174.1,p.y)*(1.-smoothstep(195.,201.,p.y));
       vec2 entry=p-vec2(-110.65,258.03);
       float depth=dot(entry,vec2(-.722,.692));
       float offset=abs(dot(entry,vec2(.692,.722)));
       float beds=smoothstep(-.9,.1,depth)*(1.-smoothstep(10.,12.8,depth))*smoothstep(.95,1.28,offset)*(1.-smoothstep(3.15,4.62,offset));
       float foot=abs(p.y-174.+.42*(p.x+73.36)-.82*edge);
       soil=mix(soil,texture2D(flowers,q*.47).rgb,bloom*(.52+.45*leafFall));
       soil=mix(soil,fallen*.77,(1.-smoothstep(.17,.88,foot))*(1.-smoothstep(6.,9.,edge)));
       vec2 floral=q+.14*sin(q.yx*2.4);
       soil=mix(soil,texture2D(bedSample,floral*.24).rgb,clamp(max(beds,bloom*.87)*(.72+.23*leafFall),0.,1.));
       vec3 speck=texture2D(litter,mat2(.76,-.65,.65,.76)*q*.65).rgb;
       float earth=.73+.27*sin(q.y*1.26+q.x*.36)+.17*sin(q.x*.36+q.y*3.46);
       soil*=vec3(3.54,2.83,2.94)*(.73+.24*earth);
       soil+=vec3(.036,.028,.024)*leafFall+vec3(.95,.87,.69)*min(speck,.45)*(.39+.66*leafFall);
       vec3 detail=texture2D(litter,q*.48).rgb;
       soil*=vec3(.94,.94,3.04)*(.32+clamp(detail.g*6.8,.02,2.6));
       soil=mix(soil,soil*vec3(1.43,.99,1.16),bloom*leafFall);
       soil*=.5+.5*smoothstep(.05,.81,min(length(p-vec2(-92.65,193.94)),length(p-vec2(-91.83,188.75))));
       diffuseColor.rgb=mix(diffuseColor.rgb,soil,local*smoothstep(.02,.29,slope.y));
     }
    `,
      );
  };
  // The exposed water in the survey has long crosswind glints. Sample several
  // bands in metres to preserve parallax instead of adding screen-space noise.
  const seed = rng(631);
  const pixels = Uint8Array.from({ length: 256 * 256 * 4 }, () => seed() * 256);
  const waves = new T.DataTexture(pixels, 256, 256);
  waves.wrapS = waves.wrapT = T.RepeatWrapping;
  waves.minFilter = T.LinearMipmapLinearFilter;
  waves.magFilter = T.LinearFilter;
  waves.anisotropy = 4;
  waves.generateMipmaps = true;
  waves.needsUpdate = true;
  const { dx, dz, width, length } = site.bridge;
  const [mx, mz] = site.bridge.axis(length * 0.5);
  const overcast = { value: 0 };
  Object.assign(water.material.uniforms, {
    facets: { value: waves },
    overcast,
    crossing: { value: new T.Vector4(mx, mz, dx, dz) },
    reach: { value: new T.Vector2(length * 0.5, width * 0.5) },
  });
  water.material.fragmentShader =
    `uniform sampler2D facets;
    uniform float overcast;
    uniform vec4 crossing;
    uniform vec2 reach;
  ` +
    water.material.fragmentShader
      .replace(
        "vec3 surfaceNormal = normalize",
        `
    vec2 uv=worldPosition.xz;
    vec2 air=vec2(.58,-.81462);
    vec2 across=vec2(-air.y,air.x);
    vec2 phase=vec2(dot(uv,across),dot(uv,air));
    float chop=clamp((distortionScale-.45)*.49,0.,1.2);
    vec2 sw=texture2D(facets,phase/vec2(168.,72.)+vec2(.002,-.038)*time,-.35).xy-.5;
    vec2 cut=texture2D(facets,vec2(phase.x,phase.y+.055*phase.x)/vec2(76.,23.)-vec2(.009,.081)*time,-.36).yz-.5;
    vec2 cap=texture2D(facets,vec2(phase.x,phase.y-.086*phase.x)/vec2(23.,6.)+vec2(.028,-.134)*time).zx-.5;
    vec2 veer=texture2D(facets,uv.yx/vec2(49.,19.)+vec2(-.014,.097)*time).xy-.5;
    vec2 tilt=.57*sw+.84*cut+.63*cap+.38*veer;
    noise.xy=noise.xy*.36+(.001+.102*chop)*(air*tilt.y+.58*across*tilt.x);
    vec3 surfaceNormal = normalize`,
      )
      .replace(
        "( 0.001 + 1.0 / distance )",
        "( .235 + .34 / max(distance,2.) )",
      )
      .replace(
        "gl_FragColor = vec4( outgoingLight, alpha );",
        `
        vec2 rel=uv-crossing.xy;
        vec2 toDeck=abs(vec2(dot(rel,crossing.zw),dot(rel,vec2(-crossing.w,crossing.z))))-reach;
        float sky= smoothstep(-.63,7.6,max(toDeck.x,toDeck.y));
        float grazing=1.-smoothstep(.14,.48,eyeDirection.y);
        float rough=clamp(chop*.89,0.,1.);
        float fresnel=clamp(.51-dot(surfaceNormal.xz,eyeDirection.xz)*4.6,.09,.95);
        vec3 diffuseSky=mix(vec3(.146,.189,.23),vec3(.69,.79,.93),fresnel);
        float exposure=daylight*(.35+.65*overcast);
        float reflection=clamp(dot(glint,vec3(.26,.61,.13))*1.62,0.,1.);
        float flash=dot(tilt,vec2(.32,1.))*rough;
        // An overcast sky scatters a broader lobe at short wavelengths.
        float windFacing=smoothstep(.65,.97,abs(dot(eyeDirection.xz,air)));
        vec3 waveLight=diffuseSky*(.42+.39*reflection+.86*windFacing)+vec3(.29,.33,.38)*flash;
        waveLight=max(waveLight,vec3(.056,.073,.096));
        vec3 mixed=mix(glint,waveLight*exposure,.24+(.48+.10*windFacing)*rough);
        outgoingLight=mix(outgoingLight,mixed,.87*grazing);
        float underArch=1.-smoothstep(5.,31.,max(toDeck.y,toDeck.x*2.));
        outgoingLight*=(.11+.89*sky)*(1.-.45*underArch);
        gl_FragColor=vec4(max(outgoingLight,vec3(.001)),alpha);`,
      );
  const sign = new T.Group();
  scene.add(sign);
  const [sx, sz] = site.bank.station(-23.2, 2.3);
  sign.position.set(sx, g.height(sx, sz), sz);
  sign.rotation.y = -1.02;
  const supports = batch(sign, new T.BoxGeometry(), 3);
  for (const x of [-0.36, 0.36])
    supports.put(x, 0.88, 0, 0.049, 1.81, 0.05, 0xb7b4aa);
  supports.put(0, 1.48, 0, 1.17, 0.93, 0.06, 0xb8bcbc);
  const label = document.createElement("canvas");
  label.width = 512;
  label.height = 400;
  const pen = label.getContext("2d")!;
  pen.fillStyle = "#154074";
  pen.fillRect(0, 0, 512, 400);
  pen.strokeStyle = "#dde1e4";
  pen.lineWidth = 7;
  pen.strokeRect(6, 6, 500, 388);
  pen.font = "bold 76px Microsoft YaHei";
  pen.textAlign = "center";
  ["严 禁", "游泳 垂钓", "嬉 水"].forEach((word, i) => {
    pen.fillStyle = "#e6e8e2";
    pen.fillText(word, 300, 105 + 120 * i);
    pen.beginPath();
    pen.arc(67, 78 + i * 120, 35, 0, Math.PI * 2);
    pen.fill();
    pen.beginPath();
    pen.strokeStyle = "#b63831";
    pen.arc(67, 78 + i * 120, 36, 0, Math.PI * 2);
    pen.stroke();
    pen.moveTo(42, 54 + i * 120);
    pen.lineTo(92, 103 + i * 120);
    pen.stroke();
  });
  const board = new T.Mesh(
    new T.PlaneGeometry(1.16, 0.92),
    new T.MeshLambertMaterial({ map: new T.CanvasTexture(label) }),
  );
  board.position.set(0, 1.48, 0.032);
  sign.add(board);
  return {
    season(s: number, day: number, cover: number) {
      petals.mesh.material.color.setHex(
        [0xffcfbe, 0xffeadc, 0xfeffcb, 0xffceac][s],
      );
      beds.color.setHex([0xe4c4aa, 0xfffdeb, 0xf3ffd2, 0xf9eade][s]);
      overcast.value = cover;
      season.value = [1, 0.12, 0, 0.87][s];
      fall.visible = s === 0 || s === 3;
      fall.material.color.setScalar(0.05 + day * 0.98);
      leaves.color.setHex([0xb19779, 0xcffa99, 0xbfdb94, 0xff9952][s]);
      leaves.alphaTest = [0.72, 0.48, 0.29, 0.53][s];
      reeds.color
        .setHex([0xffefdb, 0xbada86, 0xbcee72, 0xffd583][s])
        .multiplyScalar(0.059 + day * (0.71 - cover * 0.44));
    },
  };
}
