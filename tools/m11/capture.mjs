import { chromium } from "playwright-core";
import { writeFile, readFile } from "node:fs/promises";
import { bundle, hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
import baseline from "../../docs/evidence/m10-spatial.json" with { type: "json" };

const out = "out/m11/";
const script = await bundle("probe");
const html = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const base = "http://127.0.0.1:1420/";
const views = ["J23", "J29", "D27", "D12", "low"];
const samples = views.map((id) => baseline.shots.find((s) => s.id === id));
const errors = [];
async function render(clay) {
  const page = await browser.newPage();
  try {
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (e) => {
      if (e.type() === "error") {
        errors.push(e.text());
        console.log(e.text().slice(-950));
      }
    });
    await page.route("**/*", (route) => {
      if (route.request().url() === base)
        return route.fulfill({ contentType: "text/html", body: html });
      errors.push(route.request().url());
      return route.abort();
    });
    await page.goto(base);
    await page.addScriptTag({ content: script });
    const { result, spatial } = await page.evaluate(
      (shots) => window.capture(shots, "m11"),
      samples.map((s) => ({ ...s, clay })),
    );
    assert.deepEqual(spatial.launch, baseline.current.spatial.launch);
    // Compare in the persisted JSON representation, which normalizes signed zero.
    assert.deepEqual(
      JSON.parse(JSON.stringify(spatial.sections)),
      baseline.current.spatial.sections,
    );
    const records = [];
    for (const { image, ...record } of result) {
      const original = baseline.current.records.find((s) => s.id === record.id);
      for (const k of ["projection", "matrix", "time", "floor"])
        assert.deepEqual(JSON.parse(JSON.stringify(record[k])), original[k]);
      assert.equal(record.webgl, 0);
      assert.equal(record.revision, "west-m11.2");
      const b = Buffer.from(image.split(",")[1], "base64");
      const filename = (clay ? "clay-" : "color-") + record.id + ".png";
      await writeFile(out + filename, b);
      records.push({ ...record, file: filename, sha256: hash(b) });
    }
    return records;
  } finally {
    await page.close();
  }
}
try {
  const clay = await render(true),
    color = await render(false);
  assert.deepEqual(errors, []);
  for (const [i, frame] of clay.entries())
    assert.notEqual(frame.sha256, color[i].sha256);
  const evidence = {
    revision: color[0].revision,
    geometry: baseline.revision,
    layout: baseline.layout,
    browser: browser.version(),
    shots: samples,
    clay,
    color,
  };
  await writeFile(
    "docs/evidence/m11-frames.json",
    JSON.stringify(evidence, null, 2) + "\n",
  );
  console.log("M11 locked camera pairs", views);
} finally {
  await browser.close();
}
