import * as T from "three";
import {
  local,
  place,
  terraceTop,
  copingTop,
  shoreline,
  profile,
  slopes,
} from "../../../packages/geo/library";
import type { Paths } from "../../../packages/geo/paths";
import type { Courses } from "../../../packages/geo/crescent";
import { rng } from "../../../packages/geo/grove";
import stone from "./pool-stone.glsl?raw";

// Three periodic noise scales packed into one mipmapped tile. Filtered
// texture samples keep the speckles still as the camera rises.
function granite() {
  const size = 512,
    pixels = new Uint8Array(size * size * 4),
    r = rng(3137);
  for (const [channel, n] of [512, 42, 11].entries()) {
    const field = Float32Array.from({ length: n * n }, () => r());
    const sample = (x: number, y: number) => field[(y % n) * n + (x % n)];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size,
          v = (y * n) / size;
        const a = Math.floor(u),
          b = Math.floor(v);
        const m = T.MathUtils.smoothstep(u - a, 0, 1),
          t = T.MathUtils.smoothstep(v - b, 0, 1);
        const val = T.MathUtils.lerp(
          T.MathUtils.lerp(sample(a, b), sample(a + 1, b), m),
          T.MathUtils.lerp(sample(a, b + 1), sample(a + 1, b + 1), m),
          t,
        );
        pixels[(y * size + x) * 4 + channel] = Math.round(val * 255);
      }
  }
  const tex = new T.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
function material() {
  const mat = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    vertexColors: true,
  });
  const quarry = granite();
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.quarry = { value: quarry };
    const { cap, stripe, drain, run } = shoreline;
    shader.uniforms.sectionDimensions = {
      value: new T.Vector4(cap, stripe, drain, run),
    };
    shader.vertexShader =
      `attribute vec4 station;
     varying vec4 course;
     varying vec3 pointOnRim;
     ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
       #include <begin_vertex>
       course=station;
       pointOnRim=vec3(mat2(.99814,.06099,-.06099,.99814)*(position.xz-vec2(392.1,607.95)),position.y).xzy;`,
      );
    shader.fragmentShader =
      stone +
      "\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      diffuseColor.rgb *= stoneTint();`,
      );
  };
  return mat;
}

