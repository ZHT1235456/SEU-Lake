import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { start } from "../tools/asset-server/server.mjs";
const assets = await start();
let browser, app;
try {
  app = await preview({
    root: "apps/desktop",
    preview: { host: "127.0.0.1", port: 1420, strictPort: true },
  });
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.setDefaultTimeout(45000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (msg) => {
    if (
      msg.type() === "error" &&
      !msg.text().includes("Failed to load resource")
    )
      errors.push(msg.text());
  });
  await page.goto("http://127.0.0.1:1420/");
  await page.getByText("本机服务 · 已校验").waitFor();
  await page.waitForFunction(
    () => document.querySelector("canvas").width === 960,
  );
  await mkdir("out", { recursive: true });
  await page.screenshot({ path: "out/west.png" });
  await page.mouse.move(500, 270);
  await page.mouse.down();
  await page.mouse.move(570, 280);
  await page.keyboard.press("Escape");
  assert.equal(
    await page.evaluate(() =>
      document.querySelector("canvas").hasPointerCapture(1),
    ),
    false,
  );
  await page.mouse.up();
  await page.keyboard.press("r");
  await page.getByRole("button", { name: "贴水" }).click();
  assert.equal(await page.locator("h1").innerText(), "贴水观澜");
  await page.getByRole("button", { name: "俯瞰" }).click();
  await page.waitForTimeout(1700);
  await page.screenshot({ path: "out/above.png" });
  assert.equal(await page.locator("#info").isVisible(), false);
  if(process.argv.includes('--effects'))for(let i=0;i<4;i++){
    await page.goto("http://127.0.0.1:1420/?fx="+i)
    await page.getByText("本机服务 · 已校验").waitFor()
    await page.waitForTimeout(900)
    await page.screenshot({path:"out/effect-"+i+".png"})
  }
  assert.deepEqual(errors, []);
  console.log(
    "Preview rendered; served manifest, camera presets and Escape verified.",
  );
} finally {
  await browser?.close();
  await app?.close();
  assets.closeAllConnections();
  assets.close();
}
