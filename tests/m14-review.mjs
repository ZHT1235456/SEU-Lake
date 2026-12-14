import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { hash } from "../tools/m9/bundle.mjs";
import { old as seal } from "../tools/m15/previous.mjs";
const file = "out/SEU-Lake-M14.html",
  url = pathToFileURL(file).href;
const out = "out/m14/",
  browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 980 },
  });
  const errors = [],
    network = [],
    screens = {};
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 240));
  });
  await page.route("**/*", (r) => {
    if (r.request().url() === url) return r.continue();
    network.push(r.request().url().slice(0, 100));
    return r.abort();
  });
  page.setDefaultTimeout(5500);
  await page.goto(url);
  const $ = (s) => page.locator(s);
  const click = (s) => $(s).click();
  const tab = (i) => $("#tabs button").nth(i).click();
  async function shot(name) {
    await page.waitForTimeout(100);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      name + " overflow",
    );
    screens[name] = hash(await page.screenshot({ path: out + name + ".png" }));
  }
  await page.waitForFunction(
    () => document.getElementById("render").naturalWidth > 0,
  );
  assert.deepEqual(errors, []);
  const stats = await page.evaluate(async () => {
    const inspect = async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return [img.naturalWidth, img.naturalHeight];
    };
    const dimensions = {};
    for (const [name, src] of Object.entries(d.images))
      dimensions[name] = await inspect(src);
    return {
      dimensions,
      count: scenes.flat().length,
      missing: scenes
        .flat()
        .filter(([id]) => !(d.images[id] || d.images["photo-" + id])),
      frozen: d.resources.frozen,
      model: d.perf.vessel,
      samples: d.perf.samples,
      runs: d.perf.rows.length,
      failed: d.perf.rows.filter((r) => !r.pass).length,
    };
  });
  assert.equal(stats.frozen, seal.sha256);
  const perf = JSON.parse(await readFile("docs/evidence/m13-performance.json"));
  assert.equal(stats.model, perf.vessel);
  assert.equal(stats.runs, perf.rows.length);
  assert.equal(stats.samples, perf.samples);
  assert.equal(stats.failed, perf.rows.filter((r) => !r.pass).length);
  assert.deepEqual(stats.missing, []);
  assert.equal(Object.keys(stats.dimensions).length, 41);
  assert.equal(stats.count, 37);
  const draft = process.argv.includes("--draft");
  assert.ok(stats.runs >= (draft ? 22 : 31));
  await shot("review");
  await click("#focus button:nth-child(4)");
  assert.match(await $("#findings").innerText(), /翼楼角.*17\.92/);
  assert.equal(await $("#overlay circle").count(), 2);
  await click("[data-frac='50']");
  await $("#slide").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await $("#slide").inputValue(), "51");
  await click("#thumbs button:nth-child(5)");
  assert.ok(await $("#slide").isHidden());
  assert.match(await $("#detail").innerText(), /0 \/ 7/);
  await click("#focus button:nth-child(4)");
  assert.equal(await $("#overlay rect").count(), 1);
  await shot("holdout");
  for (let i = 0; i < 4; i++) {
    await tab(i);
    const buttons = $("#thumbs button");
    for (let j = 0; j < (await buttons.count()); j++) {
      await buttons.nth(j).click();
      await $("#render").evaluate((img) => img.decode());
      assert.ok(await $("#title").innerText());
    }
  }
  await tab(4);
  await click("#mapButtons button:nth-child(2)");
  assert.equal(await $("#points tbody tr").count(), 19);
  await shot("space");
  await tab(5);
  assert.equal(await $("#runs tbody tr").count(), stats.runs);
  await shot("frames");
  await $("#run").selectOption("0");
  assert.equal(await $("#runs tbody tr.selected").count(), 1);
  assert.ok((await $("#plot polyline").getAttribute("points")).length > 1000);
  await tab(6);
  assert.equal(await $("#install tbody tr").count(), 5);
  assert.match(await $("#digests").innerText(), new RegExp(seal.sha256));
  await page.setViewportSize({ width: 390, height: 844 });
  for (let i = 0; i < 7; i++) {
    await tab(i);
    await page.evaluate(() => scrollTo(0, 0));
    if (i < 4) await $("#render").evaluate((img) => img.decode());
    await shot("mobile-" + i);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
  const checks = {
    frozen: seal.sha256,
    report: hash(await readFile(file)),
    offline: true,
    browser: browser.version(),
    dimensions: stats.dimensions,
    views: stats.count,
    runs: stats.runs,
    failed: stats.failed,
    errors,
    requests: network,
    screens,
  };
  await writeFile(
    draft ? "out/m14/review-draft.json" : "docs/evidence/m14-review.json",
    JSON.stringify(checks, null, 2) + "\n",
  );
  console.log(
    "Offline comparison",
    stats.count,
    stats.runs,
    "measurements",
    stats.failed,
    "flagged",
  );
} finally {
  await browser.close();
}
