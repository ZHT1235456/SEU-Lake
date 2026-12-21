import * as T from "three";
import { lawnEdges } from "./lawn";
import { northShade } from "./north-gardens";
import type { Water } from "three/addons/objects/Water.js";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { rng } from "../../../packages/geo/grove";
import { batch } from "./land";
import { garden } from "./garden";
import { hall } from "./hall";
import { stonework } from "./stonework";
import { shorelinePlanting } from "./planting";

type Textures = Record<string, T.Texture>;
function planeTrees(group: T.Group, g: Ground, tex: Textures, roads: Paths) {
  const draw = rng(1459);
  // The view along the north stream includes the west shore hundreds of
  // metres away. Keep the crowns but simplify the distant woody skeleton.
  const limbs: ((far: boolean) => void)[] = [];
  const distantWood = new T.CylinderGeometry(0.45, 0.52, 1, 5, 1, true);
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
        shader.uniforms.bark = { value: tex.trunk };
        shader.uniforms.lime = { value: tex.lime };
        shader.fragmentShader =
          "uniform sampler2D bark,lime;\n" +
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
          vec3 whitewash=texture2D(lime,q*vec2(2.08,1.02)+.012*grit.rg).rgb*1.46+.69*(grit-.4)+.48*(stripe-.4);
          float moss=1.-smoothstep(.08,.32,q.y+.11*(wood.r-.31));
          diffuseColor.rgb*=mix(wood*.34+.018*grit,clamp(whitewash*vec3(.94,.88,.78),.054,1.37),paint);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.43,.42,.28),moss);
        `,
          );
      };
    }
    if (!white)
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.trunk = { value: tex.trunk };
        shader.fragmentShader =
          "uniform sampler2D trunk;\n" +
          shader.fragmentShader.replace(
            "#include <map_fragment>",
            `
        #include <map_fragment>
        vec3 cambium=texture2D(trunk,vMapUv*vec2(2.04,1.37)).rgb;
        diffuseColor.rgb+=cambium*(.21+.67*min(1.,cambium.r*3.));
      `,
          );
      };
    const b = batch(group, woodGeo, n, mat);
    b.mesh.receiveShadow = b.mesh.castShadow = true;
    limbs.push((far) => {
      b.mesh.geometry = far ? distantWood : woodGeo;
    });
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
  // Broadleaf evergreens remain in the winter canopy. Two crops of sky
  // and branches give variable spatial frequencies on different limbs.
  const spray = (map: T.Texture) => {
    const mat = new T.MeshLambertMaterial({
      map,
      side: T.DoubleSide,
      alphaTest: 0.46,
    });
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        vec3 leaf=texture2D(map,vMapUv).rgb;
        float detail=texture2D(map,vMapUv.yx*3.91).g;
        vec2 p=vMapUv*2.-1.;
        float opacity=(1.-smoothstep(.053,.29,leaf.g+.42*detail))*(1.-smoothstep(.27,1.,dot(p,p)+.43*detail));
        diffuseColor.a*=opacity;
        diffuseColor.rgb*=.47+leaf.g*4.6;
      `,
      );
    };
    return batch(group, new T.PlaneGeometry(), 1650, mat);
  };
  const sprays = [spray(tex.crown), spray(tex.sprig)];
  const rngLeaf = rng(16095);
  const places = [
    [-92.65, 193.94, 0.47, 1.706, 0.062],
    [-91.83, 188.75, 0.51, 1.74, 0.035],
    [-91.56, 185.8, 0.42],
    [-90, 178.5, 0.51],
    [-87.1, 169.5, 0.42],
    [-91.4, 162.7, 0.43],
    [-86.8, 152.79, 0.226, 1.52, 0.015],
    [-77.2, 146.45, 0.4, 1.71, 0.0],
    [-73.6, 141.2, 0.41],
    [-107.5, 209.5, 0.39],
    [-111, 225, 0.42],
    [-111, 237, 0.55],
    [-116, 249, 0.37],
    [-93.02, 148.16, 0.204, 1.47, 0.086],
    [-91.04, 145.84, 0.377, 1.33, 0.104],
    [-91.17, 182.43, 0.4],
    [-88.5, 174.12, 0.36],
    [-89.7, 171.37, 0.46],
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
  for (const [x, z, w, wash, tilt] of places) {
    const y = g.height(x, z),
      a = new T.Vector3(x, y - 0.11, z);
    const h = wash ?? 1.51 + draw() * 0.26,
      lean = x === -92.65 ? 0.198 : (draw() - 0.5) * 0.14;
    const at = (k: number) =>
      new T.Vector3(x + k * lean, y + k, z + k * (tilt ?? 0.045));
    base(a, at(h), w * 1.13);
    // Buttress roots follow the local ground normal instead of a flat foot.
    for (let i = 0; i < 6; i++) {
      const u = x + w * 0.94 * Math.sin(i * 2.4),
        v = z + w * 0.91 * Math.cos(i * 2.4),
        H = g.height(u, v);
      base(at(0.092), new T.Vector3(u, H - 0.123, v), w * 0.37, 0x72654c);
    }
    const fork = x === -77.2 ? 3.13 : x === -87.27 ? 3.72 : 3.52;
    branch(at(h - 0.011), at(fork), w * 1.05);
    for (let i = 0; i < 5; i++) {
      const angle = i * 2.4 + draw() * 0.49,
        side = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const start = at(fork - 0.75 + draw() * 0.68),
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
        if (z < 130 || (x !== -77.2 && x !== -87.27 && i % 2 === 0))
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
        if (z > 130 && (x < -66 || j < 2)) {
          const green =
            x === -77.2 || x === -93.02 || x === -92.65 || x === -91.04;
          const p = green ? b.clone().lerp(a, 0.22) : b;
          for (let k = 0; k < (green ? 3 : 1); k++) {
            const f = rngLeaf() * 0.94 + 0.72;
            sprays[(i + j + k) % 2].put(
              p.x + rngLeaf() - 0.5,
              p.y + rngLeaf() * 0.85,
              p.z + rngLeaf() - 0.5,
              f * (2.1 + rngLeaf()),
              f * (1.89 + rngLeaf()),
              1,
              green
                ? [0x475537, 0x36412f, 0x555e39, 0x38412e][(i + j + k) % 4]
                : 0x716148,
              angle + k * 1.45 + rngLeaf(),
              rngLeaf() - 0.5,
              rngLeaf() * 2 - 1,
            );
          }
        }
        if (x !== -77.2 || j % 2 === 0)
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
  // Low, broken clusters leave the working strip open for launching.
  for (const [x, z, height, radius] of [
    [-79.42, 185.36, 0.84, 0.79],
    [-74.23, 169.34, 0.54, 0.74],
    [-75.1, 168.37, 0.63, 0.88],
    [-96, 159, 1.24, 1.15],
    [-98, 156, 1.14, 1.67],
    [-98.9, 153, 1.1, 1.41],
    [-67.6, 153, 0.84, 1.58],
    [-68.8, 153, 0.81, 1.1],
    [-64.1, 146, 1.29, 1.76],
    [2.4, 201, 1.45, 2.43],
    [4.1, 205, 1.73, 2.14],
    [5.1, 209, 1.53, 2.38],
  ]) {
    for (let j = 0; j < 88; j++) {
      const angle = rngLeaf() * 6.283,
        d = Math.sqrt(rngLeaf());
      const X = x + Math.cos(angle) * d * radius,
        Z = z + Math.sin(angle) * d * radius * 0.78;
      const h =
        height * (0.73 + rngLeaf() * 0.27) * Math.sqrt(1 - 0.91 * d * d);
      const tint = [0x525c31, 0x74814b, 0x45502f, 0x6f773b, 0x7e8142][j % 5];
      sprays[j % 2].put(
        X,
        g.height(X, Z) + h * 0.41,
        Z,
        0.65 * radius,
        1.24 * h,
        1,
        tint,
        angle,
        rngLeaf() * 0.69 - 0.31,
        rngLeaf() - 0.5,
      );
    }
  }
  tip.mesh.computeBoundingSphere();
  return {
    material: mat,
    update(p: T.Vector3) {
      const far = tip.mesh.boundingSphere!.distanceToPoint(p) > 174;
      tip.mesh.visible = !far;
      for (const update of limbs) update(far);
    },
  };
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
    distant: number[] = [],
    flex: number[] = [];
  const color = new T.Color();
  function reed(
    x: number,
    z: number,
    y: number,
    h: number,
    broad: boolean,
    bent = false,
  ) {
    const a = random() * 6.28,
      dx = Math.sin(a),
      dz = Math.cos(a),
      lean = (bent ? 0.18 + random() * 0.49 : 0.11 + random() ** 1.9) * h;
    const w = (0.5 + random()) * (broad ? 0.104 : 0.011);
    const c = broad
      ? [0x64673a, 0x403e19, 0x738352, 0x574132]
      : [0xaf8957, 0xddc9a2, 0x90754f, 0xdac898];
    const hue = c[Math.floor(random() * 4)];
    const k = pos.length / 3;
    for (const t of [0, 0.31, 0.62, 0.85, 1]) {
      const turn = lean * t ** (bent ? 2.2 : 1.68);
      for (const s of [-1, 1]) {
        const offset =
          s * w * (broad ? Math.sin(t * Math.PI) ** 0.62 : 1 - 0.66 * t);
        pos.push(
          x + dx * turn + dz * offset,
          y + h * (t - ((bent ? 1.18 : 0.52) * lean * t ** (bent ? 5 : 3)) / h),
          z + dz * turn - dx * offset,
        );
        color.setHex(hue).multiplyScalar(0.16 + t * (1.44 + 0.43 * s));
        colors.push(color.r, color.g, color.b);
        flex.push(t * t * h);
      }
    }
    // Share vertices, flex and tint across levels. Retain the central
    // width of the broad leaves, whose tip and base both taper to zero.
    if (broad) distant.push(k, k + 5, k + 4, k + 4, k + 5, k + 8);
    else distant.push(k, k + 1, k + 8, k + 1, k + 9, k + 8);
    for (let i = k; i < k + 8; i += 2)
      indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2);
    if (!bent && !broad && random() < (x < -79 && z < 214 ? 0.052 : 0.14)) {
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
        const pale = 0.31 + random() * 0.75;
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
    const x = roads.access!.reedBank(z) - random() * 2.37;
    if (!roads.access!.clearOfTrunks(x, z)) continue;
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
  // Southern bank, 09:54–10:41. Use the collision band itself as the
  // planting line, preserving the openings between successive beds.
  for (const { a, b, radius } of roads.access!.beds) {
    for (let j = 0; j < 27; j++) {
      const f = random();
      const x = a[0] + (b[0] - a[0]) * f,
        z = a[1] + (b[1] - a[1]) * f + (random() * 2 - 1) * radius;
      const y = g.height(x, z) - 0.06;
      const h = 0.52 + random() * 0.69;
      for (let i = 0; i < 4; i++)
        reed(x, z, y, h * (0.65 + 0.52 * random()), i !== 0);
    }
  }
  // Tussocks inside the bend near the boardwalk. Each leaf starts at a
  // common crown and curves out then down under its own weight.
  for (let i = 0; i < 110; i++) {
    const z = 202.2 + random() * 3.6,
      x = -88.25 + random() * 2.11;
    const y = g.height(x, z);
    if (g.distance(x, z) < 0 || roads.path!.sample(x, z) !== undefined)
      continue;
    const h = 2.31 + 0.47 * random();
    for (let j = 0; j < 24; j++)
      reed(
        x + 0.064 * random(),
        z + 0.09 * random(),
        y - 0.08,
        h * (0.61 + 0.55 * random()),
        false,
        true,
      );
  }
  for (const [s, d, h] of [
    [-2.6, 0.05, 0.83],
    [-2.2, -0.28, 0.61],
    [12.89, -0.25, 0.52],
    [14.3, -0.08, 0.49],
    [16.5, -0.38, 0.34],
  ]) {
    const [x, z] = g.site!.bank.station(s, d);
    for (let j = 0; j < 112; j++) {
      const X = x + random() * 0.46,
        Z = z + random() * 0.47;
      reed(
        X,
        Z,
        g.height(X, Z) - 0.072,
        h * (0.67 + 0.96 * random()),
        false,
        true,
      );
    }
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
  geometry.computeBoundingSphere();
  const far = new T.BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes))
    far.setAttribute(name, attribute);
  far.setIndex(distant);
  far.boundingSphere = geometry.boundingSphere;
  return {
    material: mat,
    update(p: T.Vector3) {
      patch.geometry =
        geometry.boundingSphere!.distanceToPoint(p) > 128 ? far : geometry;
    },
  };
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
  for (let i = 0; i < 27100; i++) {
    const north = i >= 13900;
    const z = north ? 141 + r() * 19 : 146 + r() * 56,
      x = north ? -73 - r() * 26 : -63 - 0.423 * (z - 149) - r() * 19;
    if (north && z < 144 && x > -88) continue;
    const y = g.height(x, z);
    if (y < 0.17 || r() > 0.68 + 0.31 * Math.sin(x * 0.91 + z * 0.61)) continue;
    const a = r() * 6.28,
      w = 0.029 + r() * (north ? 0.066 : 0.061),
      u = Math.cos(a) * w,
      v = Math.sin(a) * w;
    const q = g.height(x + u, z + v) + 0.012,
      h = g.height(x - u, z - v) + 0.008;
    const b = g.height(x + v * 0.63, z - u * 0.63) + 0.018,
      d = g.height(x - v * 0.5, z + u * 0.5) + 0.014;
    const mid = y + 0.008;
    c.setHex(
      [
        0xb48b55, 0x927140, 0x705134, 0xc5a870, 0xa29442, 0x8d5340, 0xe2c487,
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
  const illuminate = hall(scene, g, roads, tex);
  const beds = garden(scene, g, roads, tex);
  const westTrees = planeTrees(group, g, tex, roads),
    westReeds = wetland(group, g, roads, wind),
    leaves = westTrees.material,
    reeds = westReeds.material,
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
    const m = 140 + i * 2;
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
  // A small amount of diffuse transmission keeps the petals from turning
  // into black pinholes on back faces. Scale with daylight and instance tint.
  const transmission = { value: 0 };
  petals.mesh.material.onBeforeCompile = (s) => {
    s.uniforms.transmissionGain = transmission;
    s.fragmentShader =
      "uniform float transmissionGain;\n" +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
        outgoingLight+=diffuseColor.rgb*transmissionGain;
        #include <opaque_fragment>
      `,
      );
  };
  const noise = rng(1007),
    axis = roads.path!.entry;
  for (let i = 0; i < 7900; i++) {
    const entry = i < 3700;
    const s = entry ? -noise() * axis.l : 4.2 + noise() * 24;
    const d = entry
      ? (1.23 + noise() * 2.84) * (noise() > 0.5 ? -1 : 1)
      : 0.74 + noise() * 4.46 + 0.52 * Math.sin(s);
    if (
      !entry &&
      ((s > 14.7 + d * 1.32 + noise() * 0.83 && s < 18 + d * 1.32) ||
        d > 3.9 + noise() * 0.81 ||
        s > 22.5 + d)
    )
      continue;
    const [x, z] = entry ? axis.at(s / axis.l, d) : site.bank.station(s, d);
    const h = g.height(x, z);
    if (h < 0.1 || roads.path!.sample(x, z) !== undefined) continue;
    const y = h + 0.034 + noise() * (entry ? 0.125 : 0.042);
    for (let k = 0; k < 2; k++)
      petals.put(
        x,
        y - 0.047,
        z,
        entry ? 0.206 : 0.087,
        entry ? 0.2 : 0.068,
        1,
        [0x797c45, 0x927046, 0xadad68, 0x808447][i % 4],
        noise() * 5 + k * 1.7,
        -0.8,
      );
    petals.put(
      x,
      y + 0.008,
      z,
      0.049 + noise() * 0.052,
      entry ? 0.09 : 0.077,
      1,
      [0xffaabc, 0xe46b76, 0xffbfa8, 0xf1bf71, 0xffb3bc, 0xcc6873][i % 6],
      noise() * 4,
      -0.95 - noise(),
    );
  }
  const season = { value: 0 };
  const planting = shorelinePlanting(group, g, roads, wind);
  surface.geometry.setAttribute(
    "bankDistance",
    new T.BufferAttribute(g.shore, 1),
  );
  const cutEdges = lawnEdges(roads);
  const shadowMask = northShade(roads.library);
  surface.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      cutEdges: { value: cutEdges },
      leafFall: season,
      abutments: { value: shadowMask },
      meadow: { value: tex.meadow },
      litter: { value: tex.crackle },
      turfSample: { value: tex.bank },
      petals: { value: tex.carpet },
      flowers: { value: tex.flowers },
      bedSample: { value: tex.autumn },
    });
    shader.vertexShader =
      "attribute float bankDistance,northCover;varying float toBank,shadeFromTrees;varying vec3 slope;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n slope=position;toBank=bankDistance;shadeFromTrees=northCover;",
      );
    shader.fragmentShader =
      "varying float toBank,shadeFromTrees;varying vec3 slope;uniform sampler2D cutEdges,abutments,meadow,litter,flowers,bedSample,turfSample,petals;uniform float leafFall;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
     #include <color_fragment>
     vec2 p=slope.xz;
     // Rotate the medium and fine samples independently. Wet soil, cut
     // turf and old litter use the same signed shore distance as the mesh.
     vec2 warped=p+.18*sin(.43*p.yx)+.071*cos(.91*p+.6*p.yx);
     vec3 patchA=texture2D(meadow,warped*.133).rgb;
     vec3 patchB=texture2D(turfSample,mat2(.6,.8,-.8,.6)*warped*.168).rgb;
     vec3 fine=texture2D(meadow,(p.yx+patchB.rb*.085)*vec2(.89,.65)).rgb;
     float shade=.49+.28*sin(.221*p.x-.267*p.y)+.18*sin(.817*p.x+.69*p.y)+.21*(patchB.g-.15);
     vec3 lawn=mix(patchA,patchB,clamp(shade,.05,.96));
     lawn*=mix(vec3(.75,1.73,.75),vec3(1.06,1.39,.81),leafFall);
     lawn*=.93+.36*shade+1.37*(fine.g-.118);
     vec3 ground=mix(vec3(.061,.043,.028),vec3(.18,.116,.064),smoothstep(-.17,1.15,toBank));
     ground*=.58+min(.96,patchB.g*3.1);
     vec3 margin=mix(ground,lawn,smoothstep(.29,2.32,toBank+shade*.47));
     diffuseColor.rgb=mix(diffuseColor.rgb,margin,.92*smoothstep(-.21,.46,toBank));
     // A narrow dry fringe, close-cut grass and broad pools of leaf litter
     // beneath the trees seen at 15:16 and 20:45 on the northern walk.
     float northStrip=smoothstep(271.,304.,p.x)*(1.-smoothstep(525.,552.,p.x))*
       smoothstep(298.,326.,p.y)*(1.-smoothstep(384.,416.,p.y-.42*max(0.,p.x-447.)));
     northStrip=max(northStrip,smoothstep(490.,530.,p.x)*smoothstep(.0,.38,shadeFromTrees));
     if(northStrip>.001){
       vec3 fall=texture2D(litter,mat2(.84,.54,-.54,.84)*warped*.315).rgb;
       float carpet=smoothstep(.13,.76,shadeFromTrees+.32*(patchB.g-.14)+.27*(shade-.5));
       vec3 cutGrass=mix(vec3(.086,.158,.044),.84*lawn,.44)*(.86+shade*.37+fine.g*.57);
       vec3 dry=mix(vec3(.24,.167,.086),fall,.6)*(.81+patchA.g*1.2);
       // In December the open bank is straw-coloured between patches
       // of green turf. Keep the darker, fallen leaves below the canopy.
       cutGrass*=mix(vec3(1.),vec3(1.64,1.12,1.18),leafFall*smoothstep(.0,.47,patchA.g+.2*shade));
       vec3 soil=mix(dry,cutGrass,smoothstep(.15,.85,toBank+.18*shade));
       soil=mix(soil,dry,.82*carpet*(.19+.81*leafFall));
       soil*=1.-.61*shadeFromTrees;
       diffuseColor.rgb=mix(diffuseColor.rgb,soil,northStrip*smoothstep(.015,.21,toBank));
     }
     if(p.x>272. && p.x<592. && p.y>304. && p.y<496.)
       diffuseColor.rgb*=1.-texture2D(abutments,(p-vec2(272.,304.))/vec2(320.,192.)).r;
     // The grass south of the pool is closely mown (03:18). Preserve
     // the field's fine grain, without the rough grass of the launch bank.
     vec2 court=mat2(.99814,.06099,-.06099,.99814)*(p-vec2(392.1,607.95));
     float cut=smoothstep(5.,9.,court.y)*(1.-smoothstep(163.,198.,court.y))*
       (1.-smoothstep(153.,192.,abs(court.x)))*smoothstep(1.9,2.94,toBank);
     // South lawn: broad variation in soil moisture and alternating passes
     // of the mower. Suppress fine grain when the pixel footprint grows.
     vec2 uv=(court+vec2(192.,0.))/vec2(384.,200.);
     float edgeShade=texture2D(cutEdges,uv).r;
     vec2 footprint=fwidth(court);
     if(cut>.001){
       float grain=1.-smoothstep(.018,.14,length(footprint));
       float humidity=.5+.23*sin(.078*court.x+.055*court.y+shade)
                         +.16*cos(.147*court.y-.033*court.x)+.11*sin(.26*court.x+.16*court.y);
       float stripe=sin(court.y*.86+.013*court.x+.19*sin(court.x*.069));
       float mow=.095*stripe*(1.-smoothstep(.6,3.6,footprint.y));
       vec3 green=mix(vec3(.042,.127,.019),vec3(.065,.119,.022),leafFall);
       vec3 sward=mix(green*vec3(1.36,1.04,1.17),green*vec3(.62,.84,.81),humidity);
       float tuft=clamp(.88*(patchA.g-.12)+.58*(patchB.g-.14)+1.25*(fine.g-.12),-.28,.36);
       float fleck=fract(52.982*fract(dot(floor(court*58.),vec2(.06711,.00583))));
       float wear=.97+mow+tuft+.31*grain*(fleck-.5);
       sward=mix(sward,vec3(.114,.101,.041),edgeShade*.48);
       diffuseColor.rgb=mix(diffuseColor.rgb,sward*wear*(1.-.30*edgeShade),cut*.97);
     }
     float local=(1.-smoothstep(28.,44.,abs(p.x+87.)))*(1.-smoothstep(60.,87.,abs(p.y-188.)));
     if(local>.001){
       vec2 rel=p-vec2(-73.36308,174.);
       float d=dot(rel,normalize(vec2(-1.,-.429)));
       float along=dot(rel,normalize(vec2(-.429,1.)));
       vec2 q=p+.026*sin(p.yx*4.32)+.087*sin(p*2.37)+.15*cos(p.yx*1.14);
       vec3 turf=texture2D(turfSample,q*vec2(.174,.281)).rgb;
       vec3 fallen=texture2D(litter,mat2(.71,.71,-.71,.71)*q*vec2(.157,.212),-.27).rgb;
       vec3 field=texture2D(meadow,mat2(.82,-.57,.57,.82)*q*.201).rgb;
       float noise=.48*sin(q.x*.91-q.y*.58)+.28*sin(q.x*2.53+q.y*.84)+.11*sin(q.x*5.13+q.y*7.43);
       float north=1.-smoothstep(156.,181.,p.y);
       float autumn=clamp((.14+.78*north+.43*noise)*leafFall,0.,1.);
       vec3 soil=mix(mix(turf,field,clamp(.39+.45*noise,.03,.95))*vec3(.92,1.13,.97),fallen,autumn);
       soil=mix(soil,max(vec3(.007),soil*1.32-vec3(.047,.035,.018)),north*leafFall);
       soil*=mix(vec3(.68,1.32,.64),vec3(.88,1.18,.76),leafFall);
       soil=mix(soil,lawn*.91,.32*smoothstep(2.5,5.,d));
       float pass=abs(along-1.32*d-16.35+noise*.68);
       float bloom=(1.-smoothstep(1.,2.3,abs(d-2.16+.47*noise+.26*sin(along*1.37))))*
         smoothstep(-5.7,-2.4,along)*(1.-smoothstep(21.,24.,along-d))*smoothstep(1.1,2.38,pass);
       float trail=abs(along-.45*d+.26*noise);
       float trample=max(1.-smoothstep(.21,1.51,trail),1.-smoothstep(.64,1.89,pass))*(1.-smoothstep(4.,8.,d));
       vec3 dirt=fallen*vec3(.72,.69,.86);
       float bankWear=1.-smoothstep(.22,.93,d+noise*.24);
       soil=mix(soil,dirt,clamp(trample+.21*noise+bankWear,0.,.93));
       vec2 entry=p-vec2(-110.65,258.03);
       float depth=dot(entry,vec2(-.722,.692));
       float offset=abs(dot(entry,vec2(.692,.722)));
       float beds=smoothstep(-.9,.1,depth)*(1.-smoothstep(10.,12.8,depth))*smoothstep(.95,1.28,offset)*(1.-smoothstep(3.15,4.62,offset));
       vec3 flower=texture2D(flowers,q*.47).rgb;
       vec3 floralPatch=texture2D(petals,q*vec2(.253,.31)).rgb;
       soil=mix(soil,mix(floralPatch*1.13,flower,.33+noise*.13),bloom*(.51+.49*leafFall));
       soil=mix(soil,texture2D(bedSample,q*.28).rgb,beds);
       vec3 grit=texture2D(turfSample,q.yx*.73).rgb;
       soil*=(.79+min(grit.g, .43)*1.34)*(.96+.22*noise)*(.8+min(fine.g,.49)*1.85);
       float roots=min(length(p-vec2(-92.65,193.94)),length(p-vec2(-91.83,188.75)));
       roots=min(roots,min(length(p-vec2(-91.04,145.84)),length(p-vec2(-93.02,148.29))));
       roots=min(roots,min(length(p-vec2(-91.56,185.8)),length(p-vec2(-90.,178.5))));
       roots=min(roots,min(length(p-vec2(-91.17,182.43)),length(p-vec2(-88.50,174.12))));
       soil=mix(dirt*.44,soil,smoothstep(.31,.78,roots+.16*noise));
       soil*=.16+.84*smoothstep(.17,1.03,roots+.09*noise);
       diffuseColor.rgb=mix(diffuseColor.rgb,soil*1.32,local*smoothstep(.012,.24,slope.y));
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
  // Filter the reflection before offsetting it by wave slopes. With a
  // single mip level a subpixel change can swap a dark window for the sky.
  const mirror = water.material.uniforms.mirrorSampler.value as T.Texture;
  mirror.generateMipmaps = true;
  mirror.minFilter = T.LinearMipmapLinearFilter;
  const overcast = { value: 0 };
  const spans = roads.library?.northBridges ?? [];
  // Use the actual deck axes for the sheltered water under each short span.
  const shadeAxes = spans.map(
    (b) => new T.Vector4(b.x, b.z, Math.sin(b.angle), Math.cos(b.angle)),
  );
  const shadeSize = spans.map((b) => new T.Vector2(b.face, b.side));
  Object.assign(water.material.uniforms, {
    northAxes: { value: shadeAxes },
    northSize: { value: shadeSize },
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
    #define NORTH_COUNT ${spans.length}
    #if NORTH_COUNT > 0
      uniform vec4 northAxes[NORTH_COUNT];
      uniform vec2 northSize[NORTH_COUNT];
    #endif
  ` +
    water.material.fragmentShader
      .replace(
        "vec3 surfaceNormal = normalize",
        `
    vec2 uv=worldPosition.xz;
    float reachX=smoothstep(85.,221.,uv.x)*smoothstep(293.,351.,uv.y);
    float shelter=reachX*mix(.85,1.,smoothstep(221.,300.,uv.x));
    // Quieter front pool. Keep the short ripples in the mirrored steps,
    // while diffusing the bright overcast sky as in the 03:04 view.
    float pool=smoothstep(582.,599.,uv.y)*smoothstep(177.,218.,uv.x);
    float creek=smoothstep(270.,299.,uv.x)*(1.-smoothstep(516.,549.,uv.x))*
      smoothstep(313.,331.,uv.y)*(1.-smoothstep(379.,401.,uv.y-.69*max(0.,uv.x-455.)));
    vec2 air=vec2(.58,-.81462);
    vec2 across=vec2(-air.y,air.x);
    vec2 phase=vec2(dot(uv,across),dot(uv,air));
    float chop=clamp((distortionScale-.45)*.49,0.,1.2);
    vec2 sw=texture2D(facets,phase/vec2(168.,72.)+vec2(.002,-.038)*time,.34).xy-.5;
    vec2 cut=texture2D(facets,vec2(phase.x,phase.y+.055*phase.x)/vec2(76.,23.)-vec2(.009,.081)*time,.58).yz-.5;
    vec2 cap=texture2D(facets,vec2(phase.x,phase.y-.086*phase.x)/vec2(23.,6.)+vec2(.028,-.134)*time,.74).zx-.5;
    vec2 veer=texture2D(facets,uv.yx/vec2(49.,19.)+vec2(-.014,.097)*time,.55).xy-.5;
    vec2 tilt=.57*sw+.84*cut+.63*cap+.38*veer;
    noise.xy=noise.xy*.36+(.001+.102*chop)*(air*tilt.y+.58*across*tilt.x);
    noise.xy*=1.-shelter*.58;
    noise.xy*=1.-.42*pool-.59*creek;
    vec3 surfaceNormal = normalize`,
      )
      .replace(
        "( 0.001 + 1.0 / distance )",
        `( .039 + .38 / max(distance,2.) )`,
      )
      .replace(
        "texture2D( mirrorSampler, mirrorCoord.xy / mirrorCoord.w + distortion )",
        `textureLod(mirrorSampler,clamp(mirrorCoord.xy / mirrorCoord.w + distortion,vec2(0.001),vec2(.999)),
           clamp(log2(float(textureSize(mirrorSampler,0).x)/768.) +
              (1.04+1.92*chop-.8*pool)*smoothstep(2.,32.,distance) + .5*(1.-abs(eyeDirection.y)),0.,4.8))`,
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
        // Smaller fetch in the sheltered reaches around the library. Preserve
        // the actual mirrored columns, foliage and sky at grazing angles.
        float mottling=.94+.062*sin(uv.x*.73+uv.y*.29)+.21*tilt.x+.22*tilt.y;
        vec3 riverbed=daylight*mix(vec3(.030,.055,.045),vec3(.051,.057,.031),smoothstep(551.,597.,uv.y))*mottling;
        float viewCos=clamp(dot(surfaceNormal,eyeDirection),0.,1.);
        float sheen=.039+.82*pow(1.-viewCos,3.45);
        float cloud=pool*overcast;
        vec3 haze=vec3(1.,.985,.95)*daylight;
        vec3 reflected=mix(glint,glint*vec3(1.08,1.03,.92)+.16*haze,
          cloud*smoothstep(.21,.75,reflection));
        riverbed=mix(riverbed,vec3(.145,.137,.108)*daylight,.74*cloud);
        sheen+=.095*cloud*(1.-viewCos);
        riverbed=mix(riverbed,vec3(.028,.028,.018)*daylight,creek);
        sheen=mix(sheen,.096+.81*pow(1.-viewCos,2.09),creek);
        vec3 quiet=mix(riverbed,reflected,sheen)+daylight*vec3(.046,.052,.047)*flash;
        outgoingLight=mix(outgoingLight,quiet,.91*shelter);
        float underArch=1.-smoothstep(5.,31.,max(toDeck.y,toDeck.x*2.));
        outgoingLight*=(.11+.89*sky)*(1.-.45*underArch);
        #if NORTH_COUNT > 0
        if(uv.x>275.&&uv.y>323.&&uv.y<500.){
          float shade=0.;
          for(int i=0;i<NORTH_COUNT;i++){
            vec4 axis=northAxes[i];
            vec2 v=uv-axis.xy;
            vec2 edge=abs(vec2(dot(v,axis.zw),dot(v,vec2(axis.w,-axis.z))))-northSize[i];
            float d=max(edge.x,edge.y);
            shade=max(shade,1.-smoothstep(-.31,1.21,d));
          }
          outgoingLight*=1.-.92*shade;
        }
        #endif
        gl_FragColor=vec4(max(outgoingLight,vec3(.001)),alpha);`,
      );
  const sign = new T.Group();
  scene.add(sign);
  const [sx, sz] = [-73.3, 154.28];
  sign.position.set(sx, g.height(sx, sz), sz);
  sign.rotation.y = -1.66;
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
  const smallDetail = new T.Group();
  smallDetail.name = "西岸 · 近地落叶和花瓣";
  smallDetail.add(fall, petals.mesh);
  group.add(smallDetail);
  const extent = new T.Box3().setFromObject(smallDetail);
  return {
    update(camera: T.Camera) {
      planting.update(camera);
      westTrees.update(camera.position);
      westReeds.update(camera.position);
      smallDetail.visible = extent.distanceToPoint(camera.position) < 180;
    },
    season(s: number, day: number, cover: number) {
      illuminate(day);
      planting.tint(s, day);
      transmission.value = 0.61 * day;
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
        .multiplyScalar(0.059 + day * (0.99 - cover * 0.44));
    },
  };
}
