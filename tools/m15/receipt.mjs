// Compare this machine's original outputs with the delivery snapshot.
// New builds and measurements can differ. Never replace an existing receipt.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { hash } from "../m9/bundle.mjs";
import { seal, sha256 } from "./verified.mjs";

const json = (p) => JSON.parse(readFileSync(p));
const db = "docs/evidence/";
const target = db + "m15.2-build.json";
const results = ["tour", "locked", "water"].map(
  (k) => db + "m15.2-" + k + ".json",
);
for (const log of results) {
  const rows = json(log);
  assert.equal(rows[0].reconstruction, "west-m15.2");
  assert.equal(rows[0].fullscreen, true);
  assert.ok(rows.some((r) => r.shadersOK && r.glError === 0));
}
const frames = json("out/m15/m15-frames.json");
assert.equal(frames.length, 17);
assert.ok(frames.every((v) => v.gl === 0));
const sources = seal.files
  .filter(
    ({ path }) =>
      path.startsWith("apps/") ||
      path.startsWith("packages/") ||
      path.startsWith("scenes/") ||
      path.startsWith("out/m11/") ||
      path.startsWith("out/m15/textures/") ||
      path === "tools/desktop.mjs",
  )
  .map((row) => row.path);
const files = [
  ...sources,
  ...results,
  db + "m15.2-tones.json",
  db + "m15-review.json",
  "out/SEU-Lake-M15.2.exe",
  "out/SEU-Lake-M15.html",
  "out/m15/m15-frames.json",
  "out/m15/m13-frames.json",
  "tools/m15/report.html",
  "tools/m15/report.mjs",
  "tools/m15/camera.js",
  "tools/m15/camera.mjs",
]
  .sort()
  .map((path) => {
    const bytes = readFileSync(path);
    return { path, bytes: bytes.length, sha256: hash(bytes) };
  });
const record = {
  scene: "west-m15.2",
  baseline: sha256,
  video: seal.plan.video,
  files,
};
if (process.argv.includes("--write")) {
  writeFileSync(target, JSON.stringify(record, null, 2) + "\n", { flag: "wx" });
}
assert.deepEqual(json(target), record);
console.log("M15.2 verified", files.length, "files");
