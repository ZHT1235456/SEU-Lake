import * as T from "three";
import { type Ground, segment } from "../../../packages/geo";
import {
  place,
  slopes,
  hedges,
  bankLevel,
  terraceTop,
  bearing,
  offsets,
  lateral,
} from "../../../packages/geo/library";
import type { Paths } from "../../../packages/geo/paths";
import { eastWalk, redWalk } from "../../../packages/geo/stream-planting";
import { batch } from "./land";
import { rng } from "../../../packages/geo/grove";
import { broadLeaves } from "./stream-leaves";
import { crown } from "./lakeside";
import type { Stone } from "./masonry";

// 06:47–25:57 and the short return clip. The inner trail, whitewashed
// trunks and planted rafts are estimates constrained by water and crossings.
export function riparian(parent: T.Group, g: Ground, paths: Paths, k: Stone) {
  const { box, round, pole, quad } = k;
  let r = k.r;
  const canopy = crown();
  const leaves = new T.MeshLambertMaterial({
    vertexColors: true,
    map: canopy.map,
    alphaTest: 0.34,
    side: T.DoubleSide,
  });
  const treeTop = batch(parent, canopy.leaves, 1110, leaves);
  const trunk = batch(parent, canopy.wood, 1110);
  const shrub = batch(parent, canopy.leaves, 5400, leaves);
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
  // From the lake inlet to the bend the editor now owns individual trees.
  // Preserve the existing downstream and lotus seed states independently
  // of the number of trees and rocks generated in the north.
  r = rng(4088619224);
  for (let i = 57; i < chain.length; i++) {
    for (const side of [-1, 1]) {
      const [x, z] = at(i, side, 3.2 + 3.9 * r());
      if (
        !crosses(x, z, 2.3) &&
        !pathNear(x, z) &&
        x < 596 &&
        !g.building(x, z, 1.8)
      ) {
        // The eastern rows now share stable ids, seasonal crowns and
        // editable positions with the planting on the northern bank.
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
  // Trimmed hedging beyond the far bank and irregular low growth tucked
  // into the upper courses. Keep the sight line down the stream open.
  const sprays = broadLeaves(true);
  const scrub = batch(
    parent,
    sprays.geometry,
    1800,
    new T.MeshLambertMaterial({
      map: sprays.map,
      vertexColors: true,
      side: T.DoubleSide,
      alphaTest: 0.245,
    }),
  );
  scrub.mesh.castShadow = scrub.mesh.receiveShadow = true;
  const plant = rng(51744);
  for (let i = 1; i < 51; i++) {
    const a = at(i, -1, 6.4),
      b = at(i + 1, -1, 6.4);
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.63);
    for (let j = 0; j < n; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / n,
        z = a[1] + ((b[1] - a[1]) * j) / n;
      if (crosses(x, z, 2) || pathNear(x, z) || g.height(x, z) < 0.4) continue;
      if (i > 34 && i % 6 < 4) continue;
      scrub.put(
        x,
        g.height(x, z) + 0.36,
        z,
        1.64,
        1.03 + plant() * 0.16,
        1.3,
        [0x65743c, 0x718245, 0x637441][Math.floor(3 * plant())],
        2 * plant(),
      );
    }
    for (const side of [-1, 1]) {
      if (plant() < 0.52) continue;
      for (let j = 0; j < 9; j++) {
        const [u, v] = at(i, side, 0.79 + plant() * 2.5);
        const x = u + plant() * 2 - 1,
          z = v + plant() * 2 - 1;
        if (crosses(x, z, 0.68) || g.height(x, z) < 0.25 || pathNear(x, z))
          continue;
        // The stream view at 14:39:45 shows uninterrupted turf between
        // the bridge and the floating beds, with low growth at the ends.
        const open = i >= 21 && i <= 35;
        const scale = 0.43 + plant() * 0.44;
        const angle = plant() * 6;
        if (open) continue;
        scrub.put(
          x,
          g.height(x, z) + scale * 0.32,
          z,
          scale * 1.78,
          scale,
          scale * 1.44,
          [0x787638, 0x7e8248, 0x717c49, 0x4c673d][j % 4],
          angle,
        );
      }
    }
  }
  // The low, close-clipped hedge seen behind the willow. Leave gaps at
  // crossings and by each of the benches and bins along this same path.
  const hedge = rng(78210);
  for (let i = 4; i < 43; i++) {
    const a = at(i, 1, 10.97),
      b = at(i + 1, 1, 10.97);
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.47);
    for (let j = 0; j < n; j++) {
      const t = j / n;
      if (Math.abs(((i + t + 4) % 12) - 6) > 5.19) continue;
      const x = a[0] + (b[0] - a[0]) * t,
        z = a[1] + (b[1] - a[1]) * t;
      if (crosses(x, z, 2.2) || pathNear(x, z) || g.height(x, z) < 0.4)
        continue;
      scrub.put(
        x,
        g.height(x, z) + 0.366,
        z,
        1.38,
        1.21 + hedge() * 0.065,
        1.18,
        [0x4c5b2d, 0x4f632b, 0x455632][Math.floor(hedge() * 3)],
        hedge() * 6.28,
      );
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
  path(redWalk(chain), 2.31, 0xa77a73);
  path(eastWalk, 2.3, 0x9d9893);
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
  // Planted floating beds and timber bank.
  r = rng(1710763922);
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
  // 00:52, 03:36 and 04:08. A light trunk below uneven, spreading
  // crowns. Seeded separately so edits never reshuffle the creek trees.
  const leavesAt = rng(9031);
  const hedgeColors = [0x899440, 0x627439, 0x647532, 0x566528, 0x909453];
  function cluster(
    u: number,
    v: number,
    y: number,
    w: number,
    h: number,
    d: number,
    color: number,
  ) {
    const [x, z] = place(u, v);
    shrub.put(x, y, z, w, h, d, color, bearing + (leavesAt() - 0.5) * 0.7);
  }
  const limbs = batch(
    parent,
    new T.CylinderGeometry(0.26, 0.5, 1, 5, 1, true),
    1000,
  );
  function avenue(u: number, v: number, h: number, y = terraceTop) {
    const [x, z] = place(u, v);
    const yaw = leavesAt() * Math.PI * 2,
      w = h * (0.78 + leavesAt() * 0.28);
    trunk.put(x, y, z, w, h, w, 0x453734, yaw);
    const bark = w * 0.042;
    pole(x, y + 0.71, z, bark, 1.43, bark, 0xf1f0e7);
    // Clumps differ in spread, height and hue. Leave the branch forks visible.
    const color = [0x6f8551, 0x596947, 0x819358, 0x586536, 0x576639][
      Math.floor(leavesAt() * 5)
    ];
    treeTop.put(x, y + 0.744 * h, z, w * 0.94, h * 0.674, w * 0.91, color, yaw);
    for (let j = 0; j < 5; j++) {
      const a = yaw + j * 2.4,
        rad = w * (0.21 + leavesAt() * 0.16);
      cluster(
        u + rad * Math.cos(a),
        v + rad * Math.sin(a),
        y + h * (0.58 + 0.21 * leavesAt()),
        w * (0.47 + leavesAt() * 0.28),
        h * (0.31 + leavesAt() * 0.24),
        w * 0.54,
        j % 3 ? color : 0x718253,
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = yaw + 2.4 * i,
        d = w * (0.32 + 0.115 * leavesAt());
      const size = 1.24 + leavesAt() * 1.57;
      // Attach outlying sprays to the tree even when a gap opens below the
      // main crown. The branch and spray use the same local end point.
      const endU = u + d * Math.cos(a),
        endV = v + d * Math.sin(a);
      const [endX, endZ] = place(endU, endV);
      const top = y + h * (0.56 + 0.25 * leavesAt()),
        base = y + h * (0.35 + 0.036 * (i % 5));
      limbs.put(
        (x + endX) / 2,
        (top + base) / 2,
        (z + endZ) / 2,
        0.011 * w,
        Math.hypot(d, top - base),
        0.011 * w,
        0x483b36,
        Math.atan2(endX - x, endZ - z),
        Math.atan2(d, top - base),
      );
      cluster(endU, endV, top, size, 1.34 * size, size, color);
    }
    shadows.put(x, y + 0.027, z, w * 1.55, 1, w * 1.55, 0xffffff);
    shadows.put(x, y + 0.028, z, 2.7, 1, 2.7, 0xffffff);
  }
  for (const side of [-1, 1]) {
    for (const u of hedges) {
      for (let i = 0; i < 13; i++) {
        const x = side * u + 0.32 * (i - 6);
        const c = () => hedgeColors[Math.floor(leavesAt() * 5)];
        cluster(x, -0.24, 2.07, 0.49, 1.32, 0.51, c());
        for (const v of [-0.48, -1.46, -2.43, -3.43])
          cluster(x, v, 2.58 + leavesAt() * 0.05, 0.61, 0.32, 1.62, c());
      }
      const [x, z] = place(side * u, -2.56);
      shadows.put(x, 1.283, z, 7.3, 1, 8.8, 0xffffff, bearing);
    }
    for (const [lo, hi] of slopes) {
      for (let u = lo + 0.46; u < hi; u += 1.08) {
        for (const v of [37.54, 42.66]) {
          cluster(
            side * u,
            -v,
            bankLevel(v)! + 0.18,
            1.76,
            0.46,
            0.81,
            hedgeColors[Math.floor(leavesAt() * 5)],
          );
        }
      }
      for (let u = lo + 1.9; u < hi; u += 3.08) {
        const v = 67 + leavesAt() * 4;
        cluster(
          side * u,
          -v,
          bankLevel(v)! + 0.78,
          5.84,
          3.73 + leavesAt() * 2.7,
          5.4,
          0x415737,
        );
      }
    }
    // Planting islands behind the two long returns flank the open forecourt.
    for (let j = 0; j < 12; j++) {
      const u = side * (74 + j * 9.6),
        v = -11.4;
      const [x, z] = place(u, v);
      box(x, 1.261, z, 6.85, 0.079, 3.45, 0xb9b6ad, bearing);
      box(x, 1.289, z, 6.54, 0.101, 3.16, 0x627a3a, bearing);
      avenue(
        u + leavesAt() - 0.5,
        v,
        7.12 + leavesAt() * 2.58,
        terraceTop + 0.08,
      );
    }
  }
  // Lime-washed tree avenues, inner bank willows and distant screening.
  for (let i = 0; i < 41; i++) {
    const u = (i - 20) * 9.4;
    if (Math.abs(u) < 35) continue;
    avenue(u, -22, 7.5 + 4 * leavesAt());
    if (u > 145) continue;
    avenue(u + 3.2, -28.4, 7.3 + 4.5 * leavesAt());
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
  // Screening at the ends of the mown lawn. Keep both approaches open.
  for (let i = 0; i < 32; i++) {
    const [x, z] = place(-165 - 7 * leavesAt(), 16 + 4.85 * i);
    if (g.distance(x, z) > 2 && !g.building(x, z) && !pathNear(x, z))
      tree(x, z, 6.2 + 4.9 * leavesAt());
  }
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
  for (const { mesh } of [
    trunk,
    limbs,
    treeTop,
    shrub,
    scrub,
    shadows,
    hanging,
  ])
    if (mesh.count > mesh.instanceMatrix.count)
      throw Error(
        "林带容量不足 " + mesh.count + "/" + mesh.instanceMatrix.count,
      );
  return (season: number) => {
    scrub.mesh.material.color.setHex(
      [0xffefc8, 0xc5ff9d, 0xf6ffcf, 0xfab37b][season],
    );
    leaves.color.setHex([0xbfb29e, 0xd2efa9, 0xf1ffd4, 0xffb365][season]);
    leaves.alphaTest = [0.565, 0.35, 0.31, 0.45][season];
    willow.color.setHex([0xb3a374, 0xc4e890, 0xdff896, 0xdfbb6c][season]);
  };
}
