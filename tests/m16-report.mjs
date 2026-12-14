import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";
const url = pathToFileURL("out/SEU-Lake-Compare.html").href;
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1456, height: 900 },
  });
  const errors = [],
    requests = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 220));
  });
  await page.route("**/*", (r) => {
    if (r.request().url() === url) return r.continue();
    requests.push(r.request().url().slice(0, 72));
    return r.abort();
  });
  await page.goto(url);
  const loaded = () =>
    page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => img.decode()));
      return [...document.images].every((img) => img.naturalWidth === 1280);
    });
  assert.ok(await loaded());
  const loc = (s) => page.locator(s);
  assert.equal(await loc("nav button").count(), 20);
  await page.screenshot({ path: "out/m16/report-desktop.jpg", quality: 92 });
  assert.equal(await loc("#title").innerText(), "树间望麦当劳");
  assert.equal(
    await loc("nav button")
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
    "rgb(76, 125, 44)",
  );
  const b = await loc("#stage").boundingBox();
  await page.mouse.move(b.x + b.width * 0.3, b.y + 45);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.73, b.y + 47);
  await page.mouse.up();
  assert.equal(await loc("#stage").getAttribute("aria-valuenow"), "73");
  await loc("#stage").press("ArrowLeft");
  assert.equal(await loc("#stage").getAttribute("aria-valuenow"), "71");
  let checks = 0,
    versions = 0;
  for (let i = 0; i < 20; i++) {
    await loc("nav button").nth(i).click();
    const n = await loc("#versions button").count();
    for (let j = 0; j < n; j++) {
      if (n > 1) await loc("#versions button").nth(j).click();
      assert.ok(await loaded());
      versions++;
    }
    if (await loc("#inspect").isVisible()) {
      await loc("#inspect").click();
      assert.ok((await loc("#metric").innerText()).includes("检查点"));
      checks += await loc("#dots line").count();
      assert.ok(await loc("#dots").isVisible());
      if (i === 13)
        await page.screenshot({
          path: "out/m16/report-check.jpg",
          quality: 92,
        });
    }
  }
  assert.equal(checks, 35);
  assert.ok(versions >= 20);
  await loc("summary").click();
  assert.equal(await loc("#list li").count(), 2);
  await loc("#next").click();
  await page.setViewportSize({ width: 390, height: 844 });
  await loc("nav button").nth(2).click();
  assert.ok(await loaded());
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: "out/m16/report-phone.jpg", quality: 90 });
  assert.deepEqual(errors, []);
  assert.deepEqual(requests, []);
  console.log({ checks, versions, requests, errors });
} finally {
  await browser.close();
}
