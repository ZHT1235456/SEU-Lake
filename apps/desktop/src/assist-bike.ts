import * as T from "three";
import { bikeParts, type Point } from "./bike-parts.ts";
const cyan = 0x35d3ff,
  trim = 0x259cd9,
  navy = 0x305377,
  dark = 0x172d48,
  steel = 0xc5d1d6,
  black = 0x20232a,
  rubber = 0x15171c,
  ivory = 0xf6f6ed;
export const assistAxle = 0.525;
const hubY = 0.214;

// 10:52 video, 00:06–00:17 front, 00:28–00:41 rider and rear, 00:44 footwell.
export function assistBike() {
  const {
    exposure,
    add,
    rod,
    box,
    ring,
    tube,
    mould,
    fender,
    sideMark,
    finish,
  } = bikeParts();
  exposure(0);
  const f = assistAxle,
    b = -f;
  for (const s of [-1, 1]) {
    const x = f * s,
      y = hubY;
    ring(x, y, 0.17, 0.044, rubber);
    ring(x, y, 0.134, 0.012, black);
    const radius = s > 0 ? 0.047 : 0.1;
    rod([x, y, -0.047], [x, y, 0.047], radius, black, 24);
    for (let j = 0; j < 10; j++) {
      const t = (j * Math.PI) / 5;
      rod(
        [x + Math.cos(t) * radius * 0.85, y + Math.sin(t) * radius * 0.85, 0],
        [x + Math.cos(t + 0.105) * 0.134, y + Math.sin(t + 0.105) * 0.134, 0],
        0.01,
        black,
        6,
      );
    }
    for (const d of [-1, 1]) {
      ring(x, y, 0.171, 0.002, 0x33363d, 0.043 * d);
      ring(x, y, 0.136, 0.003, 0x454851, 0.023 * d);
      rod(
        [x, y, 0.046 * d],
        [x, y, 0.052 * d],
        radius * 0.81,
        s > 0 ? 0x505565 : dark,
        18,
      );
      rod([x, y, 0.05 * d], [x, y, 0.103 * d], 0.018, black);
      rod([x, y, 0.096 * d], [x, y, 0.111 * d], 0.012, steel, 6);
      for (let j = 0; j < 5; j++) {
        const t = j * Math.PI * 0.4;
        const u = x + Math.cos(t) * radius * 0.63,
          v = y + Math.sin(t) * radius * 0.63;
        rod([u, v, 0.052 * d], [u, v, 0.055 * d], 0.0038, steel, 6);
      }
    }
  }
  exposure(0.95);
  fender(f, hubY, 0.258, 0.067, 0.49, 2.94, navy);
  fender(b, hubY, 0.256, 0.079, 0.48, 3.28, navy);
  exposure(0.1);
  box([-0.779, 0.203, 0], [0.012, 0.032, 0.082], 0xcd3925, 0.005, 0.09);
  for (const s of [-1, 1]) {
    const z = 0.082 * s;
    rod([f, hubY, z], [0.444, 0.534, z], 0.018, steel, 14);
    rod([f, hubY, z], [0.485, 0.37, z], 0.026, black, 14);
    rod([0.489, 0.352, z], [0.483, 0.377, z], 0.027, rubber, 14);
    box(
      [0.506, 0.297, s * 0.108],
      [0.019, 0.062, 0.008],
      0xffac35,
      0.004,
      0.247,
    );
    // Ribbed reinforcement at the fork and brake cable.
    rod([0.495, 0.336, z], [0.571, 0.428, 0.054 * s], 0.014, navy);
    rod([0.491, 0.35, z], [0.434, 0.428, 0.051 * s], 0.012, navy);
    tube(
      [
        [0.438, 0.553, z],
        [0.434, 0.397, 0.112 * s],
        [0.435, 0.277, 0.118 * s],
        [0.505, 0.221, 0.104 * s],
      ],
      0.004,
      black,
    );
    rod([b, hubY, z], [-0.183, 0.19, z], 0.028, black);
    rod([-0.551, 0.217, s * 0.092], [-0.548, 0.49, s * 0.103], 0.015, steel);
    rod(
      [-0.551, 0.211, s * 0.093],
      [-0.55, 0.272, s * 0.094],
      0.026,
      black,
      12,
    );
    const coil: Point[] = [];
    for (let i = 0; i <= 100; i++) {
      const a = (i * Math.PI) / 5;
      coil.push([
        -0.55 + 0.027 * Math.cos(a),
        0.25 + 0.00223 * i,
        s * (0.095 + i * 0.00008 + 0.027 * Math.sin(a)),
      ]);
    }
    tube(coil, 0.0074, trim, 100);
    rod([-0.548, 0.453, s * 0.102], [-0.548, 0.49, s * 0.102], 0.036, dark, 12);
  }
  rod([0.442, 0.509, -0.096], [0.442, 0.509, 0.096], 0.022, black);
  exposure(0.75);
  // Turquoise sill and recessed footwell with two pale skid strips.
  mould(
    [
      [0.121, -0.023, 0.25, 0.133],
      [0.138, -0.021, 0.288, 0.16],
      [0.18, -0.019, 0.297, 0.179],
      [0.203, -0.02, 0.281, 0.177],
    ],
    cyan,
    0.34,
  );
  mould(
    [
      [0.195, -0.018, 0.284, 0.172],
      [0.206, -0.018, 0.281, 0.171],
      [0.212, -0.018, 0.27, 0.165],
    ],
    navy,
    0.32,
  );
  for (const x of [-0.007, 0.108]) {
    box([x, 0.213, 0], [0.044, 0.007, 0.262], steel, 0.003);
    for (const z of [-0.12, 0.12])
      rod([x, 0.214, z], [x, 0.218, z], 0.004, black, 8);
  }
  // The shield rises from the footboard. Its outer and inner skins share
  // the same sweep from the floor to the steering column.
  mould(
    [
      [0.151, 0.195, 0.07, 0.134],
      [0.194, 0.203, 0.072, 0.179],
      [0.258, 0.238, 0.043, 0.185],
      [0.38, 0.268, 0.054, 0.198],
      [0.507, 0.322, 0.077, 0.216],
      [0.635, 0.368, 0.083, 0.221],
      [0.743, 0.374, 0.086, 0.213],
      [0.791, 0.367, 0.079, 0.193],
      [0.812, 0.362, 0.073, 0.159],
      [0.82, 0.357, 0.06, 0.126],
    ],
    cyan,
    0.45,
  );
  mould(
    [
      [0.203, 0.177, 0.051, 0.159],
      [0.235, 0.195, 0.045, 0.17],
      [0.304, 0.224, 0.037, 0.175],
      [0.514, 0.27, 0.043, 0.2],
      [0.62, 0.278, 0.044, 0.202],
      [0.681, 0.266, 0.06, 0.198],
      [0.746, 0.263, 0.074, 0.193],
      [0.788, 0.278, 0.072, 0.178],
      [0.813, 0.31, 0.055, 0.147],
      [0.824, 0.328, 0.036, 0.117],
    ],
    navy,
    0.42,
  );
  box([0.205, 0.702, 0], [0.018, 0.092, 0.143], dark, 0.009, -0.21);
  for (const s of [-1, 1])
    for (const d of [-1, 1])
      rod(
        [0.199 + 0.007 * d, 0.703 + 0.031 * d, s * 0.056],
        [0.188 + 0.007 * d, 0.703 + 0.031 * d, s * 0.056],
        0.005,
        steel,
        8,
      );
  box([0.184, 0.704, 0], [0.038, 0.023, 0.044], trim, 0.009);
  box([0.168, 0.716, 0], [0.019, 0.033, 0.038], cyan, 0.008);
  box([0.228, 0.543, 0], [0.007, 0.079, 0.052], 0xffeabe, 0.003, -0.14);
  for (let j = -2; j <= 2; j++)
    box(
      [0.223 + j * 0.0014, 0.543 + j * 0.009, 0],
      [0.002, 0.003, 0.036],
      dark,
      0,
      -0.14,
    );
  box([0.206, 0.354, 0], [0.006, 0.107, 0.048], dark, 0.003, -0.15);
  // Curved seat base and wraparound side fairing.
  mould(
    [
      [0.157, -0.206, 0.088, 0.14],
      [0.225, -0.215, 0.109, 0.166],
      [0.337, -0.199, 0.099, 0.157],
      [0.449, -0.233, 0.129, 0.137],
      [0.52, -0.301, 0.19, 0.141],
      [0.649, -0.342, 0.225, 0.146],
      [0.693, -0.353, 0.238, 0.132],
    ],
    navy,
    0.46,
  );
  mould(
    [
      [0.351, -0.256, 0.074, 0.112],
      [0.458, -0.407, 0.235, 0.16],
      [0.485, -0.422, 0.263, 0.169],
      [0.613, -0.429, 0.275, 0.17],
      [0.671, -0.428, 0.27, 0.164],
      [0.687, -0.437, 0.235, 0.153],
    ],
    cyan,
    0.39,
  );
  box([-0.698, 0.588, 0], [0.027, 0.058, 0.173], dark, 0.013);
  box([-0.713, 0.59, 0], [0.014, 0.037, 0.155], 0xffe7cf, 0.007);
  box([-0.702, 0.531, 0], [0.032, 0.029, 0.143], black, 0.008);
  sideMark("哈啰蓝鲸号", [-0.414, 0.592, 0.172], 0.354, 0.054);
  sideMark("鲸纹", [-0.434, 0.516, 0.172], 0.346, 0.067);
  sideMark("哈啰蓝鲸号", [0.269, 0.38, 0.201], 0.114, 0.024);
  exposure(0.29);
  // One-piece cushion with a wraparound grab rail and a dark welt.
  mould(
    [
      [0.665, -0.384, 0.266, 0.151],
      [0.69, -0.383, 0.278, 0.161],
      [0.7, -0.382, 0.28, 0.157],
    ],
    dark,
    0.53,
  );
  mould(
    [
      [0.684, -0.385, 0.268, 0.156],
      [0.694, -0.382, 0.284, 0.165],
      [0.743, -0.379, 0.284, 0.163],
      [0.773, -0.377, 0.264, 0.151],
      [0.786, -0.383, 0.211, 0.118],
      [0.792, -0.387, 0.13, 0.079],
    ],
    0x526e8c,
    0.72,
  );
  tube(
    [
      [-0.52, 0.635, -0.145],
      [-0.61, 0.687, -0.17],
      [-0.696, 0.706, -0.149],
      [-0.718, 0.712, -0.092],
      [-0.718, 0.712, 0.092],
      [-0.696, 0.706, 0.149],
      [-0.61, 0.687, 0.17],
      [-0.52, 0.635, 0.145],
    ],
    0.016,
    trim,
    36,
  );
  // Deployed side stand.
  rod([-0.202, 0.194, -0.129], [-0.202, 0.194, -0.19], 0.024, dark);
  rod([-0.202, 0.194, -0.182], [-0.314, 0.012, -0.284], 0.011, black);
  box([-0.314, 0.011, -0.284], [0.081, 0.022, 0.04], black, 0.006);
  exposure(1);
  // 00:09.9 shows a short rigid, D-shaped recess on the apron. The curved
  // lip has vertical slots and the sidewalls carry horizontal ribs.
  // Split the arc at the drain slots. Each section stays on the curved
  // surface instead of stretching a flat, triangulated panel across the recess.
  function band(
    start: number,
    span: number,
    low: number,
    high: number,
    divisions: number,
  ) {
    const curve = [
      [0, low],
      [0.009, low],
      [0.009, high],
      [0, high],
      [0, low],
    ].map(([dr, y]) => new T.Vector2(0.177 + dr + 0.04 * (y - 0.543), y));
    add(new T.LatheGeometry(curve, divisions, start, span), navy, 0.57);
  }
  const step = Math.PI / 7;
  band(0, Math.PI, 0.543, 0.591, 56);
  band(0, Math.PI, 0.646, 0.69, 56);
  for (let i = 0; i <= 7; i++) {
    const a = Math.max(0, i - 0.375),
      b = Math.min(7, i + 0.375);
    band(a * step, (b - a) * step, 0.591, 0.646, (b - a) * 8);
  }
  for (const y of [0.545, 0.69]) {
    const path: Point[] = [];
    const r = y > 0.6 ? 0.186 : 0.18;
    for (let j = 0; j <= 24; j++)
      path.push([
        0.57 + r * Math.sin((j * Math.PI) / 24),
        y,
        r * Math.cos((j * Math.PI) / 24),
      ]);
    tube(path, 0.008, navy, 30);
  }
  box([0.506, 0.543, 0], [0.192, 0.021, 0.354], navy, 0.01);
  rod([0.57, 0.533, 0], [0.57, 0.554, 0], 0.18, navy, 32);
  box([0.433, 0.617, 0], [0.037, 0.147, 0.361], navy, 0.014);
  box([0.455, 0.673, 0], [0.007, 0.017, 0.118], 0xffd347, 0.002);
  for (const s of [-1, 1]) {
    box([0.498, 0.616, 0.177 * s], [0.155, 0.147, 0.017], navy, 0.006);
    for (const y of [0.564, 0.607, 0.65, 0.689])
      box([0.505, y, 0.187 * s], [0.141, 0.009, 0.01], dark, 0.004);
    rod([0.454, 0.65, 0.045 * s], [0.462, 0.65, 0.045 * s], 0.009, steel, 8);
  }
  // Only the light rounded surface above the tray is visible beneath the snow.
  mould(
    [
      [0.552, 0.588, 0.122, 0.133],
      [0.581, 0.586, 0.14, 0.142],
      [0.683, 0.584, 0.143, 0.141],
      [0.722, 0.583, 0.126, 0.123],
      [0.756, 0.581, 0.083, 0.085],
      [0.768, 0.581, 0.034, 0.035],
    ],
    ivory,
    0.95,
  );

  box([0.471, 0.71, 0.084], [0.028, 0.031, 0.044], 0xa84c31, 0.009);
  // Enclosed handlebar with the instrument panel facing the rider.
  rod([0.35, 0.796, 0], [0.332, 0.938, 0], 0.068, dark, 20);
  mould(
    [
      [0.858, 0.347, 0.069, 0.076],
      [0.892, 0.34, 0.08, 0.122],
      [0.93, 0.337, 0.09, 0.2],
      [0.946, 0.333, 0.086, 0.2],
    ],
    navy,
    0.69,
  );
  mould(
    [
      [0.945, 0.333, 0.091, 0.208],
      [0.969, 0.333, 0.108, 0.218],
      [0.996, 0.341, 0.093, 0.205],
      [1.028, 0.363, 0.075, 0.163],
      [1.04, 0.366, 0.059, 0.118],
    ],
    cyan,
    0.62,
  );
  exposure(0.24);
  // Keep the inset display, bezel and indicators in the same sloping plane.
  const tilt = 0.67,
    c = Math.cos(tilt),
    t = Math.sin(tilt);
  function screen(a: number, h: number, z: number): Point {
    return [0.268 + a * c - h * t, 1.016 + a * t + h * c, z];
  }
  box(screen(0, 0, 0), [0.122, 0.02, 0.137], dark, 0.01, tilt);
  box(screen(0, 0.01, 0), [0.099, 0.008, 0.121], 0x1c2933, 0.004, tilt);
  box(screen(-0.022, 0.015, 0), [0.041, 0.005, 0.044], trim, 0.002, tilt);
  box(screen(-0.022, 0.018, 0), [0.031, 0.003, 0.034], steel, 0.0015, tilt);
  for (let i = 0; i < 4; i++)
    box(
      screen(0.024, 0.015, 0.013 * i - 0.0195),
      [0.013, 0.004, 0.006],
      0x9bdab7,
      0.002,
      tilt,
    );
  for (const s of [-1, 1]) {
    rod([0.33, 0.969, 0.188 * s], [0.33, 0.969, 0.344 * s], 0.021, rubber, 16);
    rod(
      [0.33, 0.969, 0.204 * s],
      [0.33, 0.969, 0.229 * s],
      0.028,
      s > 0 ? trim : dark,
      16,
    );
    rod([0.33, 0.969, 0.341 * s], [0.33, 0.969, 0.35 * s], 0.019, steel, 16);
    rod([0.33, 0.969, 0.35 * s], [0.33, 0.969, 0.354 * s], 0.008, black, 8);
    for (let j = 0; j < 7; j++) {
      const z = 0.24 + j * 0.014;
      rod(
        [0.33, 0.969, z * s],
        [0.33, 0.969, (z + 0.004) * s],
        0.0218,
        0x30353c,
        10,
      );
    }
    tube(
      [
        [0.369, 0.96, 0.187 * s],
        [0.397, 0.945, 0.198 * s],
        [0.414, 0.938, 0.24 * s],
        [0.411, 0.933, 0.313 * s],
      ],
      0.007,
      black,
    );
    add(new T.SphereGeometry(0.011, 8, 6), black, 0.411, 0.933, 0.313 * s);
  }
  return finish();
}
