import { campusShell, campusFinish } from "./campus";
import { libraryId } from "../../../packages/geo/library";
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
  // Extend the ground outside the survey only. A second full plane 15 cm
  // below the lake can win the depth test when flying above the campus.
  const apron = new T.Shape();
  apron.moveTo(-3000, -3000);
  apron.lineTo(-3000, 3000);
  apron.lineTo(3000, 3000);
  apron.lineTo(3000, -3000);
  apron.closePath();
  const opening = new T.Path();
  opening.moveTo(-590, -890);
  opening.lineTo(590, -890);
  opening.lineTo(590, 490);
  opening.lineTo(-590, 490);
  opening.closePath();
  apron.holes.push(opening);
  const horizon = new T.Mesh(
    new T.ShapeGeometry(apron),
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
        0.91 +
          0.09 * Math.cos(x * 0.117 + z * 0.073) +
          0.06 * Math.sin(z * 0.061 + x * 0.032),
      )
      .toArray(colors, i * 3);
    if (g.site && s < 10 && Math.abs(x - g.site.bank.centre.x) < 17) {
      const { along } = g.site.bank.coordinates(x, z);
      if (Math.abs(along) < 19) {
        const path = Math.abs(along - 0.28 * s - 0.14 * Math.sin(3 * s));
        const worn =
          (1 - T.MathUtils.smoothstep(path, 0.31, 0.68)) *
          (1 - T.MathUtils.smoothstep(s, 6, 9));
        const wet = new T.Color(0x413429).lerp(
          soil,
          T.MathUtils.smoothstep(s, 0.1, 1.15),
        );
        wet.lerp(grass, T.MathUtils.smoothstep(s, 0.28, 0.85) * (1 - worn));
        color
          .lerp(wet, 1 - T.MathUtils.smoothstep(Math.abs(along), 12, 19))
          .toArray(colors, 3 * i);
      }
    }
  });
  geo.setAttribute("color", new T.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const surface = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  surface.receiveShadow = true;
  scene.add(surface);
  // Slice the western mass into lower terraces while preserving the mapped footprint.
  function clip(p: number[][], limit: number, sign: number) {
    const result: number[][] = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i],
        b = p[(i + 1) % p.length],
        u = sign * (a[0] - limit),
        v = sign * (b[0] - limit);
      if (u >= 0) result.push(a);
      if (u * v < 0) result.push([limit, a[1] + ((b[1] - a[1]) * u) / (u - v)]);
    }
    return result;
  }
  const roofs: number[] = [];
  const walls = g.map.buildings
    .filter((b) => !paths.library || b.id !== libraryId)
    .flatMap((b) =>
      b.id !== "1056927538"
        ? [b]
        : [
            [g.site?.field ? 94 : 50, 97, 12],
            [97, 123, 16],
            [123, 149, 20],
            [149, 210, 24],
          ].map(([lo, hi, height]) => ({
            ...b,
            points: clip(clip(b.points, lo, 1), hi, -1),
            height,
          })),
    )
    .map((b) => campusShell(b, roofs));
  const slate = new T.BufferGeometry();
  slate.setAttribute("position", new T.Float32BufferAttribute(roofs, 3));
  slate.computeVertexNormals();
  const caps = new T.Mesh(
    slate,
    new T.MeshLambertMaterial({ color: 0x697483, side: T.DoubleSide }),
  );
  caps.castShadow = caps.receiveShadow = true;
  scene.add(caps);
  const blocks = new T.Mesh(
    mergeGeometries(walls),
    new T.MeshLambertMaterial({ color: 0xe0d9cd }),
  );
  blocks.castShadow = blocks.receiveShadow = true;
  const night = { value: 0 };
  campusFinish(blocks.material, night);
  scene.add(blocks);
  const { put } = batch(
    scene,
    new T.BoxGeometry(),
    paths.strips.length * 4 + paths.piers.length,
  );
  const pavingUV: number[] = [],
    run = new Map<string, number>();
  const paving: number[] = [],
    pavingColor: number[] = [];
  const bulbs = batch(
    scene,
    new T.SphereGeometry(0.22, 6, 5),
    paths.strips.length,
  );
  const lamp = bulbs.mesh.material;
  let n = 0;
  for (const { a, b, width, bridge, kind, id } of paths.strips) {
    if (id === g.site?.bridge.id || paths.library?.managed(id)) continue;
    const dx = b[0] - a[0],
      dz = b[1] - a[1],
      dy = b[2] - a[2],
      x = a[0] + dx / 2,
      z = a[1] + dz / 2,
      y = a[2] + dy / 2;
    const len = Math.hypot(dx, dz, dy),
      yaw = Math.atan2(dx, dz),
      pitch = -Math.asin(dy / len);
    if (n++ % 16 === 0 && !bridge && kind !== "steps") {
      const X = x + Math.cos(yaw) * (width / 2 + 0.65),
        Z = z - Math.sin(yaw) * (width / 2 + 0.65),
        Y = g.height(X, Z);
      if (
        Y > 0.4 &&
        !g.building(X, Z) &&
        !paths.library?.northBridges.some((b) => b.floor(X, Z) !== undefined)
      ) {
        put(X, Y + 1.65, Z, 0.09, 3.3, 0.09, 0x384449);
        bulbs.put(X, Y + 3.33, Z, 1, 0.8, 1, 0xffedd2);
      }
    }
    if (!bridge && kind !== "steps") {
      const start = run.get(id) ?? 0;
      run.set(id, start + len);
      const lawn =
        paths.library &&
        kind === "footway" &&
        x > 215 &&
        x < 582 &&
        z > 630 &&
        z < 795;
      const count = Math.ceil(width / 1.8);
      const tint = new T.Color(kind === "footway" ? 0xb6a790 : 0x626367);
      for (let i = 0; i < count; i++) {
        for (const j of [0, 2, 1, 1, 2, 3]) {
          const p = j >= 2 ? b : a,
            k = width * ((i + (j % 2)) / count - 0.5);
          const X = p[0] + Math.cos(yaw) * k,
            Z = p[1] - Math.sin(yaw) * k;
          pavingUV.push(k, start + (j >= 2 ? len : 0), lawn ? width / 2 : 0);
          paving.push(X, g.height(X, Z) + 0.056, Z);
          pavingColor.push(tint.r, tint.g, tint.b);
        }
      }
      continue;
    }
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
  for (const [x, z, y] of paths.piers) {
    const gap = paths.library && x > 130 && z > 325 ? 0.54 : 1;
    put(x, y * 0.5, z, gap, y, gap, 0x786e65);
  }
  const road = new T.BufferGeometry();
  road.setAttribute("position", new T.Float32BufferAttribute(paving, 3));
  road.setAttribute("color", new T.Float32BufferAttribute(pavingColor, 3));
  road.setAttribute("walk", new T.Float32BufferAttribute(pavingUV, 3));
  road.computeVertexNormals();
  const pavement = new T.Mesh(
    road,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  pavement.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "attribute vec3 walk; varying vec3 pathCoord;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\npathCoord=walk;",
      );
    shader.fragmentShader =
      "varying vec3 pathCoord;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      if(pathCoord.z>0.){
        float edge=pathCoord.z-abs(pathCoord.x);
        vec2 st=pathCoord.xy/vec2(.46,.69);
        vec2 pix=max(fwidth(st),vec2(.0001));
        float curb=1.-smoothstep(.145,.165,edge);
        st.x+=.5*mod(floor(st.y),2.);
        vec2 line=abs(fract(st+.5)-.5);
        vec2 joint=(1.-smoothstep(vec2(.0),pix+.013,line))*min(vec2(1.),.032/pix);
        float grain=fract(52.982*fract(dot(floor(pathCoord.xy*73.),vec2(.06711,.00583))));
        float slab=fract(52.982*fract(dot(floor(st),vec2(.26711,.40583))));
        float fade=1.-smoothstep(.2,1.5,length(pix));
        diffuseColor.rgb=mix(vec3(.37,.34,.29),vec3(.24,.22,.19),curb);
        diffuseColor.rgb*=1.-.57*max(joint.y,joint.x*(1.-curb))+.16*fade*(slab-.5)+.25*(grain-.5)*(1.-smoothstep(.02,.18,length(pix)));
      }
    `,
      );
  };
  pavement.receiveShadow = true;
  scene.add(pavement);
  return { surface, blocks, night, lamp };
}
