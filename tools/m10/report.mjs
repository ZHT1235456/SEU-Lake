import { readFile, writeFile } from "node:fs/promises";
import { hash } from "../m9/bundle.mjs";
import fit from "../../docs/evidence/m10-fit.json" with { type: "json" };
import capture from "../../docs/evidence/m10-spatial.json" with { type: "json" };
import ties from "./ties.json" with { type: "json" };
import assert from "node:assert/strict";
const load = async (file, expected) => {
  const bytes = await readFile("out/" + file);
  if (expected) assert.equal(hash(bytes), expected);
  const type = file.endsWith(".png") ? "png" : "jpeg";
  return "data:image/" + type + ";base64," + bytes.toString("base64");
};
assert.equal(fit.revision, capture.revision);
assert.equal(fit.revision, ties.revision);
const views = {};
const m11 = process.argv.includes("--m11")
  ? JSON.parse(await readFile("docs/evidence/m11-frames.json"))
  : null;
if (m11) assert.equal(m11.layout, capture.layout);
for (const [i, shot] of capture.shots.entries()) {
  const { id } = shot;
  const finish = m11?.color.find((s) => s.id === id);
  if (m11 && !finish) continue;
  const clay = m11?.clay.find((s) => s.id === id);
  const m10 = capture.current.records[i],
    m8 = capture.baseline.records[i];
  const b = fit.views.find((v) => id === "D" + v.second);
  const near = fit.shoreline.near.find((v) => id === "D" + v.second);
  const p = b?.points || {};
  if (near || id === "J23") {
    const observed = near
      ? ties.near.find((r) => r.second === near.second)
      : null;
    const uv = observed
      ? [observed.stoneLeft, observed.stoneRight]
      : ties.rockCentresJ23;
    const d = near ? near.deltaPx : fit.shoreline.J23.deltaPx;
    uv.forEach((point, j) => {
      const diff = near ? d[j] : d.slice(j * 2, j * 2 + 2);
      p["stone" + j] = {
        uv: point.map((v, k) => v + diff[k]),
        delta: diff,
        role: "near",
        percent: (Math.hypot(...diff) / (near ? 960 : 920)) * 100,
      };
    });
  }
  assert.equal(m10.id, id);
  assert.equal(m8.id, id);
  views[id] = {
    ...shot,
    points: p,
    time: m10.time,
    ref: /^[JD]/.test(id)
      ? await load((id.startsWith("D") ? "m10/" : "m9/") + id + ".jpg")
      : null,
    before: finish
      ? await load("m10/m10-" + id + ".png", m10.sha256)
      : await load("m10/m8-" + id + ".png", m8.sha256),
    current: finish
      ? await load("m11/" + finish.file, finish.sha256)
      : await load("m10/m10-" + id + ".png", m10.sha256),
    clay: clay ? await load("m11/" + clay.file, clay.sha256) : null,
    exposure: finish?.exposure,
  };
}
const model = {
  views,
  revision: m11?.revision ?? fit.revision,
  finish: !!m11,
  fit: fit.fit,
  check: fit.check,
  marks: capture.current.spatial.marks,
  before: capture.current.spatial.control,
  after: capture.moved.spatial.control,
  shifted: m11
    ? null
    : await load("m10/shift-close.png", capture.moved.records[0].sha256),
};
const read = (name) => readFile("tools/m10/" + name, "utf8");
const page = (await read("review.html"))
  .replaceAll("M10", m11 ? "M11" : "M10")
  .replace("<!--DATA-->", () =>
    JSON.stringify(model).replaceAll("<", "\\u003c"),
  );
const code = await read("review.js");
const html = page.replace("<!--RUN-->", () => "<script>" + code + "</script>");
await writeFile(m11 ? "out/SEU-Lake-M11.html" : "out/SEU-Lake-M10.html", html);
console.log(
  "Local comparison",
  Object.keys(views).length,
  "views,",
  Math.round(Buffer.byteLength(html) / 1024 ** 2),
  "MiB",
);
