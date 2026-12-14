import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { hash } from "../m9/bundle.mjs";
import { verify } from "./freeze.mjs";
const seal = verify(),
  frozen = seal.inputs;
const evidence = async (name) =>
  JSON.parse(await readFile("docs/evidence/" + name + ".json"));
const { gallery, trace, frozen: version } = await evidence("m14-gallery");
const holdout = await evidence("m14-holdout"),
  fit = await evidence("m10-fit");
const perf = await evidence("m13-performance"),
  coverage = await evidence("m13-coverage"),
  cache = await evidence("m13-cache");
const assembly = await evidence("m13-fitting"),
  motion = await evidence("m12-motion");
const install = await evidence("m13-install"),
  tour = await evidence("m13-tour");
const effects = (await evidence("m13-effects")).filter(
  (r) => r.event === "effects",
);
const map = JSON.parse(await readFile("scenes/seu-lake/map.json"));
assert.equal(holdout.frozen, seal.sha256);
assert.equal(version, seal.sha256);
assert.equal(perf.pack, frozen.pack);
assert.equal(perf.vessel, trace.sha);
assert.equal(perf.exe, install.at(-1).exe);
assert.equal(cache.model, trace.sha);
assert.equal(motion.sha256, trace.sha);
assert.equal(effects.length, 4);
assert.equal(assembly.errors.length, 0);
assert.equal(tour.find((r) => r.event === "ready").pack, frozen.pack);
assert.ok(tour.some((r) => r.event === "tour" && r.samples.length === 7));
assert.ok((await evidence("m13-hot")).includes("空间更新"));
assert.ok((await evidence("m13-recovery")).includes("新版就绪"));
const out = "out/m14/",
  images = {},
  stamps = [];
async function image(id, file, sha) {
  const bytes = await readFile(file),
    digest = hash(bytes);
  if (sha) assert.equal(sha, digest, file);
  images[id] =
    "data:image/" +
    (file.endsWith(".jpg") ? "jpeg" : "png") +
    ";base64," +
    bytes.toString("base64");
  stamps.push({ id, file, sha256: digest });
}
for (const frame of gallery.frames)
  await image(frame.id, out + frame.file, frame.sha);
for (const frame of trace.shots)
  await image("t-" + frame.label, out + frame.file, frame.sha);
for (const name of [
  "workshop",
  "blocked",
  "bound",
  "detached",
  "medium",
  "onwater",
  "wake",
]) {
  assert.ok(assembly.images[name]);
  await image("a-" + name, "out/m13/" + name + ".png", assembly.images[name]);
}
for (const [id, path] of Object.entries({
  J23: "m9/J23",
  J29: "m9/J29",
  D27: "m10/D27",
  D12: "m10/D12",
  D37: "m14/D37",
})) {
  await image(
    "photo-" + id,
    "out/" + path + ".jpg",
    id === "D37" ? holdout.frameSha256 : undefined,
  );
}
const perfData = {};
for (const run of perf.runs) {
  const raw = await readFile("docs/evidence/m13-" + run.mode + ".json");
  assert.equal(hash(raw), run.sha256);
  const entries = JSON.parse(raw);
  perfData[run.mode] = entries
    .filter((r) => Array.isArray(r.tenths))
    .map((s) => s.tenths);
}
const chronology = install.map((row) => {
  const ready = row.reports.find((e) => e.event === "ready"),
    detail = row.reports.find((e) => e.event === row.mode),
    frame = row.reports.find((e) => e.event === "frame-sample");
  assert.ok(ready.fullscreen && frame.shadersOK && !frame.glError);
  return {
    phase: row.phase,
    version: row.version,
    origin: detail?.origin ?? ready.origin,
    ms: ready.readyMs,
    detail: ready.vessel === trace.sha ? "精细" : "中等",
    number: detail?.number,
    tree: detail?.treeHeight,
  };
});
const projection = fit.views.flatMap((v) =>
  Object.entries(v.points)
    .filter(([, p]) => p.role === "check")
    .map(([key, p]) => ({
      key,
      second: v.second,
      pct: p.percent,
      uv: p.uv,
      ref: [p.uv[0] - p.delta[0], p.uv[1] - p.delta[1]],
    })),
);
assert.equal(projection.length, fit.check.count);
const resources = {
  schema: 1,
  frozen: seal.sha256,
  sealedUTC: seal.sealedUTC,
  revision: frozen.revision,
  rollback: frozen.rollback,
  pack: frozen.pack,
  model: frozen.model,
  files: frozen.files,
  tests: perf.runs.map((r) => ({ mode: r.mode, sha256: r.sha256 })),
  localFrames: stamps,
};
await writeFile(
  out + "manifest.json",
  JSON.stringify(resources, null, 2) + "\n",
);
const d = {
  images,
  holdout,
  frames: gallery.frames,
  trace: trace.shots,
  checks: fit.check,
  projection,
  chronology,
  perf,
  perfData,
  effects: effects.map((v) => [v.fps, v.p95, v.worst, v.triangles]),
  coverage,
  cache,
  resources,
  layout: {
    outline: map.water.find((w) => w.id === map.lakeId).points,
    ponds: map.water.filter((w) => w.id !== map.lakeId).map((w) => w.points),
    buildings: map.buildings.map((w) => w.points),
    roads: map.roads.map((r) => r.points),
    launches: motion.sites.map((s) => s.p),
    denied: motion.rejected,
  },
};
const html = (await readFile("tools/m14/report.html", "utf8")).replace(
  "/*__STUDY__*/null",
  () => JSON.stringify(d).replaceAll("<", "\\u003c"),
);
assert.ok(!html.includes("/*__STUDY__*/") && html.includes(seal.sha256));
const filename = "out/SEU-Lake-M14.html";
await writeFile(filename, html);
console.log(
  filename,
  stamps.length,
  "images",
  Buffer.byteLength(html),
  "bytes",
  hash(html),
);
