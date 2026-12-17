import { preview } from "vite";
import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const root = "out/snow/";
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
    const bytes = await page.screenshot({
      path: root + name + ".jpg",
      quality: 93,
      type: "jpeg",
    });
    console.log(name);
    assert.deepEqual(errors, []);
    return bytes.toString("base64");
  };
  await page.goto("http://127.0.0.1:1420/");
  await page.waitForFunction(
    () =>
      document.querySelector("#places option") !== null ||
      document.querySelector("#info")?.textContent.includes("错误"),
    undefined,
    { timeout: 55000 },
  );
  const key = (k) => page.keyboard.press(k);
  async function weather(value) {
    await page.click("#climate");
    await page.selectOption("#weather", value);
    await page.click("#climate");
    await key("h");
  }
  await weather("5");
  await shot("west");
  await key("l");
  await shot("library");
  await key("h");
  await page.selectOption("#places", { label: "图书馆 · 停车区" });
  await key("h");
  await shot("parking-snow");
  await key("h");
  await weather("2");
  await shot("parking-clear");
  await key("h");
  await weather("5");
  await key("h");
  await page.selectOption("#places", { label: "大草坪 · 望图书馆" });
  await key("h");
  const lawn = await shot("lawn");
  await key("h");
  await weather("2");
  const clear = await shot("clear");
  await key("h");
  await weather("5");
  const again = await shot("return");
  const values = await page.evaluate(
    async (images) =>
      Promise.all(
        images.map(async (data) => {
          const img = await createImageBitmap(
            new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], {
              type: "image/jpeg",
            }),
          );
          const ctx = new OffscreenCanvas(100, 60).getContext("2d");
          ctx.drawImage(img, 0, 0, 100, 60);
          const pixels = ctx.getImageData(10, 42, 80, 14).data;
          let sum = 0;
          for (let i = 0; i < pixels.length; i += 4) sum += pixels[i + 2];
          return Math.round((sum * 4) / pixels.length);
        }),
      ),
    [lawn, clear, again],
  );
  console.log("Lawn blue channel", values);
  assert.ok(values[0] > values[1] + 70 && Math.abs(values[0] - values[2]) < 15);
  await key("h");
  await page.selectOption("#places", { label: "图书馆 · 月牙湾" });
  await page.waitForTimeout(1300);
  await page.locator("[data-mode]").first().click();
  await page.waitForTimeout(1300);
  await page.click("#launch", { timeout: 5000 });
  await page.click("#follow");
  await key("h");
  await shot("boat");
  await key("h");
  await page.click("#climate");
  await page.locator("#hour").evaluate((e) => {
    e.value = "1170";
    e.dispatchEvent(new Event("input"));
  });
  await page.click("#climate");
  await key("h");
  await shot("night");
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
