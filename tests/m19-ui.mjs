import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { start } from "../tools/asset-server/server.mjs";
const id = process.argv.includes("--m20") ? "m20" : "m19";
const out = "out/" + id + (id === "m20" ? "/ui/" : "/");
await mkdir(out, { recursive: true });
const service = await start(47163, true);
let app, browser;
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
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  page.setDefaultTimeout(90000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log("Page", e.message.slice(0, 500));
    errors.push(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource")) {
      console.log(m.text().slice(0, 500));
      errors.push(m.text().slice(0, 250));
    }
  });
  const $ = (id) => page.locator("#" + id),
    click = (id) => $(id).click(),
    shot = (name) =>
      page.screenshot({ path: out + name + ".jpg", type: "jpeg", quality: 94 }),
    key = (k) => page.keyboard.press(k);
  const clean = async () => {
    assert.equal(await page.locator("button:visible").count(), 0);
    assert.equal(await $("world").isVisible(), true);
  };
  await page.goto("http://127.0.0.1:1420/");
  await $("fleet-open").waitFor();
  await page.getByText("本机服务 · 已校验").waitFor();
  assert.equal(await $("fleet-hud").isVisible(), false);
  assert.equal(await $("fleet-open").innerText(), "上位机");
  assert.equal(await page.locator("header svg,button svg").count(), 0);
  await shot("start");
  await click("climate");
  await click("hide-ui");
  await clean();
  await key("Escape");
  assert.ok(await $("exit").isVisible());
  await click("fleet-open");
  await page.waitForFunction(
    () => Number(document.getElementById("mean-sog").innerText) > 1.4,
  );
  await page.waitForTimeout(4100);
  const left = await $("mission-panel").boundingBox(),
    right = await $("fleet-panel").boundingBox();
  assert.equal(left.width, right.width);
  assert.equal(left.height, right.height);
  assert.ok(Math.abs(left.x + right.x + right.width - 1440) < 1);
  assert.ok(
    await $("route-progress").evaluate((e) => e.value > 0 && e.value < 1),
  );
  assert.equal(await page.locator("#slot-points g circle").count(), 10);
  await shot("fleet");
  await click("pause-fleet");
  const stamp = await $("fleet-clock").innerText();
  await page.waitForTimeout(450);
  assert.equal(await $("fleet-clock").innerText(), stamp);
  await $("fleet-time").fill("14");
  await page.waitForFunction(
    () => document.querySelector("#fleet-clock").textContent === "00:01.4",
  );
  assert.equal(await $("sim-status").innerText(), "仿真回看");
  assert.ok(await $("pattern").locator("button").first().isDisabled());
  await shot("review");
  await click("return-now");
  await page.waitForFunction(
    (stamp) => document.querySelector("#fleet-clock").textContent === stamp,
    stamp,
  );
  await $("fleet-rows").locator("button").nth(2).click();
  await page.waitForFunction(() =>
    document.querySelector("#speed-value").textContent.startsWith("03"),
  );
  await $("viewpoint").locator("button").nth(1).click();
  await page.waitForTimeout(1000);
  await shot("chase");
  await key("h");
  await clean();
  await shot("clean");
  await page.mouse.dblclick(420, 338);
  assert.ok(await $("exit").isVisible());
  await $("viewpoint").locator("button").nth(2).click();
  await $("pattern").locator("button").nth(1).click();
  await click("pause-fleet");
  await page.waitForTimeout(1800);
  await shot("top");
  const download = page.waitForEvent("download");
  await click("save-fleet");
  const csv = await readFile(await (await download).path(), "utf8"),
    lines = csv.trim().split(/\r?\n/);
  assert.equal((lines.length - 1) % 5, 0);
  assert.ok(lines.length > 51);
  assert.match(lines[0], /target_east_m/);
  assert.match(lines.at(-1), /横队,USV-05/);
  assert.doesNotMatch(csv, /NaN|undefined|Infinity/);
  await page.waitForTimeout(3200);
  await $("viewpoint").locator("button").nth(0).click();
  await page.waitForTimeout(1300);
  await shot("maneuver");
  await page.setViewportSize({ width: 960, height: 540 });
  await page.waitForTimeout(650);
  await shot("compact");
  for (const id of ["fleet-panel", "mission-panel"]) {
    assert.ok(await $(id).evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
  }
  await click("pause-fleet");
  await click("reset-fleet");
  await page.waitForFunction(
    () => document.querySelector("#fleet-clock").textContent === "00:00.0",
  );
  await click("fleet-open");
  assert.ok(await $("tools").isVisible());
  await page.setViewportSize({ width: 1440, height: 900 });
  await key("h");
  for (const [k, name] of [
    ["8", "grass"],
    ["4", "hall"],
    ["5", "bridge"],
    ["0", "path"],
    ["1", "lake"],
  ]) {
    await key(k);
    await page.waitForTimeout(1550);
    await shot(name);
  }
  await key("h");
  await key("3");
  await page.locator("#map-key button").first().waitFor();
  await key("h");
  await clean();
  await key("h");
  await click("fleet-open");
  await key("Escape");
  assert.ok(await $("tools").isVisible());
  assert.deepEqual(errors, []);
  const result = {
    reviewSeconds: 1.4,
    browser: browser.version(),
    samples: (lines.length - 1) / 5,
    panelWidth: left.width,
    panelHeight: left.height,
    symmetric: true,
    localSlots: 5,
    ships: 5,
    errors,
    hiddenModes: ["flight", "fleet", "map"],
    restoredVia: ["Escape", "double click", "H"],
  };
  await writeFile(
    "docs/evidence/" + id + "-ui.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(result);
} finally {
  await browser?.close();
  service.closeAllConnections();
  service.close();
  app?.httpServer.closeAllConnections();
  await app?.close();
}
