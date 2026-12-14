import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 835 },
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.on("console", (e) => {
    if (e.type() === "error") {
      console.error(e.text().slice(0, 160));
      errors.push(e.text().slice(0, 160));
    }
  });
  page.on("request", (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url());
  });
  const shot = (name) =>
    page.screenshot({ path: "out/m9/" + name + ".png", fullPage: true });
  await page.goto(pathToFileURL("out/SEU-Lake-M9.html").href);
  await page.waitForSelector("#strip button");
  await shot("views");
  for (const id of ["J15", "J23", "J29", "D12", "D27"]) {
    await page.click('[data-shot="' + id + '"]');
    await page.waitForFunction(() =>
      ["photo", "base"].every(
        (k) => document.getElementById(k).naturalWidth > 0,
      ),
    );
    await page.click("#tags button");
    await page.click('[data-mode="split"]');
    await page.locator("#divider").press("ArrowRight");
    await page.click('[data-mode="baseline"]');
    await page.click('[data-mode="photo"]');
  }
  await page.click('[data-tab="models"]');
  for (const id of ["boat", "raw", "west", "east"]) {
    if (id !== "boat") await page.click('[data-model="' + id + '"]');
    await page.waitForSelector('#studio[data-ready="' + id + '"]', {
      timeout: 12000,
    });
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished)),
    );
    await shot("model-" + id);
    if (id === "east") {
      for (const view of ["bank", "aboard"]) {
        await page.click('[data-pose="' + view + '"]');
        await shot("east-" + view);
      }
    }
    await page.click('[data-pose="top"]');
    await page.click('[data-pose="side"]');
    await page.click('[data-pose="hero"]');
    await page.click("#next");
    await page.click("#enlarge");
    await page.locator("dialog button").click();
  }
  await page.click('[data-tab="tests"]');
  assert.equal(await page.locator("tbody tr").count(), 9);
  await page.setViewportSize({ width: 390, height: 844 });
  for (const tab of ["tests", "models", "views"]) {
    await page.click('[data-tab="' + tab + '"]');
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth),
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Offline M9 review OK · 5 cameras · 4 meshes · desktop and narrow screens",
  );
} finally {
  await browser.close();
}
