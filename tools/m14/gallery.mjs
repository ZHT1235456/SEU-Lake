import { chromium } from "playwright-core";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { bundle, hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
import { verify } from "./freeze.mjs";
import { solar } from "../../packages/geo/solar.ts";

const seal = verify(),
  out = "out/m14/";
await mkdir(out, { recursive: true });
const load = async (path) => JSON.parse(await readFile(path));
const old = await load("docs/evidence/m11-frames.json"),
  previous = await load("docs/evidence/m12-trace.json");
const review = await load("docs/evidence/m14-holdout.json");
assert.equal(review.frozen, seal.sha256);
const script = await bundle("../m14/gallery");
const source = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const { revision, deck, levels } = await load("out/m11/parts.json");
const medium = await readFile("out/m11/usv-1.glb"),
  fine = await readFile("out/m11/usv-0.glb");
const slices = [];
for (let i = 0; i < fine.length; i += 131072)
  slices.push(fine.subarray(i, i + 131072));
const data = {
  revision,
  deck,
  url: "data:model/gltf-binary;base64," + medium.toString("base64"),
  level: levels[1],
  upgrade: { ...levels[0], chunks: slices.map(hash) },
};
const shots = structuredClone(old.shots);
if (review.result.pose) {
  const [heading, pitch, roll] = review.result.pose;
  shots.push({
    ...shots.find((s) => s.id === "D27"),
    id: "D37",
    second: 37,
    heading,
    pitch,
    roll,
  });
}
function synthetic(
  id,
  eye,
  target,
  date = "2026-07-14",
  clock = "164000",
  weather = 0,
  vfov = 53,
) {
  shots.push({
    id,
    eye,
    target,
    date,
    clock,
    weather,
    vfov,
    frame: [1280, 720],
  });
}
for (const [id, month] of [
  ["spring", "04"],
  ["summer", "07"],
  ["autumn", "10"],
  ["winter", "12"],
]) {
  synthetic(
    id,
    [-79, 3.4, 172],
    [-46, 2.1, 147],
    "2026-" + month + "-14",
    "141500",
    1,
    57,
  );
}
synthetic(
  "opposite",
  [-4, 1.25, 178],
  [-75, 2, 175],
  "2026-07-14",
  "164000",
  1,
  39,
);
synthetic(
  "returning",
  [-60, 0.78, 187],
  [-74, 1.3, 172],
  "2026-07-14",
  "171500",
  0,
  49,
);
synthetic("aerial", [8, 1120, 404], [8, 0, 214], "2026-07-14", "133000", 0, 54);
synthetic(
  "rain",
  [-42, 0.83, 195],
  [58, 6, 178],
  "2026-07-06",
  "210000",
  3,
  56,
);
synthetic("fog", [20, 68, 293], [-37, 2, 136], "2026-07-06", "090000", 4, 56);
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const origin = "http://127.0.0.1:1420",
  errors = [];
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
});
// Reproduce the same rain sample on both capture pages. This context is
// isolated from Vite and from the desktop application's timing runs.
const captureSeed = 20261214;
await context.addInitScript((seed) => {
  Math.random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}, captureSeed);
const requests = [];
async function view() {
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(-370));
  });
  await page.route("**/*", (r) => {
    const url = new URL(r.request().url());
    if (url.href === origin + "/")
      return r.fulfill({ contentType: "text/html", body: source });
    if (
      url.origin === "http://127.0.0.1:47163" &&
      url.pathname === "/vessel.glb"
    ) {
      const i = +url.searchParams.get("chunk");
      requests.push(i);
      return r.fulfill({
        headers: { "Access-Control-Allow-Origin": origin },
        body: slices[i],
      });
    }
    errors.push(url.origin);
    return r.abort();
  });
  await page.goto(origin + "/");
  await page.addScriptTag({ content: script });
  return page;
}
async function save(shot, id, ext) {
  const b = Buffer.from(shot.image.split(",")[1], "base64");
  delete shot.image;
  shot.file = id + "." + ext;
  shot.sha = hash(b);
  await writeFile(out + shot.file, b);
}
const close = (a, b, tol = 1e-7) =>
  assert.ok(
    a.length === b.length && a.every((n, i) => Math.abs(n - b[i]) < tol),
    "projection mismatch " + JSON.stringify([a, b]),
  );
try {
  const first = await view();
  await first.evaluate((d) => window.prime(d), data);
  assert.deepEqual(
    requests,
    slices.map((_, i) => i),
  );
  const gallery = await first.evaluate(
    ([d, s]) => window.gallery(d, s),
    [data, shots],
  );
  await first.close();
  for (const f of gallery.frames) {
    await save(f, f.id, "jpg");
    const original = old.color.find((r) => r.id === f.id);
    if (original) {
      close(f.matrix, original.matrix);
      close(f.projection, original.projection);
      assert.equal(f.time, original.time);
    }
    const sun = solar(Date.parse(f.date + "T" + f.time + ":00Z"));
    close(f.sun, sun);
    assert.equal(f.gl, 0);
    console.log(f.id, f.season, f.time, f.triangles);
  }
  assert.deepEqual(
    gallery.frames
      .filter((s) => ["spring", "summer", "autumn", "winter"].includes(s.id))
      .map((s) => s.season),
    ["春季", "夏季", "秋季", "冬季"],
  );
  const second = await view();
  const trace = await second.evaluate((d) => window.trace(d), data);
  for (const s of trace.shots) {
    await save(s, "trace-" + s.label, "png");
    const old = previous.shots.find((v) => v.label === s.label);
    close(s.eye, old.eye);
    close(s.forward, old.forward);
  }
  assert.equal(trace.shots.length, previous.shots.length);
  assert.ok(
    trace.events.every(
      (t) => !t.wall && !t.pier && t.minHeight > 0 && (!t.track || !t.outside),
    ),
  );
  assert.ok(
    trace.mirrors.length === 4 &&
      trace.mirrors.every((m) => m.changed > 10 && m.restoredDelta === 0),
  );
  for (const t of [trace, gallery]) {
    assert.equal(t.revision, seal.inputs.revision);
    assert.equal(t.sha, levels[0].sha256);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(
    requests,
    slices.map((_, i) => i),
  );
  const record = {
    frozen: seal.sha256,
    browser: browser.version(),
    captureSeed,
    gallery,
    trace,
  };
  await writeFile(
    "docs/evidence/m14-gallery.json",
    JSON.stringify(record, null, 2) + "\n",
  );
  console.log(trace.shots.length, "trace frames", trace.mirrors);
} finally {
  await browser.close();
}
