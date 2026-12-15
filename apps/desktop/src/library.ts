import * as T from "three";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import {
  hedges,
  bearing,
  place,
  local,
  lateral,
  offsets,
  terraceTop,
  copingTop,
} from "../../../packages/geo/library";
import { batch } from "./land";
import { structure, type Stone } from "./masonry";
import { riparian } from "./creek";

type Plan = NonNullable<Paths["library"]>;
const porcelain = 0xd2cfc5,
  stone = 0xb9b5ae,
  granite = 0x99948b,
  lintel = 0x646262;
const evergreen = [0x4a5931, 0x39492c, 0x394330, 0x52623a, 0x525834];

// The frontal bay spacing, paired piers, side towers and entrance canopy
// follow 04:04–04:12. Room layouts and the rear elevation are not surveyed.
function hall(k: Stone) {
  const { blocks: B, r, legend } = k;
  const glass = () =>
    [0x405059, 0x394956, 0x50616b, 0x34424c][Math.floor(r() * 4)];
  // Cross-shaped envelope of way 300030310, local offsets in metres.
  B(2, 14.7, -146.98, 129.15, 28.35, 94.45, stone);
  B(3.1, 11.84, -146.6, 195.45, 22.3, 32.18, stone);
  B(2, 28.98, -147, 129.8, 0.56, 94.7, 0x777a79);
  for (const sign of [-1, 1]) {
    const x = sign > 0 ? 62.15 : -58.2;
    const outside = sign > 0 ? 100.4 : -94.3;
    for (const end of [-1, 1]) {
      const z = -147 + end * 44.25;
      B(x, 17.21, z, 9.1, 32.78, 9.5, 0xbcb9b2);
      B(x, 18.1, z + 4.81 * end, 1.15, 29.2, 0.22, 0x445867);
      B(x + sign * 4.61, 18.1, z, 0.18, 29.2, 1.3, 0x415666);
      B(x, 32.65, z, 12.5, 0.68, 12.25, 0x65615b);
      B(x, 33.12, z, 13.25, 0.36, 12.8, porcelain);
      B(x, 33.86, z, 10.4, 1.25, 10.25, 0xbab8b5);
      for (let i = -6; i <= 6; i++)
        B(x + 0.83 * i, 32.34, z + 5.14 * end, 0.14, 0.56, 1.85, 0x696862);
      const wing = x + sign * 20.35;
      B(wing, 23.12, -147 + end * 15.8, 35, 0.65, 3, 0x827b72);
      B(wing, 23.7, -147 + end * 15.8, 35.6, 0.45, 3.8, porcelain);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 8; col++) {
          const a = wing + (col - 3.5) * 4.04;
          B(
            a,
            6.4 + row * 4.4,
            -146.6 + end * 16.17,
            3.68,
            2.26,
            0.24,
            glass(),
          );
          B(a, 6.4 + row * 4.4, -146.6 + end * 16.36, 0.1, 2.27, 0.17, lintel);
        }
    }
    // Return elevations at the two arms of the cross. Blue-grey strip glazing
    // and white end posts seen over the glass railing around 09:30.
    B(outside, 23.54, -146.7, 4, 0.85, 34.1, 0x716c64);
    B(outside, 24.08, -146.7, 5, 0.38, 34.7, porcelain);
    B(outside + sign * 0.92, 13, -146.7, 0.27, 17.7, 25.5, 0x4b6270);
    for (let j = -7; j <= 7; j++)
      B(
        outside + sign * 1.1,
        13,
        -146.7 + j * 1.8,
        0.31,
        17.88,
        0.09,
        0x37454e,
      );
    for (let j = 0; j < 5; j++)
      B(outside + sign * 1.14, 5 + j * 3.76, -146.7, 0.33, 0.2, 25.6, lintel);
    for (const end of [-1, 1]) {
      const centre = -147 + end * 27.2;
      for (let row = 0; row < 5; row++) {
        B(
          x + sign * 4.56,
          7.65 + row * 4.28,
          centre,
          0.29,
          2.49,
          22.05,
          glass(),
        );
        B(
          x + sign * 4.8,
          6.45 + row * 4.28,
          centre,
          0.75,
          0.21,
          22.05,
          granite,
        );
      }
      for (let j = -5; j <= 5; j++)
        B(x + sign * 4.88, 16.55, centre + j * 2.14, 0.54, 21, 0.28, stone);
    }
    for (let i = 0; i < 4; i++)
      B(sign * (24 + i * 7), 29.94, -146.8, 5, 1.53, 41, 0x939392);
  }
  // Twin columns stand forward of the windows. Shadow gaps remain visible
  // on an overcast day and under the long crown.
  for (const end of [1, -1]) {
    const front = -147 + end * 47.33;
    const F = (
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      d: number,
      color: number,
    ) => B(x, y, front + z * end, w, h, d, color);
    F(1.9, 16.42, 0.1, 114.25, 23.4, 0.95, 0x4d5151);
    F(1.95, 27.75, 1.17, 114.3, 1.39, 3.39, 0x625e5a);
    F(1.95, 28.69, 1.13, 115, 0.5, 4.31, porcelain);
    F(1.95, 30.69, 0.9, 114.3, 0.29, 0.65, stone);
    for (let i = -46; i <= 46; i++)
      F(1.95 + i * 1.226, 29.77, 0.95, 0.205, 1.63, 0.48, porcelain);
    for (let i = -7; i <= 7; i++) {
      const x = i * 7.32 + 1.55;
      F(x, 16.25, 0.6, 7.09, 21.2, 0.47, glass());
      for (let j = 0; j < 5; j++) {
        const y = 8 + j * 4.04;
        F(x, y, 0.91, 6.92, 0.135, 0.24, 0x272d30);
        F(x, y + 1.26, 0.904, 6.92, 0.057, 0.22, 0x798589);
        for (const dx of [-1, 1]) {
          F(x + 2.01 * dx, y + 1.5, 0.865, 0.085, 3.87, 0.27, 0x364144);
          if (j < 4 && r() > 0.4)
            F(x + 1.93 * dx, y + 0.47, 0.934, 0.78, 0.064, 0.055, 0xd7d2b1);
        }
      }
      if (Math.abs(i) > 1) F(x, 18.8, 1.01, 2.27, 15.5, 0.55, 0xbab7b0);
      const high = Math.abs(x - 3.66) < 8;
      for (const dx of [-1, 1])
        F(
          x - 3.66 + 0.83 * dx,
          high ? 20.85 : 16.5,
          1.73,
          1.315,
          high ? 12.81 : 21.51,
          2.3,
          0xd0cbc3,
        );
    }
    F(0, 20.4, 1.4, 6.55, 12.1, 1.54, 0xbeb9b0);
    F(0, 22.84, 2.18, 1.65, 1.72, 0.19, 0x78909a);
    F(0, 22.84, 2.27, 1.24, 1.36, 0.16, 0x536874);
    F(0, 10.42, 2.06, 16.65, 9.77, 1.24, 0x27353b);
    for (let i = -4; i <= 4; i++)
      F(i * 1.71, 9.69, 2.8, 0.134, 8.11, 0.135, 0x70706c);
    F(0, 12.98, 2.93, 14.6, 2.31, 0.33, 0x252628);
    F(0, 14.54, 4.86, 22.1, 0.66, 9.43, 0x515153);
    F(0, 15.27, 4.77, 22.21, 1, 9.63, 0xc5c1ba);
    for (const i of [-1, 1]) F(i * 8.23, 9.95, 7.38, 1.45, 9, 1.57, porcelain);
  }
  legend(0, -96.38, 13.01, 11.24, 1.45, (ctx) => {
    ctx.fillStyle = "#e2bf81";
    ctx.textAlign = "center";
    ctx.font = "bold 200px STKaiti, KaiTi, serif";
    [..."李文正图书馆"].forEach((v, i) => ctx.fillText(v, 224 + i * 320, 203));
  });
}

