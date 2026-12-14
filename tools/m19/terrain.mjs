import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { ground } from "../../packages/geo/index.ts";
import { refineBank, westLayout } from "../../packages/geo/west.ts";
import map from "../../scenes/seu-lake/map.json" with { type: "json" };
// Compare to the unsplit, 20 m tile scan, including shared edges. Use exactly
// the same triangle coordinates and insertion order on each side of the test.
const raw = new Int32Array(
  Uint8Array.from(await readFile("scenes/seu-lake/terrain.bin")).buffer,
);
const site = westLayout(map, true, true),
  g = ground(map, raw, site),
  points = refineBank(raw, site);
const tiles = new Map();
const probes = [];
for (let i = 0; i < points.length; i += 6) {
  const a = Math.floor((points[i] + points[i + 2] + points[i + 4]) / 60000);
  const b = Math.floor((points[i + 1] + points[i + 3] + points[i + 5]) / 60000);
  const id = a * 10000 + b;
  if (!tiles.has(id)) tiles.set(id, []);
  tiles.get(id).push(i * 1.5);
  if (i % 600 === 0) probes.push([points[i] / 1000, points[i + 1] / 1000]);
}
const p = g.xyz;
function coarse(x, z) {
  const candidates =
    tiles.get(Math.floor(x / 20) * 10000 + Math.floor(z / 20)) ?? [];
  for (const j of candidates) {
    const u = x - p[j],
      v = z - p[j + 2],
      a = p[j + 3] - p[j],
      b = p[j + 5] - p[j + 2],
      c = p[j + 6] - p[j],
      d = p[j + 8] - p[j + 2];
    const det = a * d - b * c,
      s = (u * d - v * c) / det,
      t = (v * a - u * b) / det;
    if (s >= -1e-5 && t >= -1e-5 && s + t <= 1.00001)
      return p[j + 1] * (1 - s - t) + p[j + 4] * s + p[j + 7] * t;
  }
  return 0;
}
for (let i = 0; i < 3000; i++) {
  probes.push([-101 + ((i * 1.5283) % 38), 139 + ((i * 3.8133) % 61)]);
  probes.push([-14 + ((i * 4.4171) % 112), 136 + ((i * 5.76891) % 303)]);
}
for (let u = -100; u <= 80; u += 2)
  for (let z = 140; z <= 206; z += 2) probes.push([u, z]);
const time = (fn) => {
  const start = performance.now();
  const values = probes.map(([x, z]) => fn(x, z));
  return { values, ms: +(performance.now() - start).toFixed(3) };
};
const before = time(coarse),
  after = time(g.height);
assert.deepEqual(after.values, before.values);
const result = {
  probes: probes.length,
  mismatches: 0,
  coarseQueryMs: before.ms,
  indexedQueryMs: after.ms,
};
console.log(result);
await writeFile(
  "docs/evidence/m19-height.json",
  JSON.stringify(result, null, 2) + "\n",
);
