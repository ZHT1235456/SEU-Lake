import * as T from "three";
import { bikeParts } from "./bike-parts.ts";

const ice = 0xabeaff,
  pearl = 0xf9faf8,
  rim = 0x93e4ff,
  graphite = 0x202632,
  rubber = 0x171a20,
  wire = 0xb8c3c8,
  alloy = 0x97abba,
  amber = 0xf7ac2d;
export const pedalAxle = 0.525;
const hubY = 0.323;

// 2026-12-16 13:23 clip, 00:01–00:12, and the rear three-quarter photograph.
export function campusBike() {
  const {
    exposure,
    add,
    box,
    rod,
    tube,
    ring,
    fender,
    mark,
    sideMark,
    finish,
  } = bikeParts();
  for (const s of [-1, 1]) {
    exposure(0);
    const x = pedalAxle * s,
      y = hubY;
    ring(x, y, 0.302, 0.021, rubber);
    ring(x, y, 0.281, 0.0125, rim);
    for (const d of [-1, 1]) {
      ring(x, y, 0.289, 0.0026, ice, d * 0.0105);
      ring(x, y, 0.305, 0.0012, 0x46484b, d * 0.0202);
    }
    const hub = s > 0 ? 0.05 : 0.036;
    rod([x, y, -0.049], [x, y, 0.049], hub, s > 0 ? graphite : alloy, 18);
    rod([x, y, -0.066], [x, y, 0.066], 0.015, wire, 10);
    for (const d of [-1, 1]) {
      rod(
        [x, y, d * 0.03],
        [x, y, d * 0.036],
        hub + 0.005,
        s > 0 ? rubber : wire,
        20,
      );
      rod([x, y, d * 0.059], [x, y, d * 0.069], 0.011, graphite, 6);
    }
    // Alternate the flange and spoke angle to make crossing pairs.
    for (let j = 0; j < 32; j++) {
      const t = (j * Math.PI) / 16,
        d = j % 2 ? -1 : 1;
      const a = t + (j % 4 < 2 ? 1 : -1) * 0.56;
      rod(
        [x + hub * Math.cos(a), y + hub * Math.sin(a), d * 0.032],
        [x + 0.277 * Math.cos(t), y + 0.277 * Math.sin(t), 0],
        0.00145,
        wire,
        4,
      );
    }
    exposure(1);
    fender(x, y, 0.347, 0.032, s > 0 ? 1.03 : 0.52, s > 0 ? 3.1 : 3.21, ice);
  }
  // The rear mudguard projects beyond the triangular stays. The reflector is
  // fitted into the end, with no sign across the open spokes.
  box([-0.865, 0.425, 0], [0.031, 0.056, 0.067], ice, 0.014, -0.28);
  box([-0.88, 0.43, 0], [0.016, 0.043, 0.056], 0xc92629, 0.008, -0.28);
  box([-0.887, 0.435, 0], [0.006, 0.024, 0.039], 0xf4523f, 0.002, -0.28);
  for (const s of [-1, 1]) {
    const z = s * 0.052;
    tube(
      [
        [-0.525, hubY, z],
        [-0.696, 0.364, z],
        [-0.824, 0.402, s * 0.032],
        [-0.846, 0.437, s * 0.025],
      ],
      0.011,
      ice,
    );
    tube(
      [
        [-0.525, hubY, z],
        [-0.444, 0.397, z],
        [-0.297, 0.571, s * 0.049],
        [-0.193, 0.686, s * 0.025],
      ],
      0.013,
      ice,
    );
    tube(
      [
        [-0.525, hubY, z],
        [-0.392, 0.298, s * 0.061],
        [-0.194, 0.279, s * 0.052],
        [-0.064, 0.267, s * 0.028],
      ],
      0.015,
      ice,
    );
    tube(
      [
        [0.525, hubY, z],
        [0.475, 0.454, z],
        [0.438, 0.63, z],
        [0.414, 0.702, s * 0.031],
        [0.411, 0.706, 0],
      ],
      0.0158,
      pearl,
    );
    rod([0.525, hubY, z], [0.194, 0.389, 0.026 * s], 0.0047, ice, 6);
    rod([0.525, hubY, z], [0.487, 0.34, z], 0.014, alloy);
  }
  const gradient = (_x: number, y: number) =>
    new T.Color(ice).lerp(
      new T.Color(pearl),
      T.MathUtils.smoothstep(y, 0.48, 0.746),
    );
  // Low straight oval beam, fading from the blue bottom bracket into the ivory head.
  const a = new T.Vector3(-0.067, 0.267, 0),
    b = new T.Vector3(0.418, 0.774, 0);
  const slope = Math.atan2(b.y - a.y, b.x - a.x);
  // Subdivide the long faces so the fade stays near the head tube.
  const frame = new T.CylinderGeometry(
    0.041,
    0.038,
    b.distanceTo(a),
    18,
    14,
  ).scale(1, 1, 0.845);
  add(
    frame.rotateZ(slope - Math.PI / 2),
    gradient,
    (a.x + b.x) / 2,
    (a.y + b.y) / 2,
    0,
  );
  sideMark("哈啰校园", [0.192, 0.538, 0.0358], 0.276, 0.041, slope);
  mark(
    "东南大学",
    [0.15, 0.554, 0],
    0.205,
    0.034,
    [Math.cos(slope), Math.sin(slope), 0],
    [0, 0, -1],
  );
  rod([-0.065, 0.263, 0], [-0.19, 0.727, 0], 0.029, ice, 16);
  sideMark("HELLO CAMPUS", [-0.141, 0.546, 0.0305], 0.196, 0.03, -1.307);
  rod([0.429, 0.653, 0], [0.382, 0.905, 0], 0.037, pearl, 18);
  rod([0.41, 0.758, 0], [0.382, 0.91, 0], 0.04, pearl, 16);
  rod([0.386, 0.89, 0], [0.367, 0.996, 0], 0.026, alloy);
  rod([0.383, 0.9, 0], [0.38, 0.924, 0], 0.035, graphite);
  // Enclosed chain, pearlescent chainring trim and open platform pedals.
  const ax = -0.065,
    ay = 0.267;
  rod([ax, ay, -0.081], [ax, ay, 0.087], 0.069, ice, 24);
  box([-0.303, 0.295, 0.075], [0.505, 0.094, 0.035], pearl, 0.016, -0.114);
  rod([ax, ay, 0.063], [ax, ay, 0.097], 0.094, pearl, 32);
  rod([ax, ay, 0.096], [ax, ay, 0.1], 0.075, 0xb3eced, 28);
  ring(ax, ay, 0.077, 0.003, graphite, 0.1);
  mark(
    "爪印",
    [-0.277, 0.291, 0.094],
    0.262,
    0.083,
    [0.994, -0.114, 0],
    [0.114, 0.994, 0],
  );
  for (const s of [-1, 1]) {
    const px = ax + s * 0.102,
      py = ay + 0.112 * s,
      z = s * 0.156;
    rod([ax, ay, 0.07 * s], [ax, ay, 0.115 * s], 0.021, graphite);
    rod([ax, ay, 0.11 * s], [px, py, 0.11 * s], 0.013, graphite, 8);
    rod([px, py, 0.109 * s], [px, py, 0.21 * s], 0.009, graphite);
    for (const dir of [-1, 1]) {
      box([px + 0.042 * dir, py, z], [0.012, 0.021, 0.108], rubber, 0.004);
      box([px, py, z + 0.048 * dir], [0.087, 0.022, 0.011], rubber, 0.004);
      box([px + 0.048 * dir, py, z], [0.003, 0.011, 0.071], amber, 0.001);
    }
  }
  rod([-0.416, 0.307, -0.056], [-0.416, 0.307, -0.085], 0.033, graphite);
  rod([-0.416, 0.307, -0.073], [-0.508, 0.013, -0.174], 0.009, graphite);
  box([-0.508, 0.012, -0.175], [0.061, 0.024, 0.03], rubber, 0.006);

  // Lock behind the seat post with a blank inset in place of an unlock code.
  box([-0.307, 0.622, 0], [0.071, 0.094, 0.126], graphite, 0.02, -0.46);
  box([-0.285, 0.68, 0], [0.11, 0.031, 0.098], graphite, 0.015, -0.31);
  box([-0.278, 0.695, 0], [0.094, 0.006, 0.081], wire, 0.003, -0.31);
  box([-0.277, 0.699, 0], [0.087, 0.006, 0.075], rubber, 0.003, -0.31);
  box([-0.277, 0.704, 0], [0.037, 0.005, 0.037], 0x596671, 0.002, -0.31);
  rod([-0.185, 0.71, 0], [-0.22, 0.854, 0], 0.017, graphite, 14);
  rod([-0.181, 0.694, 0], [-0.19, 0.728, 0], 0.031, graphite, 16);
  box([-0.202, 0.708, -0.042], [0.075, 0.013, 0.012], graphite, 0.005, 0.4);
  box([-0.22, 0.836, 0], [0.138, 0.043, 0.093], rubber, 0.018);
  exposure(0.16);
  const seat = new T.Shape();
  seat.moveTo(-0.361, 0);
  seat.bezierCurveTo(-0.36, -0.147, -0.284, -0.122, -0.194, -0.064);
  seat.bezierCurveTo(-0.13, -0.024, -0.062, -0.057, -0.062, 0);
  seat.bezierCurveTo(-0.062, 0.057, -0.13, 0.024, -0.194, 0.064);
  seat.bezierCurveTo(-0.284, 0.122, -0.36, 0.147, -0.361, 0);
  const pad = new T.ExtrudeGeometry(seat, {
    depth: 0.033,
    bevelSegments: 3,
    bevelSize: 0.012,
    bevelThickness: 0.022,
    curveSegments: 7,
  }).rotateX(-Math.PI / 2);
  const v = pad.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      z = v.getZ(i);
    v.setY(
      i,
      v.getY(i) +
        0.018 * T.MathUtils.smoothstep(-x, 0.215, 0.375) -
        1.7 * z * z,
    );
  }
  pad.computeVertexNormals();
  add(pad, 0x32343b, 0, 0.852, 0);
  box([-0.373, 0.881, 0], [0.005, 0.021, 0.118], pearl, 0.002);
  mark("扫码骑行", [-0.377, 0.882, 0], 0.099, 0.016, [0, 0, 1], [0, 1, 0]);
  // Tall swept-back bars, with the brake cables looping down to the fork.
  box([0.363, 0.986, 0], [0.119, 0.071, 0.085], ice, 0.021, -0.13);
  box([0.363, 1.022, 0], [0.046, 0.005, 0.05], 0x65727d, 0.002, -0.13);
  for (const s of [-1, 1]) {
    tube(
      [
        [0.371, 0.986, 0],
        [0.371, 0.992, 0.073 * s],
        [0.362, 1.065, 0.133 * s],
        [0.327, 1.093, 0.179 * s],
        [0.271, 1.093, 0.288 * s],
      ],
      0.0135,
      graphite,
      22,
    );
    rod([0.333, 1.093, 0.17 * s], [0.271, 1.093, 0.294 * s], 0.02, rubber, 16);
    rod([0.345, 1.091, 0.152 * s], [0.333, 1.093, 0.175 * s], 0.024, graphite);
    tube(
      [
        [0.339, 1.086, s * 0.165],
        [0.381, 1.054, s * 0.167],
        [0.369, 1.041, s * 0.21],
        [0.338, 1.032, s * 0.269],
      ],
      0.007,
      graphite,
    );
    tube(
      [
        [0.373, 1.054, 0.171 * s],
        [0.39, 0.959, 0.163 * s],
        [0.325, 0.834, 0.118 * s],
        [0.345, 0.744, 0.046 * s],
        [0.431, 0.677, 0.045 * s],
      ],
      0.0037,
      rubber,
    );
  }
  exposure(1);
  // Open lattice basket with a broad upper lip and a dark slatted base.
  box([0.425, 0.813, 0], [0.081, 0.142, 0.126], graphite, 0.011, 0.062);
  box([0.606, 0.761, 0], [0.264, 0.02, 0.303], ice, 0.009);
  box([0.606, 0.774, 0], [0.235, 0.009, 0.272], 0x1c2934, 0.004);
  for (let j = -3; j <= 3; j++)
    box([0.606 + j * 0.03, 0.779, 0], [0.0018, 0.002, 0.256], alloy, 0);
  box([0.469, 0.848, 0], [0.015, 0.181, 0.31], ice, 0.005, 0.062);
  for (const s of [-1, 1]) {
    rod([0.461, 0.855, 0.079 * s], [0.484, 0.855, 0.079 * s], 0.008, alloy, 8);
    for (const [y, x, z] of [
      [0.763, 0.131, 0.151],
      [0.834, 0.14, 0.162],
      [0.906, 0.149, 0.174],
    ]) {
      box([0.606, y, z * s], [2 * x + 0.009, 0.014, 0.009], ice, 0.004);
      box([0.606 + s * x, y, 0], [0.011, 0.014, 2 * z + 0.004], ice, 0.004);
    }
    for (let i = -1; i <= 1; i++) {
      rod(
        [0.606 + i * 0.065, 0.766, 0.151 * s],
        [0.606 + i * 0.075, 0.906, 0.174 * s],
        0.005,
        ice,
        6,
      );
      if (s === 1)
        rod([0.738, 0.762, i * 0.078], [0.761, 0.94, i * 0.09], 0.005, ice, 6);
    }
    rod([0.738, 0.76, 0.151 * s], [0.768, 0.961, 0.18 * s], 0.007, ice);
    rod([0.475, 0.76, 0.151 * s], [0.457, 0.907, 0.174 * s], 0.007, ice);
    rod([0.756, 0.908, 0.174 * s], [0.768, 0.961, 0.18 * s], 0.006, ice);
  }
  box([0.766, 0.952, 0], [0.014, 0.038, 0.36], ice, 0.006, -0.16);
  box([0.758, 0.951, 0], [0.003, 0.022, 0.316], pearl, 0.001, -0.16);
  mark("规范停车", [0.755, 0.952, 0], 0.125, 0.019, [0, 0, 1], [0.16, 1, 0]);
  box([0.747, 0.802, 0], [0.018, 0.044, 0.058], graphite, 0.009, -0.14);
  box([0.758, 0.802, 0], [0.007, 0.034, 0.045], 0xcbd3d3, 0.003, -0.14);
  return finish();
}
