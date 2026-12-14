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
  const walls = g.map.buildings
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
    .map((b) => {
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
  const night = { value: 0 };
  blocks.material.onBeforeCompile = (s) => {
    s.uniforms.night = night;
    s.vertexShader =
      "varying vec3 wall;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nwall=position;",
      );
    s.fragmentShader =
      `varying vec3 wall;
     uniform float night;
     // Integrate repeating strips over the pixel footprint. A distant
     // mullion converges to its average coverage instead of blinking.
     float cycleArea(float x,float a,float b){
       return floor(x)*(b-a)+clamp(fract(x)-a,0.,b-a);
     }
     float coverage(float x,float w,float a,float b){
       return clamp((cycleArea(x+.5*w,a,b)-cycleArea(x-.5*w,a,b))/w,0.,1.);
     }
     ` +
      s.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
    vec2 grid=vec2((wall.x+wall.z)/1.65,(wall.y-2.4)/3.95);
    vec2 width=max(1.35*fwidth(grid),vec2(.001));
    if(abs((vec4(normal,0.)*viewMatrix).y)<.55){
     vec2 pane=fract(grid);
     float area=coverage(grid.x,width.x,.035,.965)*coverage(grid.y,width.y,.18,.9);
     float wallBand=coverage(grid.y,width.y,0.,.09);
     float rail=coverage(grid.y,width.y,.662,.698);
     float k=fract(sin(dot(floor(grid),vec2(13.41,51.2)))*1212.);
     float detail=1.-smoothstep(.12,.82,max(width.x,width.y));
     vec2 edgeDist=min(pane,1.-pane)/width;
     float variation=detail*smoothstep(0.,.52,min(edgeDist.x,edgeDist.y));
     float glint=pow(clamp(dot(normalize(vViewPosition),normal),0.,1.),5.);
     vec3 glass=mix(vec3(.035,.074,.089),vec3(.29,.45,.53),mix(.5,k,variation)*.38+glint*.38+mix(.54,pane.y,variation)*.2)*(1.-.92*night);
     glass+=night*vec3(1.,.59,.24)*mix(.34875,k*step(.55,k),variation);
     outgoingLight=mix(outgoingLight*(1.-.54*wallBand),glass*(1.-.65*rail),area);
    }
    #include <opaque_fragment>`,
      );
  };
  scene.add(blocks);
  const { put } = batch(
    scene,
    new T.BoxGeometry(),
    paths.strips.length * 4 + paths.piers.length,
  );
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
    if (id === g.site?.bridge.id) continue;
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
      if (Y > 0.4 && !g.building(X, Z)) {
        put(X, Y + 1.65, Z, 0.09, 3.3, 0.09, 0x384449);
        bulbs.put(X, Y + 3.33, Z, 1, 0.8, 1, 0xffedd2);
      }
    }
    if (!bridge && kind !== "steps") {
      const count = Math.ceil(width / 1.8);
      const tint = new T.Color(kind === "footway" ? 0xb6a790 : 0x626367);
      for (let i = 0; i < count; i++) {
        for (const j of [0, 2, 1, 1, 2, 3]) {
          const p = j >= 2 ? b : a,
            k = width * ((i + (j % 2)) / count - 0.5);
          const X = p[0] + Math.cos(yaw) * k,
            Z = p[1] - Math.sin(yaw) * k;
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
  for (const [x, z, y] of paths.piers) put(x, y * 0.5, z, 1, y, 1, 0x786e65);
  const road = new T.BufferGeometry();
  road.setAttribute("position", new T.Float32BufferAttribute(paving, 3));
  road.setAttribute("color", new T.Float32BufferAttribute(pavingColor, 3));
  road.computeVertexNormals();
  const pavement = new T.Mesh(
    road,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  pavement.receiveShadow = true;
  scene.add(pavement);
  return { surface, blocks, night, lamp };
}
