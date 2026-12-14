import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import { bundle, hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
const base = "out/m15/",
  json = async (name) => JSON.parse(await readFile(name));
const html = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const script = await bundle("../m15/camera");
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
for (const name of Object.keys(await json(base + "textures/index.json")))
  textures[name.split(".")[0]] = await uri(
    base + "textures/" + name,
    "image/jpeg",
  );
const shots = (await json("packages/geo/field-fit.json")).views;
if (process.argv.includes("--review"))
  shots.push(...(await json(base + "held.json")).views);
shots.push(
  { key:"wire",eye:[-66.9,3.54,138.6],angles:[153,-4.6,0],vfov:48 },
  { key: "tiles", eye: [-0.926, 3.02, 157.6], angles: [182, -12, 0], vfov: 54 },
  { key: "bench", eye: [12.956, 2.66, 242.92], angles: [158, -9, 0], vfov: 51 },
  { key: "planters", eye: [32.83, 2.66, 414], angles: [140, -6, 0], vfov: 61 },
  {
    key: "launch",
    eye: [-80.25, 3.53, 173.3],
    angles: [90, -17.7, 0],
    vfov: 56,
  },
  { key: "terrace", eye: [-8, 4.2, 131], angles: [125, 10, 0], vfov: 57 },
  { key: "walk", eye: [-97.6, 3.33, 224], angles: [46, -2, 0], vfov: 59 },
);
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const errors = [];
  for (const variant of process.argv.includes("--both")
    ? ["m13", "m15"]
    : ["m15"]) {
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
    const frames = await page.evaluate((arg) => window.renderField(arg), {
      shots,
      textures: variant === "m15" ? textures : null,
      boat,
    });
    for (const f of frames) {
      assert.equal(f.gl, 0);
      const file = base + variant + "-" + f.key + ".jpg",
        b = Buffer.from(f.image.split(",")[1], "base64");
      await writeFile(file, b);
      delete f.image;
      f.sha = hash(b);
    }
    await writeFile(
      base + variant + "-frames.json",
      JSON.stringify(frames, null, 2) + "\n",
    );
    console.log(variant, frames.length, frames[0].draws, frames[0].triangles);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
