import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

function run(file, ...args) {
  const proc = spawnSync(file, args, { stdio: "inherit", windowsHide: true });
  if (proc.error) throw proc.error;
  if (proc.status !== 0) throw Error(file + " failed (" + proc.status + ")");
}
const defaultPath = join(
  process.env.ProgramFiles ?? "C:/Program Files",
  "Blender Foundation",
  "Blender 5.1",
  "blender.exe",
);
const blender =
  process.env.BLENDER_EXE ??
  (existsSync(defaultPath) ? defaultPath : "blender");
run("python", "tools/m9/ingest.py");
run(
  blender,
  "--background",
  "--factory-startup",
  "--python-exit-code",
  "1",
  "--python",
  "tools/m9/studies.py",
);
for (const step of [
  "tools/m9/capture.mjs",
  "tools/m9/report.mjs",
  "tests/m9-review.mjs",
])
  run(process.execPath, step);
