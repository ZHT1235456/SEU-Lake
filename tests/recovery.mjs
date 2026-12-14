import { chromium } from "playwright-core";
import { preview, createServer } from "vite";
import { start } from "../tools/asset-server/server.mjs";
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const hash = (buf) => createHash("sha256").update(buf).digest("hex");
const m16 = process.argv.includes("--m16");
const m13 = m16 || process.argv.includes("--m13");
const server = await start(47163, m13);
const url = "http://127.0.0.1:1420/";
const asset = "http://127.0.0.1:47163/";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
page.setDefaultTimeout(20000);
const dev = process.argv.includes("--dev");
const config = {
  root: "apps/desktop",
  host: "127.0.0.1",
  port: 1420,
  strictPort: true,
};
const app = dev
  ? await createServer({
      root: config.root,
      server: { ...config, fs: { allow: [process.cwd()] } },
    })
  : await preview({ root: config.root, preview: config });
const reports = [];
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const wait = async (text) => {
  await page.locator("#state").filter({ hasText: text }).waitFor();
  reports.push(text);
  console.log(text);
};
const active = () =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        const req = indexedDB.open("seu.assets.v2");
        req.onsuccess = () => {
          const q = req.result
            .transaction("chunks")
            .objectStore("chunks")
            .get("active");
          q.onsuccess = () => {
            resolve(q.result?.id);
            req.result.close();
          };
        };
      }),
  );
try {
  if (dev) await app.listen();
  const manifest = await (await fetch(asset + "manifest.json")).json();
  let mode = "down",
    requests = [];
  let update = structuredClone(manifest),
    part;
  function modify(i, bytes) {
    const entry = update.files[i];
    const data = Buffer.from(bytes);
    entry.sha = hash(data);
    entry.chunks = [entry.sha];
    entry.bytes = data.length;
    update.id = hash(JSON.stringify(update.files));
    part = data;
  }
  const headers = { "Access-Control-Allow-Origin": url.slice(0, -1) };
  await page.route(asset + "**", async (r) => {
    const path = r.request().url().slice(asset.length);
    if (mode === "down") return r.abort();
    if (path === "manifest.json")
      return r.fulfill({
        headers,
        json: mode === "old" ? { schema: 999 } : update,
      });
    requests.push(path);
    if (mode === "drop" && path.startsWith("terrain.bin?chunk=1"))
      return r.abort();
    if (mode === "bad" || mode === "disconnect")
      return mode === "bad" ? r.fulfill({ headers, body: "x" }) : r.abort();
    if (
      part &&
      path.startsWith(update.files.find((f) => f.sha === hash(part)).name)
    )
      return r.fulfill({ headers, body: part });
    return r.continue();
  });
  await page.goto(url);
  await wait("内置湖区");
  mode = "drop";
  await page.reload();
  await wait("同步中断");
  assert.equal(await active(), undefined);
  const first = requests.slice();
  requests = [];
  mode = "ok";
  await page.reload();
  await wait("已校验");
  assert.equal(await active(), manifest.id);
  assert.equal(requests[0], "terrain.bin?chunk=1");
  reports.push({ first, resumed: requests.slice() });
  await page.click("#edit");
  await page.fill("#height", "13");
  await page.click("#apply");
  await page.click("#edit");
  modify(
    0,
    JSON.stringify({
      version: "new",
      water: "#1199bb",
      distortion: 1.5,
      seed: 1,
    }),
  );
  if (dev) {
    await page.keyboard.press("4");
    await wait("已刷新");
    assert.match(await page.locator("#view").innerText(), /麦当劳|对岸建筑/);
    const geometry = await (await fetch(asset + "map.json")).json();
    geometry.version = "fixture";
    modify(1, JSON.stringify(geometry));
    await wait("空间更新");
    assert.match(await page.locator("#view").innerText(), /麦当劳|对岸建筑/);
  } else {
    mode = "disconnect";
    await page.reload();
    await wait("完整缓存");
    assert.equal(await active(), manifest.id);
    mode = "bad";
    await page.reload();
    await wait("校验失败");
    assert.equal(await active(), manifest.id);
    mode = "old";
    await page.reload();
    await wait("版本不兼容");
    assert.equal(await active(), manifest.id);
    mode = "ok";
    await page.reload();
    await wait("新版就绪");
    assert.equal(await active(), update.id);
    mode = "down";
    await page.reload();
    await wait("完整缓存");
    await page.click("#edit");
    assert.equal(Number(await page.inputValue("#height")), 13);
    await page.evaluate(
      () =>
        new Promise((resolve) => {
          const req = indexedDB.deleteDatabase("seu.assets.v2");
          req.onsuccess = resolve;
          req.onblocked = resolve;
        }),
    );
    await page.reload();
    await wait("内置湖区");
    await page.click("#edit");
    assert.equal(Number(await page.inputValue("#height")), 13);
  }
  assert.deepEqual(errors, []);
  await writeFile(
    "docs/evidence/" +
      (m16 ? "m16-" : m13 ? "m13-" : "") +
      (dev ? "hot" : "recovery") +
      ".json",
    JSON.stringify(reports, null, 2) + "\n",
  );
} finally {
  await browser.close();
  await app.close();
  server.closeAllConnections();
  server.close();
}
