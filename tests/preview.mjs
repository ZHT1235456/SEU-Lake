import { chromium } from "playwright-core";
import { preview } from "vite";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { start } from "../tools/asset-server/server.mjs";
const assets = await start(
  47163,
  ["--m13", "--m15", "--m16", "--m17", "--m18", "--m19"].some((k) =>
    process.argv.includes(k),
  ),
);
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
  page.setDefaultTimeout(process.argv.includes("--m19") ? 90000 : 45000);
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
  const study = [
    "m10",
    "m11",
    "m12",
    "m13",
    "m15",
    "m16",
    "m17",
    "m18",
    "m19",
  ].find((name) => process.argv.includes("--" + name));
  if (study) {
    await mkdir("out/" + study, { recursive: true });
    const clock = async () =>
      page
        .locator("#date,#rate,#weather")
        .evaluateAll((nodes) => nodes.map((n) => n.value));
    const values = await clock();
    assert.equal(await page.locator("#view").innerText(), "西岸草坡");
    await page.keyboard.press("5");
    await page.waitForTimeout(1300);
    assert.equal(await page.locator("#view").innerText(), "冬季桥楼机位");
    assert.deepEqual(await clock(), values);
    await page.screenshot({ path: "out/" + study + "/preset.png" });
    if (
      study === "m15" ||
      study === "m16" ||
      ["m17", "m18", "m19"].includes(study)
    ) {
      assert.deepEqual(values, ["2026-12-14", "0", "2"]);
      assert.equal(
        await page
          .locator("[data-camera], #intro, footer, h1, .help, #caption")
          .count(),
        0,
      );
      for (const [key, label] of [
        ...(study === "m16" || ["m17", "m18", "m19"].includes(study)
          ? [["4", "麦当劳"]]
          : []),
        ["6", "三拱"],
        ["7", "幕墙"],
        ["8", "草坡"],
        ["9", "栈道"],
        ["0", "砖径"],
      ]) {
        await page.keyboard.press(key);
        await page.waitForTimeout(1140);
        assert.ok((await page.locator("#view").innerText()).includes(label));
        assert.deepEqual(await clock(), values);
        if (key === "4")
          assert.equal(
            await page
              .locator('[data-mode][aria-pressed="true"]')
              .evaluate((btn) => getComputedStyle(btn).backgroundColor),
            "rgb(76, 125, 44)",
          );
        await page.screenshot({
          path: "out/" + study + "/preset-" + key + ".png",
        });
      }
    }
    await page.keyboard.press("3");
    const west = page.getByRole("button", { name: "西岸放艇段 · 估计" });
    await west.waitFor();
    await page.getByRole("button", { name: "湖滨餐厅方向 · 推测" }).waitFor();
    await west.click();
    await page.waitForTimeout(350);
    await page.screenshot({ path: "out/" + study + "/map.png" });
    await page.keyboard.press("1");
    await page.waitForTimeout(1100);
  }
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
  await page.keyboard.press("2");
  assert.equal(await page.locator("#view").innerText(), "贴水观澜");
  await page.keyboard.press("3");
  await page.waitForTimeout(1700);
  await page.locator("#map-key .west").first().waitFor();
  await page.screenshot({ path: "out/above.png" });
  await page.keyboard.press("h");
  assert.equal(await page.locator("#tools").isVisible(), false);
  await page.keyboard.press("h");
  assert.equal(await page.locator("#info").isVisible(), false);
  if (process.argv.includes("--tour")) {
    const mode = async (n) => {
      await page.locator("[data-mode]").nth(n).click();
      await page.waitForTimeout(1200);
    };
    const shot = async (name) =>
      page.screenshot({ path: "out/" + name + ".png" });
    await page.keyboard.press("1");
    await page.waitForTimeout(1100);
    await mode(0);
    await shot("walk");
    await page.locator("#launch").click();
    await page.locator("#follow").click();
    await page.waitForTimeout(1300);
    await page.keyboard.down("w");
    await page.waitForTimeout(1400);
    await page.keyboard.up("w");
    await shot("boat");
    if (["m17", "m18", "m19"].includes(study)) {
      await page.click("#climate");
      assert.equal(await page.inputValue("#steering"), "hydro");
      await page.fill("#flow-east", "0.35");
      assert.equal(await page.innerText("#flow-e"), "0.35");
      await shot(study + "/flow");
      await page.selectOption("#steering", "simple");
      assert.ok(await page.locator("#flow").isHidden());
      await page.selectOption("#steering", "hydro");
      await page.fill("#flow-east", "0");
      await page.click("#climate");
      await page.click("#stats");
      await page.getByText(/对水纵速/).waitFor();
      await shot(study + "/measure");
      await page.click("#stats");
    }
    await page.keyboard.press("v");
    await page.waitForTimeout(1200);
    await shot("aboard");
    await mode(1);
    await mode(2);
    await page.click("#follow");
    await page.waitForTimeout(1200);
    await shot("back");
  }
  if (process.argv.includes("--editor")) {
    await page.click("#edit");
    const input = page.locator("#height");
    await input.fill("12");
    await page.click("#apply");
    await page.click("#regen");
    assert.equal(Number(await input.inputValue()), 12);
    const download = page.waitForEvent("download");
    await page.click("#export");
    const path = await (await download).path();
    await input.fill("11");
    await page.click("#apply");
    await page.setInputFiles("#file", path);
    await page.click("[value=cancel]");
    assert.equal(Number(await input.inputValue()), 11);
    await page.setInputFiles("#file", path);
    await page.click("[value=accept]");
    await page.click("[value=accept]");
    await page.waitForFunction(
      () => Number(document.querySelector("#height").value) === 12,
      null,
      { timeout: 5000 },
    );
    assert.equal(Number(await input.inputValue()), 12);
    await page.click("#restore");
    assert.equal(Number(await input.inputValue()), 11);
    await page.reload();
    await page.getByText("本机服务 · 已校验").waitFor();
    await page.click("#edit");
    assert.equal(Number(await input.inputValue()), 11);
    await page.click("#remove");
    assert.match(await page.locator("#history").innerText(), /已移除/);
    await page.click("#discard");
    assert.equal(await page.locator("#history").isVisible(), false);
    await page.click("#resetTree");
    await page.click("#edit");
  }
  if (process.argv.includes("--weather")) {
    await page.keyboard.press("1");
    await page.waitForTimeout(1100);
    for (const [name, date, hour, weather] of [
      ["spring", "2026-04-11", 510, 0],
      ["autumn", "2026-10-11", 510, 1],
      ["winter", "2026-01-11", 510, 2],
      ["rain", "2026-06-11", 1260, 3],
      ["fog", "2026-07-11", 870, 4],
      ["snow", "2026-12-16", 650, 5],
    ]) {
      await page.click("#climate");
      await page.fill("#date", date);
      await page.locator("#hour").evaluate((e, value) => {
        e.value = value;
        e.dispatchEvent(new Event("input"));
      }, hour);
      await page.selectOption("#weather", String(weather));
      await page.click("#climate");
      await page.waitForTimeout(600);
      await page.screenshot({ path: "out/" + name + ".png" });
    }
  }
  if (process.argv.includes("--effects"))
    for (let i = 0; i < 4; i++) {
      await page.goto("http://127.0.0.1:1420/?fx=" + i);
      await page.getByText("本机服务 · 已校验").waitFor();
      await page.waitForTimeout(900);
      await page.screenshot({ path: "out/effect-" + i + ".png" });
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
