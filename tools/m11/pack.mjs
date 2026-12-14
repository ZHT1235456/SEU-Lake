import { readFile, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { bundle, hash, read, json } from "../m9/bundle.mjs";
import { inspect } from "../m9/check-model.mjs";
const out = "out/m11/";
const parts = JSON.parse(await readFile(out + "parts.json"));
const m9 = await json("index.json");
const models = [],
  refs = {};
for (const level of parts.levels) {
  const b = await readFile(out + level.file);
  assert.equal(hash(b), level.sha256);
  assert.deepEqual(
    inspect(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)),
    [],
  );
  models.push(b.toString("base64"));
}
for (const id of [
  "B105803",
  "B105709",
  "B105731",
  "B111249",
  "B105930",
  "V9",
]) {
  const b = await read(id + ".jpg");
  assert.equal(hash(b), m9.indoor.find((r) => r.id === id).previewSHA256);
  refs[id] = "data:image/jpeg;base64," + b.toString("base64");
}
const js = await bundle("../m11/viewer");
const html = (await readFile("tools/m11/boat.html", "utf8"))
  .replace("<!--DATA-->", () =>
    JSON.stringify({ models, refs, parts }).replaceAll("<", "\\u003c"),
  )
  .replace(
    "<!--JS-->",
    () => "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>",
  );
await writeFile("out/SEU-Lake-M11-Boat.html", html);
console.log("M11 boat", parts.levels.length, "LOD,", html.length, "chars");
