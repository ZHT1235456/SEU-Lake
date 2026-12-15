import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { Matrix4, Vector3 } from "three";
import { boundary } from "../../packages/geo/index.ts";
import map from "../../scenes/seu-lake/map.json" with { type: "json" };
import {
  bearing,
  place,
  copingTop,
  poolId,
  shoreline,
} from "../../packages/geo/library.ts";
const p = (u, y, v) => {
  const [x, z] = place(u, v);
  return [x, y, z];
};
const shot = (key, u, y, v, yaw, pitch, roll, vfov) => ({
  key,
  eye: p(u, y, v),
  angles: [-yaw - (bearing * 180) / Math.PI, pitch, roll],
  vfov,
  date: "2026-12-15",
});
export const details = [
  shot("east", 30.78, 2.168, 26.279, 75.497, -11.071, -2.5, 34.644),
  shot("approach", 25.777, 2.112, 29.766, 71.939, -12.501, -2.417, 34.644),
  shot("mid", 20.576, 2.209, 32.339, 49.378, -11.811, -1.835, 34.644),
  shot("red", 16.286, 2.237, 34.164, 44.597, -12.188, -2.872, 34.644),
  shot("walk", 13.012, 2.22, 34.727, 49.977, -11.254, -3.679, 34.644),
  shot("paving", 0.5, 2.069, 37.221, 72.609, -10.785, -3.747, 33.866),
  shot("curve", -16.8, 2.24, 34.11, 61, -10, -1, 41),
  shot("treads", 6.5, 1.79, 19.8, 49, -6, 0, 43),
  shot("avenue", 132, 2.23, 8.09, 76, -7, 0, 41),
  shot("lawn", -14, 2.22, 34.85, -16, 0, 0, 40),
  shot("plan", 0, 89, 21, 0, -88, 0, 51),
];

// Check the matrices from the real renderer, not the input Euler angles.
// A ray reaching the rim plane inside the pool clears the projecting cap.
export async function verifyDetails(_, frames) {
  const pool = map.water.find((w) => w.id === poolId).points;
  const query = (key) => {
    const f = frames.find((t) => t.key === key);
    const inv = new Matrix4()
      .fromArray(f.matrix)
      .multiply(new Matrix4().fromArray(f.projection).invert());
    const eye = new Vector3().fromArray(f.eye);
    return (x, y, h) => {
      const dir = new Vector3(x / 640 - 1, 1 - y / 360, 0)
        .applyMatrix4(inv)
        .sub(eye);
      const p = dir.multiplyScalar((h - eye.y) / dir.y).add(eye);
      return boundary(p.x, p.z, pool).d;
    };
  };
  const round = (n) => Number(n.toFixed(3));
  const high = copingTop + shoreline.rise;
  const poses = [];
  for (const [i, key] of ["east", "approach", "mid", "red", "walk"].entries()) {
    const distance = query(key);
    const row = Array.from({ length: 129 }, (_, j) =>
      distance((j * 1279) / 128, 719, high),
    );
    const visible = row.some((d) => d > 0);
    assert.equal(visible, i < 2, key + " foreground");
    poses.push({
      seconds: [172, 177, 181, 184.54, 187.33][i],
      key,
      nearBankVisible: visible,
      leftMetres: round(row[0]),
      centreMetres: round(row[64]),
      rightMetres: round(row[128]),
      maxMetres: round(Math.max(...row)),
    });
  }
  const distance = query("paving");
  const edges = [];
  // Independent check at the rounded course dimensions on the polygonal
  // water mesh. These hand picks were also used to estimate the cross section.
  for (const [name, d, h, points] of [
    [
      "water",
      0,
      high,
      [
        [611, 302],
        [718, 396],
        [873, 492],
        [1049, 599],
        [1265, 719],
      ],
    ],
    [
      "cap",
      shoreline.cap,
      high,
      [
        [521, 273],
        [526, 316],
        [550, 365],
        [628, 445],
        [741, 566],
        [857, 675],
      ],
    ],
    [
      "inlay",
      shoreline.stripe,
      copingTop,
      [
        [389, 306],
        [344, 403],
        [330, 524],
        [334, 650],
      ],
    ],
    [
      "drain",
      shoreline.drain,
      copingTop,
      [
        [0, 652],
        [85, 507],
        [202, 375],
        [338, 274],
      ],
    ],
    [
      "grass",
      shoreline.width,
      copingTop,
      [
        [0, 434],
        [121, 360],
        [250, 294],
        [391, 234],
        [559, 194],
      ],
    ],
  ]) {
    const offsets = points.map(([x, y]) => distance(x, y, h) - d);
    const max = Math.max(...offsets.map(Math.abs));
    edges.push({ name, d, samples: points.length, maxAbs: round(max) });
    assert.ok(max < 0.2, name + " drift " + max);
  }
  const evidence = {
    revision: map.library.revision,
    note: "1280 × 720. Signed model distances in metres where rays reach the rim plane. Negative is water. Fit frames, no survey accuracy implied.",
    poses,
    paving198s: edges,
  };
  console.table(poses);
  console.table(edges);
  await writeFile(
    "docs/evidence/m20-crescent.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
}
