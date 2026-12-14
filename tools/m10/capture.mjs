import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import { bundle, hash, json } from "../m9/bundle.mjs";
import fit from "../../docs/evidence/m10-fit.json" with { type: "json" };

const out = "out/m10/";
const index = await json("index.json");
const source = (id) => index.shots.find((s) => s.id === id);
const visual = (id, change = {}) => {
  const { eye, heading, pitch, vfov, frame, clock, second, weather } =
    source(id);
  return {
    id,
    eye,
    heading,
    pitch,
    vfov,
    frame,
    clock,
    second,
    weather,
    ...change,
  };
};
const matched = (id) => {
  const {
    eye,
    angles: [heading, pitch, roll],
  } = fit.shoreline[id];
  return visual(id, { eye, heading, pitch, roll });
};
const shots = [
  matched("J29"),
  ...fit.views.map(({ second, angles: [heading, pitch, roll] }) =>
    visual("D27", {
      id: "D" + second,
      second,
      eye: fit.eye,
      vfov: fit.vfov,
      heading,
      pitch,
      roll,
    }),
  ),
  matched("J23"),
  ...fit.shoreline.near.map(({ second, angles: [heading, pitch, roll] }) =>
    visual("D12", {
      id: "D" + second,
      second,
      eye: fit.eye,
      vfov: fit.vfov,
      heading,
      pitch,
      roll,
    }),
  ),
  visual("J15", { eye: [-57.5, fit.deck + 1.65, 134.85] }),
  visual("D27", {
    id: "low",
    eye: [-43, 0.83, 187],
    heading: 17,
    pitch: 5,
    vfov: 50,
  }),
  visual("D27", {
    id: "plan",
    eye: [-28, 145, 159],
    pitch: -90,
    heading: 0,
    orthoSpan: 161,
  }),
  visual("D27", {
    id: "close",
    eye: [-73, 80, 174],
    pitch: -90,
    heading: 0,
    orthoSpan: 23,
  }),
];
const script = await bundle("probe");
const html = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const base = "http://127.0.0.1:1420/";
async function render(name, study, views, shift = null) {
  const page = await browser.newPage();
  try {
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", (route) => {
      if (route.request().url() === base)
        return route.fulfill({ contentType: "text/html", body: html });
      errors.push(route.request().url());
      return route.abort();
    });
    await page.goto(base);
    await page.addScriptTag({ content: script });
    const q = await page.evaluate(
      (args) => window.capture(...args),
      [views, study, shift],
    );
    const records = [];
    for (const { image, ...record } of study ? q.result : q) {
      const data = Buffer.from(image.split(",")[1], "base64");
      await writeFile(out + name + "-" + record.id + ".png", data);
      records.push({ ...record, sha256: hash(data) });
    }
    console.log(
      name,
      records
        .map((r) => [r.id, r.eyeAboveWalk?.toFixed(2) ?? "water"].join(" "))
        .join(", "),
    );
    return { records, spatial: q.spatial };
  } finally {
    await page.close();
  }
}
const close = (a, b, tolerance = 0.0001) =>
  assert.ok(Math.abs(a - b) < tolerance, [a, b].join());
try {
  const current = await render("m10", true, shots);
  const before = current.spatial;
  const shift = {
    control: before.control.p,
    map: JSON.parse(await readFile(out + "shift-map.json")),
    bin: (await readFile(out + "shift-terrain.bin")).toString("base64"),
  };
  const moved = await render("shift", true, shots.slice(-1), shift);
  const after = moved.spatial;
  for (const s of [before, after]) {
    assert.deepEqual(s.picks, [
      "west:shore:0",
      "west:shore:1",
      "west:north",
      "west:south",
    ]);
    assert.deepEqual(s.reordered, s.picks);
  }
  const baseline = await render("m8", false, shots);
  for (const [i, r] of current.records.entries()) {
    assert.deepEqual(r.matrix, baseline.records[i].matrix);
    assert.deepEqual(r.projection, baseline.records[i].projection);
    assert.ok(r.eyeAboveWalk === null || r.eyeAboveWalk > 0, r.id);
  }
  assert.deepEqual(moved.records[0].matrix, current.records.at(-1).matrix);
  assert.notEqual(moved.records[0].sha256, current.records.at(-1).sha256);
  assert.deepEqual(before.control.p, after.control.p);
  assert.equal(before.control.walk, null);
  assert.ok(after.control.walk > 0 && after.control.terrain > 0);
  assert.ok(before.control.hull > 0 && after.control.hull < 0);
  close(after.bank.x - before.bank.x, 2);
  for (const fn of [(q) => q.marks.west, (q) => q.launch, (q) => q.slab]) {
    const a = fn(before),
      b = fn(after);
    close(b[0] - a[0], 2);
    close(b.at(-1), a.at(-1));
  }
  for (const id of ["dining", "bridge"])
    assert.deepEqual(before.marks[id], after.marks[id]);
  assert.deepEqual(errors, []);
  const regeneration = JSON.parse(await readFile(out + "shift.json"));
  assert.ok(regeneration.restored && regeneration.incrementalMatchesFull);
  await writeFile(
    "docs/evidence/m10-spatial.json",
    JSON.stringify(
      {
        revision: fit.revision,
        layout: hash(await readFile("packages/geo/west-fit.json")),
        observations: hash(await readFile("tools/m10/ties.json")),
        browser: browser.version(),
        map: hash(await readFile("scenes/seu-lake/map.json")),
        terrain: hash(await readFile("scenes/seu-lake/terrain.bin")),
        shots,
        current,
        baseline,
        moved,
        regeneration,
      },
      null,
      2,
    ) + "\n",
  );
  console.log("Fixed point", before.control, after.control);
} finally {
  await browser.close();
}
