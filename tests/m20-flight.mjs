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
  const page = await browser.newPage({ viewport: { width: 960, height: 580 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:1420/");
  await page.waitForFunction(
    () => document.querySelector("#places")?.options.length === 10,
    undefined,
    { timeout: 60000 },
  );
  const kb = page.keyboard;
  await kb.press("l");
  await page.waitForTimeout(1480);
  const flight = page.locator("[data-mode]").nth(1);
  await flight.click();
  await kb.press("i");
  await page.waitForFunction(() =>
    document.querySelector("#info").textContent.includes("飞行高度"),
  );
  const height = async () =>
    Number(
      (await page.locator("#info").textContent()).match(
        /飞行高度\s+([\d.]+)/,
      )?.[1],
    );
  const settle = async () =>
    page.evaluate(async () => {
      for (let i = 0; i < 5; i++) await new Promise(requestAnimationFrame);
    });
  const move = async (key, meters) => {
    const start = await height();
    await kb.down(key);
    try {
      await page.waitForFunction(
        ([a, d]) => {
          const h = Number(
            document
              .querySelector("#info")
              .textContent.match(/飞行高度\s+([\d.]+)/)?.[1],
          );
          return (h - a) * Math.sign(d) >= Math.abs(d);
        },
        [start, meters],
        { timeout: 15000 },
      );
    } finally {
      await kb.up(key);
    }
    await settle();
    console.log(key, start, await height());
  };
  // Leave focus on the flight button to catch a synthetic Space click.
  await flight.focus();
  const view = await page.locator("#view").textContent();
  await move("Space", 5);
  assert.equal(await page.locator("#view").textContent(), view);
  await move("ControlLeft", -1.5);
  await move("ControlRight", -1.5);
  await move("e", 2);
  await move("q", -1);
  await kb.down("Space");
  await kb.down("ControlLeft");
  await settle();
  const stop = await height();
  await settle();
  assert.equal(await height(), stop);
  await kb.up("ControlLeft");
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await settle();
  const blur = await height();
  await settle();
  assert.equal(await height(), blur);
  await kb.up("Space");
  await kb.down("ControlLeft");
  await page.waitForFunction(() =>
    document.querySelector("#info").textContent.includes("飞行高度 1.04 m"),
  );
  await settle();
  await kb.up("ControlLeft");
  assert.equal(await height(), 1.04);
  assert.deepEqual(errors, []);
  console.log("Opposite keys, blur and 45 cm paving clearance OK");
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
