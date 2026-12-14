import { chromium } from "playwright-core";
import { readFile, writeFile } from "node:fs/promises";
import { bundle, hash } from "../m9/bundle.mjs";
const script = await bundle("../m13/timing");
const binary = await readFile("out/m11/usv-0.glb");
const spec = JSON.parse(await readFile("out/m11/parts.json", "utf8")).levels[0]
  .parts;
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: script });
  const ticks = await page.evaluate((data) => window.profileStart(data), {
    bytes: binary.toString("base64"),
    spec,
  });
  console.table(ticks);
  const stage = process.argv.includes("--before") ? "before" : "after";
  const data = {
    model: hash(binary),
    browser: browser.version(),
    precision: "ms",
    ticks,
  };
  await writeFile(
    "docs/evidence/m13-start-" + stage + ".json",
    JSON.stringify(data, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
