// Capture the built desktop UI in Edge. The virtual display clock steps
// one frame at a time, so encoding speed cannot change the fleet motion.
import { preview } from "vite";
import { chromium } from "playwright-core";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
const fps = 24,
  seconds = 34,
  dir = "out/m18/";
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
    { polling: 50 },
  );
  await page.evaluate(() => {
    document.querySelector("#fleet-open").click();
    window.showFrame(0);
  });
  for (let j = 0; j < 50; j++) await page.evaluate(() => window.showFrame(100));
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
        if (t === 4) click("#pattern button", 1);
        if (t === 8) {
          click("#fleet-rows button", 2);
          click("#viewpoint button", 1);
        }
        if (t === 13) click("#viewpoint button", 0);
        if (t === 18) click("#pattern button", 2);
        if (t === 23) click("#viewpoint button", 2);
        if (t === 30) click("#hide-ui");
        window.showFrame(1000 / fps);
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
  assert.equal((await finished)[0], 0);
  console.log("frames", fps * seconds);
} finally {
  encoder?.kill();
  await browser?.close();
  server.httpServer.closeAllConnections();
  await server.close();
}
