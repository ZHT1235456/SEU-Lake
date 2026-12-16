import * as T from "three";
import type { Paths } from "../../../packages/geo/paths";
import { rng } from "../../../packages/geo/grove";
import { segment, type Ground } from "../../../packages/geo";
import { local, place } from "../../../packages/geo/library";

// Rasterise the existing path widths into the same metre frame as the turf.
// The three soft shoulders are visual only; no new paths or walk constraints.
export function lawnEdges(roads: Paths) {
  const canvas = document.createElement("canvas");
  canvas.width = 1536;
  canvas.height = 800;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, 1536, 800);
  ctx.scale(4, 4);
  ctx.translate(192, 0);
  ctx.lineCap = "round";
  const paths = roads.strips.filter(
    (p) =>
      !p.bridge &&
      Math.max(p.a[1], p.b[1]) > 590 &&
      Math.max(p.a[0], p.b[0]) > 182,
  );
  for (const [extra, tone] of [
    [2.4, 34],
    [1.2, 95],
    [0.48, 220],
  ]) {
    ctx.strokeStyle = "rgb(" + tone + "," + tone + "," + tone + ")";
    for (const p of paths) {
      const [a, b] = local(p.a[0], p.a[1]),
        [c, d] = local(p.b[0], p.b[1]);
      ctx.lineWidth = p.width + extra;
      ctx.beginPath();
      ctx.moveTo(a, b);
      ctx.lineTo(c, d);
      ctx.stroke();
    }
  }
  const tex = new T.CanvasTexture(canvas);
  tex.flipY = false;
  return tex;
}

// A folded fan of tapered ribbons. Roots are dark, exposed tips transmit
// more light. All clumps share one mesh, rotated and scaled per root.
function tuft() {
  const positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [],
    normals: number[] = [];
  const random = rng(1298);
  for (let blade = 0; blade < 9; blade++) {
    const a = blade * 2.39996,
      x = Math.cos(a),
      z = Math.sin(a);
    const length = 0.088 + 0.064 * random(),
      lean = 0.028 + 0.067 * random(),
      width = 0.004 + random() * 0.005;
    const warmth = random(),
      twist = random() - 0.5;
    const start = positions.length / 3;
    const root = 0.012 + 0.042 * random();
    for (const t of [0, 0.58, 1]) {
      const out = root + lean * (0.28 * t + 0.72 * t * t);
      const y = length * (1.19 * t - 0.19 * t * t) - lean * 0.23 * t * t;
      const w = width * (1 - t * t);
      for (const side of t === 1 ? [0] : [-1, 1]) {
        positions.push(
          x * out + Math.sin(a + twist * t) * w * side,
          y,
          z * out - Math.cos(a + twist * t) * w * side,
        );
        normals.push(0.24 * x, 0.94, 0.24 * z);
        colors.push(
          0.021 + t * t * (0.105 + 0.12 * warmth),
          0.045 + t * (0.22 + 0.14 * warmth),
          0.007 + 0.035 * t,
        );
      }
    }
    indices.push(
      start,
      start + 1,
      start + 2,
      start + 2,
      start + 1,
      start + 3,
      start + 2,
      start + 3,
      start + 4,
    );
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  return geometry;
}
export function shortGrass(parent: T.Group, g: Ground, roads: Paths) {
  const wind = { value: 0 };
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.name = "MownGrass";
  material.onBeforeCompile = (shader) => {
    shader.uniforms.lawnWind = wind;
    shader.vertexShader =
      "uniform float lawnWind;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      vec3 root=(modelMatrix*instanceMatrix[3]).xyz;
      float range=distance(root,cameraPosition);
      float fade=1.-smoothstep(2.3,7.9,range);
      // Blend towards the mown ground before the tips become subpixel.
      vColor.rgb=mix(vColor.rgb,vec3(.06,.114,.022),smoothstep(2.,7.,range)*.87);
      float gust=.52*sin(dot(root.xz,vec2(1.9,.77))-lawnWind*1.7)
                +.28*sin(dot(root.xz,vec2(3.5,-1.3))-lawnWind*2.6);
      vec2 bend=vec2(1.,.36)*(.24+gust)*position.y*position.y;
      transformed.x+=dot(bend,instanceMatrix[0].xz);
      transformed.z+=dot(bend,instanceMatrix[2].xz);
      transformed.y*=fade;
   `,
      );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\nnormal*=faceDirection;",
    );
  };
  const size = 4,
    count = 2400;
  const geometry = tuft();
  const tiles = Array.from({ length: 25 }, () => {
    const mesh = new T.InstancedMesh(geometry, material, count);
    mesh.visible = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(mesh);
    return { mesh, key: "", roots: 0 };
  });
  const paths = roads.strips.filter((p) => p.a[1] > 590 && p.a[0] > 180);
  const matrix = new T.Matrix4(),
    color = new T.Color(),
    scale = new T.Vector3();
  function fill(i: number, j: number, p: T.Vector3) {
    const tile = tiles[(((i % 5) + 5) % 5) * 5 + (j % 5)];
    const { mesh } = tile;
    const [cx, cz] = place((i + 0.5) * size, (j + 0.5) * size);
    const distance = Math.hypot(cx - p.x, cz - p.z);
    mesh.visible = j >= 10 && j < 39 && Math.abs(i) < 38 && distance < 10.9;
    if (!mesh.visible) return;
    const key = i + "," + j;
    if (tile.key !== key) {
      tile.key = key;
      mesh.position.set(cx, 0, cz);
      const near = paths.filter(
        (r) => segment(cx, cz, r.a, r.b).d < 3.1 + r.width / 2,
      );
      const random = rng((i + 40) * 7919 + j * 11);
      let n = 0;
      for (let k = 0; k < count; k++) {
        const [x, z] = place((i + random()) * size, (j + random()) * size);
        if (near.some((r) => segment(x, z, r.a, r.b).d < r.width / 2 + 0.17))
          continue;
        const y = g.height(x, z) - 0.005;
        const patch =
          0.5 +
          0.26 * Math.sin(x * 2.1 + Math.cos(z * 1.2)) +
          0.23 * Math.sin(z * 3.2 + x);
        const height = 0.51 + 0.5 * random() + 0.34 * patch;
        const radius = 0.68 + random() * 0.42;
        matrix
          .makeRotationY(random() * Math.PI * 2)
          .scale(scale.set(radius, height, radius))
          .setPosition(x - cx, y, z - cz);
        mesh.setMatrixAt(n, matrix);
        const tone = 0.76 + 0.4 * random();
        mesh.setColorAt(
          n++,
          color.setRGB(
            (1.27 - 0.47 * patch) * tone,
            tone,
            (0.84 + 0.25 * patch) * tone,
          ),
        );
      }
      tile.roots = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 3.8);
    }
    mesh.count = Math.floor(
      tile.roots * (1 - 0.94 * T.MathUtils.smoothstep(distance, 3, 8.8)),
    );
  }
  return (p: T.Vector3, time: number) => {
    wind.value = time;
    const [u, v] = local(p.x, p.z);
    if (
      !material.visible ||
      p.y > 6 ||
      v < 32 ||
      v > 164 ||
      Math.abs(u) > 160
    ) {
      for (const tile of tiles) tile.mesh.visible = false;
      return;
    }
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        fill(Math.floor(u / size) + i, Math.floor(v / size) + j, p);
  };
}
