import { atlas } from "./atlas.mjs";
import { chromium } from "playwright-core";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { bundle, hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
const m20 = process.argv.includes("--m20");
const current = m20 || process.argv.includes("--m19");
const output = m20 ? "out/m20/" : current ? "out/m19/" : "out/m18/";
const pool = process.argv.includes("--pool");
const wakeDir = pool
  ? output + "pool/"
  : current
    ? output + "wake/"
    : "out/m17/wake/";
const base = "out/m16/",
  json = async (name) => JSON.parse(await readFile(name));
const html = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const script = await bundle("../m16/camera");
const { revision, deck, levels } = await json("out/m11/parts.json");
const uri = async (name, mime) =>
  "data:" + mime + ";base64," + (await readFile(name)).toString("base64");
const boat = {
  revision,
  deck,
  level: levels[1],
  upgrade: { ...levels[0], chunks: [] },
  url: await uri("out/m11/usv-1.glb", "model/gltf-binary"),
};
const textures = {};
for (const [name, file] of atlas())
  textures[name] = await uri(file, "image/jpeg");
const standard = (await json("packages/geo/terrace-fit.json")).views;
standard.push(
  {
    key: "close",
    eye: [-25.3, 5.27, 162.4],
    angles: [90, 6.8182, 0],
    vfov: 34,
  },
  {
    key: "night",
    eye: [-25.3, 5.27, 162.4],
    angles: [90, 6.8182, 0],
    vfov: 34,
    hour: 1185,
  },
  { key: "tiles", eye: [-0.926, 3.02, 157.6], angles: [182, -12, 0], vfov: 54 },
  { key: "bench", eye: [12.956, 2.66, 242.92], angles: [158, -9, 0], vfov: 51 },
  {
    key: "launch",
    eye: [-80.25, 3.53, 173.3],
    angles: [90, -17.7, 0],
    vfov: 56,
  },
  {
    key: "dusk",
    eye: [7.84, 7.74, 145.75],
    angles: [154, -7, 0],
    vfov: 54,
    hour: 1036,
  },
  { key: "landing", eye: [7.84, 7.74, 145.75], angles: [154, -7, 0], vfov: 54 },
);
const crescent = process.argv.includes("--crescent");
const north = process.argv.includes("--north");
const trees = process.argv.includes("--trees");
const detail = trees
  ? await import("../m20/tree-views.mjs")
  : north
    ? await import("../m20/north-views.mjs")
    : crescent
      ? await import("../m20/crescent-views.mjs")
      : process.argv.includes("--details")
        ? await import("../m20/detail-views.mjs")
        : null;
const shots = detail?.details ?? standard;
if (process.argv.includes("--review"))
  shots.push(...(await json("docs/evidence/m16-final.json")).views);
const survey = process.argv.includes("--flight");
const wake = process.argv.includes("--wake"),
  samples = process.argv.includes("--samples");
const select = process.argv.slice(2).filter((k) => !k.startsWith("--"));
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  for (const variant of [select.length ? "draft" : "lake"]) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") {
        console.error(m.text().slice(0, 550));
        errors.push(m.text().slice(-350));
      }
    });
    await page.route("**/*", (r) =>
      r.request().url() === "http://127.0.0.1:1420/"
        ? r.fulfill({ contentType: "text/html", body: html })
        : r.abort(),
    );
    await page.goto("http://127.0.0.1:1420/");
    await page.addScriptTag({ content: script });
    if (wake) {
      await mkdir(wakeDir, { recursive: true });
      await page.exposeFunction("captureFrame", (i, img) =>
        writeFile(
          wakeDir + String(i).padStart(3, "0") + ".jpg",
          Buffer.from(img.split(",")[1], "base64"),
        ),
      );
    }
    const frames = await page.evaluate((arg) => window.renderField(arg), {
      shots: select.length
        ? shots.filter((q) => select.includes(q.key))
        : shots,
      textures,
      boat,
      wake,
      pool,
      samples,
      survey,
      facade: process.argv.includes("--facade"),
    });
    if (process.argv.includes("--facade")) {
      await mkdir(output, { recursive: true });
      for (const f of frames) {
        await writeFile(
          output + "facade-" + f.name + ".jpg",
          Buffer.from(f.image.split(",")[1], "base64"),
        );
        delete f.image;
      }
      await writeFile(
        output + "facades.json",
        JSON.stringify(frames, null, 2) + "\n",
      );
      console.table(frames);
      await page.close();
      continue;
    }
    if (survey) {
      await mkdir("out/m17", { recursive: true });
      for (const f of frames) {
        await writeFile(
          "out/m17/flight-" + f.name + ".jpg",
          Buffer.from(f.image.split(",")[1], "base64"),
        );
        delete f.image;
      }
      await writeFile(
        "out/m17/flight.json",
        JSON.stringify(frames, null, 2) + "\n",
      );
      console.table(
        frames.map(({ name, delta, p99, largePercent, mean, maxBias }) => ({
          name,
          delta,
          p99,
          largePercent,
          mean,
          maxBias,
        })),
      );
      await page.close();
      continue;
    }
    if (wake) {
      const offset = pool ? 120 : 0;
      assert.equal(frames.length, samples ? (pool ? 14 : 10) : 336 + offset);
      assert.equal(frames[0].active, 0);
      assert.ok(frames.find((f) => f.frame === 72 + offset).active);
      assert.equal(frames.at(-1).active, 0);
      await writeFile(
        wakeDir + "trial.json",
        JSON.stringify(frames, null, 2) + "\n",
      );
      console.log(
        "wake",
        frames.length,
        frames.find((f) => f.frame === 129 + offset),
      );
      await page.close();
      continue;
    }
    const folder = trees
      ? "out/trees/render/"
      : north
        ? "out/m20/north/"
        : crescent
          ? "out/m20/crescent/"
          : detail
            ? "out/m20/details/"
            : base;
    if (detail) {
      await mkdir(folder, { recursive: true });
      if (!select.length) await detail.verifyDetails?.(page, frames);
    }
    for (const f of frames) {
      assert.equal(f.gl, 0);
      const file = folder + variant + "-" + f.key + ".jpg",
        b = Buffer.from(f.image.split(",")[1], "base64");
      await writeFile(file, b);
      delete f.image;
      f.sha = hash(b);
    }
    await writeFile(
      folder + variant + "-frames.json",
      JSON.stringify(frames, null, 2) + "\n",
    );
    console.log(variant, frames.length, frames[0].draws, frames[0].triangles);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