// Rows of shared bikes are visible on the 04:08 landing. The counts and
// spacing are illustrative. Tubes and wheels are instanced across the plaza.
function bicycles(parent: T.Group, k: Stone) {
  const wheels = batch(parent, new T.TorusGeometry(0.306, 0.025, 5, 16), 160);
  const { box, r } = k;
  for (const u of [-96, -64, -42, -22, 23, 48, 71, 92]) {
    const n = 2 + Math.floor(4 * r());
    for (let i = 0; i < n; i++) {
      const angle = bearing + 0.73 + r() * 0.81,
        co = Math.cos(angle),
        si = Math.sin(angle);
      const [x, z] = place(u + i * 0.88, -33.1 + r() * 0.65);
      const body = r() > 0.22 ? 0x37b6c9 : 0x79cfe1;
      const tube = (
        a: number,
        h: number,
        b: number,
        H: number,
        size: number,
        color: number,
      ) => {
        const t = (a + b) / 2;
        box(
          x + co * t,
          terraceTop + (h + H) / 2,
          z - si * t,
          Math.hypot(b - a, H - h),
          size,
          size,
          color,
          angle,
          0,
          Math.atan2(H - h, b - a),
        );
      };
      for (const a of [-0.525, 0.525]) {
        wheels.put(
          x + co * a,
          terraceTop + 0.337,
          z - si * a,
          1,
          1,
          1,
          0x282e33,
          angle,
        );
        for (let j = 0; j < 4; j++) {
          const s = 0.298 * Math.sin(0.785 * j),
            q = 0.298 * Math.cos(0.785 * j);
          tube(a - s, 0.337 - q, a + s, 0.337 + q, 0.009, 0x969ea0);
        }
      }
      tube(-0.53, 0.34, -0.18, 0.76, 0.048, body);
      tube(-0.53, 0.34, 0, 0.26, 0.064, body);
      tube(0, 0.26, -0.2, 0.92, 0.05, 0x343d40);
      tube(0, 0.26, 0.45, 0.71, 0.118, body);
      tube(0.53, 0.34, 0.39, 1.04, 0.049, 0x344346);
      box(
        x - 0.22 * co,
        terraceTop + 0.916,
        z + 0.22 * si,
        0.26,
        0.068,
        0.173,
        0x25262b,
        angle,
      );
      box(
        x + 0.56 * co,
        terraceTop + 0.844,
        z - 0.56 * si,
        0.31,
        0.238,
        0.367,
        body,
        angle,
      );
      box(
        x + 0.4 * co,
        terraceTop + 1.07,
        z - 0.4 * si,
        0.04,
        0.038,
        0.58,
        0x3c4549,
        angle,
      );
    }
  }
}
function plaza(k: Stone, plan: Plan) {
  const { blocks: B, flower, legend, slab, quad, r } = k;
  // Upper plaza ends at the north end of the curved apron. The south walk
  // is narrow with a raised coping. No proxy road spans the water.
  const { north, south } = plan;
  B(0, 0.83, -13.54, 388.6, 0.86, 20.88, 0xb8b4a9);
  B(-24.65, 0.83, -30.5, 339.3, 0.86, 13.04, 0xb8b4a9);
  for (const v of [-6.23, -14, -21, -34.36])
    B(v < -24 ? -24.5 : 0, 1.268, v, v < -24 ? 339 : 388, 0.013, 0.28, granite);
  for (const [line, inside] of [
    [north, true],
    [south, false],
  ] as const) {
    const edge = offsets(line);
    for (let i = 1; i < line.length; i++) {
      const a = (d: number) => lateral(line, edge, i - 1, -d),
        b = (d: number) => lateral(line, edge, i, -d);
      if (inside) {
        // Plan is clockwise in X,Z. Positive offsets on both shores
        // run toward land when the strip follows the reversed normal.
        for (let j = 0; j < 7; j++) {
          const y = (terraceTop * (j + 1)) / 7,
            d = 0.44 * j,
            end = d + 0.44;
          slab(
            a(d),
            b(d),
            b(end),
            a(end),
            y,
            -0.16,
            j % 2 ? 0xbdbab2 : 0xb2ada5,
            j === 0 ? 0x524e45 : 0x80796f,
          );
          quad(
            [...a(d), y - 0.04],
            [...b(d), y - 0.04],
            [...b(d), y - 0.055],
            [...a(d), y - 0.055],
            0x545247,
          );
        }
        const p = a(3.08),
          q = b(3.08);
        const u = local(...(p as [number, number]))[0],
          v = local(...(q as [number, number]))[0];
        slab(
          p,
          q,
          place(v, -3.1),
          place(u, -3.1),
          terraceTop - 0.002,
          -0.02,
          0xb8b4a9,
          granite,
        );
      } else {
        slab(
          a(0),
          b(0),
          b(0.46),
          a(0.46),
          copingTop + 0.135,
          -0.07,
          0xc0bdb4,
          0x685f52,
        );
        slab(
          a(0.46),
          b(0.46),
          b(3.86),
          a(3.86),
          copingTop,
          0.21,
          0xc8c4bc,
          0x877f76,
        );
        slab(
          a(3.39),
          b(3.39),
          b(3.54),
          a(3.54),
          copingTop + 0.008,
          0.55,
          0xaaa597,
          granite,
        );
      }
    }
  }
  for (const t of plan.stairs) {
    B(t.u, t.y * 0.5, t.v, t.w, t.y, t.d, 0x9d9991);
    B(t.u, t.y - 0.043, t.v + t.d / 2, t.w, 0.081, 0.037, 0xbcb8ab);
  }
  for (const side of [-1, 1]) {
    B(11.89 * side, 3.85, -82.95, 0.91, 5.11, 30.94, 0xb1afa4);
    B(11.89 * side, 6.51, -82.95, 1.11, 0.22, 30.94, 0xc5c3bb);
    for (let i = 0; i < 18; i++)
      B(
        11.89 * side,
        1.97 + 0.076 * i,
        -55.34 - i * 0.68,
        0.91,
        4.76 + 0.154 * i,
        0.68,
        granite,
      );
    for (const u of hedges) {
      B(side * u, 0.68, -2.56, 4.35, 1.45, 5.18, granite);
      B(side * u, 0.17, 0.058, 4.37, 0.33, 0.057, 0x58554c);
      B(side * u, 1.46, -2.54, 4.51, 0.145, 5.39, porcelain);
      for (const a of [-1.44, 1.44]) {
        B(side * u + a, 0.94, 0.067, 0.4, 0.32, 0.066, lintel);
        B(side * u + a, 0.94, 0.103, 0.287, 0.207, 0.032, 0xb7b39f);
        B(side * u + a, 1.12, 0.116, 0.439, 0.042, 0.137, granite);
      }
      B(side * u, 2.04, -1.92, 4.23, 1.1, 3.45, 0x39432a);
      for (let n = 0; n < 115; n++)
        flower(
          side * u + (r() - 0.5) * 4.23,
          1.81 + r() * 0.67,
          -0.28 - r() * 3.41,
          0.24,
          0.169,
          0.24,
          evergreen[n % 5],
        );
    }
    for (const u of [32, 68, 104, 140, 180]) {
      B(side * u, 1.48, -7.44, 16.13, 0.45, 1.46, 0x53642e);
      const [x, z] = place(side * u, -16);
      k.pole(x, 3.52, z, 0.22, 4.73, 0.22, 0x655042);
      B(side * u, 3.92, -16, 0.51, 4.95, 0.51, 0x6b5441);
      for (let i = 0; i < 11; i++)
        B(side * u, 1.72 + 0.4 * i, -16, 0.54, 0.069, 0.54, 0xc6b38f);
      k.round(x, 6.73, z, 0.44, 0.46, 0.44, 0xe6e2d8);
    }
    for (let j = 0; j < 38; j++) {
      const u = side * (18 + j * 2.45);
      flower(u, 3.73 + r(), -76 + r() * 4, 2.82, 2.73, 2.69, evergreen[j % 5]);
      if (Math.abs(Math.abs(u) - 51) > 4 && Math.abs(Math.abs(u) - 86) > 4)
        flower(u, 2.3, -48, 2.1, 1.1, 2.1, 0x5f692c);
    }
  }
  B(0, 1.56, 10.36, 19.38, 0.61, 0.64, 0xad2333);
  for (let i = -5; i <= 5; i++)
    B(1.82 * i, 2.22, 10.31, 0.052, 1.59, 0.1, 0x942732);
  legend(0, 10.4, 2.83, 19.38, 2.43, (ctx) => {
    ctx.fillStyle = "#ab1e31";
    ctx.textAlign = "center";
    ctx.font = "bold 148px STKaiti, KaiTi, serif";
    [..."以科学名世以人才报国"].forEach((ch, i) =>
      ctx.fillText(ch, 90 + 183 * i + (i >= 5 ? 220 : 0), 188),
    );
    ctx.beginPath();
    ctx.arc(1024, 124, 112, 0, 2 * Math.PI);
    ctx.fill();
    ctx.strokeStyle = "#fff3df";
    ctx.lineWidth = 5;
    for (const radius of [103, 75]) {
      ctx.beginPath();
      ctx.arc(1024, 124, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#fff3df";
    ctx.font = "bold 30px serif";
    ctx.fillText("1902", 1024, 179);
    ctx.font = "bold 31px STKaiti, KaiTi, serif";
    ctx.fillText("东南大学", 1024, 112);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(965, 132);
    ctx.lineTo(1083, 132);
    ctx.stroke();
  });
}

function crossing(k: Stone, plan: Plan) {
  const { quad, slab, box, beam, pole, round, r } = k;
  for (const span of plan.spans) {
    const { points, edge, width, h, type } = span;
    const d = width * 0.5;
    for (let i = 1; i < points.length; i++) {
      const sample = (t: number, u: number) => {
        const a = lateral(points, edge, i - 1, u),
          b = lateral(points, edge, i, u);
        return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
      };
      const a = points[i - 1],
        b = points[i],
        length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const pavement =
        type === "glass" ? 0xc7b4a6 : type === "slab" ? 0xbab1a2 : 0xc3c3c0;
      slab(
        sample(0, -d),
        sample(1, -d),
        sample(1, d),
        sample(0, d),
        h,
        h - 0.36,
        pavement,
        0x575b5c,
      );
      quad(
        [...sample(0, -d), h - 0.36],
        [...sample(1, -d), h - 0.36],
        [...sample(1, d), h - 0.36],
        [...sample(0, d), h - 0.36],
        0x3d3b38,
      );
      if (type === "glass") {
        // Muted plum bands turn with the paving rather than ending at the joint.
        const wave = (t: number) => 1.77 * Math.sin((i - 1 + t) * Math.PI);
        for (let j = 0; j < 24; j++) {
          const u = j / 24,
            v = (j + 1) / 24;
          quad(
            [...sample(u, wave(u) - 0.47), h + 0.009],
            [...sample(v, wave(v) - 0.47), h + 0.009],
            [...sample(v, wave(v) + 0.47), h + 0.009],
            [...sample(u, wave(u) + 0.47), h + 0.009],
            0x996d70,
          );
        }
        for (const side of [-1, 1]) {
          const l = -side * (d - 0.12),
            p = sample(0, l),
            q = sample(1, l);
          beam(p, q, h + 0.054, 0.25, 0.105, 0x8d9998);
          beam(p, q, h + 1.12, 0.062, 0.061, 0xc4ced0);
          const n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 1.92);
          for (let j = 0; j < n; j++) {
            const s = sample(j / n, l),
              t = sample((j + 1) / n, l);
            beam(s, t, h + 0.569, 0.021, 1.03, 0x4b918c, k.glass);
            for (const e of [-0.046, 0.046]) {
              const x = s[0] + e * Math.cos(bearing),
                z = s[1] + e * Math.sin(bearing);
              pole(x, h + 0.56, z, 0.052, 1.11, 0.052, 0x6e7c7f);
            }
            if (j % 2 === 1)
              pole(
                sample(j / n, l + side * 0.77)[0],
                h + 0.017,
                sample(j / n, l + side * 0.77)[1],
                0.141,
                0.034,
                0.141,
                0x535458,
              );
          }
          if ((side === -1 && i % 2 === 1) || (side === 1 && i % 2 === 0)) {
            const da = l + side * 0.46;
            for (let j = 0; j < 4; j++)
              beam(
                sample(0.19, da),
                sample(0.79, da),
                h + 0.091 + j * 0.148,
                0.67,
                0.142,
                j % 2 ? 0xa87a5d : 0xb78c6c,
              );
            beam(
              sample(0.19, da),
              sample(0.79, da),
              h + 0.6,
              0.53,
              0.057,
              0x443326,
            );
            for (let j = 0; j < 92; j++) {
              const [x, z] = sample(
                0.205 + 0.565 * r(),
                da + 0.37 * (r() - 0.5),
              );
              round(x, h + 0.675, z, 0.135, 0.13, 0.135, 0x464e20, r() * 6);
              round(
                x,
                h + 0.762 + r() * 0.066,
                z,
                0.078,
                0.057,
                0.096,
                i % 2 ? 0xb18dc0 : 0xeee08b,
                r() * 6,
              );
            }
          }
        }
      } else {
        for (const side of [-1, 1]) {
          const l = (d - 0.102) * side;
          beam(
            sample(0, l),
            sample(1, l),
            h + 0.074,
            0.204,
            0.174,
            type === "slab" ? 0x817e79 : 0x697172,
          );
          if (width >= 6)
            beam(
              sample(0, l * 0.82),
              sample(1, l * 0.82),
              h + 0.007,
              0.092,
              0.012,
              0xd6ad60,
            );
        }
        if (span.id === "912640890") {
          for (let j = -1; j <= 1; j++) {
            const l = j * 1.77;
            beam(
              sample(0.62, l - 0.8),
              sample(0.62, l + 0.8),
              0.07,
              0.24,
              0.6,
              0x777772,
            );
          }
        }
      }
    }
  }
}
function group(scene: T.Scene, name: string) {
  const o = new T.Group();
  o.name = name;
  scene.add(o);
  return o;
}
export function campusWaters(
  scene: T.Scene,
  g: Ground,
  paths: Paths,
  night: { value: number },
) {
  const plan = paths.library!;
  const core = group(scene, "李文正图书馆 · 月牙湾"),
    south = structure(core, night, 3412, 5600);
  hall(south);
  plaza(south, plan);
  bicycles(core, south);
  south.finish();
  const decks = group(scene, "九曲桥 · 环馆水系"),
    deck = structure(decks, night, 5719, 2200);
  crossing(deck, plan);
  deck.finish();
  const grove = group(scene, "柳岸与林径"),
    garden = structure(grove, night, 135, 1300);
  const season = riparian(grove, g, paths, garden);
  garden.finish();
  return {
    season,
    update(camera: T.Camera) {
      const p = camera.position;
      core.visible = Math.hypot(p.x - 377, p.z - 542) < 575 || p.y > 96;
      decks.visible = Math.hypot(p.x - 337, p.z - 474) < 548 || p.y > 96;
      grove.visible = Math.hypot(p.x - 355, p.z - 490) < 484 || p.y > 96;
    },
  };
}
