import * as T from "three";
import { rng } from "../../../packages/geo/grove";
import type { Paths } from "../../../packages/geo/paths";
import type { Ground } from "../../../packages/geo";
import { batch } from "./land";

// Walk east and south along the recorded sequence. Path, bench and railing
// stations all refer to one arc-length parameter on the existing lake polygon.
export function garden(
  scene: T.Scene,
  g: Ground,
  roads: Paths,
  tex: Record<string, T.Texture>,
) {
  const path = roads.east!,
    group = new T.Group();
  group.name = "Shore walk · inferred";
  scene.add(group);
  const pos: number[] = [],
    uv: number[] = [],
    ids: number[] = [];
  const n = 26,
    steps = Math.floor((path.total - 22) * 4);
  for (let i = 0; i <= steps; i++) {
    const s = 20 + i * 0.25,
      mid = path.center(s),
      w = path.width(s);
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        d = mid + w * (2 * t - 1);
      const [x, z, y] = path.at(s, d);
      pos.push(x, y + 0.023, z);
      uv.push(t, s);
      if (i * j) {
        const k = i * (n + 1) + j;
        ids.push(k - n - 2, k - 1, k, k - n - 2, k, k - n - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(ids);
  geo.computeVertexNormals();
  const finish = new T.MeshLambertMaterial({
    map: tex.tiles,
    side: T.DoubleSide,
  });
  finish.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, {
      wetStone: { value: tex.walk },
      cobble: { value: tex.brick },
      grain: { value: tex.granite },
    });
    s.fragmentShader =
      "uniform sampler2D wetStone,cobble,grain;\n" +
      s.fragmentShader.replace(
        "#include <map_fragment>",
        `
      float u=vMapUv.x, m=vMapUv.y;
      vec3 tile=texture2D(map,vec2(u,m*.206)).rgb;
      vec3 white=texture2D(wetStone,vec2(u,m*.152)).rgb;
      vec3 paver=texture2D(cobble,vec2(u*.66,m*.219)).rgb;
      vec3 grit=texture2D(grain,vec2(u*1.71,m*.44)).rgb;
      vec3 paving;
      if(m<88.){
         paving=mix(white,tile*1.42,step(.49,u));
         if(abs(u-.49)<.038||abs(u-.21)<.03)paving=vec3(.87,.85,.82);
      }else if(m<232.){
         paving=paver*1.49;
         if(u<.08||u>.95||fract(m*.267)<.048)paving=mix(grit,vec3(.79,.84,.89),.81);
      }else{
         paving=mix(grit*.56,vec3(.49,.282,.248),.64);
         if(u<.043||u>.96)paving=vec3(.71,.69,.61);
         if(m>291.&&m<319.&&u>.16&&u<.83)paving=mix(grit,vec3(.8,.64,.48),.68);
      }
      diffuseColor.rgb*=paving;
    `,
      );
  };
  const paving = new T.Mesh(geo, finish);
  paving.receiveShadow = true;
  group.add(paving);
  const solids = batch(group, new T.BoxGeometry(), 2700),
    box = solids.put;
  solids.mesh.castShadow = solids.mesh.receiveShadow = true;
  const screens = batch(
    group,
    new T.BoxGeometry(),
    90,
    new T.MeshLambertMaterial({
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  const blooms = batch(
    group,
    new T.BoxGeometry(),
    100,
    new T.MeshLambertMaterial({ map: tex.autumn }),
  );
  const bushes = batch(group, new T.IcosahedronGeometry(1, 0), 2300);
  const draw = rng(216);
  // Slatted timber boxes between the paving and the broad-leaf wetland.
  for (const { a, b } of roads.access!.planters) {
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2,
      h = (a[2] + b[2]) / 2;
    const yaw = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    box(x, h + 0.24, z, 0.68, 0.5, len, 0x593a30, yaw);
    for (let j = 0; j < 4; j++)
      box(
        x,
        h + 0.095 + j * 0.118,
        z,
        0.72,
        0.092,
        len + 0.04,
        j % 2 ? 0x965945 : 0x88513d,
        yaw,
      );
    box(x, h + 0.505, z, 0.77, 0.048, len + 0.075, 0x6d4033, yaw);
    box(x, h + 0.533, z, 0.61, 0.021, len - 0.12, 0x40372c, yaw);
    for (let k = 0; k < 11; k++) {
      const u = draw() - 0.5;
      bushes.put(
        x + (b[0] - a[0]) * u,
        h + 0.55,
        z + (b[1] - a[1]) * u + 0.34 * (draw() - 0.5),
        0.2,
        0.09 + draw() * 0.14,
        0.2,
        [0x637039, 0x7d7635, 0x915e33][k % 3],
        draw() * 6,
      );
    }
  }
  for (const { a, b, kind } of path.runs) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      yaw = Math.atan2(dx, dz);
    const x = (a[0] + b[0]) * 0.5,
      z = (a[1] + b[1]) * 0.5,
      h = (a[2] + b[2]) * 0.5;
    const l = Math.hypot(dx, dz),
      angle = -Math.atan2(b[2] - a[2], l);
    if (kind === "glass") {
      screens.put(x, h + 0.58, z, 0.018, 1.02, l - 0.019, 0xb2c3c6, yaw, angle);
      box(x, h + 1.1, z, 0.045, 0.045, l + 0.013, 0xbdcdd4, yaw, angle);
      box(a[0], a[2] + 0.52, a[1], 0.034, 1.14, 0.037, 0x65686b, yaw);
      for (const y of [0.28, 0.85])
        box(a[0], a[2] + y, a[1], 0.086, 0.06, 0.094, 0xc3bcc0, yaw);
    } else {
      box(a[0], a[2] + 0.43, a[1], 0.16, 1.08, 0.17, 0x4e3e30, yaw);
      for (const y of [0.19, 0.39, 0.59, 0.79, 0.996])
        box(
          x,
          h + y,
          z,
          y > 0.9 ? 0.22 : 0.084,
          0.11,
          l + 0.015,
          0x635141,
          yaw,
          angle,
        );
    }
  }
  for (const {
    p: [x, z, h],
    s,
    yaw,
  } of path.benches) {
    box(x, h + 0.03, z, 1.04, 0.114, 3.71, 0xb5b7b7, yaw);
    const axis = (d: number, k: number) => [
      x + d * Math.cos(yaw) + k * Math.sin(yaw),
      z - d * Math.sin(yaw) + k * Math.cos(yaw),
    ];
    for (const k of [-1.7, 1.7]) {
      const [u, v] = axis(0.15, k);
      box(u, h + 0.29, v, 0.8, 0.67, 0.19, 0xe9e7e1, yaw);
    }
    for (let i = 0; i < 6; i++) {
      const [u, v] = axis(-0.27 + i * 0.11, 0);
      box(
        u,
        h + 0.428,
        v,
        0.106,
        0.072,
        3.21,
        [0xa47d51, 0x8f603d, 0xb58350][i % 3],
        yaw,
      );
    }
    const [X, Z] = axis(0.36, 0);
    box(X, h + 0.39, Z, 0.12, 0.8, 3.47, 0xe2e0da, yaw);
    if (s > 200) continue;
    for (let j = 0; j < 30; j++) {
      const [u, v] = axis(0.8 + draw() * 0.68, draw() * 5 - 2.5);
      bushes.put(
        u,
        g.height(u, v) + 0.37,
        v,
        0.45,
        0.48,
        0.43,
        [0x3c4d29, 0x43563a, 0x5f7238][j % 3],
        draw() * 6,
      );
    }
  }
  for (let s = 21; s < 346; s += 14) {
    const [x, z, h] = path.at(s, path.center(s) + path.width(s) + 1.04);
    const angle = path.axis(s).yaw;
    if (path.blocked(x, z)) continue;
    if (s < 180) {
      box(x, h + 1.7, z, 0.073, 3.44, 0.073, s > 90 ? 0xd4d7d5 : 0x292329);
      box(
        x - 0.44 * Math.cos(angle),
        h + 3.39,
        z + 0.44 * Math.sin(angle),
        0.92,
        0.077,
        0.066,
        0x333237,
        angle,
      );
      box(
        x - 0.76 * Math.cos(angle),
        h + 3.35,
        z + 0.76 * Math.sin(angle),
        0.29,
        0.052,
        0.11,
        0xdccfc1,
        angle,
      );
    } else {
      box(x, h + 0.33, z, 0.13, 0.73, 0.13, 0x454e54);
      box(x, h + 0.64, z, 0.15, 0.15, 0.15, 0xecf1ed);
    }
  }
  for (let s = 237; s < 339; s += 1.68) {
    const d = path.center(s) + path.width(s) + 1.15;
    const [x, z, h] = path.at(s, d);
    const yaw = path.axis(s).yaw;
    if (s > 289 && s < 321) {
      box(x, h + 0.28, z, 1.21, 0.56, 1.67, 0x794628, yaw);
      for (const y of [0.133, 0.31, 0.49])
        box(x, h + y, z, 1.254, 0.024, 1.68, 0xab7956, yaw);
    }
    blooms.put(
      x,
      h + (s > 289 && s < 321 ? 0.61 : 0.19),
      z,
      1.15,
      0.19,
      1.68,
      0xf9eade,
      yaw,
    );
    if (s < 287)
      for (let k = 0; k < 30; k++) {
        const [u, v, H] = path.at(s + draw() * 1.6, d - 0.84 + 1.48 * draw());
        bushes.put(
          u,
          H + 0.17,
          v,
          0.145,
          0.22 + draw() * 0.13,
          0.16,
          [0x799542, 0x5a6827, 0x456031][k % 3],
          draw() * 6,
        );
        bushes.put(
          u,
          H + 0.409,
          v,
          0.085,
          0.045,
          0.067,
          [0xcd4941, 0xe69142, 0xebdfaf, 0xec9b91][k % 4],
          draw() * 6,
        );
      }
  }
  for (const b of [solids, screens, blooms, bushes])
    if (b.mesh.count > b.mesh.instanceMatrix.count) throw Error("步道实例过多");
  return blooms.mesh.material;
}
