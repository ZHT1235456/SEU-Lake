import * as T from "three";
import { type Ground, segment } from "../../../packages/geo";
import {
  place,
  bearing,
  offsets,
  lateral,
} from "../../../packages/geo/library";
import type { Paths } from "../../../packages/geo/paths";
import { batch } from "./land";
import { crown } from "./lakeside";
import type { Stone } from "./masonry";

// 06:47–25:57 and the short return clip. The inner trail, whitewashed
// trunks and planted rafts are estimates constrained by water and crossings.
export function riparian(parent: T.Group, g: Ground, paths: Paths, k: Stone) {
  const { box, r, round, pole, beam, quad } = k;
  const canopy = crown();
  const leaves = new T.MeshLambertMaterial({
    vertexColors: true,
    map: canopy.map,
    alphaTest: 0.34,
    side: T.DoubleSide,
  });
  const treeTop = batch(parent, canopy.leaves, 1110, leaves);
  const trunk = batch(parent, canopy.wood, 1110);
  const shrub = batch(parent, canopy.leaves, 3100, leaves);
  // Vertically sparse leaflets leave the water and sky visible through
  // a willow curtain at walking height.
  const frond = document.createElement("canvas");
  frond.width = 128;
  frond.height = 384;
  const ink = frond.getContext("2d")!;
  for (let n = 0; n < 16; n++) {
    const origin = 6 + r() * 116,
      wave = r() * 14 - 7,
      drop = 240 + 140 * r(),
      phase = r() * 5;
    const stem = (y: number) => origin + wave * Math.sin(phase + y * 0.017);
    ink.beginPath();
    ink.moveTo(stem(0), 0);
    for (let y = 0; y < drop; y += 9) ink.lineTo(stem(y), y);
    ink.strokeStyle = "#705e46";
    ink.lineWidth = 1;
    ink.stroke();
    for (let y = 0; y < drop; y += 3 + r() * 6) {
      const c = Math.round(129 + r() * 112);
      ink.fillStyle = "rgb(" + c + "," + c + "," + c + ")";
      ink.beginPath();
      ink.ellipse(
        stem(y),
        y,
        1.38 + r() * 1.2,
        5 + r() * 5,
        r() - 0.5,
        0,
        Math.PI * 2,
      );
      ink.fill();
    }
  }
  const foliage = new T.CanvasTexture(frond);
  foliage.colorSpace = T.SRGBColorSpace;
  const willow = new T.MeshLambertMaterial({
    map: foliage,
    side: T.DoubleSide,
    alphaTest: 0.32,
  });
  const hanging = batch(parent, new T.PlaneGeometry(1, 1), 4500, willow);
  const shade = document.createElement("canvas");
  shade.width = shade.height = 128;
  const brush = shade.getContext("2d")!;
  const halo = brush.createRadialGradient(64, 64, 2, 64, 64, 64);
  halo.addColorStop(0, "rgba(21,21,11,0.63)");
  halo.addColorStop(0.42, "rgba(38,32,16,0.27)");
  halo.addColorStop(1, "rgba(38,32,16,0)");
  brush.fillStyle = halo;
  brush.fillRect(0, 0, 128, 128);
  const shadows = batch(
    parent,
    new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    1400,
    new T.MeshLambertMaterial({
      map: new T.CanvasTexture(shade),
      transparent: true,
      depthWrite: false,
    }),
  );
  const tones = [0x667443, 0x616837, 0x80813c, 0x5b6031, 0x495733, 0x474f25];
  function tree(x: number, z: number, h: number, droop = false, base?: number) {
    const y = base ?? (x > 598 ? -0.15 : g.height(x, z));
    if (y < 0.15 && x < 597) return;
    const w = h * (droop ? 0.92 : 0.77 + r() * 0.26);
    const theta = 6 * r();
    const color = droop ? 0x909044 : tones[Math.floor(r() * tones.length)];
    trunk.put(x, y - 0.1, z, w, h, w, 0x4c3f37, theta);
    pole(x, y + 0.6, z, w * 0.043, 1.46, w * 0.043, 0xe0ded6);
    treeTop.put(
      x,
      y + h * 0.625,
      z,
      w,
      h * (droop ? 0.64 : 0.88),
      w,
      color,
      theta,
    );
    shadows.put(x, y + 0.036, z, w * 1.26, 1, w * 1.26, 0xffffff);
    if (droop)
      for (let j = 0; j < 54; j++) {
        const q = 2.4 * j + lateralJitter(),
          d = w * (0.18 + 0.24 * r()),
          l = h * (0.34 + 0.41 * r());
        hanging.put(
          x + d * Math.sin(q),
          y + 0.69 * h - 0.52 * l,
          z + d * Math.cos(q),
          0.48 + 0.89 * r(),
          l,
          1,
          0xa7a548,
          theta + j * 0.78,
          0.13 * Math.sin(q),
          0.18 * (r() - 0.5),
        );
      }
  }
  function lateralJitter() {
    return (r() - 0.5) * 0.25;
  }
  const chain = g.map.library!.channel;
  const dir = offsets(chain);
  const at = (i: number, side: number, d: number) =>
    lateral(chain, dir, i, (d + chain[i][2]) * side);
  function crosses(x: number, z: number, margin: number) {
    return paths.library!.spans.some((b) =>
      b.points
        .slice(1)
        .some(
          (p, i) => segment(x, z, b.points[i], p).d < margin + b.width * 0.5,
        ),
    );
  }
  function bush(x: number, z: number, size: number) {
    const y = g.height(x, z);
    if (y < 0.1) return;
    shrub.put(
      x,
      y + 0.39 * size,
      z,
      size * 1.6,
      size,
      size * 1.37,
      tones[Math.floor(r() * 6)],
      r() * 6,
    );
  }
  const paved = paths.strips.filter(
    (p) => p.a[0] > 120 && p.a[1] > 293 && p.a[1] < 594,
  );
  function pathNear(x: number, z: number) {
    return paved.some(
      (p) =>
        Math.abs(x - p.a[0]) < 12 &&
        Math.abs(z - p.a[1]) < 12 &&
        segment(x, z, p.a, p.b).d < p.width * 0.5 + 0.25,
    );
  }
  for (let i = 2; i < chain.length; i++) {
    for (const side of [-1, 1]) {
      const [x, z] = at(i, side, 3.2 + 3.9 * r());
      if (
        !crosses(x, z, 2.3) &&
        !pathNear(x, z) &&
        x < 596 &&
        !g.building(x, z, 1.8)
      ) {
        if (i % 2 === 0) tree(x, z, 6.4 + 5.4 * r(), i % 6 === 0);
        if (i % 3 === 1)
          for (let j = 0; j < 9; j++)
            bush(x + 3 * r() - 1.5, z + 2 * r() - 1, 1.1 + r());
      }
      const [u, v] = at(i, side, 1.24);
      if (crosses(u, v, 0.4)) continue;
      if (i % 6 === 3)
        for (let j = 0; j < 7; j++) {
          const [X, Z] = at(i, side, 0.29 + r());
          bush(X + r() - 0.5, Z + r() - 0.5, 0.65 + r() * 0.6);
        }
      if (i % 4 === 0) {
        const [A, B] = at(i, side, 6.4);
        const y = g.height(A, B);
        pole(A, y + 0.38, B, 0.102, 0.79, 0.102, 0x4d5556);
        pole(A, y + 0.76, B, 0.12, 0.17, 0.12, 0xe9e5d2);
        pole(A, y + 0.89, B, 0.142, 0.07, 0.142, 0x525859);
      }
    }
  }
  // Local footpath through the inside grove follows the uphill contour.
  function path(points: number[][], w: number, tint: number) {
    const edge = offsets(points);
    let prev: number[][] | undefined;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        count = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.86);
      for (let j = 0; j <= count; j++) {
        const row = [];
        for (let q = 0; q < 4; q++) {
          const t = j / count,
            d = (q / 3 - 0.5) * w;
          const u = lateral(points, edge, i - 1, d),
            v = lateral(points, edge, i, d);
          const x = u[0] + t * (v[0] - u[0]),
            z = u[1] + t * (v[1] - u[1]);
          row.push([x, z, g.height(x, z) + 0.051]);
        }
        if (
          prev &&
          j > 0 &&
          row.every((p) => p[2] > 0.15 && !crosses(p[0], p[1], 0.21))
        )
          for (let n = 1; n < 4; n++)
            quad(prev[n - 1], prev[n], row[n], row[n - 1], tint);
        prev = row;
      }
    }
  }
  path(
    [
      [190, 594],
      [166, 570],
      [142, 555],
      [135, 529],
      [140, 513],
      [148, 506],
      [151, 504],
    ],
    2.44,
    0x9d5858,
  );
  path(
    [
      [204, 403],
      [222, 390],
      [241, 386],
      [269, 374],
      [293, 360],
    ],
    2.1,
    0x955c5b,
  );
  path(
    chain.slice(4, 50).map((_, i) => at(i + 4, 1, 8.7)),
    2.31,
    0xa77a73,
  );
  path(
    [
      [525, 418],
      [544, 445],
      [552, 454],
      [561, 471],
      [556, 491],
      [548, 513],
      [553, 543],
      [555, 576],
    ],
    2.3,
    0x9d9893,
  );
  // Recessed benches and square litter bins on the receding side of paths.
  function seat(x: number, y: number, z: number, angle: number) {
    const X = Math.cos(angle),
      Z = -Math.sin(angle);
    for (const s of [-1, 1]) {
      box(
        x + 0.73 * X * s,
        y + 0.24,
        z + 0.73 * Z * s,
        0.084,
        0.47,
        0.48,
        0x344139,
        angle,
      );
      box(
        x + 0.73 * X * s + Z * 0.24,
        y + 0.56,
        z + 0.73 * Z * s - X * 0.24,
        0.065,
        0.77,
        0.072,
        0x364541,
        angle,
      );
    }
    for (let i = 0; i < 4; i++) {
      const d = 0.12 * i - 0.18;
      box(x - Z * d, y + 0.48, z + X * d, 1.88, 0.054, 0.106, 0xb5895f, angle);
      box(
        x + Z * 0.24,
        y + 0.59 + i * 0.113,
        z - X * 0.24,
        1.84,
        0.097,
        0.05,
        0xa6815a,
        angle,
      );
    }
  }
  for (const [u, v] of [
    [-23, -6],
    [19, -6],
    [-74, -11],
    [73, -11],
    [-107, -5],
    [114, -5],
  ]) {
    const [x, z] = place(u, v);
    seat(x, 1.26, z, bearing);
  }
  for (let i = 8; i < chain.length - 7; i += 12) {
    const [x, z] = at(i, 1, 10.53);
    if (crosses(x, z, 2)) continue;
    seat(x, g.height(x, z), z, Math.atan2(dir[i][1], -dir[i][0]) + Math.PI / 2);
    box(x + 2, g.height(x + 2, z) + 0.5, z, 0.58, 1, 0.52, 0x646b69);
    box(
      x + 2,
      g.height(x + 2, z) + 0.83,
      z + 0.27,
      0.44,
      0.17,
      0.025,
      0x26282a,
    );
  }
  // Eroded stone abutments, occasional planted floating beds and a timber bank.
  for (const span of paths.library!.spans)
    if (span.type === "ford") {
      for (const [x, z] of span.points) {
        for (let j = 0; j < 28; j++) {
          const X = x + 8 * r() - 4,
            Z = z + 7 * r() - 3.5;
          if (crosses(X, Z, -0.03) || g.distance(X, Z) > 2.85) continue;
          round(
            X,
            g.height(X, Z) + 0.1,
            Z,
            0.45 + r(),
            0.33 + r() * 0.45,
            0.53 + 0.52 * r(),
            [0x896e60, 0xb29680, 0x887467][j % 3],
            j,
            0.42 * r(),
          );
        }
      }
    }
  for (const index of [8, 26, 43, 56, 67, 76, 84]) {
    const a = chain[index],
      b = chain[index + 1],
      theta = Math.atan2(b[0] - a[0], b[1] - a[1]);
    const p = at(index, 1, -1.2);
    if (crosses(p[0], p[1], 1.6)) continue;
    box(p[0], 0.023, p[1], 1.3, 0.094, 3.9, 0x378887, theta);
    for (let i = 0; i < 57; i++) {
      const u = r() - 0.5,
        v = 3.7 * (r() - 0.5);
      shrub.put(
        p[0] + Math.cos(theta) * u + Math.sin(theta) * v,
        0.18,
        p[1] - Math.sin(theta) * u + Math.cos(theta) * v,
        0.68,
        0.26 + r() * 0.59,
        0.76,
        i % 2 ? 0x9d884e : 0x85904c,
        r() * 5,
      );
    }
  }
  for (let i = 78; i < 82; i++)
    for (let j = 0; j < 21; j++) {
      const a = at(i, 1, -0.08),
        b = at(i + 1, 1, -0.08),
        t = j / 21;
      pole(
        a[0] * (1 - t) + b[0] * t,
        0.14,
        a[1] * (1 - t) + b[1] * t,
        0.23,
        0.61 + r() * 0.18,
        0.23,
        0x594431,
      );
    }
  // The rock ridge and the dormant lotus stand south of the last landing.
  for (const [i, [x, z]] of paths.library!.ridge.entries()) {
    round(
      x,
      0.098,
      z + r() * 1.6 - 0.8,
      1.15 + r() * 1.5,
      0.52 + r(),
      1.25 + r(),
      [0x847164, 0x988577, 0x5f5346][i % 3],
      r() * 5,
      0.52 * r(),
    );
  }
  for (let j = 0; j < 1340; j++) {
    const x = 158 + r() * 56,
      z = 521 + r() * 38;
    if (
      g.distance(x, z) > -0.26 ||
      Math.hypot((x - 182) / 29, (z - 536) / 19) > 1
    )
      continue;
    const h = 0.36 + 0.66 * r();
    pole(x, h * 0.46, z, 0.019, h, 0.019, 0x786046, r() * 5, r() * 0.42);
    round(x, h * 0.8, z, 0.2, 0.055, 0.18, 0x917855, r() * 6, r() * 0.92);
  }
  for (const side of [-1, 1])
    for (let j = 0; j < 83; j++) {
      const u = side * (14 + j * 1.15),
        v = -73 + 2.7 * r();
      const [x, z] = place(u, v);
      for (let k = 0; k < 4; k++)
        bush(x + 3 * r() - 1.5, z + r() * 4 - 2, 1.6 + 2.8 * r());
      if (j % 4 === 1) tree(x, z - 6, 4.95 + 2 * r());
    }
  // Lime-washed tree avenues, inner bank willows and distant screening.
  for (let i = 0; i < 41; i++) {
    const u = (i - 20) * 9.4;
    if (Math.abs(u) < 35) continue;
    const [x, z] = place(u, -22);
    tree(x, z, 6.7 + 4 * r(), false, 1.26);
    if (u > 145) continue;
    const [X, Z] = place(u, -28.4);
    tree(X, Z, 7.1 + 3 * r(), false, 1.26);
    for (let j = 0; j < 6; j++) {
      const [a, b] = place(u + j * 0.86, -22.4);
      shrub.put(a, 1.58, b, 1.75, 0.88, 1.64, 0x56602e, bearing);
    }
  }
  for (let i = 0; i < 46; i++) {
    const t = i / 46;
    const x = 225 + 33 * Math.abs(2 * t - 1) + 8 * r(),
      z = 406 + 165 * t;
    const X = Math.max(x, g.shoreAt(x, z).x + 3 + 8 * r());
    if (g.distance(X, z) > 0.65 && !pathNear(X, z))
      tree(X, z, 7 + 5 * r(), i % 4 === 1);
  }
  for (let j = 0; j < 56; j++) {
    const x = 122 + 54 * r(),
      z = 397 + 191 * r();
    if (g.distance(x, z) > 1.8 && !crosses(x, z, 4.1) && !g.building(x, z))
      tree(x, z, 6.7 + 5 * r(), j % 3 === 1);
  }
  for (let j = 0; j < 145; j++) {
    const x = 596 + 25 * r(),
      z = 285 + j * 2.52;
    tree(x, z, 9.3 + 9.6 * r(), false, 0.82);
    if (j % 2) tree(589 + 5.4 * r(), z, 5.4 + r() * 5);
    if (j % 4 === 0) tree(577 + 11 * r(), z, 6.4 + 6 * r());
  }
  for (let j = 0; j < 100; j++) {
    const x = 122 + 4.3 * j,
      z = 307 + 14 * r();
    if (!g.building(x, z) && !pathNear(x, z)) tree(x, z, 8.7 + r() * 6);
  }
  for (let j = 0; j < 70; j++) tree(142 + j * 7.3, 809 + 10 * r(), 8 + 7 * r());
  // The two banded buildings are distant silhouettes seen across the lawn
  // (02:40). Their placement beyond the survey boundary is approximate.
  for (const side of [-1, 1]) {
    const u = side * 89;
    for (let i = 0; i < 10; i++) {
      const w = 114 - Math.max(0, i - 5) * 6;
      k.blocks(u, 4.12 * i + 2.1, 283, w, 4.06, 54, 0x364958);
      k.blocks(u, 4.12 * i + 3.57, 283, w + 1.4, 1.08, 56, 0xd2d3d0);
    }
    k.blocks(side * 198, 18, 270, 22, 36, 26, 0x637986);
  }
  if (
    treeTop.mesh.count > 1110 ||
    shrub.mesh.count > 3100 ||
    hanging.mesh.count > 4500
  )
    throw Error("林带容量不足");
  return (season: number) => {
    leaves.color.setHex([0xbfb29e, 0xd2efa9, 0xf1ffd4, 0xffb365][season]);
    leaves.alphaTest = [0.565, 0.35, 0.31, 0.45][season];
    willow.color.setHex([0xb3a374, 0xc4e890, 0xdff896, 0xdfbb6c][season]);
  };
}
