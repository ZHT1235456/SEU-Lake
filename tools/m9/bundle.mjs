import { build } from "vite";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
export const hash = (b) => createHash("sha256").update(b).digest("hex");
export const output = "out/m9/";
export const read = (p) => readFile(output + p);
export const json = async (p) => JSON.parse(await read(p));
export const save = (p, d) =>
  writeFile(output + p, JSON.stringify(d, null, 2) + "\n");
export async function bundle(name) {
  const result = await build({
    configFile: false,
    logLevel: "error",
    build: {
      lib: {
        entry: "tools/m9/" + name + ".js",
        name: "Study",
        formats: ["iife"],
      },
      write: false,
      minify: true,
      target: "es2022",
    },
  });
  return [result].flat()[0].output.find((file) => file.type === "chunk").code;
}
