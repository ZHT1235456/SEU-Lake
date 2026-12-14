// Capture the built desktop UI in Edge. The virtual display clock steps
// one frame at a time, so encoding speed cannot change the fleet motion.
import { preview } from "vite";
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
// Three seconds of simulation per second of recording, including arrival.
const fps = 30,
  seconds = 50,
  dir = "out/m19/";
const ffmpeg = process.env.FFMPEG ?? "ffmpeg";
await mkdir(dir, { recursive: true });
const server = await preview({
  root: "apps/desktop",
  preview: { host: "127.0.0.1", port: 1420, strictPort: true },
});
let browser, encoder;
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
  page.on("console", (m) => {
    if (m.type() === "error" && m.text().startsWith("WebGL"))
      errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    const queue = new Map();
    let k = 0,
      time = 1000;
    window.requestAnimationFrame = (fn) => {
      queue.set(++k, fn);
      return k;
    };
    window.cancelAnimationFrame = (id) => queue.delete(id);
    window.showFrame = (ms) => {
      time += ms;
      const pending = [...queue.values()];
      queue.clear();
      for (const fn of pending) fn(time);
    };
  });
  await page.goto("http://127.0.0.1:1420/");
  await page.waitForFunction(
    () =>
      document.querySelector("#fleet-open")?.onclick &&
      document.querySelector("#state").textContent !== "正在准备场景",
    undefined,
    { polling: 50, timeout: 90000 },
  );
  await page.evaluate(() => window.showFrame(0));
  encoder = spawn(
    ffmpeg,
    [
      "-v",
      "error",
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(fps),
      "-vcodec",
      "mjpeg",
      "-i",
      "pipe:0",
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-threads",
      "4",
      "-preset",
      "fast",
      "-crf",
      "17",
      "-movflags",
      "+faststart",
      dir + "五艇编队.mp4",
    ],
    { stdio: ["pipe", "inherit", "inherit"], windowsHide: true },
  );
  const finished = once(encoder, "exit");
  for (let i = 0; i < seconds * fps; i++) {
    await page.evaluate(
      ([i, fps]) => {
        const click = (selector, j = 0) =>
          document.querySelectorAll(selector)[j].click();
        const t = i / fps;
        if (t === 2) click("#fleet-open");
        if (t === 6) click("#pattern button", 1);
        if (t === 9) click("#fleet-rows button", 2);
        if (t === 12) click("#pattern button", 2);
        if (t === 19) click("#viewpoint button", 2);
        if (t === 21) click("#pattern button", 0);
        if (t === 26) click("#viewpoint button", 1);
        if (t === 28) click("#hide-ui");
        if (t === 33) {
          document
            .querySelector("#world")
            .dispatchEvent(new MouseEvent("dblclick"));
          click("#viewpoint button", 0);
        }
        if (t === 34) click("#pattern button", 1);
        if (t === 39) click("#pattern button", 0);
        window.showFrame(100);
      },
      [i, fps],
    );
    const buf = await page.screenshot({ type: "jpeg", quality: 93 });
    if (!encoder.stdin.write(buf)) await once(encoder.stdin, "drain");
    if (i % (fps * 4) === 0) {
      console.log(
        "t",
        i / fps,
        await page.locator("#fleet-clock").textContent(),
      );
      await writeFile(dir + "demo-" + i / fps + ".jpg", buf);
    }
    assert.deepEqual(errors, []);
  }
  encoder.stdin.end();
  assert.equal(await page.locator("#phase").textContent(), "已抵达");
  assert.equal(await page.locator("#fleet-clock").textContent(), "02:18.0");
  assert.equal(await page.locator("#pause-fleet").textContent(), "重航");
  await page.screenshot({
    path: dir + "arrival.jpg",
    type: "jpeg",
    quality: 94,
  });
  assert.equal((await finished)[0], 0);
  await page.evaluate(() => {
    document.querySelector("#pause-fleet").click();
    window.showFrame(100);
  });
  assert.equal(await page.locator("#fleet-clock").textContent(), "00:00.1");
  console.log("frames", fps * seconds);
} finally {
  encoder?.kill();
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
