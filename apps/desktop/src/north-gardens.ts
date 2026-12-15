import * as T from "three";
import { rng } from "../../../packages/geo/grove";
import type { BridgeGardens, NorthCrossing } from "../../../packages/geo/north";
import type { Ground } from "../../../packages/geo";
import { granite } from "./quarry";
import { batch } from "./land";

// A small ground mask darkens the turf directly below the blocks and
// the broad overhangs. Terrain vertices here are metres apart.
export function northShade(
  plan: import("../../../packages/geo/paths").Paths["library"],
) {
  const width = 1280,
    height = 768;
  const data = new Uint8Array(width * height);
  function shade(x: number, z: number, a: number, b: number, k: number) {
    const X = (x - 272) * 4,
      Z = (z - 304) * 4,
      A = a * 4,
      B = b * 4;
    for (
      let i = Math.max(0, Math.floor(X - A));
      i <= Math.min(width - 1, X + A);
      i++
    ) {
      for (
        let j = Math.max(0, Math.floor(Z - B));
        j <= Math.min(height - 1, Z + B);
        j++
      ) {
        const d = ((i + 0.5 - X) / A) ** 2 + ((j + 0.5 - Z) / B) ** 2;
        const n = j * width + i;
        data[n] = Math.max(data[n], k * Math.max(0, 1 - d) ** 1.64);
      }
    }
  }
  if (plan) {
    for (const p of plan.gardens.rocks)
      shade(p.x, p.z, 1.29 * p.w, 1.33 * p.d, 213);
    for (const p of plan.gardens.pots) shade(p.x, p.z, 1.03, 1.03, 183);
    for (const b of plan.northBridges)
      for (let s = -b.half; s <= b.half; s += 0.47)
        for (let l = -b.side; l <= b.side; l += 0.42) {
          const [x, z] = b.at(s, l);
          shade(x, z, 1.14, 1.14, 239);
        }
  }
  const mask = new T.DataTexture(data, width, height, T.RedFormat);
  mask.minFilter = mask.magFilter = T.LinearFilter;
  mask.needsUpdate = true;
  return mask;
}

