import { preview } from "vite";
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const root = "out/m20/";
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
      document.querySelector("#places")?.options.length === 8 ||
      document.querySelector("#info")?.textContent.includes("错误"),
    undefined,
    { timeout: 55000 },
  );
  const key = (k) => page.keyboard.press(k);
  const label = () => page.locator("#view").textContent();
  await key("l");
  await shot("library");
  const places = [await label()];
  await key("h");
  for (const name of ["canal", "bridge", "return", "north", "east", "aerial"]) {
    await key("l");
    await shot(name);
    places.push(await label());
  }
  await key("l");
  await shot("moon");
  await key("h");
  assert.equal(await label(), places[0]);
  await key("Shift+l");
  assert.equal(await label(), places[6]);
  await key("l");
  await page.waitForTimeout(1180);
  await page.locator("[data-mode]").first().click();
  await shot("shore");
  assert.ok(await page.locator("#launch").isEnabled());
  await page.locator("#launch").click();
  await shot("launch");
  // Detect a stone parapet hiding the orange deck in the chase view.
  const orange = await page.evaluate(
    async (data) => {
      const image = await createImageBitmap(
        new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))], {
          type: "image/png",
        }),
      );
      const scratch = new OffscreenCanvas(256, 160).getContext("2d");
      scratch.drawImage(image, 0, 0, 256, 160);
      image.close();
      const pixels = scratch.getImageData(80, 54, 96, 86).data;
      let visible = 0;
      for (let i = 0; i < pixels.length; i += 4)
        if (
          pixels[i] > 117 &&
          pixels[i + 1] > 45 &&
          pixels[i] > 1.57 * pixels[i + 1] &&
          pixels[i + 1] > 1.65 * pixels[i + 2]
        )
          visible++;
      return visible;
    },
    (await page.screenshot({ type: "png" })).toString("base64"),
  );
  assert.ok(orange > 125, "The boat must remain visible above the coping");
  assert.ok(await page.locator("#drive").isVisible());
  await page.selectOption("#places", { label: places[3] });
  await shot("walkon");
  await page.locator("[data-mode]").first().click();
  await shot("walk");
  assert.ok(await page.locator("#launch").isDisabled());
  await page.locator("[data-mode]").nth(3).click();
  assert.equal(await page.locator("#film").inputValue(), "4");
  await shot("movie");
  await page.selectOption("#film", "5");
  await shot("east-film");
  await page.locator("#film").blur();
  await key("3");
  await shot("map");
  await key("1");
  await shot("base");
  assert.equal(await label(), "西岸草坡");
  await page.selectOption("#places", { label: places[4] });
  await page.locator("[data-mode]").nth(3).click();
  assert.equal(await page.locator("#film").inputValue(), "6");
  await shot("north-film");
  assert.deepEqual(errors, []);
  await writeFile(
    "docs/evidence/m20-views.json",
    JSON.stringify(
      {
        places,
        walkBridge: true,
        launchPool: true,
        visibleOrangePixels: orange,
        films: [4, 5, 6],
        errors,
      },
      null,
      2,
    ) + "\n",
  );
} finally {
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
