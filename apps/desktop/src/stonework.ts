import * as T from "three";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { batch } from "./land";

export function stonework(
  scene: T.Scene,
  g: Ground,
  roads: Paths,
  tex: Record<string, T.Texture>,
) {
  const parent = new T.Group();
  parent.name = "Three arches · balustrade and footway";
  scene.add(parent);
  const { bridge } = g.site!,
    { axis, deck, width, length } = bridge;
  const yaw = Math.atan2(bridge.dx, bridge.dz);
  const pale = 0xe2e1df,
    dark = 0x68655e;
  const solids = batch(parent, new T.BoxGeometry(), 2400);
  const stone = batch(
    parent,
    new T.BoxGeometry(),
    1600,
    new T.MeshLambertMaterial({ map: tex.granite }),
  );
  const caps = batch(
    parent,
    new T.CylinderGeometry(0.45, 0.49, 1, 12),
    380,
    new T.MeshLambertMaterial({ map: tex.granite }),
  );
  const box = solids.put;
  solids.mesh.receiveShadow =
    solids.mesh.castShadow =
    stone.mesh.castShadow =
    stone.mesh.receiveShadow =
      true;
  const vault = scene.getObjectByName("A2") as T.Mesh<
    T.BufferGeometry,
    T.MeshLambertMaterial
  >;
  // Project fine mineral grain in bridge coordinates. Shade the mortar joints,
  // deposits under the cornice and narrower rim around each opening.
  const pos = vault.geometry.getAttribute("position"),
    uv = [];
  for (let i = 0; i < pos.count; i++) {
    const s =
      (pos.getX(i) - axis(0)[0]) * bridge.dx +
      (pos.getZ(i) - axis(0)[1]) * bridge.dz;
    uv.push(s * 0.19, pos.getY(i) * 0.19);
  }
  vault.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  vault.material.map = tex.granite;
  vault.material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
    vec2 panel=vMapUv/.19;
    float row=floor(panel.y/.31);
    vec2 join=abs(fract(panel/vec2(.71,.31)+vec2(row*.5,0.))-.5);
    float edge=max(join.x,join.y);
    float line=smoothstep(.478,.5,edge)*(1.-smoothstep(.008,.119,fwidth(edge)));
    float wash=smoothstep(0.,.9,panel.y)*(.94+.06*sin(panel.x*9.));
    vec3 grain=texture2D(map,vMapUv).rgb;
    diffuseColor.rgb*=(vec3(.73)+grain*1.87)*(.76+.31*wash)*(1.-.42*line);
   `,
    );
  };
  const place = (
    s: number,
    y: number,
    d: number,
    w: number,
    h: number,
    l: number,
    c: number,
    put = box,
  ) => {
    const [x, z] = axis(s, d);
    put(x, y, z, w, h, l, c, yaw);
  };
  const tubes = batch(parent, new T.CylinderGeometry(0.5, 0.5, 1, 10), 850);
  const polished = batch(parent, new T.CylinderGeometry(0.5, 0.5, 1, 14), 300);
  polished.mesh.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
       vec3 N=inverseTransformDirection(normal,viewMatrix);
       float band=pow(max(0.,1.-abs(N.y-.52)),5.);
       float env= .084+.82*smoothstep(-.04,.12,N.y)+1.16*band;
       float line=pow(max(0.,1.-abs(N.y+.29)),21.);
       outgoingLight*=env*1.67+line*.81;
       #include <opaque_fragment>
    `,
    );
  };
  const rod = (a: number[], b: number[], w: number, color: number) => {
    const u = new T.Vector3(...a),
      v = new T.Vector3(...b),
      p = u.clone().lerp(v, 0.5),
      dir = v.clone().sub(u);
    const q = new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0, 1, 0),
      dir.clone().normalize(),
    );
    const e = new T.Euler().setFromQuaternion(q, "YXZ");
    (color === 0xbbc4cb ? polished : tubes).put(
      p.x,
      p.y,
      p.z,
      w,
      u.distanceTo(v),
      w,
      color,
      e.y,
      e.x,
      e.z,
    );
  };
  const at = (s: number, y: number, d: number) => {
    const [x, z] = axis(s, d);
    return [x, y, z];
  };
  for (const side of [-1, 1]) {
    const d = side * (width / 2 - 0.18),
      extend = 2.65;
    place(length / 2, deck + 0.095, d, 0.45, 0.21, length + 2 * extend, pale);
    place(
      length / 2,
      deck + 0.97,
      d,
      0.24,
      0.16,
      length + 2 * extend,
      0xf7f8ff,
      stone.put,
    );
    place(
      length / 2,
      deck - 0.24,
      d + side * 0.19,
      0.29,
      0.19,
      length + 2 * extend,
      dark,
    );
    rod(
      at(-extend, deck - 0.23, d + side * 0.36),
      at(length + extend, deck - 0.23, d + side * 0.36),
      0.128,
      0xc49e39,
    );
    for (let s = 1.63; s < length; s += 6.54)
      place(s, deck - 0.39, d + side * 0.29, 0.42, 0.43, 0.114, 0x35353a);
    const n = 30,
      interval = (length + 2 * extend) / n;
    for (let j = 0; j <= n; j++) {
      const s = j * interval - extend;
      place(s, deck + 0.6, d, 0.32, 1.16, 0.32, 0xc3c2bb);
      place(s, deck + 1.169, d, 0.39, 0.118, 0.39, 0xfffaf5, stone.put);
      place(s, deck + 1.33, d, 0.274, 0.23, 0.28, 0xf0edeb, caps.put);
      place(s, deck + 0.226, d, 0.404, 0.112, 0.4, 0xf9f7f1, stone.put);
      if (j < n) {
        const m = s + interval * 0.5;
        place(m, deck + 0.504, d, 0.135, 0.473, interval - 0.26, 0xbdbbb4);
        place(
          m,
          deck + 0.512,
          d + side * 0.067,
          0.034,
          0.355,
          interval - 0.52,
          pale,
        );
        place(m, deck + 0.261, d, 0.195, 0.071, interval - 0.29, shade);
        place(m, deck + 0.759, d, 0.186, 0.078, interval - 0.22, shade);
        for (const j of [-1, 1])
          place(
            m + j * interval * 0.21,
            deck + 0.83,
            d,
            0.125,
            0.177,
            0.142,
            shade,
          );
      }
    }
    for (const arch of bridge.arches) {
      const radius = (arch.end - arch.start) / 2,
        h = arch.crown - arch.spring;
      const r = (radius * radius + h * h) / (2 * h),
        alpha = Math.asin(radius / r);
      const outline = (t: number, k: number) =>
        at(
          arch.start + radius + (r + k) * Math.sin(t),
          arch.crown - r + (r + k) * Math.cos(t),
          side * (width / 2 + 0.084),
        );
      for (let j = 0; j < 45; j++) {
        const angle = alpha * ((2 * j) / 45 - 1);
        rod(
          outline(angle, 0.034),
          outline(angle + (alpha * 2) / 45, 0.034),
          0.061,
          0x6a6664,
        );
        if (j % 2 === 0 && j > 0)
          rod(outline(angle, 0.05), outline(angle, 0.217), 0.019, 0x797879);
      }
    }
    for (const s of [8, 24, 41]) {
      const base = deck + 5.8;
      rod(at(s, deck, d), at(s, base, d), 0.106, 0xbdbdb8);
      for (let i = 0; i < 10; i++) {
        const p = (j: number) =>
          at(
            s,
            base + 1.09 * Math.sin((j * Math.PI) / 20),
            d - side * 1.2 * (1 - Math.cos((j * Math.PI) / 20)),
          );
        rod(p(i), p(i + 1), 0.065, 0xdad9d4);
      }
      place(s, base + 1.14, d - 1.45 * side, 0.69, 0.15, 0.29, 0x5c5a54);
    }
    const ring = new T.Mesh(
      new T.TorusGeometry(0.33, 0.062, 9, 36),
      new T.MeshLambertMaterial({ color: 0xd99757 }),
    );
    ring.position.fromArray(at(length * 0.5, deck + 0.85, d + side * 0.28));
    ring.rotation.y = yaw - Math.PI * 0.5;
    parent.add(ring);
  }
  for (let i = 0; i <= 3; i++) {
    const s = (i * length) / 3;
    for (const side of [-1, 1]) {
      for (let j = 0; j < 14; j++) {
        const h = (deck - 0.86) / 14;
        place(
          s,
          0.52 + (j + 0.5) * h,
          side * (width / 2 + 0.014),
          0.044,
          h - 0.014,
          1.57,
          j % 3 === 0 ? 0xc8c8bc : 0xcecdc5,
        );
        place(
          s + (j % 2 ? 0.31 : -0.31),
          0.52 + (j + 0.5) * h,
          side * (width / 2 + 0.037),
          0.006,
          h,
          0.013,
          0x8b8a88,
        );
      }
    }
    // Recesses under the vault stay dark while the ends catch the sky.
    place(s, 0.24, 0, width - 0.08, 0.44, 1.68, 0x484443);
    place(s, 0.493, 0, width - 0.08, 0.09, 1.82, 0x585551);
    for (const dir of [-1, 1]) {
      const edge = dir * (width * 0.5 + 0.04);
      place(s, 0.19, edge, 0.23, 0.35, 1.69, 0x99948c);
      place(s, 0.434, edge, 0.23, 0.123, 1.78, 0xccc9c2);
      place(s, 0.542, edge, 0.18, 0.062, 1.88, 0xeae7e1);
    }
  }
  // Retaining walls and abutments continue onto the existing ramps.
  for (const sign of [-1, 1]) {
    const end = sign === -1 ? 0 : length;
    for (let j = 0; j < 18; j++) {
      const p = end + sign * (j + 0.5);
      const [x, z] = axis(p),
        y = roads.deck(x, z);
      if (y > 0)
        place(
          p,
          y * 0.5 - 0.24,
          0,
          width - 0.04,
          y - 0.06,
          1.035,
          j < 3 ? 0xaaa69c : 0x635e58,
        );
    }
  }
  const path = roads.path!;
  // Paving, stainless posts, five tubes, inclined handrails and continuous end returns.
  const treads = batch(
    parent,
    new T.BoxGeometry(),
    440,
    new T.MeshLambertMaterial({ map: tex.walk }),
  );
  const paving = batch(
    parent,
    new T.BoxGeometry(),
    80,
    new T.MeshLambertMaterial({ map: tex.walk }),
  );
  // Sample stone in metres across consecutive treads. Keep the lighter
  // top and the dark riser distinct even with a cloudy sky.
  for (const m of [treads, paving])
    m.mesh.material.onBeforeCompile = (s) => {
      s.uniforms.grit = { value: tex.granite };
      s.vertexShader =
        "varying vec3 tileSpace;\n" +
        s.vertexShader.replace(
          "#include <project_vertex>",
          "#include <project_vertex>\n tileSpace=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;",
        );
      s.fragmentShader =
        "varying vec3 tileSpace;uniform sampler2D grit;\n" +
        s.fragmentShader.replace(
          "#include <map_fragment>",
          `
        vec2 uvWorld=tileSpace.xz+tileSpace.y*vec2(.3,.6);
        float granular=texture2D(grit,uvWorld*.93).g;
        float stains=texture2D(map,uvWorld*.15).g;
        float lum=.36+.17*granular+.36*stains;
        float top=abs(normalize(cross(dFdx(tileSpace),dFdy(tileSpace))).y);
        float edge=min(vMapUv.y,1.-vMapUv.y);
        float joint=1.-smoothstep(.003,.009,abs(fract(vMapUv.x*4.+.5)-.5));
        diffuseColor.rgb*=vec3(lum*(.47+.77*top)*(1.-.39*joint)*(.81+.19*smoothstep(.0,.054,edge)));
     `,
        );
    };
  for (const { x, z, h, l, yaw } of path.sections) {
    box(x, h * 0.5 - 0.079, z, path.width, h - 0.16, l + 0.002, 0x938b85, yaw);
    paving.put(x, h - 0.084, z, path.width, 0.168, l - 0.007, 0xf9f8f5, yaw);
  }
  for (const r of path.runs) {
    const n = r.steps > 1 ? r.steps : Math.ceil(r.l / 0.66);
    for (let i = 0; i < n; i++) {
      const [x, z] = r.at((i + 0.5) / n);
      const h = r.height(r.steps > 1 ? i : 0);
      treads.put(
        x,
        h - 0.09,
        z,
        path.width + 0.16,
        0.18,
        r.l / n - 0.009,
        0xc2c5ca,
        r.yaw,
      );
      box(
        x,
        h / 2 - 0.1,
        z,
        path.width + 0.04,
        h - 0.12,
        r.l / n + 0.002,
        0x484346,
        r.yaw,
      );
      box(x, h - 0.012, z, path.width - 0.19, 0.021, 0.013, 0x888883, r.yaw);
    }
    if (r.i > 0) {
      const [x, z, h] = r.a;
      treads.put(
        x,
        h - 0.12,
        z,
        path.width + 0.03,
        0.21,
        path.width * 0.78,
        0xa4a4a8,
        r.yaw,
      );
    }
  }
  const steel = 0xbbc4cb;
  for (const { a, b } of path.rails) {
    const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 1.43);
    for (let i = 0; i < n; i++) {
      const [x, z, y] = a.map((v, k) => T.MathUtils.lerp(v, b[k], i / n));
      box(x, y + 0.405, z, 0.059, 0.89, 0.052, 0x878786);
      box(
        x,
        y + (path.railHeight + 0.79) * 0.5,
        z,
        0.045,
        path.railHeight - 0.79,
        0.047,
        steel,
      );
      box(x, y + 0.025, z, 0.128, 0.048, 0.13, dark);
    }
    for (const h of [0.18, 0.32, 0.46, 0.6, 0.74, path.railHeight])
      rod(
        [a[0], a[2] + h, a[1]],
        [b[0], b[2] + h, b[1]],
        h === path.railHeight ? 0.073 : 0.018,
        steel,
      );
  }
  for (const obj of [solids, stone, tubes, caps, treads, polished, paving])
    if (obj.mesh.count > obj.mesh.instanceMatrix.count)
      throw Error("桥梁或步道实例过多");
}
const shade = 0xcac6bd;
