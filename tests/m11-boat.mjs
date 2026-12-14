import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { hash } from "../tools/m9/bundle.mjs";
const out = "out/m11/";
const spec = JSON.parse(await readFile(out + "parts.json"));
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1400, height: 890 },
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.on("console", (e) => {
    if (e.type() === "error") {
      errors.push(e.text().slice(0, 120));
      console.log(errors.at(-1));
    }
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await page.goto(pathToFileURL("out/SEU-Lake-M11-Boat.html").href);
  await page.waitForFunction(
    () =>
      !!window.study ||
      !document.getElementById("load").textContent.startsWith("读取"),
    null,
    { timeout: 18000 },
  );
  assert.deepEqual(errors, []);
  const photos = {};
  for (const [i, name] of [
    "quarter",
    "bow",
    "stern",
    "profile",
    "top",
    "open",
  ].entries()) {
    await page.locator("#angles button").nth(i).click();
    await page.locator("#original").evaluate((el) => el.decode());
    const b = await page
      .locator("#canvas")
      .screenshot({ path: out + name + ".png" });
    photos[name] = hash(b);
    if (i === 0)
      await page.screenshot({ path: out + "boat.png", fullPage: true });
  }
  assert.equal(new Set(Object.values(photos)).size, 6);
  const first = await page.evaluate(() =>
    Object.fromEntries(
      Object.entries(window.study.contacts).map(([id, entries]) => [
        id,
        entries[0],
      ]),
    ),
  );
  assert.equal(first.BowHatch.id, "Crossbar");
  assert.equal(first.SternHatch.id, "SternDisc");
  assert.ok(first.BowHatch.deg > 74 && first.SternHatch.deg > 55);
  assert.match(await page.locator("#clearance").innerText(), /未检出/);
  for (const key of ["BowHatch", "SternHatch"])
    await page.locator("#" + key).press("End");
  assert.match(
    await page.locator("#clearance").innerText(),
    /中部支架.*艇尾圆盘/,
  );
  await page.screenshot({ path: out + "warning.png", fullPage: true });
  await page.click("#reset");
  const measures = await page.evaluate(() => {
    const { rigs, selectLevel, draw } = window.study;
    return rigs.map((r, i) => {
      selectLevel(i);
      const locations = () =>
        Object.fromEntries(
          r.mounts.map(({ id }) => [id, r.at(id).matrixWorld.toArray()]),
        );
      const anchors = locations();
      let maxMotion = 0;
      for (let k = 0; k <= 10; k++) {
        r.angle("BowHatch", 7.4 * k);
        r.angle("SternHatch", 5.5 * k);
        for (const [key, array] of Object.entries(locations()))
          for (const [j, v] of array.entries())
            maxMotion = Math.max(maxMotion, Math.abs(v - anchors[key][j]));
      }
      draw();
      const anchorsY = ["BowHatch", "SternHatch"].map((key) => {
        const o = r.at(key);
        const v = o.position.clone().set(0, 0, -0.22);
        o.localToWorld(v);
        return v.y;
      });
      return {
        span: r.span,
        count: r.count,
        maxMotion,
        anchorsY,
        nodes: [...r.parts.keys()],
        measured: r.measured,
      };
    });
  });
  for (const [i, r] of measures.entries()) {
    assert.equal(r.count, spec.levels[i].triangles);
    assert.equal(r.nodes.length, 10);
    assert.deepEqual(r.nodes, measures[0].nodes);
    assert.ok(r.anchorsY.every((y) => y > 0.31));
    assert.ok(r.maxMotion < 1e-6);
    assert.ok(
      r.span[0] > 0.53 &&
        r.span[0] < 0.56 &&
        r.span[2] > 1.1 &&
        r.span[2] < 1.18,
    );
  }
  await page.locator("#number").uncheck();
  await page.locator("#instruments").uncheck();
  assert.ok(
    await page.evaluate(
      () =>
        !window.study.rigs[2].at("Number_03").visible &&
        !window.study.rigs[2].at("Crossbar").visible,
    ),
  );
  assert.deepEqual(errors, []);
  await writeFile(
    "docs/evidence/m11-boat.json",
    JSON.stringify(
      {
        revision: spec.revision,
        firstPotentialContact: first,
        master: spec.masterSha256,
        levels: spec.levels.map(({ file, sha256, triangles, bytes }) => ({
          file,
          sha256,
          triangles,
          bytes,
        })),
        photos,
        measures,
        offline: true,
        browser: browser.version(),
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "M11 boat",
    measures.map(({ count, span, maxMotion }) => ({ count, span, maxMotion })),
  );
} finally {
  await browser.close();
}
