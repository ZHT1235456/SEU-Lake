import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
const log = join(process.env.LOCALAPPDATA, "org.seulake.desktop/startup.jsonl");
const before = (await readFile(log, "utf8").catch(() => "")).length;
const child = spawn("out/SEU-Lake.exe", ["--tour"], { windowsHide: true });
const timer = setTimeout(() => child.kill(), 60000);
try {
  assert.equal(
    await new Promise((ok, fail) => {
      child.on("exit", ok);
      child.on("error", fail);
    }),
    0,
  );
  const records = (await readFile(log, "utf8"))
    .slice(before)
    .trim()
    .split(/\r?\n/)
    .map((r) => JSON.parse(r).report);
  console.log(records.at(-1));
  assert.ok(
    records.some(
      (r) => r.event === "frame-sample" && r.shadersOK && !r.glError,
    ),
  );
  assert.ok(records.some((r) => r.event === "tour" && r.samples.length === 7));
  assert.ok(!records.some((r) => r.event.includes("error")));
  await writeFile(
    "docs/evidence/tour.json",
    JSON.stringify(records, null, 2) + "\n",
  );
} finally {
  clearTimeout(timer);
}
