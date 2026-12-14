import { spawnSync } from "node:child_process";

function run(file, ...args) {
  const result = spawnSync(file, args, { stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw Error(args.join(" ") + " failed (" + result.status + ")");
}
run("python", "tools/m9/ingest.py");
run("python", "tools/m10/register.py");
run("python", "tools/m10/shift.py");
run(process.execPath, "tools/m10/capture.mjs");
run(process.execPath, "--test", "tests/m10.test.mjs");
run(process.execPath, "tools/m10/report.mjs");
run(process.execPath, "tests/m10-review.mjs");
