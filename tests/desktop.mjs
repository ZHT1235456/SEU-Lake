import { spawn } from "node:child_process";
import {
  readFile,
  mkdir,
  writeFile,
  copyFile,
  mkdtemp,
  unlink,
  rmdir,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import assert from "node:assert/strict";
import { start } from "../tools/asset-server/server.mjs";
const log = join(
  process.env.LOCALAPPDATA,
  "org.seulake.desktop",
  "startup.jsonl",
);
const target = await mkdtemp("out/独立启动-");
const file = resolve(target, "SEU-Lake.exe");
await copyFile("out/SEU-Lake.exe", file);
const results = [];
async function smoke(withServer) {
  const before = (await readFile(log, "utf8").catch(() => "")).length;
  const app = spawn(file, ["--smoke"], { cwd: target, windowsHide: true });
  const timer = setTimeout(() => app.kill(), 60000);
  try {
    const code = await new Promise((ok, fail) => {
      app.once("error", fail);
      app.once("exit", ok);
    });
    const output = (await readFile(log, "utf8")).slice(before).trim();
    console.log(output);
    assert.equal(code, 0);
    const entries = output
      .split(/\r?\n/)
      .map((s) => JSON.parse(s))
      .filter((e) => e.smoke);
    const report = entries.find(
      (e) => e.report.event === "frame-sample",
    )?.report;
    assert.ok(report);
    assert.equal(report.fullscreen, true);
    assert.equal(report.glError, 0);
    assert.equal(report.shadersOK, true);
    assert.ok(report.drawCalls > 0 && report.triangles > 0 && report.fps > 0);
    if (withServer)
      assert.match(report.origin, /本机服务 · 已校验|新版就绪|空间更新/);
    else assert.equal(report.origin, "完整缓存 · 离线");
    results.push(report);
  } finally {
    clearTimeout(timer);
  }
}
const server = await start();
try {
  await smoke(true);
} finally {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
await copyFile("out/SEU-Lake.exe", file);
await smoke(false);
assert.equal(
  results[1].version,
  JSON.parse(await readFile("scenes/seu-lake/material.json", "utf8")).version,
);
await unlink(file);
await rmdir(target);
await mkdir("docs/evidence", { recursive: true });
await writeFile(
  "docs/evidence/desktop.json",
  JSON.stringify(results, null, 2) + "\n",
);
