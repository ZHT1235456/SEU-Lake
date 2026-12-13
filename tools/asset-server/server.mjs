import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
const file = new URL("../../scenes/seu-lake/preview.json", import.meta.url);
const origins = [
  "http://127.0.0.1:1420",
  "http://tauri.localhost",
  "https://tauri.localhost",
  "tauri://localhost",
];
export async function start(port = 47163) {
  const s = createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && !origins.includes(origin)) {
      res.writeHead(403).end();
      return;
    }
    if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Cache-Control", "no-store");
    if (
      req.method !== "GET" ||
      !["/manifest.json", "/preview.json"].includes(req.url)
    ) {
      res.writeHead(404).end();
      return;
    }
    try {
      const body = await readFile(file);
      const manifest = {
        schema: 1,
        path: "/preview.json",
        bytes: body.length,
        sha256: createHash("sha256").update(body).digest("hex"),
      };
      res.setHeader("Content-Type", "application/json");
      res.end(req.url === "/manifest.json" ? JSON.stringify(manifest) : body);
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
  start()
    .then(() =>
      console.log("SEU Lake assets http://127.0.0.1:47163/manifest.json"),
    )
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
    });
}
