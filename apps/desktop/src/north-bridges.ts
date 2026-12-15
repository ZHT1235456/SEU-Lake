import * as T from "three";
import type { Point } from "../../../packages/geo";
import type { NorthCrossing } from "../../../packages/geo/north";
import { granite } from "./quarry";
import stone from "./bridge-stone.glsl?raw";

// Local coordinates are metres along, across and above the water. All
// seven crossings share one draw, including reveals, end walls and aprons.
export function northBridges(group: T.Group, bridges: NorthCrossing[]) {
  const positions: number[] = [],
    colors: number[] = [],
    courses: number[] = [],
    widths: number[] = [];
  const tint = new T.Color();
  for (const bridge of bridges) {
    const { at, h, half, side, wide, face, depth, rim, sill } = bridge;
    const pavement = wide ? 0xd2d2d0 : 0x9d6366;
    function poly(color: number, kind: number, ...vertices: Point[]) {
      tint.setHex(color);
      for (const j of vertices.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) {
        const [s, l, y] = vertices[j];
        const [x, z] = at(s, l);
        positions.push(x, y, z);
        colors.push(tint.r, tint.g, tint.b);
        courses.push(s, l, y, kind);
        widths.push(side);
      }
    }
    function box(
      s0: number,
      s1: number,
      l0: number,
      l1: number,
      bottom: number,
      top: number,
      hex: number,
      kind: number,
      cap = hex,
    ) {
      const ab = [
        [s0, l0],
        [s1, l0],
        [s1, l1],
        [s0, l1],
      ];
      poly(cap, kind, ...ab.map((p) => [...p, top]));
      poly(0x393941, 4, ...ab.map((p) => [...p, bottom]));
      for (let i = 0; i < 4; i++) {
        const a = ab[i],
          b = ab[(i + 1) % 4];
        poly(
          hex,
          kind,
          [...a, bottom],
          [...b, bottom],
          [...b, top],
          [...a, top],
        );
      }
    }
    // A narrow overhang keeps the underside in shade. The coping is low,
    // there is no handrail in the north views.
    const edge = side - 0.21;
    const bottom = h - depth + 0.024;
    for (const [a, b, w] of [
      [-half, -face, side],
      [-face, face, edge],
      [face, half, side],
    ]) {
      poly(
        pavement,
        wide ? 0 : 1,
        [a, -w, h],
        [b, -w, h],
        [b, w, h],
        [a, w, h],
      );
    }
    const soffit = side - 0.085;
    poly(
      0x393b40,
      4,
      [-half, -soffit, bottom],
      [half, -soffit, bottom],
      [half, soffit, bottom],
      [-half, soffit, bottom],
    );
    for (const sign of [-1, 1]) {
      const outside = sign * side,
        inside = sign * edge;
      for (const [a, b] of [
        [-half, -face],
        [face, half],
      ])
        poly(
          0x92877c,
          5,
          [a, outside, bottom],
          [b, outside, bottom],
          [b, outside, h],
          [a, outside, h],
        );
      const wall = sign * (face - 0.38);
      box(wall, sign * half, -soffit, soffit, -0.27, bottom, 0x66625a, 5);
      box(
        wall - sign * 0.056,
        wall + sign * 0.18,
        -soffit - 0.02,
        soffit + 0.02,
        bottom - 0.18,
        bottom + 0.016,
        0x383739,
        4,
      );
      box(
        -face,
        face,
        inside,
        outside,
        bottom - 0.041,
        h + rim - 0.037,
        wide ? 0x637486 : 0x505b6d,
        2,
      );
      box(
        -face - 0.009,
        face + 0.009,
        inside - 0.008 * sign,
        outside + 0.012 * sign,
        h + rim - 0.037,
        h + rim,
        0x86929b,
        3,
        0xa9b0b3,
      );
      if (!wide) {
        for (const s of [-face * 0.6, face * 0.6]) {
          box(
            s - 0.088,
            s + 0.088,
            outside,
            outside + 0.01 * sign,
            h - 0.29,
            h - 0.185,
            0x242837,
            4,
          );
        }
      }
    }
    for (const apron of bridge.aprons) {
      for (const tri of apron) {
        poly(pavement, wide ? 0 : 1, ...tri);
        for (let j = 0; j < 3; j++) {
          const a = tri[j],
            b = tri[(j + 1) % 3];
          const boundary = (p: Point) => bridge.apronWidth(p[0]);
          if (
            Math.abs(Math.abs(a[1]) - boundary(a)) > 1e-5 ||
            Math.abs(Math.abs(b[1]) - boundary(b)) > 1e-5 ||
            a[1] * b[1] < 0
          )
            continue;
          poly(
            0x77736b,
            5,
            a,
            b,
            [b[0], b[1], b[2] - 0.72],
            [a[0], a[1], a[2] - 0.72],
          );
        }
      }
    }
    if (sill) {
      // 12:12 looking upstream. Three offset panels and two reveals are
      // visible on the lake side of the western crossing.
      const { l, run, pitch, thickness } = sill;
      for (const j of [-1, 0, 1]) {
        const a = j * pitch - run / 2;
        const top = 0.61 + 0.031 * j;
        box(
          a,
          a + run,
          l - thickness / 2,
          l + thickness / 2,
          -0.16,
          top,
          0x989ba2,
          6,
        );
        box(
          a + 0.043,
          a + run - 0.043,
          l - 0.13,
          l + 0.13,
          top,
          top + 0.035,
          0x999794,
          5,
        );
        if (j < 1)
          box(
            a + run,
            a + pitch,
            l + 0.018,
            l + 0.31,
            -0.13,
            0.27,
            0x575658,
            5,
          );
      }
    }
  }
  const geometry = new T.BufferGeometry();
  for (const [name, data, n] of [
    ["position", positions, 3],
    ["color", colors, 3],
    ["station", courses, 4],
    ["breadth", widths, 1],
  ] as const)
    geometry.setAttribute(name, new T.Float32BufferAttribute(data, n));
  geometry.computeVertexNormals();
  const mat = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  const texture = granite();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.quarry = { value: texture };
    shader.vertexShader =
      `attribute vec4 station;attribute float breadth;varying vec4 course;varying float halfWidth;
` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
    #include <begin_vertex>
    course=station;halfWidth=breadth;`,
      );
    shader.fragmentShader =
      stone +
      "\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
    #include <color_fragment>
    diffuseColor.rgb *= bridgeColor();`,
      );
  };
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = "北溪 · 石桥与园路桥";
  mesh.receiveShadow = true;
  group.add(mesh);
}
