import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { bundle } from "../tools/m9/bundle.mjs";
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: ["--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text().slice(0, 400));
  });
  await page.addScriptTag({ content: await bundle("../m19/compare") });
  const report = await page.evaluate(() => window.compare());
  console.log(report);
  assert.deepEqual(errors, []);
  for (const r of report) {
    assert.equal(r.gl, 0);
    assert.ok(r.ref.every((x) => x > 0));
    assert.ok(r.relative.every((x) => x < 0.035));
  }
  await writeFile(
    process.argv.includes("--m20")
      ? "docs/evidence/m20-wake.json"
      : "docs/evidence/m19-wake.json",
    JSON.stringify(report, null, 2) + "\n",
  );
} finally {
  await browser.close();
}
