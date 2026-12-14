import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { mkdir, copyFile } from "node:fs/promises";
import { start } from "./asset-server/server.mjs";
import { createServer, build } from "vite";
const dev = process.argv[2] === "dev";
const study = ["m10", "m11", "m12", "m13"].includes(process.argv[2])
  ? process.argv[2]
  : null;
const root = "apps/desktop";
let assets, vite, child;
function run(cmd, args) {
  return new Promise((ok, fail) => {
    child = spawn(cmd, args, { stdio: "inherit", windowsHide: true });
    child.on("error", fail);
    child.on("exit", (code) =>
      code === 0 ? ok() : fail(Error(cmd + " exited " + code)),
    );
  });
}
try {
  if (dev) {
    assets = await start(47163, true);
    vite = await createServer({
      root,
      server: {
        host: "127.0.0.1",
        port: 1420,
        strictPort: true,
        watch: { ignored: ["**/scenes/seu-lake/**"] },
        fs: { allow: [process.cwd()] },
      },
    });
    await vite.listen();
    console.log("SEU Lake • Vite 1420 / Assets 47163");
  } else {
    await run(process.execPath, [
      "node_modules/typescript/bin/tsc",
      "-p",
      root,
    ]);
    const local = existsSync("out/m16/textures/index.json");
    await build({ root, mode: study ?? (local ? "m19" : "production") });
  }
  const manifest = root + "/src-tauri/Cargo.toml";
  await run("cargo", [
    dev ? "run" : "build",
    "--manifest-path",
    manifest,
    "--locked",
    "--release",
    ...(dev ? ["--no-default-features"] : []),
    ...(dev && process.argv.includes("--smoke") ? ["--", "--smoke"] : []),
  ]);
  if (!dev) {
    await mkdir("out", { recursive: true });
    await copyFile(
      (process.env.CARGO_TARGET_DIR || root + "/src-tauri/target") +
        "/release/seu-lake.exe",
      study
        ? "out/SEU-Lake-" + study.toUpperCase() + ".exe"
        : "out/SEU-Lake.exe",
    );
  }
} finally {
  await vite?.close();
  assets?.close();
  assets?.closeAllConnections();
}
