import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1240, height: 860 },
  });
  await page.goto(pathToFileURL(resolve("out/SEU-Lake-report.html")).href);
  assert.equal(await page.locator("figure:visible").count(), 1);
  assert.equal(await page.locator("img").count(), 11);
  assert.ok(
    await page.evaluate(() =>
      Array.from(document.images).every(
        (i) => i.complete && i.naturalWidth > 0,
      ),
    ),
  );
  await page.getByRole("button", { name: "艇外跟随" }).click();
  assert.equal(
    await page.locator("figure:visible img").getAttribute("alt"),
    "艇外跟随",
  );
  assert.equal(
    await page.locator("table").first().locator("tbody tr").count(),
    9,
  );
  await page.locator("summary").first().click();
  assert.ok(await page.locator("details").first().locator("table").isVisible());
  await page.screenshot({ path: "out/report.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  );
  console.log(
    "Local report: 11 embedded views, tab selection, metrics, disclosure and narrow layout OK.",
  );
} finally {
  await browser.close();
}
