import * as T from "three";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import {
  hedges,
  bearing,
  place,
  local,
  lateral,
  slopes,
  bankLevel,
} from "../../../packages/geo/library";
import {bicycles} from "./bicycles";
import { batch } from "./land";
import { structure, type Stone } from "./masonry";
import { shortGrass } from "./lawn";
import { crescent } from "./crescent";
import { inscription } from "./inscription";
import { northGardens } from "./north-gardens";
import { northBridges } from "./north-bridges";
import { riparian } from "./creek";

type Plan = NonNullable<Paths["library"]>;
const porcelain = 0xd2cfc5,
  stone = 0xb9b5ae,
  granite = 0x99948b,
  lintel = 0x646262;

// The frontal bay spacing, paired piers, side towers and entrance canopy
// follow 04:04–04:12. Room layouts and the rear elevation are not surveyed.
function hall(k: Stone, parent: T.Group) {
  // Projected ceiling lights behind the south windows. One instanced layer
  // avoids a light source per reading room and keeps the reflection pass cheap.
  const lights = batch(
    parent,
    new T.BoxGeometry(),
    15 * 5 * 2 * 3,
    new T.MeshLambertMaterial({ emissive: 0xfff2cc, emissiveIntensity: 0.84 }),
  );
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
      if (end === 1) {
        for (let n = 1; n <= 21; n++) {
          B(x, 1.34 + n * 1.42, z + 4.77, 9.08, 0.043, 0.05, 0x827e79);
          B(x, 1.34 + n * 1.42, z + 4.94, 1.14, 0.076, 0.055, 0x27313a);
        }
        for (const side of [-1, 1])
          B(x + side * 0.65, 18.1, z + 4.84, 0.13, 29.2, 0.2, 0x666566);
      }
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
    // Recessed soffit, drip edge and repeated brackets visible from the pool.
    if (end === 1) {
      F(1.95, 27.24, 2.94, 114.4, 0.55, 0.21, 0x443f3a);
      F(1.95, 28.23, 2.98, 114.65, 0.18, 0.62, 0xb9b3a6);
      for (let n = -46; n <= 46; n++)
        F(1.95 + n * 1.226, 27.8, 3.04, 0.24, 0.57, 0.64, 0x958d80);
    }
    for (let i = -7; i <= 7; i++) {
      const x = i * 7.32 + 1.55;
      const tint = glass();
      F(x, 16.25, 0.6, 7.09, 21.2, 0.47, end === 1 ? 0x405461 : tint);
      // 04:08: darker ground glazing, stone spandrels and a shadow line
      // beneath each sill. Individual blinds are illustrative.
      if (end === 1) {
        F(x, 7.07, 0.86, 6.84, 2.82, 0.04, 0x233941);
        F(x, 26.41, 0.93, 6.98, 1.14, 0.25, 0x58544f);
        for (let level = 0; level < 5; level++) {
          const y = 8.94 + level * 3.54;
          F(x, y, 1.04, 6.96, 0.89, 0.28, 0x928e87);
          F(x, y - 0.51, 1.05, 6.96, 0.13, 0.23, 0x373734);
          F(x, y + 0.48, 1.12, 6.98, 0.1, 0.34, 0xbcb7aa);
          for (const side of [-1, 1]) {
            const a = x + side * 1.68;
            if (
              (i + 7 + level * 3 + side) % 4 !== 0 &&
              (i * level + side) % 3 !== 0 &&
              (Math.abs(i) > 1 || level > 1)
            ) {
              for (let row = 0; row < 3; row++) {
                const [east, south] = place(
                  x + side * (1.42 + row * 0.025),
                  front + 0.919,
                );
                lights.put(
                  east,
                  y + 2.52 - row * 0.26,
                  south,
                  0.49 - row * 0.055,
                  0.092,
                  0.022,
                  0xfff7cf,
                  bearing,
                );
              }
            }
            F(a, y + 1.78, 0.92, 0.08, 2.61, 0.13, 0x292f31);
            if ((i + 7 + level * 3 + side) % 4 === 0)
              F(a, y + 2.71, 0.87, 1.18, 0.62, 0.05, 0x787973);
          }
        }
      }
      for (let j = 0; j < 5; j++) {
        const y = end === 1 ? 8.94 + j * 3.54 : 8 + j * 4.04;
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
      if (end === 1) {
        const base = high ? 14.45 : 5.75;
        F(x - 3.66, (base + 27.2) / 2, 1.3, 0.55, 27.2 - base, 0.43, 0x494542);
        for (const side of [-1, 1]) {
          const a = x - 3.66 + side * 0.83;
          F(a, 26.76, 1.86, 1.48, 0.46, 2.42, 0x928c82);
          F(a, base + 0.31, 1.85, 1.42, 0.62, 2.37, 0xaba69c);
        }
      }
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
    if (end === 1) {
      // Door frames sit behind the forward sign plane and canopy.
      F(0, 10.07, 2.86, 13.9, 0.18, 0.17, 0x85817a);
      F(0, 9.76, 2.88, 13.9, 0.42, 0.18, 0x282d2c);
      for (let n = -3; n <= 3; n++) {
        const u = n * 1.71;
        F(u, 7.58, 2.85, 1.55, 3.64, 0.12, 0x344745);
        F(u, 6.03, 2.95, 1.52, 0.33, 0.09, 0x757573);
        for (const side of [-1, 1]) {
          F(u + side * 0.79, 7.58, 2.96, 0.075, 3.88, 0.12, 0x888680);
          F(u + side * 0.59, 7.3, 3.05, 0.045, 0.86, 0.07, 0xd8c9a7);
        }
      }
      F(0, 14.89, 9.61, 22.25, 0.17, 0.18, 0x847e73);
      F(0, 15.77, 4.77, 22.47, 0.12, 9.89, porcelain);
      for (let n = -5; n <= 5; n++)
        F(n * 1.95, 14.14, 6.24, 0.13, 0.15, 6.48, 0x383632);
    }
    F(0, 12.98, 2.93, 14.6, 2.31, 0.33, 0x252628);
    F(0, 14.54, 4.86, 22.1, 0.66, 9.43, 0x515153);
    F(0, 15.27, 4.77, 22.21, 1, 9.63, 0xc5c1ba);
    for (const i of [-1, 1]) F(i * 8.23, 9.95, 7.38, 1.45, 9, 1.57, porcelain);
  }
  legend(0, -96.38, 13.01, 11.24, 1.45, (ctx) => {
    const gold = ctx.createLinearGradient(0, 36, 0, 218);
    gold.addColorStop(0, "#f6d99a");
    gold.addColorStop(0.55, "#ffedbc");
    gold.addColorStop(1, "#bc8c46");
    ctx.fillStyle = gold;
    ctx.textAlign = "center";
    ctx.font = "bold 200px STKaiti, KaiTi, serif";
    [..."李文正图书馆"].forEach((v, i) => ctx.fillText(v, 224 + i * 320, 203));
  });
}

function plaza(k: Stone, plan: Plan) {
  const { blocks: B } = k;
  // Upper plaza ends at the north end of the curved apron. The south walk
  // is narrow with a raised coping. No proxy road spans the water.
  B(0, 0.83, -14.04, 388.6, 0.86, 19.88, 0xb8b4a9);
  B(-24.65, 0.83, -30.5, 339.3, 0.86, 13.04, 0xb8b4a9);
  for (const v of [-6.23, -14, -21, -34.36])
    B(v < -24 ? -24.5 : 0, 1.268, v, v < -24 ? 339 : 388, 0.013, 0.28, granite);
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
      // Low stone reveals and clipped hedges, fine leaves in riparian().
      B(side * u, 2.04, -2.05, 4.14, 1.08, 3.66, 0x39462b);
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
    // Narrow slots between inclined grass panels with small garden lights.
    for (const [lo, hi] of slopes) {
      const n = Math.round((hi - lo) / 4.8);
      for (let i = 1; i < n; i++) {
        const u = side * (lo + ((hi - lo) * i) / n);
        const [x, z] = place(u, -39.5);
        const y = bankLevel(39.5)!;
        k.box(x, y, z, 0.34, 0.081, 5.24, 0x2f3522, bearing, 0.281);
        k.pole(x, y + 0.29, z, 0.11, 0.64, 0.11, 0x363637);
        B(u, y + 0.57, -39.5, 0.223, 0.21, 0.225, 0xe5debf);
        B(u, y + 0.72, -39.5, 0.28, 0.082, 0.29, 0x4d4d45);
      }
      for (const v of [-37.54, -42.66]) {
        const h = bankLevel(-v)!;
        B(
          (side * (lo + hi)) / 2,
          h + 0.11,
          v,
          hi - lo - 0.22,
          0.35,
          0.52,
          0x39462a,
        );
      }
    }
  }
}

