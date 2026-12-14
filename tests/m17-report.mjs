import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
const hashes = JSON.parse(
  await readFile("docs/evidence/m17-trials.json", "utf8"),
).trials;
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1240, height: 910 },
  });
  const errors = [];
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await page.goto(pathToFileURL(resolve("out/SEU-Lake-Physics.html")).href);
  assert.deepEqual(errors, []);
  const loc = (s) => page.locator(s);
  assert.equal(await loc("#cases button").count(), 6);
  await page.screenshot({ path: "out/m17/trials.png", fullPage: true });
  for (const [i, id] of Object.keys(hashes).entries()) {
    await loc("#cases button").nth(i).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      loc("#download").click(),
    ]);
    assert.equal(download.suggestedFilename(), id + ".csv");
    assert.equal(
      createHash("sha256")
        .update(await readFile(await download.path()))
        .digest("hex"),
      hashes[id].csvSHA256,
    );
  }
  await loc("#time").fill("120");
  assert.equal(await loc("#clock").innerText(), "2.00 s");
  await loc("#play").click();
  await page.waitForTimeout(280);
  await loc("#play").click();
  assert.ok(Number(await loc("#time").inputValue()) > 120);
  await loc("#shore").click();
  await loc("#coast").click({ position: { x: 196, y: 315 } });
  assert.match(await loc("#poi").innerText(), /起点/);
  await page.screenshot({ path: "out/m17/banks.png", fullPage: true });
  await loc("#dynamics").click();
  await page.setViewportSize({ width: 390, height: 842 });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Verified six CSV downloads, seek and playback, shore lookup, mobile width and offline mode",
  );
} finally {
  await browser.close();
}
