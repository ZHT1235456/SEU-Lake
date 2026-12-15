import { spawn } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
import { cpus, freemem, totalmem } from "node:os";
const mode = process.argv[2] || "effects";
assert.ok(
  [
    "effects",
    "stress",
    "routes",
    "locked",
    "library",
    "water",
    "fleet",
  ].includes(mode),
);
const path = join(
  process.env.LOCALAPPDATA,
  "org.seulake.desktop/startup.jsonl",
);
const before = (await readFile(path, "utf8").catch(() => "")).length;
const study = [
  "m10",
  "m11",
  "m12",
  "m13",
  "m15",
  "m15.2",
  "m16",
  "m17",
  "m18",
  "m19",
  "m20",
].find((name) => process.argv.includes("--" + name));
const extended =
    study === "m13" ||
    ((study?.startsWith("m15") ||
      study === "m16" ||
      study === "m17" ||
      study === "m18" ||
      study === "m19" ||
      study === "m20") &&
      (mode === "water" || mode === "fleet")),
  load = [];
const repeat = extended && process.argv.includes("--repeat");
const late = [];
function times() {
  const values = cpus().map((c) => c.times);
  return {
    idle: values.reduce((a, t) => a + t.idle, 0),
    sum: values.reduce(
      (a, t) => a + t.idle + t.user + t.nice + t.sys + t.irq,
      0,
    ),
  };
}
let initial = times(),
  start = Date.now();
let prior = start;
// A separate process timer can flag system-wide scheduling stalls. It cannot
// establish why WebView2 or the GPU dropped a frame.
const heartbeat = repeat
  ? setInterval(() => {
      const t = Date.now();
      if (t - prior > 140) late.push([t - start, t - prior - 100]);
      prior = t;
    }, 100)
  : null;
const interval = extended
  ? setInterval(
      () => {
        const t = times();
        load.push([
          Math.round((Date.now() - start) / 1000),
          Math.round(
            100 *
              (1 - (t.idle - initial.idle) / Math.max(1, t.sum - initial.sum)),
          ),
          Math.round((100 * freemem()) / totalmem()),
        ]);
        initial = t;
      },
      repeat ? 1000 : 5000,
    )
  : null;
const proc = spawn(
  study &&
    study !== "m16" &&
    study !== "m17" &&
    study !== "m18" &&
    study !== "m19" &&
    study !== "m20"
    ? "out/SEU-Lake-" + study.toUpperCase() + ".exe"
    : "out/SEU-Lake.exe",
  ["--" + mode],
  {
    windowsHide: true,
    env: process.env.SEU_PROFILE
      ? { ...process.env, WEBVIEW2_USER_DATA_FOLDER: process.env.SEU_PROFILE }
      : process.env,
  },
);
const timer = setTimeout(
  () => proc.kill(),
  mode === "routes" || (extended && mode === "locked")
    ? 680000
    : extended && mode === "stress"
      ? 250000
      : 95000,
);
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
  if (study)
    assert.equal(
      reports.find((r) => r.event === "ready")?.reconstruction,
      study === "m15.2"
        ? "west-m15.2"
        : study === "m11"
          ? "west-m11.2"
          : "west-" + study + ".1",
    );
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
    mode === "water" || mode === "fleet"
      ? 1
      : mode === "effects" || mode === "library"
        ? 4
        : mode === "routes" || (extended && mode === "locked")
          ? 9
          : 3,
  );
  assert.ok(
    reports.some(
      (r) => r.event === "frame-sample" && r.shadersOK && !r.glError,
    ),
  );
  if (mode === "library")
    assert.ok(rows.every((r) => r.width === 1920 && r.height === 1080));
  if (extended) {
    assert.ok(
      rows.every(
        (r) =>
          r.width === 1920 && r.height === 1080 && r.tenths.length === r.frames,
      ),
    );
    reports.push({
      event: "load",
      fields: ["seconds", "cpuBusyPercent", "freeMemoryPercent"],
      load,
      ...(repeat ? { timerDelayOver40Ms: late } : {}),
    });
  }
  await writeFile(
    (study
      ? "docs/evidence/" + study + "-"
      : process.argv.includes("--m9")
        ? "docs/evidence/m9-"
        : "docs/evidence/") +
      mode +
      (repeat ? "-repeat" : "") +
      ".json",
    JSON.stringify(reports, null, 2) + "\n",
  );
} finally {
  if (heartbeat) clearInterval(heartbeat);
  if (interval) clearInterval(interval);
  clearTimeout(timer);
}
