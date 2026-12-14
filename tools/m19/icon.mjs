import { chromium } from "playwright-core";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const root = "apps/desktop/src-tauri/icons/";
const icon = await readFile(root + "seu-lake.ico");
const executable = await readFile("out/SEU-Lake.exe");
const sizes = Array.from({ length: icon.readUInt16LE(4) }, (_, i) => {
  const entry = 6 + i * 16;
  const size = icon[entry] || 256;
  const offset = icon.readUInt32LE(entry + 12);
  const payload = icon.subarray(offset, offset + icon.readUInt32LE(entry + 8));
  assert.ok(
    executable.includes(payload),
    "EXE 未包含最新的 " + size + " px 图标",
  );
  return size;
});
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  await mkdir("out/m19", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 600, height: 144 } });
  const src =
    "data:image/png;base64," +
    (await readFile("apps/desktop/src/seu-lake.png")).toString("base64");
  const icons = [128, 48, 32, 16]
    .map((w) => '<img width="' + w + '" src="' + src + '">')
    .join("");
  await page.setContent(
    '<style>body{margin:0;display:flex}div{width:50%;height:144px;display:flex;align-items:center;justify-content:space-evenly}</style><div style="background:#f7f8fa">' +
      icons +
      '</div><div style="background:#17212a">' +
      icons +
      "</div>",
  );
  const clear = await page.evaluate(async () => {
    const img = document.images[0];
    await img.decode();
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, 128, 128).data;
    return data.filter((v, i) => i % 4 === 3 && v === 0).length / (128 * 128);
  });
  assert.ok(
    clear > 0.62 && clear < 0.91 && sizes.includes(16) && sizes.includes(256),
  );
  await page.screenshot({ path: "out/m19/icon-check.png" });
  await writeFile(
    "docs/evidence/m19-icon.json",
    JSON.stringify(
      { sizes, embeddedInExe: true, transparentFractionAt128: clear },
      null,
      2,
    ) + "\n",
  );
  console.log({ sizes, clear });
} finally {
  await browser.close();
}
