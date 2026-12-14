import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { hash } from "../m9/bundle.mjs";

const root = "docs/evidence/m13-";
const read = (key) => JSON.parse(readFileSync(root + key + ".json"));
const install = read("install"),
  startup = install.map((s) => s.reports.find((r) => r.event === "ready"));
const reference = startup[2];
assert.equal(reference.origin, "完整缓存 · 离线");
assert.equal(reference.reconstruction, "west-m13.1");
const exe = hash(readFileSync("out/SEU-Lake-M13.exe"));
assert.equal(exe, install[2].exe);
const thresholds = {
  locked: [29.5, 30.5],
  unlockedP95: 33.3,
  longFrameMs: 50,
  maxConsecutive: 1,
  requiresInvestigationMs: 100,
};
const counts = { water: 1, locked: 9, routes: 9, stress: 3 };
for (const [key, n] of Object.entries(counts)) {
  if (existsSync(root + key + "-repeat.json")) counts[key + "-repeat"] = n;
}
const names = ["西岸步行", "贴水航行", "绕湖飞行"];
const stress = ["晴天步行", "雨夜贴水", "雾中飞行"];
const rows = [],
  runs = [];
const range = (values) => [Math.min(...values), Math.max(...values)];
const near = (x, y) =>
  assert.ok(Math.abs(x - y) < 0.051, "interval mismatch " + [x, y]);
for (const [mode, n] of Object.entries(counts)) {
  const records = read(mode),
    ready = records.find((r) => r.event === "ready");
  for (const key of [
    "version",
    "pack",
    "vessel",
    "origin",
    "gpu",
    "width",
    "height",
    "fullscreen",
    "reconstruction",
  ])
    assert.equal(ready[key], reference[key], mode + " " + key);
  assert.ok(
    records.some(
      (r) => r.event === "frame-sample" && !r.glError && r.shadersOK,
    ),
  );
  const test = mode.split("-")[0];
  const samples = records.filter((r) => r.event === test);
  const { load, timerDelayOver40Ms } = records.find((r) => r.event === "load");
  assert.equal(samples.length, n);
  assert.ok(load.length >= n * 10);
  const run = {
    mode,
    readyMs: ready.readyMs,
    sha256: hash(readFileSync(root + mode + ".json")),
    observations: load.length,
    timerDelayOver40Ms,
    cpuBusyPct: range(load.map((r) => r[1])),
    freeMemoryPct: range(load.map((r) => r[2])),
  };
  runs.push(run);
  for (const [i, s] of samples.entries()) {
    assert.equal(s.duration, 60000);
    assert.equal(s.phase, i);
    assert.equal(s.index, test === "water" ? 1 : i % 3);
    assert.equal(s.width, 1920);
    assert.equal(s.height, 1080);
    assert.ok(s.frames > 0 && s.frames === s.tenths.length);
    const ordered = s.tenths.toSorted((a, b) => a - b);
    const percentile = (q) => ordered[Math.ceil(ordered.length * q) - 1] / 10;
    near(s.p95, percentile(0.95));
    near(s.p99, percentile(0.99));
    near(s.worst, percentile(1));
    let elapsed = 0,
      longest = 0,
      current = 0,
      longCount = 0;
    const spikes = [];
    const worstFrame = s.tenths.indexOf(ordered.at(-1));
    for (const [frame, dt] of s.tenths.entries()) {
      assert.ok(Number.isSafeInteger(dt) && dt > 0);
      elapsed += dt;
      if (dt > 500) {
        current++;
        longCount++;
        longest = Math.max(current, longest);
      } else current = 0;
      if (frame === worstFrame || dt > 1000)
        spikes.push({ frame, seconds: elapsed / 1e4, ms: dt / 10 });
    }
    assert.ok(elapsed / 10 >= 59980 && elapsed / 10 < 60000 + s.worst * 3);
    near(s.fps, (1e4 * s.frames) / elapsed);
    // The browser may log 50.00000000001 as >50 for an exact 50.0 quantized sample.
    assert.ok(s.consecutive >= longest && s.over50 >= longCount);
    assert.ok(s.over50 <= longCount + s.tenths.filter((v) => v === 500).length);
    const base =
      test === "locked"
        ? s.fps >= thresholds.locked[0] &&
          s.fps <= thresholds.locked[1] &&
          s.consecutive <= thresholds.maxConsecutive
        : s.p95 <= thresholds.unlockedP95;
    const review = s.worst > thresholds.requiresInvestigationMs;
    rows.push({
      mode,
      phase: i,
      lap: Math.floor(i / 3) + 1,
      route: (test === "stress" ? stress : names)[s.index],
      duration: s.duration,
      frames: s.frames,
      fps: s.fps,
      p95: s.p95,
      p99: s.p99,
      worst: s.worst,
      over50: s.over50,
      consecutive: s.consecutive,
      spikes: spikes.map((spike) => {
        // The middle of each run can be placed only approximately relative
        // to process start. Keep the surrounding 5 s windows, never infer cause.
        const approxSec = Math.round(
          ready.readyMs / 1000 + 62 * i + 2 + spike.seconds,
        );
        return {
          ...spike,
          approxSec,
          nearby: load.filter(([sec]) => Math.abs(sec - approxSec) <= 8),
        };
      }),
      pass: base && !review,
      review,
    });
  }
}
const summary = {
  exe,
  scene: reference.reconstruction,
  pack: reference.pack,
  vessel: reference.vessel,
  gpu: reference.gpu,
  width: reference.width,
  height: reference.height,
  origin: reference.origin,
  quality: 1,
  thresholds,
  readyRange: range(
    startup
      .filter((s) => s.reconstruction === reference.reconstruction)
      .map((s) => s.readyMs),
  ),
  runs,
  rows,
  pass: rows.every((s) => s.pass),
  samples: rows.reduce((a, b) => a + b.frames, 0),
};
writeFileSync(
  root + "performance.json",
  JSON.stringify(summary, null, 2) + "\n",
);
for (const mode of Object.keys(counts)) {
  const subset = rows.filter((r) => r.mode === mode);
  console.log(
    mode,
    range(subset.map((v) => v.fps)),
    Math.max(...subset.map((v) => v.p95)),
    Math.max(...subset.map((v) => v.worst)),
    Math.max(...subset.map((v) => v.consecutive)),
    subset.reduce((a, b) => a + b.over50, 0),
  );
}
console.log(summary.pass, summary.samples);
