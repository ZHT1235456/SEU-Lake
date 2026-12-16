import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { place, bearing, terraceTop } from "../../../packages/geo/library";
import { batch } from "./land";
import type { Stone } from "./masonry";
// Rows of shared bikes are visible on the 04:08 landing. The counts and
// spacing are illustrative. Tubes and wheels are instanced across the plaza.
export function bicycles(parent: T.Group, { r }: Stone) {
  // Bike enamel must not inherit stone joints or the night window shader.
  const rows = [-96, -64, -42, -22, 23, 48, 71, 92];
  const limit = rows.length * 5;
  const wheels = batch(
    parent,
    new T.TorusGeometry(0.306, 0.023, 6, 28),
    4 * limit,
  );
  const parts = batch(parent, new T.BoxGeometry(), 100 * limit);
  // Short contact shadows still read on the paving under the overcast sky.
  const mask = document.createElement("canvas");
  mask.width = mask.height = 64;
  const ctx = mask.getContext("2d")!;
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "rgba(0,0,0,.52)");
  falloff.addColorStop(0.4, "rgba(0,0,0,.22)");
  falloff.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const shade = batch(
    parent,
    new T.PlaneGeometry(1, 1),
    3 * limit,
    new T.MeshLambertMaterial({
      map: new T.CanvasTexture(mask),
      transparent: true,
      depthWrite: false,
    }),
  );

  const rods = batch(
    parent,
    new T.CylinderGeometry(0.5, 0.5, 1, 12),
    55 * limit,
  );
  const pole = rods.put;
  const curves = batch(
    parent,
    new RoundedBoxGeometry(1, 1, 1, 1, 0.22),
    18 * limit,
  );
  const rims = batch(
    parent,
    new T.TorusGeometry(0.35, 0.014, 6, 32, Math.PI),
    2 * limit,
  );
  const tires = batch(
    parent,
    new T.TorusGeometry(0.176, 0.045, 8, 28),
    2 * limit,
  );
  const ovals = batch(parent, new T.SphereGeometry(1, 12, 8), 10 * limit);
  const round = ovals.put;
  // Typeset lettering, with no image or tracking code copied from a real bike.
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const pen = canvas.getContext("2d")!;
  pen.fillStyle = "#067bf5";
  pen.fillRect(0, 0, 512, 160);
  pen.fillStyle = "#fff";
  pen.font = 'bold 103px "Microsoft YaHei", sans-serif';
  pen.textAlign = "center";
  pen.fillText("哈啰单车", 256, 118);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  const decals = batch(
    parent,
    new T.PlaneGeometry(),
    2 * limit,
    new T.MeshLambertMaterial({ map }),
  );
  const white = 0xf4f7f8,
    chrome = 0xbecad0,
    red = 0xec3e32;
  const rubber = 0x24262b,
    metal = 0x38404d;
  for (const u of rows) {
    const n = 2 + Math.floor(4 * r());
    for (let i = 0; i < n; i++) {
      const variation = r(),
        angle =
          bearing +
          (i === 1 ? Math.PI : 0) +
          (u === 23 ? 0.73 + 0.15 * variation : 0.79 + variation * 0.68),
        co = Math.cos(angle),
        si = Math.sin(angle);
      const [x, z] = place(u + i * 1.18, -33.1 + r() * 0.65);
      const blue = r() > 0.22 ? 0x1187fc : 0x249aff;
      const at = (a: number, h: number, d = 0): [number, number, number] => [
        x + co * a + si * d,
        terraceTop + h,
        z - si * a + co * d,
      ];
      const bar = (
        a: number,
        h: number,
        d: number,
        w: number,
        t: number,
        l: number,
        color = blue,
      ) => parts.put(...at(a, h, d), w, t, l, color, angle);
      function tube(
        a: number,
        h: number,
        b: number,
        H: number,
        size: number,
        color: number,
        d = 0,
      ) {
        pole(
          ...at((a + b) / 2, (h + H) / 2, d),
          size,
          Math.hypot(b - a, H - h),
          size,
          color,
          angle,
          0,
          Math.atan2(H - h, b - a) - Math.PI / 2,
        );
      }
      shade.put(...at(0, 0.005), 2.12, 0.79, 1, 0xffffff, angle, -Math.PI / 2);

      const shell = (
        a: number,
        h: number,
        d: number,
        w: number,
        t: number,
        l: number,
        color: number,
        lean = 0,
      ) => curves.put(...at(a, h, d), w, t, l, color, angle, 0, lean);
      // Step-through electric scooters with hub drive, floorboard and sprung rear seat.
      if (i === 1 || i === 4) {
        const paint = [0xfff2ce, 0x97ced1, 0xb94141, 0x7591ae][
          (rows.indexOf(u) + i + 3) % 4
        ];
        for (const a of [-0.536, 0.536]) {
          shade.put(
            ...at(a, 0.006),
            0.49,
            0.24,
            1,
            0xffffff,
            angle,
            -Math.PI / 2,
          );
          const hub = at(a, 0.221);
          tires.put(...hub, 1, 1, 1, rubber, angle);
          pole(...hub, 0.275, 0.088, 0.275, chrome, angle, Math.PI / 2);
          pole(...hub, 0.232, 0.095, 0.232, metal, angle, Math.PI / 2);
          pole(
            ...hub,
            a < 0 ? 0.194 : 0.117,
            0.125,
            a < 0 ? 0.194 : 0.117,
            0x77838d,
            angle,
            Math.PI / 2,
          );
          for (let j = 0; j < 4; j++)
            parts.put(
              ...hub,
              0.246,
              0.024,
              0.103,
              chrome,
              angle,
              0,
              (j * Math.PI) / 4,
            );
          rims.put(...hub, 0.684, 0.684, 5, paint, angle);
        }
        shell(-0.355, 0.526, 0, 0.676, 0.326, 0.365, paint, 0.09);
        shell(-0.363, 0.688, 0, 0.694, 0.098, 0.365, metal, 0.065);
        shell(-0.367, 0.75, 0, 0.695, 0.127, 0.37, 0x302d32, 0.055);
        shell(-0.272, 0.397, 0, 0.334, 0.245, 0.31, metal);
        shell(0.093, 0.216, 0, 0.648, 0.126, 0.345, paint);
        shell(0.113, 0.293, 0, 0.523, 0.041, 0.31, rubber);
        shell(0.409, 0.513, 0, 0.168, 0.624, 0.31, paint, 0.19);
        shell(0.322, 0.532, 0, 0.051, 0.488, 0.269, metal, 0.19);
        shell(0.382, 0.966, 0, 0.241, 0.19, 0.33, paint);
        tube(0.365, 0.75, 0.363, 1, 0.086, metal);
        round(...at(0.495, 0.97), 0.061, 0.088, 0.108, metal, angle);
        round(...at(0.513, 0.97), 0.058, 0.073, 0.092, 0xfff2cf, angle);
        // Slim trim follows the sloped front shield.
        shell(0.493, 0.53, 0, 0.018, 0.42, 0.067, metal, 0.19);
        for (let j = 0; j < 3; j++)
          bar(
            0.494 - 0.006 * j,
            0.534 + 0.03 * j,
            0,
            0.02,
            0.009,
            0.089,
            chrome,
          );
        for (const side of [-1, 1]) {
          tube(0.359, 1.014, 0.438, 0.975, 0.012, metal, 0.194 * side);
          bar(0.438, 0.975, 0.227 * side, 0.015, 0.013, 0.08, chrome);
          for (let j = 0; j < 6; j++) {
            const h = 0.302 + j * 0.024;
            pole(
              ...at(-0.511 + j * 0.0074, h, side * 0.132),
              0.066,
              0.012,
              0.066,
              metal,
              angle,
              0,
              -0.3,
            );
          }
        }
        shell(-0.694, 0.601, 0, 0.061, 0.078, 0.268, red);
        shell(-0.739, 0.435, 0, 0.024, 0.116, 0.207, metal, -0.19);
        bar(0.364, 1.004, 0, 0.044, 0.045, 0.632, metal);
        bar(-0.761, 0.774, 0, 0.035, 0.037, 0.364, chrome);
        for (const side of [-1, 1]) {
          const d = side * 0.088;
          tube(0.536, 0.22, 0.424, 0.615, 0.049, chrome, d);
          tube(0.536, 0.22, 0.49, 0.404, 0.061, metal, d);
          tube(-0.536, 0.221, -0.16, 0.265, 0.075, metal, d);
          tube(-0.536, 0.221, -0.427, 0.572, 0.052, chrome, side * 0.132);
          tube(-0.574, 0.659, -0.761, 0.774, 0.029, chrome, side * 0.164);
          tube(-0.094, 0.247, -0.215, 0.009, 0.024, metal, side * 0.099);
          bar(0.36, 1.004, 0.277 * side, 0.053, 0.054, 0.15, rubber);
          tube(0.366, 1.02, 0.43, 1.21, 0.015, metal, 0.196 * side);
          round(
            ...at(0.43, 1.213, 0.196 * side),
            0.036,
            0.049,
            0.074,
            metal,
            angle,
          );
          round(
            ...at(0.411, 1.213, 0.196 * side),
            0.023,
            0.04,
            0.064,
            0xaabfc8,
            angle,
          );
          shell(0.44, 0.904, 0.156 * side, 0.069, 0.033, 0.037, 0xffa932);
          bar(-0.345, 0.587, side * 0.184, 0.287, 0.016, 0.008, chrome);
          bar(0.116, 0.316, 0.106 * side, 0.358, 0.009, 0.014, 0x55585c);
        }
        continue;
      }
      for (const a of [-0.525, 0.525]) {
        shade.put(
          ...at(a, 0.006),
          0.57,
          0.18,
          1,
          0xffffff,
          angle,
          -Math.PI / 2,
        );
        const centre = at(a, 0.329);
        wheels.put(...centre, 1, 1, 1, rubber, angle);
        wheels.put(...centre, 0.889, 0.889, 0.91, blue, angle);
        rims.put(...centre, 1, 1, 2.7, a < 0 ? blue : white, angle);
        for (const side of [-1, 1])
          bar(a + 0.143 * side, 0.47, 0, 0.051, 0.023, 0.021, 0xffb639);
        pole(...centre, 0.085, 0.139, 0.085, metal, angle, Math.PI / 2);
        for (let j = 0; j < 10; j++) {
          parts.put(
            ...centre,
            0.54,
            0.005,
            0.005,
            0x9ba7b5,
            angle,
            0,
            (j * Math.PI) / 10,
          );
        }
      }
      for (const side of [-1, 1]) {
        // Two-sided skirt guard and wheel lock on the rear stays.
        shell(-0.515, 0.496, side * 0.053, 0.408, 0.144, 0.016, blue);
        decals.put(
          ...at(-0.545, 0.496, side * 0.063),
          0.287,
          0.11,
          1,
          white,
          angle + (side < 0 ? Math.PI : 0),
        );
        tube(-0.525, 0.329, -0.804, 0.496, 0.012, chrome, 0.047 * side);
        tube(0.525, 0.329, 0.321, 0.591, 0.012, chrome, 0.046 * side);
        tube(0.393, 1.056, 0.325, 1.012, 0.015, metal, side * 0.169);
        bar(0.336, 1.011, 0.209 * side, 0.017, 0.017, 0.095, chrome);
        tube(-0.525, 0.329, -0.155, 0.762, 0.028, blue, side * 0.056);
        tube(-0.525, 0.329, 0, 0.267, 0.035, blue, side * 0.056);
        tube(0.525, 0.329, 0.442, 0.713, 0.044, white, side * 0.055);
        bar(0.393, 1.063, 0.22 * side, 0.045, 0.043, 0.14, rubber);
        // The basket has an open top, a dark floor and wire side panels.
        bar(0.597, 0.955, side * 0.18, 0.31, 0.018, 0.018);
        bar(0.597, 0.839, side * 0.18, 0.31, 0.009, 0.009);
        bar(0.597 + side * 0.15, 0.955, 0, 0.018, 0.018, 0.373);
        bar(0.597 + side * 0.15, 0.839, 0, 0.009, 0.008, 0.36);
        for (let j = -3; j <= 3; j++)
          bar(0.597 + 0.05 * j, 0.845, side * 0.18, 0.009, 0.215, 0.009);
        for (let j = -2; j <= 2; j++)
          bar(0.597 + side * 0.15, 0.845, j * 0.06, 0.009, 0.215, 0.009);
        tube(
          -0.01,
          0.27,
          side * 0.079,
          0.268 + side * 0.124,
          0.019,
          metal,
          side * 0.103,
        );
        bar(
          side * 0.079,
          0.268 + side * 0.124,
          side * 0.142,
          0.091,
          0.027,
          0.095,
          rubber,
        );
      }
      shell(-0.285, 0.611, 0, 0.121, 0.13, 0.146, metal, -0.41);
      bar(-0.861, 0.423, 0, 0.027, 0.066, 0.053, red);
      shell(0.398, 1.091, 0, 0.085, 0.032, 0.102, metal);
      bar(0.745, 0.838, 0, 0.019, 0.071, 0.126, white);

      for (const side of [-1, 1]) {
        tube(0.34, 1.01, 0.268, 0.928, 0.007, rubber, side * 0.154);
        tube(0.268, 0.928, 0.309, 0.817, 0.007, rubber, side * 0.154);
        bar(0.354, 0.817, side * 0.154, 0.096, 0.008, 0.008, rubber);
        bar(0.402, 0.817, side * 0.076, 0.008, 0.008, 0.156, rubber);
      }
      tube(0.578, 0.719, 0.464, 0.643, 0.022, metal);
      bar(-0.155, 0.762, 0, 0.049, 0.046, 0.139);
      bar(0.442, 0.713, 0, 0.054, 0.059, 0.146);
      bar(0.597, 0.733, 0, 0.31, 0.023, 0.375, 0x175baf);
      bar(0.433, 0.842, 0, 0.067, 0.092, 0.114, metal);
      tube(-0.315, 0.295, -0.407, 0.012, 0.019, metal, 0.105);
      bar(-0.405, 0.012, 0.106, 0.042, 0.023, 0.16, metal);
      bar(0.397, 1.063, 0, 0.032, 0.031, 0.4, metal);
      bar(-0.267, 0.304, 0.069, 0.533, 0.067, 0.036, white);
      tube(0, 0.269, -0.155, 0.764, 0.069, white);
      tube(-0.146, 0.746, -0.185, 0.904, 0.036, metal);
      tube(-0.01, 0.274, 0.172, 0.38, 0.088, white);
      tube(0.164, 0.374, 0.44, 0.735, 0.088, white);
      tube(0.452, 0.681, 0.395, 1.07, 0.046, metal);
      tube(0.457, 0.654, 0.421, 0.866, 0.074, blue);
      pole(...at(0, 0.269), 0.177, 0.175, 0.177, blue, angle, Math.PI / 2);
      round(...at(-0.21, 0.906), 0.131, 0.055, 0.119, rubber, angle);
      round(...at(-0.117, 0.916), 0.096, 0.039, 0.047, rubber, angle);
    }
  }
  for (const { mesh } of [
    wheels,
    parts,
    shade,
    rods,
    curves,
    rims,
    tires,
    ovals,
    decals,
  ]) {
    if (mesh.count > mesh.instanceMatrix.count) throw Error("单车批次容量不足");
    mesh.computeBoundingSphere();
  }
}
