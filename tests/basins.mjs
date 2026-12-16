import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const server = await preview({
  root: "apps/desktop",
  preview: { host: "127.0.0.1", port: 1420, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message.slice(0, 320));
  });
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource")) {
      errors.push(m.text());
      console.log(m.text().slice(-1200));
    }
  });
  await page.goto("http://127.0.0.1:1420/");
  await page.waitForFunction(
    () =>
      document.querySelector("#places")?.options.length === 10 ||
      document.querySelector("#info")?.textContent.includes("错误"),
    undefined,
    { timeout: 55000 },
  );

  const map = page.locator("[data-mode]").nth(2);
  for (const index of [1, 2, 3]) {
    await map.click();
    await page.selectOption("#basin", { index });
    await page.locator("#drive").waitFor({ state: "visible" });
    await page.waitForTimeout(1200);
    assert.deepEqual(errors, []);
    console.log("deployed", index);
  }
  assert.deepEqual(await page.locator("[data-mode]").allTextContents(), [
    "步行",
    "飞行",
    "俯视",
  ]);
  await page.click("#retrieve");
  await page.keyboard.press("3");
  await page.waitForTimeout(1300);
  await page.locator("#map-key").waitFor({ state: "visible" });
  await page.click("#place-boat");
  await page.mouse.click(616, 268);
  await page.locator("#drive").waitFor({ state: "visible", timeout: 5000 });
  assert.deepEqual(errors, []);
  assert.equal(await map.getAttribute("aria-pressed"), "true");
  await page.keyboard.down("ArrowUp");
  await page.waitForTimeout(1400);
  await page.keyboard.up("ArrowUp");
  assert.ok(!(await page.textContent("#speed")).includes("0.0 m/s"));
  await page.click("#again");
  await page.waitForFunction(() =>
    document.querySelector("#speed").textContent.includes("0.0 m/s"),
  );
  await page.click("#follow");
  await page.click("#aboard");
  await page.click("#retrieve");
  await page.waitForSelector("#drive", { state: "hidden" });
  assert.equal(await map.getAttribute("aria-pressed"), "true");
  await page.keyboard.press("l");
  await page.waitForTimeout(1400);
  await page.locator("[data-mode]").first().click();
  await page.waitForTimeout(1300);
  await page.click("#launch", { timeout: 4000 });
  await page.waitForSelector("#drive");
  assert.equal(
    await page.locator("[data-mode]").first().getAttribute("aria-pressed"),
    "true",
  );
  await page.locator("[data-mode]").nth(1).click();
  await page.click("#retrieve");
  await page.waitForSelector("#place-boat");
  assert.deepEqual(errors, []);
  console.log("map, walk, flight, arrows, reset and retrieval passed");
} finally {
  await browser?.close();
  await server.close();
}
