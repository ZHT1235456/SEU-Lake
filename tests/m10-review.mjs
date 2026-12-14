import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    offline: true,
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("request", (r) => {
    if (/^https?:/i.test(r.url())) errors.push(r.url());
  });
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 120));
  });
  await page.goto(pathToFileURL("out/SEU-Lake-M10.html").href);
  await page.waitForSelector("#D27", { timeout: 10000 });
  const find = (selector) => page.locator(selector);
  async function dimensions() {
    const r = await page.evaluate(async () => {
      const imgs = [...document.querySelectorAll("#stage img")];
      await Promise.all(imgs.map((i) => i.decode()));
      const { width, height } = document
        .getElementById("stage")
        .getBoundingClientRect();
      return {
        width,
        height,
        ok: imgs.every(
          (i) =>
            i.naturalWidth > 0 &&
            Math.abs(i.naturalWidth / i.naturalHeight - width / height) < 0.005,
        ),
        scroll: document.documentElement.scrollWidth - innerWidth,
      };
    });
    assert.ok(
      r.width > 300 && r.height > 140 && r.ok && r.scroll === 0,
      JSON.stringify(r),
    );
  }
  const screenshot = (name) =>
    page.screenshot({ path: "out/m10/" + name + ".png", fullPage: true });
  const tabs = find("#nav button");
  assert.equal(await tabs.count(), 7);
  await dimensions();
  await screenshot("review");
  await find("#wing").click();
  assert.match(await find("#selection").textContent(), /画外|超出/);
  await find("#all").click();
  await find("#all").click();
  assert.equal(await find("#points circle").count(), 12);
  await find("#stage").press("ArrowRight");
  assert.equal(await find("#range").inputValue(), "53");
  let count = 0;
  for (let i = 0; i < 7; i++) {
    await tabs.nth(i).click();
    const times = find("#times button");
    const n = await times.count();
    for (let j = 0; j < Math.max(n, 1); j++) {
      if (n) await times.nth(j).click();
      await dimensions();
      if (i !== 6) {
        await find("#base").click();
        await dimensions();
        await find("#only").click();
        assert.equal(await find("#range").inputValue(), "0");
        await find("#reset").click();
      }
      count++;
    }
  }
  assert.equal(count, 13);
  const box = await find("#stage").boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.78, box.y + box.height / 2);
  await page.mouse.up();
  assert.equal(await find("#range").inputValue(), "78");
  await screenshot("shift");
  await tabs.first().click();
  await page.setViewportSize({ width: 390, height: 844 });
  await dimensions();
  await screenshot("mobile");
  assert.deepEqual(errors, []);
  console.log(
    "M10 · offline",
    count,
    "matched views, markers, slider, mouse, keyboard, phone and desktop",
  );
} finally {
  await browser.close();
}
