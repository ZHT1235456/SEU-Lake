import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 930 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  await page.goto(pathToFileURL("out/SEU-Lake-M11.html").href);
  const tabs = page.locator("#nav button");
  assert.equal(await tabs.count(), 5);
  const check = async () => {
    const result = await page.evaluate(async () => {
      const a = document.querySelector("#left"),
        b = document.querySelector("#right");
      await Promise.all([a.decode(), b.decode()]);
      return {
        ratio:
          a.naturalWidth / a.naturalHeight - b.naturalWidth / b.naturalHeight,
        scroll: document.documentElement.scrollWidth - innerWidth,
        size: b.src.length,
      };
    });
    assert.ok(Math.abs(result.ratio) < 0.001);
    assert.equal(result.scroll, 0);
    return result.size;
  };
  await check();
  await page.screenshot({ path: "out/m11/review.png", fullPage: true });
  for (let i = 0; i < 5; i++) {
    await tabs.nth(i).click();
    const size = await check();
    await page.click("#matte");
    assert.notEqual(await check(), size);
    assert.match(await page.locator("#rt").textContent(), /灰模/);
    await page.click("#matte");
    assert.equal(await check(), size);
    await page.click("#base");
    await check();
  }
  await tabs.first().click();
  await page.click("#wing");
  assert.match(await page.locator("#selection").textContent(), /超出/);
  await page.setViewportSize({ width: 390, height: 844 });
  await check();
  await page.click("nav a");
  await page.waitForFunction(() => window.study?.rigs.length === 3, null, {
    timeout: 15000,
  });
  await page.click("#angles button:last-child");
  assert.equal(await page.locator("#BowHatch").inputValue(), "74");
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    ),
    0,
  );
  assert.deepEqual(errors, []);
  console.log(
    "Five offline pairs, clay toggle, baseline, markers, phone and vessel link verified",
  );
} finally {
  await browser.close();
}
