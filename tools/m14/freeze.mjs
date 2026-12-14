import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { hash } from "../m9/bundle.mjs";
import { pathToFileURL } from "node:url";

// Seal only the shipped files and the predeclared protocol. Benchmarks and
// hand-picked observations are recorded separately, never in the input set.
const file = "docs/evidence/m14-freeze.json";
const load = (path) => JSON.parse(readFileSync(path));
function inputs() {
  const scene = "scenes/seu-lake/";
  const boat = "out/m11/";
  const code = ["apps/desktop/src", "packages/geo", "packages/vessel"].flatMap(
    (dir) =>
      readdirSync(dir)
        .filter((f) => /\.(?:ts|json|glsl|css|html)$/.test(f))
        .map((f) => dir + "/" + f),
  );
  const names = [
    "out/SEU-Lake-M13.exe",
    "out/SEU-Lake-M12.exe",
    ...[
      "map.json",
      "terrain.bin",
      "east.glb",
      "launch.glb",
      "material.json",
      "history.json",
    ].map((f) => scene + f),
    ...["parts.json", "usv-0.glb", "usv-1.glb", "usv-2.glb"].map(
      (f) => boat + f,
    ),
    ...code,
    "apps/desktop/index.html",
    "apps/desktop/vite.config.mjs",
    "apps/desktop/src-tauri/src/main.rs",
    "tools/m9/views.json",
    "tools/m10/register.py",
    "tools/m10/ties.json",
    "docs/evidence/m10-fit.json",
    "docs/evidence/m11-frames.json",
    "tools/m14/camera.py",
    "tools/m14/freeze.mjs",
  ];
  const files = names.sort().map((path) => {
    const bytes = readFileSync(path);
    return { path, bytes: bytes.length, sha256: hash(bytes) };
  });
  const get = (p) => files.find((f) => f.path === p).sha256;
  const history = load(scene + "history.json");
  const map = load(scene + "map.json"),
    model = load(boat + "parts.json");
  assert.deepEqual(history.reference.originWGS84, map.origin);
  assert.equal(history.permanent.at(-1).id, "west-m13.1");
  for (const l of model.levels) assert.equal(get(boat + l.file), l.sha256);
  const sceneFiles = [
    "material.json",
    "map.json",
    "terrain.bin",
    "launch.glb",
    "east.glb",
  ].map((name) => {
    const b = readFileSync(scene + name),
      chunks = [];
    for (let i = 0; i < b.length; i += 131072)
      chunks.push(hash(b.subarray(i, i + 131072)));
    return { name, bytes: b.length, sha: get(scene + name), chunks };
  });
  const pack = hash(JSON.stringify(sceneFiles));
  const tie = load("tools/m10/ties.json"),
    fit = load("docs/evidence/m10-fit.json");
  const h = load("tools/m9/views.json").holdout;
  assert.ok(h.from <= 37 && h.to >= 37 && h.source === tie.reference);
  assert.ok(
    ![...tie.views, ...tie.near].some(
      (v) => v.second >= h.from && v.second < h.to + 1,
    ),
  );
  const method = {
    second: 37,
    sourceSha256: load("out/m9/index.json").media[h.source].sha256,
    frame: fit.frame,
    eye: fit.eye,
    vfov: fit.vfov,
    focalPx: fit.focalPx,
    register: Object.fromEntries(tie.fit.map((k) => [k, fit.control[k]])),
    minimum: {
      count: 4,
      horizontalFraction: 0.12,
      verticalFraction: 0.06,
      nonCollinear: true,
    },
    variables: ["yaw", "pitch", "roll"],
    objective:
      "soft_l1 on 2D pixel errors, scale 5 px, no translation or zoom, no outlier rejection",
    registrationLimitPct: { median: 1, max: 3 },
    heldSeparate: [
      "slope silhouette",
      "F1 fence",
      "tree line",
      "reed occlusion",
    ],
    independentRigid: Object.fromEntries(
      tie.check.map((k) => [k, fit.control[k]]),
    ),
    insufficient:
      "No pose, no pixel score, no substitute frame or anchors. Descriptive observations only.",
    priorExposure:
      "Reviewed during project planning. Reserved from fitting and tuning, not blind.",
  };
  return {
    schema: 1,
    revision: "west-m13.1",
    rollback: "west-m12.1",
    model: model.revision,
    pack,
    origin: map.origin,
    files,
    method,
  };
}
export function verify() {
  const actual = inputs();
  const recorded = load(file);
  assert.deepEqual(
    recorded.inputs,
    actual,
    "the sealed build or one of its inputs changed",
  );
  assert.equal(recorded.sha256, hash(JSON.stringify(actual)));
  return recorded;
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!existsSync(file) && process.argv.includes("--seal")) {
    const input = inputs(),
      install = load("docs/evidence/m13-install.json");
    assert.deepEqual(
      install.map((t) => t.phase),
      ["first", "online", "offline", "rollback", "reinstall"],
    );
    for (const row of install) {
      assert.equal(
        row.exe,
        input.files.find(
          (r) => r.path === "out/SEU-Lake-M" + row.version + ".exe",
        ).sha256,
      );
      if (row.mode === "recall")
        assert.equal(
          row.reports.find((v) => v.event === "ready").pack,
          input.pack,
        );
    }
    writeFileSync(
      file,
      JSON.stringify(
        {
          sealedUTC: new Date().toISOString(),
          sha256: hash(JSON.stringify(input)),
          inputs: input,
        },
        null,
        2,
      ) + "\n",
      { flag: "wx" },
    );
  }
  const result = verify();
  console.log(
    "Verified",
    result.inputs.files.length,
    "inputs",
    result.sha256,
    result.sealedUTC,
  );
}
