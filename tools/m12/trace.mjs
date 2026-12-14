import { chromium } from "playwright-core";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { bundle, hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
const out = "out/m12/";
await mkdir(out, { recursive: true });
const script = await bundle("../m12/trace");
const source = (await readFile("apps/desktop/index.html", "utf8"))
  .replace(/<link\b[^>]*>/g, "")
  .replace(/<script\b.*<\/script>/, "");
const manifest = JSON.parse(await readFile("out/m11/parts.json"));
const data = {
  url:
    "data:model/gltf-binary;base64," +
    (await readFile("out/m11/usv-0.glb")).toString("base64"),
  level: manifest.levels[0],
  deck: manifest.deck,
  revision: manifest.revision,
};
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({ viewport: { width: 832, height: 468 } });
  const errors = [],
    base = "http://127.0.0.1:1420/";
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") {
      console.error(m.text().slice(-300));
      errors.push(m.text().slice(-180));
    }
  });
  await page.route("**/*", (r) =>
    r.request().url() === base
      ? r.fulfill({ contentType: "text/html", body: source })
      : r.abort(),
  );
  await page.goto(base);
  await page.addScriptTag({ content: script });
  const render = !process.argv.includes("--dry");
  const result = await page.evaluate(
    ([data, render]) => window.trace(data, render),
    [data, render],
  );
  for (const shot of result.shots) {
    const b = Buffer.from(shot.image.split(",")[1], "base64");
    delete shot.image;
    shot.sha = hash(b);
    await writeFile(out + "trace-" + shot.label + ".png", b);
  }
  for (const e of result.events)
    console.log(
      e.label,
      e.maxAngle,
      e.maxTurnFrame,
      e.minHeight,
      e.wall,
      e.pier,
      e.outside,
    );
  console.log(result.mirrors);
  await writeFile(out + "trace.json", JSON.stringify(result, null, 2));
  assert.deepEqual(errors, []);
  if (render) {
    assert.ok(result.shots.length >= 14);
    assert.ok(
      result.events.every((e) => e.minHeight > 0 && !e.wall && !e.pier),
    );
    assert.ok(result.events.filter((e) => e.track).every((e) => !e.outside));
    assert.ok(
      result.mirrors.every((m) => m.changed > 10 && m.restoredDelta === 0),
    );
    await writeFile(
      "docs/evidence/m12-trace.json",
      JSON.stringify(result, null, 2) + "\n",
    );
  }
} finally {
  await browser.close();
}
