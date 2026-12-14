import { assetPath } from "../asset-paths.mjs";
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { bundle, hash, read, json } from "./bundle.mjs";

const index = await json("index.json"),
  checks = await json("checks.json");
const routes = JSON.parse(await readFile("docs/evidence/m9-routes.json"));
assert.equal(routes.filter((r) => r.event === "routes").length, 9);
assert.equal(
  routes.find((r) => r.event === "ready")?.pack,
  checks.basePackage,
  "实机路线与复拍的场景版本不同",
);
assert.equal(checks.views, hash(await readFile("tools/m9/views.json")));
assert.equal(checks.map, index.mapSHA256);
assert.equal(checks.terrain, index.terrainSHA256);
const files = {},
  models = {};
for (const s of [...index.shots, ...index.indoor]) {
  const jpg = await read(s.id + ".jpg");
  assert.equal(hash(jpg), s.previewSHA256, s.id);
  files[s.id + ".jpg"] = "data:image/jpeg;base64," + jpg.toString("base64");
  if (s.eye) {
    const png = await read(s.id + ".png");
    assert.equal(hash(png), checks.captures.find((c) => c.id === s.id).sha256);
    files[s.id + ".png"] = "data:image/png;base64," + png.toString("base64");
  }
}
for (const [k, trial] of Object.entries(checks.studies)) {
  const glb = await read("generated/" + k + ".glb");
  assert.equal(hash(glb), trial.sha256);
  models[k] = glb.toString("base64");
}
const raw = await readFile(assetPath("USV_textured.opt.glb"));
assert.equal(hash(raw), index.models["USV_textured.opt.glb"].sha256);
assert.equal(
  hash(raw),
  checks.trials.find((t) => t.name === "optimized").online.sha,
);
models.raw = raw.toString("base64");
const mapData = await readFile("scenes/seu-lake/map.json");
assert.equal(hash(mapData), checks.map);
const map = JSON.parse(mapData);
const area = {
  lake: map.water.find((w) => w.id === map.lakeId).points,
  bridge: map.roads.find((r) => r.id === index.candidates.bridge),
  buildings: map.buildings
    .filter((b) =>
      b.points.some(([x, z]) => Math.abs(x) < 184 && z > 35 && z < 275),
    )
    .map((b) => b.points),
};
const payload = JSON.stringify({
  index,
  checks,
  files,
  models,
  area,
  routes: routes.filter((r) => r.event === "routes"),
}).replaceAll("<", "\\u003c");
const css = await readFile("tools/m9/review.css", "utf8");
const script = await bundle("review");
const html = (await readFile("tools/m9/review.html", "utf8"))
  .replace("/*style*/", () => css)
  .replace("/*app*/", () => script.replace(/<\/script/gi, "<\\/script"))
  .replace("/*data*/", () => payload);
await writeFile("out/SEU-Lake-M9.html", html);
console.log(
  "out/SEU-Lake-M9.html",
  (Buffer.byteLength(html) / 1048576).toFixed(1),
  "MiB",
);
