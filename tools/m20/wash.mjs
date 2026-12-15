// Compare only two renders of the same simulated frame. The fixed crop
// and intensity thresholds cannot be transferred to a different camera.
import { execFileSync } from "node:child_process";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const measure = (path) => {
  const pixels = execFileSync(
    process.env.FFMPEG || "ffmpeg",
    [
      "-loglevel",
      "error",
      "-i",
      path,
      "-filter:v",
      "crop=232:132:420:300,format=gray",
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    { windowsHide: true },
  );
  assert.equal(pixels.length, 232 * 132);
  return [140, 155, 170, 185].map((threshold) => {
    const columns = [];
    for (let i = 0; i < pixels.length; i++) {
      if (pixels[i] > threshold) columns.push((i % 232) + 420);
    }
    columns.sort((a, b) => a - b);
    assert.ok(columns.length > 100);
    // Ignore a few isolated very bright flecks on the far left of the spray.
    const x = columns[Math.floor(0.02 * columns.length)];
    return {
      threshold,
      pixels: columns.length,
      x02: x,
      lengthRatio: +((655 - x) / 114).toFixed(3),
    };
  });
};
const initial = measure("docs/evidence/m20-first-wash.jpg");
const tuned = measure("docs/screenshots/library-wake.jpg");
assert.ok(tuned.every((v, i) => v.lengthRatio < initial[i].lengthRatio));
const report = {
  frame: 192,
  seconds: 8,
  source: "M20 synthetic 1280x720, same pose and throttle",
  boxXYWH: [420, 300, 232, 132],
  sternX: 655,
  projectedHullWidthAlongX: 114,
  initial,
  tuned,
};
await writeFile(
  "docs/evidence/m20-wash.json",
  JSON.stringify(report, null, 2) + "\n",
);
console.log(initial[1].lengthRatio, tuned[1].lengthRatio);
