import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { droneSite } from "../packages/geo/drone.ts";

const root = "out/drone/";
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
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource"))
      errors.push(m.text());
  });
  const key = (k) => page.keyboard.press(k);
  const shot = async (name) => {
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    const data = await page.screenshot({
      path: root + name + ".jpg",
      type: "jpeg",
      quality: 94,
    });
    assert.deepEqual(errors, []);
    // Count dark pixels near the focus point. The mat and paving are light.
    const mask = await page.evaluate(async (base64) => {
      const pixels = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const image = await createImageBitmap(
        new Blob([pixels], { type: "image/jpeg" }),
      );
      const ctx = new OffscreenCanvas(160, 100).getContext("2d");
      ctx.drawImage(image, 0, 0, 160, 100);
      image.close();
      const rgba = ctx.getImageData(44, 22, 72, 56).data;
      const mask = [];
      for (let i = 0; i < rgba.length; i += 4) mask.push(rgba[i + 1] < 76);
      return mask;
    }, data.toString("base64"));
    const area = mask.filter(Boolean).length;
    console.log(name, area);
    return { area, mask };
  };
  const drag = async (dx, dy) => {
    await page.mouse.move(630, 380);
    await page.mouse.down();
    await page.mouse.move(630 + dx, 380 + dy, { steps: 6 });
    await page.mouse.up();
  };
  const hint = page.locator("#drone-hint");
  const places = page.locator("#places");
  await page.goto("http://127.0.0.1:1420/");
  await places.waitFor({ timeout: 60000 });
  await places.selectOption({ label: droneSite.name });
  await page.waitForTimeout(1420);
  assert.equal(
    await page.locator("[data-mode][aria-pressed=true]").innerText(),
    "飞行",
  );
  assert.ok(await hint.isVisible());
  await shot("menu");
  await key("h");
  const front = await shot("drone");
  assert.ok(front.area > 500);
  await drag(148, -66);
  const side = await shot("side");
  assert.ok(side.area > 350);
  assert.ok(side.mask.filter((v, i) => v !== front.mask[i]).length > 200);
  await drag(0, 290);
  const top = await shot("above");
  assert.ok(top.area > 250);
  await page.mouse.wheel(0, -380);
  const zoom = await shot("zoom");
  assert.ok(zoom.area > top.area * 1.25);
  await key("h");
  await page.keyboard.down("w");
  await hint.waitFor({ state: "hidden", timeout: 5000 });
  await page.keyboard.up("w");
  assert.equal(await page.locator("#view").textContent(), "飞行");
  await key("r");
  await hint.waitFor();
  await page.waitForTimeout(1420);
  await key("h");
  const restored = await shot("restored");
  assert.ok(Math.abs(restored.area - front.area) < front.area * 0.1);
  await key("h");
  await page.click("#climate");
  await page.selectOption("#weather", "5");
  await page.click("#climate");
  await key("h");
  await page.waitForTimeout(1250);
  const snow = await shot("snow");
  assert.ok(snow.area > 0.3 * front.area && snow.area < 0.8 * front.area);
  await key("h");
  await page.locator("[data-mode]").first().click();
  assert.ok(await hint.isHidden());
  await places.selectOption({ label: "图书馆 · 停车区" });
  await key("l");
  assert.equal(await page.locator("#view").textContent(), droneSite.name);
  await key("l");
  assert.ok(await hint.isHidden());
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
