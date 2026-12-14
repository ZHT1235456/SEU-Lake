import { verify } from "../m14/freeze.mjs";
import {
  existsSync,
  mkdirSync,
  copyFileSync,
  readFileSync,
  constants,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";

const archive = resolve("out/m14/verified");
const root = process.cwd();
if (process.argv.includes("--archive") && !existsSync(archive)) {
  const info = verify();
  for (const src of [
    ...info.inputs.files.map((f) => f.path),
    "out/m9/index.json",
    "docs/evidence/m14-freeze.json",
  ]) {
    mkdirSync(dirname(resolve(archive, src)), { recursive: true });
    copyFileSync(src, resolve(archive, src), constants.COPYFILE_EXCL);
  }
}
if (existsSync(archive)) process.chdir(archive);
export const old = verify();
process.chdir(root);
for (const row of old.inputs.files.filter((r) => r.path.endsWith(".exe")))
  assert.equal(hash(readFileSync(row.path)), row.sha256);
const proof = JSON.parse(readFileSync("docs/evidence/m14-review.json"));
assert.equal(old.sha256, proof.frozen);
assert.equal(hash(readFileSync("out/SEU-Lake-M14.html")), proof.report);
console.log("M14 archive and two original executables verified", old.sha256);
