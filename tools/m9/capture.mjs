import { assetPath } from "../asset-paths.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import { bundle, hash, output, read, json, save } from "./bundle.mjs";
import { repeat } from "./repeat.mjs";

const index = await json("index.json");
const chunk = 131072;
const files = new Map();
const names = [
  "material.json",
  "map.json",
  "terrain.bin",
  "launch.glb",
  "east.glb",
];
for (const name of names)
  files.set(name, await readFile("scenes/seu-lake/" + name));
assert.equal(hash(files.get("map.json")), index.mapSHA256);
assert.equal(hash(files.get("terrain.bin")), index.terrainSHA256);
function manifest() {
  const entries = names.map((name) => {
    const body = files.get(name),
      chunks = [];
    for (let i = 0; i < body.length; i += chunk)
      chunks.push(hash(body.subarray(i, i + chunk)));
    return { name, bytes: body.length, sha: hash(body), chunks };
  });
  return {
    schema: 2,
    chunk,
    files: entries,
    id: hash(JSON.stringify(entries)),
  };
}
const script = await bundle("probe");
const originalPackage = manifest().id;
const html = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const base = "http://127.0.0.1:1420/";
const asset = "http://127.0.0.1:47163/";
const page = await browser.newPage();
const errors = [];
let requests = 0;
page.on("pageerror", (e) => errors.push(e.message));
// Intercept requests inside a new Playwright context. No local server or user DB.
await page.route("**/*", async (route) => {
  const url = route.request().url();
  if (url === base)
    return route.fulfill({ contentType: "text/html", body: html });
  if (url.startsWith(asset)) {
    requests++;
    const parsed = new URL(url),
      pos = Number(parsed.searchParams.get("chunk")) * chunk;
    const body = files.get(parsed.pathname.slice(1));
    if (body)
      return route.fulfill({
        headers: { "access-control-allow-origin": base.slice(0, -1) },
        body: body.subarray(pos, pos + chunk),
        contentType: "application/octet-stream",
      });
  }
  errors.push(url);
  return route.abort();
});
const start = async () => {
  await page.goto(base);
  await page.addScriptTag({ content: script });
};
const shoot = () =>
  page.evaluate((shots) => window.capture(shots), index.shots);
const test = (m, online, experimental = false) =>
  page.evaluate((args) => window.testPack(...args), [m, online, experimental]);
try {
  await start();
  const originals = await shoot();
  await start();
  const again = await shoot();
  const captures = [];
  for (const [i, { image, ...row }] of originals.entries()) {
    assert.ok(row.eyeAboveWalk > 0, row.id);
    const bytes = Buffer.from(image.split(",")[1], "base64");
    assert.deepEqual(again[i].matrix, row.matrix);
    assert.deepEqual(again[i].projection, row.projection);
    assert.equal(
      hash(Buffer.from(again[i].image.split(",")[1], "base64")),
      hash(bytes),
      row.id,
    );
    await writeFile(output + row.id + ".png", bytes);
    captures.push({ ...row, sha256: hash(bytes) });
    console.log(row.id, "height above V0.1", row.eyeAboveWalk, "m");
  }
  await save("cameras.json", captures);
  const trials = [];
  for (const [name, filename, experimental] of [
    ["boat", output + "generated/boat.glb", false],
    ["optimized", assetPath("USV_textured.opt.glb"), true],
  ]) {
    files.set("launch.glb", await readFile(filename));
    const m = manifest();
    if (experimental) await assert.rejects(() => test(m, true), /模型外链/);
    const online = await test(m, true, experimental);
    if (experimental) {
      assert.equal(online.images.length, 4);
      assert.equal(online.decoded, 4);
    } else {
      assert.deepEqual(online.lids, ["BowHatch", "SternHatch"]);
      assert.ok(online.numbered);
    }
    await start();
    const before = requests;
    await page.context().setOffline(true);
    const offline = await test(m, false, experimental);
    assert.equal(requests, before);
    assert.deepEqual(offline, online);
    await page.context().setOffline(false);
    trials.push({
      name,
      experimental,
      bytes: m.files[3].bytes,
      online,
      offlineIdentical: true,
      offlineRequests: 0,
    });
    console.log(name, online.parts, online.images, online.decoded);
  }
  assert.deepEqual(errors, []);
  const studies = {};
  for (const name of ["boat", "west", "east"]) {
    const b = await read("generated/" + name + ".glb");
    studies[name] = { sha256: hash(b), bytes: b.length };
  }
  const result = {
    revision: index.revision,
    basePackage: originalPackage,
    annotationRepeat: repeat(index),
    map: index.mapSHA256,
    terrain: index.terrainSHA256,
    views: hash(await readFile("tools/m9/views.json")),
    browser: browser.version(),
    identicalAfterReload: true,
    captures,
    studies,
    trials,
  };
  await save("checks.json", result);
  await writeFile(
    "docs/evidence/m9-capture.json",
    JSON.stringify(result, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
