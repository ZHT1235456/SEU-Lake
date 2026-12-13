import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
const mode = process.argv[2] || "effects";
assert.ok(["effects", "stress", "routes", "locked", "water"].includes(mode));
const path = join(
  process.env.LOCALAPPDATA,
  "org.seulake.desktop/startup.jsonl",
);
const before = (await readFile(path, "utf8").catch(() => "")).length;
const proc = spawn("out/SEU-Lake.exe", ["--" + mode], { windowsHide: true });
const timer = setTimeout(() => proc.kill(), mode === "routes" ? 680000 : 95000);
try {
  const code = await new Promise((ok, fail) => {
    proc.on("error", fail);
    proc.on("exit", ok);
  });
  assert.equal(code, 0);
  const reports = (await readFile(path, "utf8"))
    .slice(before)
    .trim()
    .split(/\r?\n/)
    .map((s) => JSON.parse(s).report);
  const rows = reports.filter((r) => r.event === mode);
  console.table(
    rows.map(({ phase, p95, p99, fps, over50, worst }) => ({
      phase,
      p95,
      p99,
      fps,
      over50,
      worst,
    })),
  );
  assert.equal(
    rows.length,
    mode === "water" ? 1 : mode === "effects" ? 4 : mode === "routes" ? 9 : 3,
  );
  assert.ok(
    reports.some(
      (r) => r.event === "frame-sample" && r.shadersOK && !r.glError,
    ),
  );
  await writeFile(
    "docs/evidence/" + mode + ".json",
    JSON.stringify(reports, null, 2) + "\n",
  );
} finally {
  clearTimeout(timer);
}
