import {
  formation,
  course,
  progress,
  exportTracks,
} from "../../packages/vessel/formation.ts";
import { ground, boundary } from "../../packages/geo/index.ts";
import { westLayout } from "../../packages/geo/west.ts";
import map from "../../scenes/seu-lake/map.json" with { type: "json" };
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const g = ground(
  map,
  new Int32Array(
    Uint8Array.from(await readFile("scenes/seu-lake/terrain.bin")).buffer,
  ),
  westLayout(map, true, true),
);
const sim = formation(),
  results = [];
const round = (x) => Number(x.toFixed(5));
// The first leg is a cold start. The next six exercise both directions
// of every transition, including collapse of the lateral spacing.
for (const pattern of [
  "楔形",
  "横队",
  "纵队",
  "楔形",
  "纵队",
  "横队",
  "楔形",
]) {
  sim.change(pattern);
  let separation = Infinity,
    shore = Infinity,
    maxError = 0,
    maxSpeed = 0;
  for (let j = 0; j < 160; j++) {
    sim.advance(0.1);
    const frame = sim.frames.at(-1);
    separation = Math.min(separation, frame.separation);
    for (const b of frame.boats) {
      shore = Math.min(shore, -boundary(b.x, b.z, g.lake).d);
      maxError = Math.max(maxError, b.error);
      maxSpeed = Math.max(maxSpeed, b.speed);
    }
  }
  assert.ok(shore > 15 && separation > 1.5 && maxError < 0.5);
  results.push({
    pattern,
    endSeconds: sim.time,
    minSpacingM: round(separation),
    minShoreM: round(shore),
    peakErrorM: round(maxError),
    peakSog: round(maxSpeed),
  });
}
let previous = progress(sim.read());
let minShoreM = Infinity;
while (!sim.done) {
  sim.advance(0.1);
  const f = sim.read();
  assert.ok(progress(f) + 0.0001 >= previous);
  previous = progress(f);
  for (const b of f.boats)
    minShoreM = Math.min(minShoreM, -boundary(b.x, b.z, g.lake).d);
  assert.ok(minShoreM > 15);
}
const end = sim.read();
sim.advance(100);
assert.deepEqual(sim.read(), end);
assert.ok(
  previous > 0.999 && end.boats.every((b) => b.speed < 0.01 && b.error < 0.05),
);
const csv = exportTracks(sim.frames);
await mkdir("out/m19", { recursive: true });
await writeFile("out/m19/formation.csv", csv);
const summary = {
  source: "synthetic 5-vessel formation, still water, 10 Hz",
  course,
  results,
  finalLegMinShoreM: round(minShoreM),
  endProgress: previous,
  maxArrivalSpeed: Math.max(...end.boats.map((b) => b.speed)),
  maxArrivalError: Math.max(...end.boats.map((b) => b.error)),
  exportFrames: sim.frames.length,
  sha256: createHash("sha256").update(csv).digest("hex"),
};
await writeFile(
  "docs/evidence/m19-formation.json",
  JSON.stringify(summary, null, 2) + "\n",
);
console.table(results);
