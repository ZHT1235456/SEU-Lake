import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { preview } from "vite";
import { chromium } from "playwright-core";
import { start } from "../tools/asset-server/server.mjs";
import { storageKey } from "../packages/vessel/assembly.ts";
import { hash } from "../tools/m9/bundle.mjs";

const origin = "http://127.0.0.1:1420";
const service = "http://127.0.0.1:47163";
const model = await readFile("out/m11/usv-0.glb");
const chunks = Array.from(
  { length: Math.ceil(model.length / 131072) },
  (_, i) => i,
);
const history = [],
  errors = [];
const host = await preview({
  root: "apps/desktop",
  preview: { host: "127.0.0.1", port: 1420, strictPort: true },
});
let browser, server;
try {
  server = await start(47163, true);
  browser = await chromium.launch({
    channel: "msedge",
    headless: true,
    args: ["--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(32000);
  page.on("pageerror", (e) => errors.push(e.message));
  let mode = "drop";
  const requests = [];
  await page.route(service + "/**", async (route) => {
    if (mode === "offline") return route.abort();
    const url = new URL(route.request().url());
    if (url.pathname !== "/vessel.glb") return route.continue();
    const i = Number(url.searchParams.get("chunk"));
    requests.push([mode, i]);
    if (i === 3 && mode === "drop") return route.abort();
    if (i === 3 && mode === "corrupt") {
      const bad = Buffer.from(model.subarray(i * 131072, (i + 1) * 131072));
      bad[9] ^= 1;
      return route.fulfill({
        headers: { "Access-Control-Allow-Origin": origin },
        body: bad,
      });
    }
    return route.continue();
  });
  const $ = (id) => page.locator("#" + id);
  const click = (id) => $(id).click();
  const saved = () =>
    page.evaluate((key) => JSON.parse(localStorage.getItem(key)), storageKey);
  const wait = async (text, level) => {
    await $("state").filter({ hasText: text }).waitFor();
    await click("fit-open");
    const note = await $("fit-note").innerText();
    assert.ok(note.includes(level + "艇模"), note);
    history.push({
      mode,
      status: await $("state").innerText(),
      level,
      number: await $("fit-number").inputValue(),
    });
    await click("fit-close");
  };
  await page.goto(origin);
  await wait("艇模待续传", "中等");
  assert.deepEqual(
    requests.slice(0, 4).map((r) => r[1]),
    [0, 1, 2, 3],
  );
  await click("fit-open");
  await $("fit-number").fill("27");
  await click("fit-save");
  await click("fit-close");
  const layout = await saved();
  assert.equal(layout.number, "27");
  await click("edit");
  await click("westTree");
  await $("height").fill("12");
  await click("apply");
  await click("regen");
  await click("edit");
  mode = "corrupt";
  await page.reload();
  await wait("艇模待续传", "中等");
  assert.ok(requests.some(([m, i]) => m === "corrupt" && i === 3));
  assert.ok(requests.every(([m, i]) => (m === "drop" ? i <= 3 : i === 3)));
  mode = "repair";
  // Let the normal timer retry without reloading or replacing the active hull.
  await $("state").filter({ hasText: "精细艇下次启动启用" }).waitFor();
  assert.deepEqual(
    requests.filter(([m]) => m === "repair").map((r) => r[1]),
    chunks.slice(3),
  );
  await click("fit-open");
  assert.equal(await $("fit-number").inputValue(), "27");
  await click("fit-close");
  await page.waitForFunction(() =>
    document.getElementById("info")?.textContent.includes("艇模 · 中等"),
  );
  history.push({
    mode,
    status: await $("state").innerText(),
    level: "中等",
    number: "27",
  });
  mode = "offline";
  await page.reload();
  await wait("完整缓存", "精细");
  assert.deepEqual(await saved(), layout);
  await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.deleteDatabase("seu.assets.v2");
        request.onerror = () => reject(request.error);
        request.onblocked = request.onsuccess = () => resolve();
      }),
  );
  await page.reload();
  await wait("内置湖区", "中等");
  assert.deepEqual(await saved(), layout);
  assert.ok(history.slice(1).every((row) => row.number === "27"));
  await click("edit");
  await click("westTree");
  const height = Number(await $("height").inputValue());
  assert.equal(height, 12);
  assert.deepEqual(errors, []);
  await writeFile(
    "docs/evidence/m13-cache.json",
    JSON.stringify(
      {
        model: hash(model),
        chunks: chunks.length,
        history,
        requests,
        height,
        layoutPreserved: true,
      },
      null,
      2,
    ) + "\n",
  );
  console.log(history);
} finally {
  await browser?.close();
  await host.close();
  server?.closeAllConnections();
  server?.close();
}
