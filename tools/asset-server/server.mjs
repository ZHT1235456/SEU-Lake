import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
const root = new URL("../../scenes/seu-lake/", import.meta.url);
const names = [
  "material.json",
  "map.json",
  "terrain.bin",
  "launch.glb",
  "east.glb",
];
const hash = (data) => createHash("sha256").update(data).digest("hex");
const chunk = 131072;
async function describe(name) {
  const data = await readFile(new URL(name, root));
  const chunks = [];
  for (let i = 0; i < data.length; i += chunk)
    chunks.push(hash(data.subarray(i, i + chunk)));
  return { name, bytes: data.length, sha: hash(data), chunks };
}
const origins = [
  "http://127.0.0.1:1420",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "tauri://localhost",
];
export async function start(port = 47163, vessel = false) {
  const s = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && !origins.includes(origin)) {
      res.writeHead(403).end();
      return;
    }
    if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Cache-Control", "no-store");
    const extra = vessel && /^\/vessel\.glb\?chunk=\d+$/.test(req.url);
    if (
      req.method !== "GET" ||
      (!extra &&
        req.url !== "/manifest.json" &&
        !names.includes(req.url.slice(1).split("?")[0]))
    ) {
      res.writeHead(404).end();
      return;
    }
    try {
      if (req.url === "/manifest.json") {
        const files = await Promise.all(names.map(describe));
        const manifest = {
          schema: 2,
          chunk,
          files,
          id: hash(JSON.stringify(files)),
        };
        res.setHeader("Content-Type", "application/json");
        res.end(JSON.stringify(manifest));
        return;
      }
      const [name, query] = req.url.slice(1).split("?");
      const body = await readFile(
        extra
          ? new URL("../../out/m11/usv-0.glb", import.meta.url)
          : new URL(name, root),
      );
      const i = Number(new URLSearchParams(query).get("chunk"));
      if (!Number.isSafeInteger(i) || i < 0 || chunk * i >= body.length) {
        res.writeHead(416).end();
        return;
      }
      res.setHeader("Content-Type", "application/octet-stream");
      res.end(query ? body.subarray(chunk * i, chunk * (i + 1)) : body);
    } catch {
      res.writeHead(503).end();
    }
  });
  await new Promise((ok, fail) => {
    s.once("error", fail);
    s.listen(port, "127.0.0.1", ok);
  });
  return s;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  start(47163, process.argv.includes("--vessel"))
    .then(() =>
      console.log("SEU Lake assets http://127.0.0.1:47163/manifest.json"),
    )
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}
