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
  await page.goto("http://127.0.0.1:1420/");
  await page.locator("#places").waitFor({ timeout: 60000 });
  page.setDefaultTimeout(9000);
  const click = (id) => page.click("#" + id);
  const status = () => page.textContent("#drone-status");
  const wait = async (text) =>
    page.waitForFunction(
      (t) => document.querySelector("#drone-status").textContent.includes(t),
      text,
    );
  const key = (k) => page.keyboard.press(k);
  const shot = async (name, delay = 1200) => {
    await page.waitForTimeout(delay);
    await page.screenshot({
      path: root + name + ".jpg",
      type: "jpeg",
      quality: 94,
    });
    console.log(name, await status());
    assert.deepEqual(errors, []);
  };
  const hold = async (k, ms) => {
    await page.keyboard.down(k);
    await page.waitForTimeout(ms);
    await page.keyboard.up(k);
  };
  await page.selectOption("#places", { label: droneSite.name });
  await page.waitForTimeout(1350);
  await click("drone-look");
  await shot("deck-ui", 350);
  await key("h");
  await shot("deck", 300);
  await key("h");
  await click("drone-under");
  await shot("under-ui", 350);
  assert.equal(await page.textContent("#drone-under"), "看全机");
  await key("h");
  await shot("under", 300);
  await key("h");
  await key("r");
  await page.waitForFunction(
    () => document.querySelector("#drone-under").textContent === "看机腹",
  );
  assert.equal(await page.textContent("#drone-look"), "看机顶");
  await page.waitForTimeout(1200);
  await click("drone-under");
  await page.waitForFunction(() =>
    document.querySelector("#drone-hint").textContent.includes("翻转预览"),
  );
  await click("takeoff");
  await wait("悬停");
  await page.mouse.move(100, 440);
  await shot("hover", 300);
  assert.ok(await page.locator("#drone-under").isHidden());
  assert.ok(!(await page.textContent("#drone-hint")).includes("翻转预览"));
  const matches = (first, second, property) =>
    page.evaluate(
      ([a, b, prop]) => {
        const style = (selector) =>
          getComputedStyle(document.querySelector(selector))[prop];
        return style(a) === style(b);
      },
      [first, second, property],
    );
  assert.ok(await matches("#drone-tools", ".switches", "backgroundImage"));
  assert.ok(await matches("#drone-status", ".brand", "color"));
  assert.ok(
    await matches(
      "#land-drone",
      ".switches [aria-pressed=true]",
      "backgroundColor",
    ),
  );
  const rect = await page.locator("#drone-tools").boundingBox();
  await page.screenshot({
    path: root + "controls.jpg",
    clip: {
      x: rect.x - 38,
      y: rect.y - 31,
      width: rect.width + 76,
      height: rect.height + 62,
    },
    type: "jpeg",
    quality: 98,
  });
  assert.match(await status(), /1\.8 m/);
  await hold("Space", 1000);
  await wait("悬停");
  assert.doesNotMatch(await status(), /1\.8 m/);
  await page.keyboard.down("w");
  await shot("forward", 700);
  assert.doesNotMatch(await status(), /0\.0 m\/s/);
  await page.keyboard.up("w");
  await wait("悬停");
  await hold("q", 400);
  await key("Escape");
  await page.waitForFunction(
    () => document.querySelector("#drone-follow").textContent === "跟随无人机",
  );
  await click("drone-follow");
  await click("land-drone");
  await wait("降落中");
  await click("land-drone");
  await wait("悬停");
  await click("land-drone");
  await wait("已就位");
  await shot("landed");
  await click("retrieve-drone");
  await click("place-drone");
  await page.selectOption("#drone-site", "lawn");
  await wait("已就位");
  await shot("lawn");
  await click("place-drone");
  await page.selectOption("#drone-site", "west");
  await wait("已就位");
  await shot("west");
  await key("3");
  await page.waitForSelector("#map-key");
  await click("place-drone");
  await page.mouse.click(616, 268);
  await wait("水面");
  await shot("water-error", 250);
  assert.ok(await page.locator("#drive").isHidden());
  // Project an open, flat point in the library forecourt through the
  // full-lake orthographic view (centre 76,212 and vertical span 1000 m).
  await page.mouse.click(996, 792);
  await wait("已就位");
  await shot("map-place", 340);
  assert.equal(
    await page.locator("[data-mode][aria-pressed=true]").innerText(),
    "俯视",
  );
  await page.selectOption("#basin", { index: 3 });
  await page.waitForSelector("#drive");
  await click("takeoff");
  await wait("悬停");
  await page.keyboard.down("ArrowUp");
  await shot("boat-and-drone", 1100);
  assert.ok(await matches("#drive", ".switches", "backgroundImage"));
  assert.ok(await matches("#speed", ".brand", "color"));
  assert.ok(!(await page.textContent("#speed")).includes("0.0 m/s"));
  assert.match(await status(), /悬停/);
  await page.keyboard.up("ArrowUp");
  await click("retrieve-drone");
  await page.waitForSelector("#map-key");
  assert.ok(await page.locator("#drive").isVisible());
  await click("retrieve");
  await click("place-drone");
  await key("Escape");
  assert.ok(await page.locator("#drone-site").isHidden());
  await click("place-drone");
  await page.selectOption("#drone-site", "pad");
  await wait("已就位");
  await page.waitForTimeout(1360);
  for (const mode of ["步行", "飞行"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await page.waitForTimeout(1250);
    await click("place-drone");
    await page.mouse.click(860, 645);
    await wait("已就位");
    assert.ok(await page.locator("#drone-site").isHidden());
    assert.equal(
      await page.locator("[data-mode][aria-pressed=true]").innerText(),
      mode,
    );
    await shot(mode === "步行" ? "walk-place" : "fly-place", 250);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
