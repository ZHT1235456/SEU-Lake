import * as T from "three";
import { shopEntrance } from "./entrance";
import { batch } from "./land";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";

// Front faces point west. Local X runs into the shops. Z follows the facade.
export function arcade(
  group: T.Group,
  g: Ground,
  roads: Paths,
  tex: Record<string, T.Texture>,
) {
  const { terrace, field } = g.site!;
  const f = field!;
  const { edge, start, end, top: y, width, stepRun } = terrace;
  const [x, n, s] = f.front;
  const [store, left, right, ceiling] = f.storefront;
  const [signZ, signY] = f.arches;
  const base = f.lower,
    soffit = y - f.thickness;
  const rear = f.returnEnd;
  const pierX = edge + 2.8,
    north = start + 3.6,
    south = end - 2.8;
  const white = 0xfaf9f7,
    ash = 0x90979a,
    iron = 0x3e4149,
    graphite = 0x1d2127;
  const frame = batch(group, new T.BoxGeometry(), 2400);
  const box = frame.put;
  frame.mesh.receiveShadow = frame.mesh.castShadow = true;
  const panes = batch(
    group,
    new T.BoxGeometry(),
    240,
    new T.MeshLambertMaterial({
      transparent: true,
      opacity: 0.19,
      color: 0xc4deea,
      depthWrite: false,
    }),
  );
  const backlit: T.MeshLambertMaterial[] = [];
  function wall(
    key: string,
    X: number,
    a: number,
    b: number,
    z0: number,
    z1: number,
    light = 0.34,
    turn = false,
    geometry = new T.PlaneGeometry(z1 - z0, b - a),
  ) {
    const material = new T.MeshLambertMaterial({
      map: tex[key],
      emissiveMap: tex[key],
      emissive: 0xffffff,
    });
    material.emissive.setScalar(light);
    material.userData.light = light;
    backlit.push(material);
    const face = new T.Mesh(geometry, material);
    face.name = "Hall · " + key;
    if (turn) face.position.set((z0 + z1) / 2, (a + b) / 2, X);
    else {
      face.position.set(X, (a + b) / 2, (z0 + z1) / 2);
      face.rotation.y = -Math.PI * 0.5;
    }
    group.add(face);
  }
  const slab = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    height: number,
    t: number,
    color: number,
  ) =>
    box(
      (x0 + x1) / 2,
      height - t / 2,
      (z0 + z1) / 2,
      x1 - x0,
      t,
      z1 - z0,
      color,
    );
  // Four broad steps below the shop open onto the wet paving at the water.
  for (const step of terrace.lowerSteps) {
    const { x: X, width: w, north: a, south: b, y: h } = step;
    slab(X, X + w, a, b, h, 0.31, 0xc9c4bc);
    box(X - 0.006, h - 0.056, (a + b) / 2, 0.032, 0.093, b - a, white);
    for (let m = a + 0.1; m < b; m += 1.34)
      box(X + w * 0.5, h + 0.002, m, w, 0.005, 0.014, ash);
  }
  slab(edge - 1.3, pierX + 0.04, north - 1, south + 9, base, 0.27, 0x9b9893);
  // Metre-space UVs keep the grout straight through the 90 degree return.
  // Each piece is cut from the same virtual paving grid, including the landing.
  const paver = new T.MeshLambertMaterial({ map: tex.concrete });
  paver.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 pavedPoint;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      pavedPoint=(instanceMatrix*vec4(position,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      "varying vec3 pavedPoint;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      vec2 p=pavedPoint.xz/vec2(.48,.96);
      p.y+=.5*mod(floor(p.x),2.);
      vec2 seam=abs(fract(p)-.5);
      vec2 aa=clamp(fwidth(p),0.001,.078);
      vec2 gaps=smoothstep(.5-vec2(.013,.007)-aa,.5-vec2(.013,.007)+aa,seam);
      float tile=fract(52.982*fract(dot(floor(p),vec2(.06711,.00584))));
      vec3 stone=texture2D(map,pavedPoint.xz*vec2(.41,.83)).rgb;
      float ambient=.63+.37*smoothstep(.0,.76,15.24-pavedPoint.x);
      diffuseColor.rgb*=mix(vec3(.42,.407,.395),stone,.49)*(.80+.17*tile)
        *(1.-.46*max(gaps.x,gaps.y)*min(1.,.016/aa.x))*ambient;
    `,
      );
  };
  const paving = batch(group, new T.BoxGeometry(), 110, paver);
  paving.mesh.receiveShadow = true;
  for (let z = north - 1; z < south + 8.9; z += 1.7)
    paving.put(
      (edge - 1.3 + pierX) * 0.5,
      base - 0.023,
      z + 0.85,
      4.1,
      0.058,
      1.695,
      white,
    );
  slab(pierX, rear, north, south, soffit, soffit - base + 0.15, 0x23262b);
  const glassBottom = base + 0.11;
  const join = (north + south) / 2 - 1.8;
  const head = soffit - 0.18,
    height = head - glassBottom;
  const { pane, posts, jambs, pairs } = shopEntrance(join, south, height);
  wall(
    "kiosk",
    pierX - 0.032,
    glassBottom,
    head,
    join,
    south,
    0.38,
    false,
    pane,
  );
  const midpoint = (glassBottom + head) / 2;
  const post = (z: number, w: number, color: number) =>
    box(pierX - 0.076, midpoint, z, 0.084, height, w, color);
  for (let i = 0; i < 4; i++) {
    const a = T.MathUtils.lerp(north, join, i / 4),
      b = T.MathUtils.lerp(north, join, (i + 1) / 4);
    wall("reflect", pierX - 0.036, glassBottom, head, a, b, 0.21);
    post(a, 0.071, iron);
    post(T.MathUtils.lerp(a, b, 0.45), 0.077, iron);
  }
  for (const z of posts) {
    if (pairs.includes(z)) continue;
    const door = jambs.includes(z);
    post(z, door ? 0.077 : 0.096, iron);
    if (door)
      for (const side of [-1, 1]) {
        if ((z === jambs[0] && side < 0) || (z === jambs[2] && side > 0))
          continue;
        post(z + side * 0.087, 0.095, 0xaaaeb3);
      }
  }
  const transom = (
    z0: number,
    z1: number,
    y: number,
    h: number,
    color: number,
  ) => box(pierX - 0.081, y, (z0 + z1) / 2, 0.091, h, z1 - z0, color);
  transom(north, south, head + 0.012, 0.085, iron);
  for (const [a, b] of [
    [north, jambs[0]],
    [jambs[2], south],
  ]) {
    transom(a, b, glassBottom, 0.068, iron);
    transom(a, b, head - height * 0.45, 0.048, graphite);
  }
  // The two pairs of silver doors have their own sill and narrow pull handles.
  transom(jambs[0], jambs[2], glassBottom - 0.035, 0.064, 0x787a80);
  const handles = batch(
    group,
    new T.CylinderGeometry(0.5, 0.5, 1, 12),
    4,
    new T.MeshLambertMaterial({ emissive: 0x343334 }),
  );
  for (const [i, z] of pairs.entries()) {
    post(z, 0.022, graphite);
    for (const side of [-1, 1]) {
      const a = z + side * 0.069;
      post(a, 0.111, 0xa9aab0);
      const pullY = head - height * 0.44;
      handles.put(
        pierX - 0.199,
        pullY,
        a,
        0.039,
        height * 0.438,
        0.039,
        0xe5e6e6,
      );
      for (const t of [-1, 1])
        box(
          pierX - 0.155,
          pullY + t * height * 0.183,
          a,
          0.089,
          0.03,
          0.031,
          ash,
        );
      const edge = jambs[i + (side > 0 ? 1 : 0)];
      for (const y of [glassBottom + 0.045, head - 0.048])
        transom(
          Math.min(z, edge) + 0.013,
          Math.max(z, edge) - 0.013,
          y,
          0.097,
          0xa7aaae,
        );
    }
  }
  for (const z of [north - 0.12, south + 0.1]) {
    box(
      (pierX + rear) * 0.5,
      (base + soffit) * 0.5,
      z,
      rear - pierX,
      soffit - base,
      0.23,
      graphite,
    );
    for (let k = 0; k < 15; k++)
      box(
        pierX + 0.3 + k * 1.42,
        (base + soffit) * 0.5,
        z,
        0.15,
        soffit - base,
        0.36,
        ash,
      );
  }
  // Upper shop sits back from the front edge of the curtain wall.
  slab(
    store + 2.69,
    f.wing[5],
    n,
    s,
    ceiling + 0.24,
    ceiling - y + 0.28,
    0x161a20,
  );
  slab(x - 0.11, store + 2.7, n, left, ceiling, 0.15, graphite);
  slab(x - 0.12, store + 2.7, right, s, ceiling, 0.15, graphite);
  box(
    store + 1.53,
    (y + ceiling) * 0.5,
    left - 0.41,
    2.7,
    ceiling - y,
    0.84,
    0x965746,
  );
  box(
    store + 1.53,
    (y + ceiling) * 0.5,
    right + 0.36,
    2.7,
    ceiling - y,
    0.72,
    0x603627,
  );
  const a = left + 0.1,
    b = right - 0.1,
    m = (a + b) * 0.5;
  for (let j = 0; j < 4; j++)
    wall(
      "reflect",
      store + 2.65,
      y + 0.11,
      ceiling,
      a + ((b - a) * j) / 4,
      a + ((b - a) * (j + 1)) / 4,
      0.39,
    );
  const lights = batch(
    group,
    new T.BoxGeometry(),
    136,
    new T.MeshLambertMaterial({ emissive: 0xffd687, emissiveIntensity: 0.7 }),
  );
  // Narrow ceiling strips, merchandise rails, stools and a glazing return.
  for (let j = 0; j < 12; j++) {
    const z = left + 0.87 + (j * (right - left - 1.74)) / 11;
    lights.put(store + 1.57, ceiling - 0.56, z, 1.92, 0.061, 0.086, 0xfff7df);
    box(store + 1.36, y + 1.09, z, 1, 0.076, 1.38, 0xbe8951);
    box(store + 1.17, y + 0.48, z, 0.051, 0.96, 0.057, iron);
    for (const dir of [-1, 1]) {
      box(store + 0.87, y + 0.62, z + 0.37 * dir, 0.37, 0.07, 0.37, 0xd9aa66);
      box(store + 0.98, y + 0.31, z + 0.37 * dir, 0.068, 0.62, 0.068, iron);
      box(
        store + 1.5,
        y + 1.32,
        z + 0.32 * dir,
        0.12,
        0.29,
        0.12,
        j % 3 ? 0xd4d6d2 : 0xa97247,
      );
    }
    if (j > 5) {
      box(store + 2.46, y + 2.59, z, 0.06, 0.71, 1.33, 0x353432);
      lights.put(store + 2.418, y + 2.63, z, 0.023, 0.047, 1.06, 0xffe7ba);
      lights.put(store + 2.418, y + 2.46, z, 0.023, 0.025, 0.65, 0xefce98);
    }
  }
  for (let j = 0; j <= 12; j++) {
    const z = a + ((b - a) * j) / 12;
    box(
      store - 0.066,
      (y + ceiling) * 0.5,
      z,
      0.105,
      ceiling - y,
      0.05,
      0x455059,
    );
    if (j < 12)
      panes.put(
        store - 0.018,
        (y + ceiling) * 0.5,
        z + (b - a) / 24,
        0.021,
        ceiling - y,
        (b - a) / 12 - 0.056,
        white,
      );
  }
  for (const h of [y + 0.12, y + 2.42, y + 4.78, ceiling - 0.06])
    box(store - 0.097, h, m, 0.12, 0.061, b - a, iron);
  for (const z of [m - 0.81, m, m + 0.81]) {
    box(store - 0.097, y + 1.21, z, 0.13, 2.37, 0.081, ash);
    if (z === m)
      for (const sign of [-1, 1])
        box(
          store - 0.21,
          y + 1.12,
          z + sign * 0.103,
          0.035,
          0.79,
          0.031,
          white,
        );
  }
  // Recessed twin arches, proportioned from the front and oblique views.
  // Real thickness and separate glass in front keep the parallax when walking.
  const path = new T.Shape();
  path.moveTo(-0.91, -0.76);
  path.bezierCurveTo(-0.895, 0.97, -0.282, 1.27, 0, 0.13);
  path.bezierCurveTo(0.282, 1.27, 0.895, 0.97, 0.91, -0.76);
  path.lineTo(0.734, -0.76);
  path.bezierCurveTo(0.71, 0.94, 0.188, 1.01, 0.093, -0.56);
  path.lineTo(-0.093, -0.56);
  path.bezierCurveTo(-0.188, 1.01, -0.71, 0.94, -0.734, -0.76);
  path.closePath();
  const gold = new T.MeshStandardMaterial({
    color: 0xffbd20,
    emissive: 0xffb915,
    emissiveIntensity: 0.81,
    roughness: 0.32,
  });
  const sign = new T.Mesh(
    new T.ExtrudeGeometry(path, {
      depth: 0.108,
      steps: 1,
      curveSegments: 28,
      bevelSegments: 3,
      bevelSize: 0.012,
      bevelThickness: 0.012,
    }),
    gold,
  );
  sign.rotation.y = -Math.PI * 0.5;
  sign.name = "麦当劳 · 临湖上层";
  sign.position.set(store + 0.414, signY, signZ);
  group.add(sign);
  for (const d of [-0.64, 0.64])
    box(
      store + 0.54,
      (ceiling + signY + 0.63) * 0.5,
      signZ + d,
      0.021,
      ceiling - signY - 0.63,
      0.018,
      ash,
    );
  box(store + 0.67, signY, signZ, 0.059, 2.04, 2.36, 0x252526);
  for (let j = 0; j < 4; j++) {
    const z = right + 1.05;
    const a = x + ((rear - x) * j) / 4,
      b = x + ((rear - x) * (j + 1)) / 4;
    wall("south", z, y + 0.034, ceiling, a, b, 0.31, true);
    for (let i = 0; i < 9; i++)
      box(
        a + ((b - a) * i) / 9,
        (ceiling + y) / 2,
        z + 0.11,
        0.057,
        ceiling - y,
        0.12,
        iron,
      );
  }
  // Deep light concrete bands, grey inset soffit and glass balustrades.
  slab(edge, store + 2.95, start, end, y, f.thickness, 0xb5b2af);
  slab(store + 2.9, rear, s - 1.5, end, y, f.thickness, 0xbebbbb);
  slab(edge + 0.18, rear, start + 0.1, end - 0.17, soffit, 0.092, 0x35363c);
  for (let i = 0; i < 4; i++)
    wall(
      "fascia",
      edge - 0.018,
      soffit,
      y,
      start + (i * (end - start)) / 4,
      start + ((i + 1) * (end - start)) / 4,
      0.71,
    );
  for (let i = 0; i < 5; i++)
    wall(
      "fascia",
      end + 0.018,
      soffit,
      y,
      edge + (i * (rear - edge)) / 5,
      edge + ((i + 1) * (rear - edge)) / 5,
      0.61,
      true,
    );
  for (let k = 0; k < 7; k++) {
    const z = start + 1.24 + k * 4.83;
    if (z > north && z < south) continue;
    box(edge + 0.63, soffit * 0.5, z, 0.47, soffit, 0.54, white);
  }
  for (let i = 0; i < 8; i++) {
    const z = start + 1.88 + 4.05 * i;
    lights.put(edge + 0.8, soffit - 0.099, z, 0.22, 0.033, 0.22, 0xfffdf8);
    box(edge + 1.32, soffit - 0.096, z, 2.6, 0.02, 0.027, iron);
  }
  // Expansion joints stop at the rims, leaving crisp white returns.
  for (let i = 0; i < 21; i++) {
    const z = start + ((i + 0.5) * (end - start)) / 21;
    paving.put(
      (edge + store) * 0.5,
      y - 0.023,
      z,
      store - edge - 0.25,
      0.056,
      (end - start) / 21 - 0.008,
      white,
    );
  }
  for (let i = 0; i < 16; i++) {
    const X = store + ((i + 0.5) * (rear - store)) / 16;
    paving.put(
      X,
      y - 0.023,
      (end + s) * 0.5,
      (rear - store) / 16 - 0.009,
      0.056,
      end - s - 0.12,
      white,
    );
  }
  function rail(a: number, b: number, c: number, turn: boolean) {
    const steps = Math.ceil((b - a) / 1.36);
    function part(
      t: number,
      Y: number,
      w: number,
      h: number,
      d: number,
      color: number,
      put = box,
    ) {
      const along = a + (b - a) * t;
      put(
        turn ? along : c,
        Y,
        turn ? c : along,
        turn ? d : w,
        h,
        turn ? w : d,
        color,
      );
    }
    for (let i = 0; i <= steps; i++) {
      part(i / steps, y + 0.555, 0.044, 1.12, 0.042, ash);
      part(i / steps, y + 0.04, 0.13, 0.08, 0.126, iron);
      if (i < steps)
        part(
          (i + 0.5) / steps,
          y + 0.67,
          0.016,
          1.18,
          (b - a) / steps - 0.022,
          white,
          panes.put,
        );
    }
    part(0.5, y + 1.09, 0.063, 0.059, b - a, white);
    part(0.5, y + 1.25, 0.018, 0.015, b - a, 0xa5b3be);
    part(0.5, y + 0.102, 0.072, 0.07, b - a, iron);
  }
  rail(start, end, edge + 0.13, false);
  rail(edge + 0.13, rear, end - 0.14, true);
  rail(edge + width - 0.12, store, start + 0.1, true);
  rail(start, n, store - 0.09, false);
  for (const step of roads.treads) {
    const len = step.hi - step.lo;
    box(
      edge + width * 0.5,
      step.y - 0.567,
      (step.lo + step.hi) * 0.5,
      width,
      1.134,
      len + 0.002,
      white,
    );
    box(
      edge + width * 0.5,
      step.y - 0.017,
      (step.lo + step.hi) * 0.5,
      width - 0.14,
      0.036,
      len - 0.006,
      ash,
    );
  }
  const rise = y - f.foot;
  for (const X of [edge + 0.1, edge + width - 0.1]) {
    for (const offset of [1.1, -0.64]) {
      box(
        X,
        y - rise / 2 + offset,
        start - stepRun / 2,
        offset > 0 ? 0.063 : 0.21,
        offset > 0 ? 0.065 : 1.13,
        Math.hypot(rise, stepRun),
        offset > 0 ? ash : white,
        0,
        -Math.atan2(rise, stepRun),
      );
    }
    for (let i = 0; i <= 5; i++) {
      const z = start - (stepRun * i) / 5,
        h = y - (rise * i) / 5;
      box(X, h + 0.572, z, 0.065, 1.15, 0.053, ash);
      if (i !== 5)
        panes.put(
          X,
          h + 0.61 - rise / 10,
          z - stepRun / 10,
          0.019,
          1.15,
          stepRun / 5 - 0.017,
          white,
          0,
          -Math.atan2(rise, stepRun),
        );
    }
  }
  slab(
    edge,
    edge + width,
    start - stepRun - 0.34,
    start - stepRun + 0.12,
    f.foot,
    0.24,
    white,
  );
  box(
    edge + 0.34,
    f.foot / 2,
    start - stepRun + 0.61,
    0.47,
    f.foot,
    0.42,
    white,
  );
  if (
    frame.mesh.count > 2400 ||
    panes.mesh.count > 240 ||
    lights.mesh.count > 136 ||
    paving.mesh.count > 110
  )
    throw Error("平台构件超出容量");
  return (day: number) => {
    gold.emissiveIntensity = 0.62 + (1 - day) * 0.94;
    lights.mesh.material.emissiveIntensity = 0.48 + (1 - day) * 0.96;
    for (const mat of backlit)
      mat.emissive.setScalar(
        mat.userData.light * (0.08 + 0.92 * day) +
          (mat.map === tex.kiosk
            ? 0.13
            : mat.map === tex.reflect
              ? 0.18 * (1 - day)
              : 0),
      );
  };
}
