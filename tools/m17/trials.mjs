import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  hydrodynamics,
  atRest,
  mixControls,
  groundVelocity,
} from "../../packages/vessel/hydrodynamics.ts";
import { westLayout } from "../../packages/geo/west.ts";
import { paths } from "../../packages/geo/paths.ts";
import { createBoat } from "../../packages/geo/motion.ts";
import { ground, boundary } from "../../packages/geo/index.ts";
import { profile } from "../../packages/vessel/profile.ts";

const out = "out/m17/";
await mkdir(out, { recursive: true });
const solver = hydrodynamics();
const dt = 1 / 60,
  duration = 24,
  n = duration / dt;
const cases = [
  ["coast", "直航滑停", "全推力前进 8 秒，随后断推滑行。", () => 0, 0],
  [
    "port",
    "左回转",
    "直航 4 秒后持续左转，保持前进。",
    (t) => (t < 4 ? 0 : 1),
    0,
  ],
  [
    "starboard",
    "右回转",
    "直航 4 秒后持续右转，保持前进。",
    (t) => (t < 4 ? 0 : -1),
    0,
  ],
  [
    "zigzag",
    "交替转向",
    "直航 4 秒后每 4 秒换向。这里使用定时操纵。",
    (t) => (t < 4 ? 0 : Math.floor(t / 4) % 2 ? 0.65 : -0.65),
    0,
  ],
  [
    "cross",
    "横流漂移",
    "东向均匀流 0.25 m/s，油门与直航滑停试验相同。",
    () => 0,
    0.25,
  ],
  ["reverse", "倒航", "倒车 8 秒，随后断推滑行。", () => 0, 0],
];
const round = (x) => +x.toFixed(6);
const fields = [
  "t_s",
  "east_m",
  "north_m",
  "heading_deg",
  "surge_mps",
  "sway_mps",
  "yaw_degps",
  "port_N",
  "starboard_N",
  "ground_mps",
  "energy_J",
  "port_cmd",
  "starboard_cmd",
  "east_current_mps",
  "north_current_mps",
];
const series = [];
const summary = {
  kind: "synthetic, no measured data",
  parameters: solver.parameters,
  stepSeconds: dt,
  durationSeconds: duration,
  trials: {},
};
for (const [id, name, note, steer, east] of cases) {
  const current = { east, north: 0 };
  let s = atRest();
  const data = [];
  for (let i = 0; i <= n; i++) {
    const t = i * dt,
      turn = steer(t),
      throttle = t < 8 || turn !== 0 ? (id === "reverse" ? -1 : 1) : 0;
    const cmd = mixControls(throttle, turn);
    const v = groundVelocity(s, current);
    const row = [
      t,
      s.x,
      -s.z,
      (-s.yaw * 180) / Math.PI,
      s.u,
      s.v,
      (s.r * 180) / Math.PI,
      s.port,
      s.starboard,
      Math.hypot(v.east, v.north),
      solver.energy(s),
      cmd.port,
      cmd.starboard,
      east,
      0,
    ];
    assert.ok(row.every(Number.isFinite));
    data.push(row.map(round));
    if (i < n) s = solver.step(s, cmd, dt, current);
  }
  const csv =
    [fields, ...data].map((row) => row.join(",")).join("\r\n") + "\r\n";
  await writeFile(out + id + ".csv", csv);
  const last = data.at(-1);
  summary.trials[id] = {
    endEast: last[1],
    endNorth: last[2],
    peakSOG: Math.max(...data.map((r) => r[9])),
    finalYawRate: last[6],
    csvSHA256: createHash("sha256").update(csv).digest("hex"),
  };
  series.push({ id, name, note, data });
}
const coast = series[0].data;
summary.coastAfter8s = round(coast.at(-1)[2] - coast[480][2]);
summary.driftEast = series[4].data.at(-1)[1] - coast.at(-1)[1];
assert.equal(summary.driftEast, 6);
assert.ok(
  Math.abs(series[1].data.at(-1)[1] + series[2].data.at(-1)[1]) < 0.0001,
);
await writeFile(
  "docs/evidence/m17-trials.json",
  JSON.stringify(summary, null, 2) + "\n",
);

// Visit the whole mapped ring. Only test the 4 m approach, not a claim
// that a route from a public path to this particular start point exists.
const map = JSON.parse(await readFile("scenes/seu-lake/map.json"));
const site = westLayout(map, true, true);
const g = ground(
  map,
  new Int32Array(
    Uint8Array.from(await readFile("scenes/seu-lake/terrain.bin")).buffer,
  ),
  site,
);
const roads = paths(g);
const parts = JSON.parse(await readFile("out/m11/parts.json"));
const boat = createBoat(g, roads, profile(parts.levels[0].parts), "hydro");
const counts = {},
  stations = [];
let length = 0;
for (const [i, a] of g.lake.entries()) {
  const b = g.lake[(i + 1) % g.lake.length],
    u = b[0] - a[0],
    v = b[1] - a[1],
    len = Math.hypot(u, v);
  const steps = Math.ceil(len);
  for (let j = 0; j < steps; j++) {
    const f = (j + 0.5) / steps,
      x = a[0] + u * f,
      z = a[1] + v * f;
    const sign =
      boundary(x + (0.04 * v) / len, z - (0.04 * u) / len, g.lake).d > 0
        ? 1
        : -1;
    const X = x + (4 * sign * v) / len,
      Z = z - (4 * sign * u) / len;
    const reason = boat.plan(X, Z, true).reason;
    const name = !reason
      ? "通过模拟检查"
      : reason.split("挡住")[0].split("，")[0];
    counts[name] = (counts[name] ?? 0) + 1;
    stations.push([round(x), round(z), name, round(X), round(Z)]);
  }
  length += len;
}
assert.ok(
  stations.length > 2800 &&
    counts["木栏杆"] > 0 &&
    counts["玻璃栏杆"] > 0 &&
    counts["栈道扶手"] > 0,
);
const survey = {
  metres: round(length),
  stations: stations.length,
  offset: 4,
  source:
    "estimated shoreline, 4 m inland perpendicular approach, not field clearance",
  counts,
};
await writeFile(
  "docs/evidence/m17-shore.json",
  JSON.stringify(survey, null, 2) + "\n",
);
const payload = JSON.stringify({
  fields,
  series,
  parameters: solver.parameters,
  survey,
  stations,
  coast: g.lake,
}).replaceAll("<", "\\u003c");
const html = await readFile("tools/m17/trials.html", "utf8");
await writeFile(
  "out/SEU-Lake-Physics.html",
  html.replace(/\/\*DATA\*\/\s*null/, () => payload),
);
console.log({
  drift: summary.driftEast,
  coast: summary.coastAfter8s,
  counts,
  stations: stations.length,
});