function crossing(k: Stone, plan: Plan) {
  const { quad, slab, box, beam, pole, round, r } = k;
  for (const span of plan.spans) {
    const { points, edge, width, h, type } = span;
    if (type === "ford") continue;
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
      const pavement = type === "glass" ? 0xc7b4a6 : 0xbab1a2;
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
            sample(1 - 0.3 / length, l),
            h + 0.074,
            0.204,
            0.174,
            0x817e79,
          );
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
    south = structure(core, night, 3412, 6500);
  hall(south, core);
  plaza(south, plan);
  crescent(core, plan);
  inscription(core, south);
  bicycles(core, south);
  south.finish();
  const decks = group(scene, "九曲桥 · 环馆水系"),
    deck = structure(decks, night, 5719, 2200);
  crossing(deck, plan);
  northBridges(decks, plan.northBridges);
  northGardens(decks, g, plan.gardens, plan.northBridges);
  deck.finish();
  const grove = group(scene, "柳岸与林径"),
    garden = structure(grove, night, 135, 1300);
  const season = riparian(grove, g, paths, garden);
  garden.finish();
  const grass = shortGrass(grove, g, paths);
  return {
    season,
    update(camera: T.Camera, wind: number) {
      const p = camera.position;
      grass(p, wind);
      core.visible = Math.hypot(p.x - 377, p.z - 542) < 575 || p.y > 96;
      decks.visible = Math.hypot(p.x - 337, p.z - 474) < 548 || p.y > 96;
      grove.visible = Math.hypot(p.x - 355, p.z - 490) < 484 || p.y > 96;
    },
  };
}
