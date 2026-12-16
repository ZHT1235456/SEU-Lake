import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir, writeFile, readFile } from "node:fs/promises";
import { hash } from "../tools/m9/bundle.mjs";
import { storageKey } from "../packages/vessel/assembly.ts";
import { start } from "../tools/asset-server/server.mjs";
const m20 = process.argv.includes("--m20");
const m19 = m20 || process.argv.includes("--m19");
const m18 = process.argv.includes("--m18");
const m17 = process.argv.includes("--m17");
const m16 = process.argv.includes("--m16");
const streaming = m19 || m18 || m17 || m16 || process.argv.includes("--m13");
const id = m20
  ? "m20"
  : m19
    ? "m19"
    : m18
      ? "m18"
      : m17
        ? "m17"
        : m16
          ? "m16"
          : streaming
            ? "m13"
            : "m12";
const out = "out/" + id + "/";
await mkdir(out, { recursive: true });
const app = await preview({
  root: "apps/desktop",
  preview: { host: "127.0.0.1", port: 1420, strictPort: true },
});
let browser, service;
try {
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(m19 ? 90000 : 25000);
  const errors = [],
    images = {};
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("Failed to load resource"))
      errors.push(m.text().slice(-370));
  });
  if (streaming) service = await start(47163, true);
  let online = streaming;
  await page.route("**/*", (route) =>
    route.request().url().startsWith("http://127.0.0.1:1420/") ||
    (online && route.request().url().startsWith("http://127.0.0.1:47163/"))
      ? route.continue()
      : route.abort(),
  );
  const $ = (id) => page.locator("#" + id),
    click = (id) => $(id).click();
  const shot = async (name) => {
    await page.waitForTimeout(420);
    images[name] = hash(await page.screenshot({ path: out + name + ".png" }));
  };
  const saved = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
  await page.goto("http://127.0.0.1:1420/");
  if (streaming) {
    await $("state").filter({ hasText: "精细艇下次启动启用" }).waitFor();
    await click("fit-open");
    assert.match(await $("fit-note").innerText(), /中等艇模/);
    await shot("medium");
    online = false;
    await page.reload();
    await $("state").filter({ hasText: "完整缓存" }).waitFor();
  }
  await click("fit-open");
  if (streaming) assert.match(await $("fit-note").innerText(), /精细艇模/);
  await shot("workshop");
  assert.match(await $("fit-contacts").innerText(), /94°.*中部支架/);
  assert.match(await $("fit-contacts").innerText(), /62°.*后圆盘/);
  const setAngle = async (id, n) =>
    $(id).evaluate((el, n) => {
      el.value = n;
      for (const event of ["input", "change"])
        el.dispatchEvent(new Event(event, { bubbles: true }));
    }, n);
  await setAngle("fit-stern", 92);
  await shot("blocked");
  assert.match(await $("fit-contacts").innerText(), /已到达/);
  await setAngle("fit-stern", 0);
  await $("fit-device").selectOption("BowDisc");
  await $("fit-p1").fill("0.315");
  assert.match(await $("fit-gap").innerText(), /间隙/);
  await $("fit-p1").fill("0.105");
  assert.match(await $("fit-gap").innerText(), /穿入/);
  await $("fit-r0").fill("18");
  await click("rotate");
  await $("fit-base").selectOption("BowHatch");
  await click("fit-snap");
  assert.match(await $("fit-follow").innerText(), /前舱盖/);
  await setAngle("fit-bow", 55);
  const y = Number(await $("fit-p1").inputValue());
  assert.ok(y > 0.19);
  await $("fit-number").fill("17");
  await click("inspect");
  await shot("bound");
  await click("fit-save");
  const first = await saved();
  assert.equal(first.number, "17");
  assert.equal(
    first.devices.find((d) => d.id === "BowDisc").parent,
    "BowHatch",
  );
  const exportFile = page.waitForEvent("download");
  await click("fit-export");
  const file = await (await exportFile).path();
  assert.deepEqual(JSON.parse(await readFile(file, "utf8")), first);
  await click("fit-free");
  const after = Number(await $("fit-p1").inputValue());
  assert.ok(Math.abs(y - after) < 0.0002);
  await setAngle("fit-bow", 0);
  assert.equal(Number(await $("fit-p1").inputValue()), after);
  await $("fit-model").selectOption("SternDisc");
  assert.equal(await $("fit-number").inputValue(), "17");
  await shot("detached");
  await click("fit-reset");
  await $("fit-file").setInputFiles(file);
  await page.waitForFunction(
    () => document.querySelector("#fit-number").value === "17",
  );
  await $("fit-file").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.getByText(/文件不兼容/).waitFor();
  assert.equal(await $("fit-number").inputValue(), "17");
  await page.reload();
  await click("fit-open");
  await $("fit-device").selectOption("BowDisc");
  assert.equal(await $("fit-number").inputValue(), "17");
  assert.equal(await $("fit-bow").inputValue(), "55");
  assert.match(await $("fit-follow").innerText(), /前舱盖/);
  assert.match(await $("fit-contacts").innerText(), /62°/);
  await page.setViewportSize({ width: 960, height: 540 });
  await shot("compact");
  await page.keyboard.press("Escape");
  assert.ok(await $("fitting").isHidden());
  await page.locator("[data-mode]").nth(0).click();
  await page.waitForTimeout(1250);
  await click("launch");
  await click("follow");
  await page.waitForTimeout(1350);
  await shot("onwater");
  await page.keyboard.down("w");
  await page.waitForTimeout(1250);
  await page.keyboard.up("w");
  await shot("wake");
  await click("aboard");
  await page.waitForTimeout(1100);
  await shot("aboard");
  await click("fit-open");
  await click("fit-reset");
  await click("fit-close");
  await click("aboard");
  await page.waitForTimeout(1150);
  await shot("default");
  assert.deepEqual(errors, []);
  await writeFile(
    "docs/evidence/" + id + "-fitting.json",
    JSON.stringify(
      {
        browser: browser.version(),
        origin: streaming ? "offline-cache" : "embedded",
        images,
        number: first.number,
        angles: first.angles,
        attachedY: y,
        detachedY: after,
        errors,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(
    "Offline: clearance, snap, free pose, swapping, number, serialization, reload and driving passed",
  );
} finally {
  await browser?.close();
  service?.closeAllConnections();
  service?.close();
  app.httpServer.closeAllConnections();
  await app.close();
}