// Fine blades, broken seed heads and small leaves cross in three planes;
// the lower growth hides the joints where rocks meet soil.
function herbSprays(parent: T.Group) {
  const c = document.createElement("canvas");
  c.width = 384;
  c.height = 256;
  const brush = c.getContext("2d")!,
    r = rng(7721);
  for (let j = 0; j < 181; j++) {
    const x = 143 + r() * 95,
      y = 242 + r() * 21;
    const d = (r() - 0.5) * 2,
      X = 191 + 166 * d,
      Y = 50 + 121 * d * d + (r() - 0.5) * 90;
    brush.beginPath();
    brush.moveTo(x, y);
    brush.quadraticCurveTo(x + d * 71, Y + 12, X, Y);
    const v = 128 + Math.floor(127 * r());
    brush.strokeStyle = brush.fillStyle = "rgb(" + v + "," + v + "," + v + ")";
    brush.lineWidth = 1.16 + 2.33 * r();
    brush.stroke();
    for (let i = 1; i < 8; i++) {
      const f = i * 0.116;
      brush.beginPath();
      brush.ellipse(
        x * (1 - f) ** 2 + 2 * (x + d * 71) * f * (1 - f) + X * f * f,
        y * (1 - f) ** 2 + 2 * (Y + 12) * f * (1 - f) + Y * f * f,
        1 + r() * 2,
        4 + r() * 9,
        d + r() - 0.5,
        0,
        Math.PI * 2,
      );
      brush.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  const cards = batch(
    parent,
    new T.PlaneGeometry(1, 1).translate(0, 0.5, 0),
    1290,
    new T.MeshLambertMaterial({ map, side: T.DoubleSide, alphaTest: 0.43 }),
  );
  function tuft(x: number, y: number, z: number, h: number, color: number) {
    for (let j = 0; j < 3; j++)
      cards.put(
        x,
        y - 0.11,
        z,
        h * 1.71,
        h,
        1,
        color,
        r() + j,
        0,
        r() * 0.41 - 0.2,
      );
  }
  return { tuft, mesh: cards.mesh };
}

// Rough, bedding-plane blocks like the rockwork in 13:32. Interrupted
// courses are built from individual chipped shoulders and broken tops.
function boulders(parent: T.Group, garden: BridgeGardens) {
  const coords: number[] = [],
    shade: number[] = [],
    uv: number[] = [];
  const stone = new T.Color();
  for (const { x, z, y, w, h, d, seed, angle } of garden.rocks) {
    const r = rng(seed * 2437);
    const tone = [
      0x926e5d, 0xac8875, 0x9e7368, 0x856a62, 0xaa8879, 0xc49f88, 0x825f55,
    ][Math.floor(r() * 7)];
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const polygon = [
      [-0.49, -0.24],
      [-0.27, -0.5],
      [0.35, -0.49],
      [0.5, -0.22],
      [0.48, 0.32],
      [0.19, 0.5],
      [-0.34, 0.47],
      [-0.5, 0.23],
    ];
    const slope = (r() - 0.5) * 0.52;
    const rings = [
      [-0.57, 0.87],
      [-0.36, 1],
      [0.29, 1],
      [0.48, 0.84],
    ].map(([level, size]) =>
      polygon.map(([a, b]) => {
        const X = w * (a * size + (r() - 0.5) * 0.12),
          Z = d * (b * size + (r() - 0.5) * 0.13);
        return [
          x + co * X + si * Z,
          y + h * (level + slope * a + (r() - 0.5) * 0.19),
          z + co * Z - si * X,
        ];
      }),
    );
    function tri(a: number[], b: number[], c: number[], k: number) {
      stone.setHex(tone).multiplyScalar(k * (0.82 + r() * 0.31));
      for (const p of [a, b, c]) {
        coords.push(...p);
        shade.push(stone.r, stone.g, stone.b);
        uv.push(p[0] + p[2] * 0.49, p[1] * 1.56 + p[2] * 0.27);
      }
    }
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      for (let k = 0; k < 3; k++) {
        const a = rings[k],
          b = rings[k + 1];
        tri(a[i], b[i], b[j], 0.35 + k * 0.33);
        tri(a[i], b[j], a[j], 0.31 + k * 0.29);
      }
      tri(rings[3][j], rings[3][i], [x, y + h * 0.53, z], 1.26);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, data, n] of [
    ["position", coords, 3],
    ["color", shade, 3],
    ["uv", uv, 2],
  ] as const)
    geo.setAttribute(key, new T.Float32BufferAttribute(data, n));
  geo.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  const tex = granite();
  mat.onBeforeCompile = (s) => {
    s.uniforms.quarry = { value: tex };
    s.vertexShader =
      "varying vec3 rock;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        `
     #include <begin_vertex>
     rock=vec3(uv,position.y);`,
      );
    s.fragmentShader =
      "varying vec3 rock;uniform sampler2D quarry;\n" +
      s.fragmentShader.replace(
        "#include <color_fragment>",
        `
     #include <color_fragment>
     vec3 q=texture2D(quarry,rock.xy*vec2(.39,.78)).rgb-.5;
     vec3 grain=texture2D(quarry,rock.xy*vec2(1.1,1.76)).rgb-.5;
     float layer=sin(109.*rock.z+4.*q.b+grain.g);
     float wet=1.-smoothstep(.025,.43,rock.z+.11*q.b);
     diffuseColor.rgb*=clamp(.96+.61*q.g+.43*q.b+.69*grain.r+.31*grain.g+
       .074*layer*(1.-smoothstep(.006,.028,fwidth(rock.z))),.29,1.66)*(1.-.71*wet);
     diffuseColor.rgb+=.084*smoothstep(.35,.69,q.g+.6*grain.g)*(1.-wet);`,
      );
  };
  const rocks = new T.Mesh(geo, mat);
  rocks.name = "北溪 · 叠石驳岸";
  rocks.receiveShadow = true;
  parent.add(rocks);
}

export function northGardens(
  parent: T.Group,
  g: Ground,
  garden: BridgeGardens,
  bridges: NorthCrossing[],
) {
  boulders(parent, garden);
  const boxes = batch(parent, new T.BoxGeometry(), 920);
  const leaves = batch(parent, new T.IcosahedronGeometry(1, 0), 6450);
  const stems = batch(
    parent,
    new T.CylinderGeometry(0.21, 0.49, 1, 4, 1, true),
    8300,
  );
  const r = rng(131234);
  const herbs = herbSprays(parent);
  // Timber containers, bright blooms, metal corners, as seen at 12:22.
  for (const [i, p] of garden.pots.entries()) {
    const { x, y, z, angle } = p;
    const co = Math.cos(angle),
      si = Math.sin(angle);
    const box = (
      a: number,
      b: number,
      l: number,
      w: number,
      h: number,
      d: number,
      hex: number,
    ) =>
      boxes.put(
        x + a * co + l * si,
        y + b,
        z - a * si + l * co,
        w,
        h,
        d,
        hex,
        angle,
      );
    box(0, 0.25, 0, 0.91, 0.73, 0.91, 0x693f34);
    box(0, 0.62, 0, 0.83, 0.025, 0.83, 0x443027);
    for (const side of [-1, 1]) {
      box(side * 0.454, 0.63, 0, 0.088, 0.09, 1, 0xaf7360);
      box(0, 0.63, side * 0.454, 0.836, 0.09, 0.088, 0xb67861);
      for (let n = -3; n <= 3; n++) {
        const c = n % 2 ? 0x96523f : 0x874939;
        box(side * 0.455, 0.297, n * 0.125, 0.031, 0.578, 0.118, c);
        box(n * 0.125, 0.297, side * 0.455, 0.118, 0.578, 0.031, c);
      }
    }
    for (let n = 0; n < 64; n++) {
      const X = x + 0.717 * (r() - 0.5),
        Z = z + 0.717 * (r() - 0.5);
      leaves.put(
        X,
        y + 0.657,
        Z,
        0.114,
        0.095,
        0.112,
        n % 2 ? 0x50652c : 0x47552f,
        r() * 6,
      );
      leaves.put(
        X,
        y + 0.739 + 0.086 * r(),
        Z,
        0.053,
        0.047,
        0.055,
        [0xe6b931, 0xb44b55, 0xf1eac8, 0xae86bd][i % 4],
        r() * 6,
      );
    }
  }
  // Sparse tufts and sprays in joints on top of the exposed ledges.
  for (const p of garden.rocks) {
    if (p.y < 0.41 || r() > 0.58) continue;
    const x = p.x + (r() - 0.5) * p.w * 0.65,
      z = p.z + (r() - 0.5) * p.d * 0.65;
    const y = Math.max(g.height(x, z), p.y + p.h * 0.33);
    const height = 0.24 + r() * 0.36;
    const color = [0x968842, 0xa09564, 0x8f694b, 0xb8a575, 0x536636][
      Math.floor(r() * 5)
    ];
    const flowers = r() < 0.33;
    herbs.tuft(x, y, z, height * 1.48, flowers ? 0xb8927d : 0xb5ac67);
    for (let j = 0; j < 47; j++) {
      const angle = 6.28 * r(),
        spread = r() * 0.42;
      const X = x + Math.sin(angle) * spread,
        Z = z + Math.cos(angle) * spread;
      const rise = height * (0.91 + 0.72 * r()) * (1.15 - spread);
      const tilt = spread * 2.5;
      stems.put(
        X,
        y + rise * 0.43,
        Z,
        0.006 + r() * 0.012,
        rise / Math.cos(tilt),
        0.01,
        j % 3 ? color : 0xb7a372,
        angle,
        tilt,
      );
      if (j % 3 === 0)
        leaves.put(
          X,
          y + 0.05,
          Z,
          0.036,
          0.07,
          0.033,
          j % 2 ? 0x667337 : 0x807549,
          angle,
        );
      if (j % 5 === 0 && flowers) {
        const d = Math.tan(tilt) * rise * 0.46;
        leaves.put(
          X + Math.sin(angle) * d,
          y + rise * 0.89,
          Z + Math.cos(angle) * d,
          0.023,
          0.026,
          0.02,
          j % 3 ? 0xcf6785 : 0x973549,
          angle,
        );
      }
    }
  }
  // Beds of dormant perennials skirt the stone rather than standing in
  // the channel. Woody stems, seed heads and pale blades survive winter.
  for (const bridge of bridges) {
    const { at, wide, half, side } = bridge;
    for (const sign of [-1, 1])
      for (const end of [-1, 1]) {
        for (let m = 0; m < 5; m++) {
          const [x, z] = at(
            end * (half - 0.83 + r() * 2.06),
            sign * (side + 1.14 + m * 0.66),
          );
          const y = g.height(x, z);
          if (y < 0.37 || bridges.some((b) => b.floor(x, z) !== undefined))
            continue;
          const h = (wide ? 0.66 : 0.42) * (0.35 + r());
          const hue = [0xb0aa73, 0x91804d, 0x93816e, 0x676333, 0x86703f][m];
          herbs.tuft(
            x,
            y,
            z,
            Math.max(0.42, h * 1.29),
            m % 2 ? 0x91a16b : 0xbeb07b,
          );
          for (let i = 0; i < 22; i++) {
            const a = r() * Math.PI * 2,
              u = r() * 0.44;
            const X = x + Math.sin(a) * u,
              Z = z + Math.cos(a) * u;
            const top = h * (0.72 + r() * 0.58),
              v = g.height(X, Z);
            stems.put(
              X,
              v + 0.38 * top,
              Z,
              0.025 + r() * 0.038,
              top,
              0.035,
              hue,
              a,
              r() * 0.72,
            );
            if (i % 2 === 0)
              leaves.put(
                X,
                v + 0.13,
                Z,
                0.084,
                0.11 + 0.07 * r(),
                0.061,
                i % 4 ? 0x566135 : 0x817139,
                a,
              );
            if (i % 7 === 0 && wide)
              leaves.put(
                X,
                v + 0.83 * top,
                Z,
                0.047,
                0.035,
                0.056,
                m % 2 ? 0xb55067 : 0xa7a567,
                a,
              );
          }
        }
      }
  }
  for (const { mesh } of [boxes, leaves, stems, herbs]) {
    if (mesh.count > mesh.instanceMatrix.count)
      throw Error("北溪花池容量不足 " + mesh.count);
    mesh.computeBoundingSphere();
  }
}
