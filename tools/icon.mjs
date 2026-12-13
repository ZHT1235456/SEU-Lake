import { mkdirSync, writeFileSync } from "node:fs";
// 32-bit DIB ICO: sun above two waves
const n = 64,
  size = 40 + n * n * 4 + (n * n) / 8;
const ico = Buffer.alloc(22 + size);
ico.writeUInt16LE(1, 2);
ico.writeUInt16LE(1, 4);
ico[6] = ico[7] = n;
ico[10] = 1;
ico[12] = 32;
ico.writeUInt32LE(size, 14);
ico[18] = 22;
ico[22] = 40;
ico[26] = n;
ico[30] = 2 * n;
ico[34] = 1;
ico[36] = 32;
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const i = 62 + 4 * ((n - y - 1) * n + x);
    if (
      Math.hypot(
        Math.max(Math.abs(x - 31.5) - 18, 0),
        Math.max(Math.abs(y - 31.5) - 18, 0),
      ) > 13
    )
      continue;
    let c = [17, 49, 62];
    if (Math.hypot(x - 32, y - 26) < 13 && y < 30) c = [255, 193, 115];
    if (
      x > 9 &&
      x < 54 &&
      [36, 46].some(
        (h) => Math.abs(y - h - 2.8 * Math.sin((x - 32) * 0.17)) < 2.3,
      )
    )
      c = [153, 237, 217];
    ico.set([...c.reverse(), 255], i);
  }
mkdirSync("apps/desktop/src-tauri/icons", { recursive: true });
writeFileSync("apps/desktop/src-tauri/icons/icon.ico", ico);
