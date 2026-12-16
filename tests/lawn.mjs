import { preview } from "vite";
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const root = "out/lawn/";
await mkdir(root, { recursive: true });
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
  const shot = async (name) => {
    await page.waitForTimeout(1370);
    await page.screenshot({
      path: root + name + ".jpg",
      quality: 93,
      type: "jpeg",
    });
    console.log(name);
    assert.deepEqual(errors, []);
  };
  await page.goto("http://127.0.0.1:1420/");
  await page.waitForFunction(
    () =>
      document.querySelector("#places")?.options.length === 10 ||
      document.querySelector("#info")?.textContent.includes("错误"),
    undefined,
    { timeout: 55000 },
  );
  const key = (k) => page.keyboard.press(k);

  await page.selectOption("#places", { label: "大草坪 · 望图书馆" });
  await key("h");
  await shot("lawn-view");
  for (const [value, name] of [
    ["5", "covered"],
    ["2", "restored"],
  ]) {
    await key("h");
    await page.click("#climate");
    await page.selectOption("#weather", value);
    await page.click("#climate");
    await key("h");
    await shot(name);
  }
  await key("h");
  await page.locator("[data-mode]").first().click();
  await key("h");
  await shot("lawn-walk");
  await page.mouse.move(710, 410);
  await page.mouse.down();
  await page.mouse.move(710, 545, { steps: 6 });
  await page.mouse.up();
  await shot("blades");
  await key("h");
  await page.selectOption("#places", { label: "图书馆 · 全景" });
  await key("h");
  await shot("lawn-aerial");
  await page.goto("about:blank");
  await page.close();
} finally {
  server.httpServer.closeAllConnections();
  await server.close();
  await browser?.close();
}
