import { assetPath } from "../asset-paths.mjs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { hash } from "../m9/bundle.mjs";
function run(file, ...args) {
  const result = spawnSync(file, args, { stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw Error(args.join(" ") + " failed (" + result.status + ")");
}
const node = process.execPath;
const defaultPath = join(
  process.env.ProgramFiles ?? "C:/Program Files",
  "Blender Foundation",
  "Blender 5.1",
  "blender.exe",
);
const blender =
  process.env.BLENDER_EXE ??
  (existsSync(defaultPath) ? defaultPath : "blender");
await mkdir("out/m11", { recursive: true });
if (!existsSync("out/m10/m10-J23.png") || !existsSync("out/m9/index.json"))
  run(node, "tools/m10/run.mjs");
const build = () =>
  run(
    blender,
    "--background",
    "--factory-startup",
    "--disable-autoexec",
    "--python-exit-code",
    "1",
    "--python",
    "tools/m11/boat.py",
  );
build();
const parts = JSON.parse(await readFile("out/m11/parts.json"));
assert.equal(
  hash(
    await readFile(assetPath("workbench/" + parts.revision + "/boat.blend")),
  ),
  parts.masterSha256,
);
if (process.argv.includes("--repeat")) {
  build();
  const again = JSON.parse(await readFile("out/m11/parts.json"));
  assert.deepEqual(again, parts, "母版或 GLB 摘要变化");
}
run(node, "tools/m11/pack.mjs");
run(node, "tests/m11-boat.mjs");
run(node, "tools/m11/capture.mjs");
run("python", "tools/m11/tones.py");
run(node, "--test", "tests/m11.test.mjs");
run(node, "tools/m10/report.mjs", "--m11");
run(node, "tests/m11-review.mjs");
