import { spawn } from "node:child_process";
import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  writeFile,
  copyFile,
} from "node:fs/promises";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { start } from "../tools/asset-server/server.mjs";
import { hash } from "../tools/m9/bundle.mjs";
import assert from "node:assert/strict";
const user = await mkdtemp(join(tmpdir(), "SEU-Lake-WebView-"));
const folder = await mkdtemp("out/M13-portable-"),
  exe = resolve(folder, "SEU-Lake.exe");
const log = join(
  process.env.LOCALAPPDATA,
  "org.seulake.desktop",
  "startup.jsonl",
);
const asset = JSON.parse(await readFile("out/m11/parts.json"));
const results = [];
await mkdir("out/m13", { recursive: true });
async function check(phase, mode, version, level) {
  const src = "out/SEU-Lake-M" + version + ".exe";
  await copyFile(src, exe);
  const digest = hash(await readFile(src));
  assert.equal(hash(await readFile(exe)), digest);
  assert.deepEqual(await readdir(folder), ["SEU-Lake.exe"]);
  const before = (await readFile(log, "utf8").catch(() => "")).length;
  const proc = spawn(exe, ["--" + mode], {
    windowsHide: true,
    cwd: folder,
    env: { ...process.env, WEBVIEW2_USER_DATA_FOLDER: user },
  });
  const timer = setTimeout(() => proc.kill(), 65000);
  try {
    const code = await new Promise((ok, fail) => {
      proc.once("exit", ok);
      proc.once("error", fail);
    });
    const reports = (await readFile(log, "utf8"))
      .slice(before)
      .trim()
      .split(/\r?\n/)
      .filter(Boolean)
      .map((row) => JSON.parse(row).report);
    const ready = reports.find((r) => r.event === "ready"),
      sample = reports.find((r) => r.event === "frame-sample"),
      detail = reports.find((r) => r.event === mode);
    console.log(
      phase,
      code,
      ready?.origin,
      ready?.readyMs,
      detail ?? reports.at(-1)?.reason,
    );
    results.push({ phase, mode, version, exe: digest, reports });
    await writeFile("out/m13/install.json", JSON.stringify(results, null, 2));
    assert.equal(code, 0);
    assert.ok(sample?.fullscreen && sample.shadersOK && !sample.glError);
    assert.equal(ready.reconstruction, "west-m" + version + ".1");
    assert.equal(ready.vessel, asset.levels[level].sha256);
    if (mode !== "smoke") assert.ok(detail);
    if (phase === "first") assert.equal(ready.origin, "内置湖区 · 离线");
    if (phase === "online") assert.match(detail.origin, /精细艇下次启动启用/);
    if (mode === "recall") assert.equal(detail.origin, "完整缓存 · 离线");
    assert.ok((await readdir(user)).length > 0);
  } finally {
    clearTimeout(timer);
  }
}
await check("first", "smoke", 13, 1);
const server = await start(47163, true);
try {
  await check("online", "journey", 13, 1);
} finally {
  server.closeAllConnections();
  await new Promise((done) => server.close(done));
}
await check("offline", "recall", 13, 0);
await check("rollback", "smoke", 12, 0);
await check("reinstall", "recall", 13, 0);
await writeFile(
  "docs/evidence/m13-install.json",
  JSON.stringify(results, null, 2) + "\n",
);
await writeFile("out/m13/profile.local", user);
console.log("Portable EXE and isolated WebView2 state verified");