type Row = number[][];
// Insert two exact cross sections where a low bridge joins a straight
// return. Only the raised cap stops here. The walk continues at grade.
function landings(plan: NonNullable<Paths["library"]>) {
  const { walk, mouths } = plan;
  const cuts = mouths
    .flatMap(({ u, half }) => [u - half, u + half])
    .sort((a, b) => b - a);
  function expand(row: Row, stations?: number[]) {
    const result = [row[0]];
    for (let i = 1; i < row.length; i++) {
      const p = row[i - 1],
        q = row[i];
      const a = local(p[0], p[1])[0],
        b = local(q[0], q[1])[0];
      for (const cut of cuts) {
        if (cut >= a || cut <= b) continue;
        const r = (a - cut) / (a - b);
        result.push(p.map((v, j) => v + r * (q[j] - v)));
        stations?.push(
          T.MathUtils.lerp(walk.stations[i - 1], walk.stations[i], r),
        );
      }
      result.push(q);
      stations?.push(walk.stations[i]);
    }
    return result;
  }
  const stations = [0],
    line = expand(walk.line, stations);
  const gaps = line.map(([x, z], i) => {
    if (!i) return false;
    const u = (local(x, z)[0] + local(line[i - 1][0], line[i - 1][1])[0]) / 2;
    return mouths.some((m) => Math.abs(m.u - u) < m.half);
  });
  return { line, stations, row: (d: number) => expand(walk.row(d)), gaps };
}
export function crescent(parent: T.Group, plan: NonNullable<Paths["library"]>) {
  const coords: number[] = [],
    tint: number[] = [],
    params: number[] = [],
    indices: number[] = [];
  const color = new T.Color();
  // Cross section in metres. Every course follows the very same angular
  // subdivisions as the navigable water polygon, also at the straight ends.
  function band(
    section: Pick<Courses, "row" | "stations">,
    d0: number,
    y0: number,
    d1: number,
    y1: number,
    kind: number,
    hex: number,
    from: Row = section.row(d0),
    to: Row = section.row(d1),
  ) {
    const first = coords.length / 3;
    color.setHex(hex);
    for (let i = 0; i < from.length; i++) {
      for (let side = 0; side < 2; side++) {
        const [x, z] = (side ? to : from)[i];
        coords.push(x, side ? y1 : y0, z);
        tint.push(color.r, color.g, color.b);
        params.push(section.stations[i], side ? d1 : d0, kind, side);
      }
      if (i === 0 || (kind === 3 && walk.gaps[i])) continue;
      const a = first + (i - 1) * 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const steps = plan.stone,
    walk = landings(plan);
  const { count, run, cap, rise, drain, width } = shoreline;
  for (let j = 0; j < count; j++) {
    const a = run * j,
      b = run * (j + 1),
      h = (terraceTop * (j + 1)) / count;
    const inset = j === 0 ? 0 : 0.025;
    const heel = j === count - 1 ? b : b + 0.025;
    band(
      steps,
      a + inset,
      j === 0 ? -0.15 : (terraceTop * j) / count,
      a + inset,
      h - 0.061,
      2,
      0x928c84,
    );
    if (inset) band(steps, a + inset, h - 0.061, a, h - 0.061, 7, 0x575350);
    band(steps, a, h - 0.061, a, h - 0.009, 2, 0xb6b3ad);
    band(steps, a, h - 0.009, a + 0.011, h, 7, 0xeae6dc);
    band(steps, a + 0.011, h, heel, h, 1, 0xc9c6bf);
  }
  const rim = steps.row(count * run);
  const back = rim.map(([x, z]) => place(local(x, z)[0], -4.1));
  band(steps, 0, terraceTop, 1, terraceTop, 0, 0xd1cbc1, rim, back);
  // 03:18 and 03:36 show two dark reveals below the projecting coping,
  // pale radial blocks, a staggered walk and a perforated strip by the turf.
  const high = copingTop + rise;
  band(walk, 0, -0.12, 0, 0.223, 6, 0x67635b);
  band(walk, 0, 0.223, 0, 0.274, 6, 0x393736);
  band(walk, 0, 0.274, 0, high - 0.16, 6, 0xa39e95);
  band(walk, 0, high - 0.16, 0, copingTop, 6, 0x393735);
  band(walk, 0, copingTop, 0, high - 0.013, 3, 0xaeaaa1);
  band(walk, 0, high - 0.013, 0.012, high, 3, 0xe4e0d9);
  band(walk, 0.012, high, cap - 0.009, high, 3, 0xcdccca);
  band(walk, cap - 0.009, high, cap, high - 0.009, 3, 0xe2dfd8);
  band(walk, cap, high - 0.009, cap, copingTop, 3, 0xaba9a4);
  const outer = walk.row(cap);
  for (let i = 1; i < walk.line.length; i++) {
    if (!walk.gaps[i]) continue;
    for (const j of [i - 1, i]) {
      const face = { stations: [0, cap], row: () => [] };
      const end = [walk.line[j], outer[j]];
      band(face, 0, copingTop, cap, high, 6, 0xb5b0aa, end, end);
    }
    const gap = [walk.line[i - 1], walk.line[i]];
    const ends = [outer[i - 1], outer[i]];
    band(
      { stations: walk.stations.slice(i - 1, i + 1), row: () => [] },
      0,
      copingTop,
      cap,
      copingTop,
      4,
      0xc9c5bd,
      gap,
      ends,
    );
  }
  band(walk, cap, copingTop, drain, copingTop, 4, 0xd1ceca);
  band(walk, drain, copingTop, width, copingTop, 5, 0xd5d2ca);
  band(walk, width, copingTop, width, -0.08, 6, 0xb0aea3);
  // The flights through the grass are deliberately separate strips.
  // Supplying a row explicitly also closes the sides of the terraced banks.
  for (const sign of [-1, 1])
    for (const [index, [a, b]] of slopes.entries()) {
      if (index) {
        const prev = slopes[index - 1][1];
        const path = {
          stations: [prev, a],
          row: (v: number) => [place(sign * prev, -v), place(sign * a, -v)],
        };
        // The last tread is at profile[1]. Continue to the upper garden.
        for (let i = 2; i < profile.length; i++) {
          const [v, y] = profile[i - 1],
            [w, h] = profile[i];
          band(path, v, y, w, h, 0, 0xb7b3aa);
        }
        const [end, top] = profile.at(-1)!;
        band(path, end, 0, end, top, 6, 0x8a8779);
      }
      const row = (v: number) => [place(sign * a, -v), place(sign * b, -v)];
      const bank = { stations: [a, b], row };
      for (let i = 1; i < profile.length; i++) {
        const [v, y] = profile[i - 1],
          [w, h] = profile[i];
        band(bank, v, y, w, h, 8, 0x71813f);
        for (const u of [a, b]) {
          const edge = [place(sign * u, -v), place(sign * u, -w)];
          const first = coords.length / 3;
          for (const [j, [x, z]] of edge.entries()) {
            for (const top of [false, true]) {
              coords.push(x, top ? (j ? h : y) : 0, z);
              params.push(j ? w : v, u, 0, top ? 1 : 0);
              tint.push(0.29, 0.28, 0.24);
            }
          }
          indices.push(
            first,
            first + 2,
            first + 1,
            first + 1,
            first + 2,
            first + 3,
          );
        }
      }
      const [end, backY] = profile.at(-1)!;
      band(bank, end, 0, end, backY, 6, 0x8a8779);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  g.setAttribute("station", new T.Float32BufferAttribute(params, 4));
  g.setIndex(indices);
  g.computeVertexNormals();
  const surface = new T.Mesh(g, material());
  surface.name = "月牙湾 · 弧形石阶与南岸铺装";
  surface.receiveShadow = true;
  parent.add(surface);
}
