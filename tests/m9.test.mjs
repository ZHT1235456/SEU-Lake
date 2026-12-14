import assert from "node:assert/strict";
import test from "node:test";
import views from "../tools/m9/views.json" with { type: "json" };
import map from "../scenes/seu-lake/map.json" with { type: "json" };
import { inspect } from "../tools/m9/check-model.mjs";
import { repeat } from "../tools/m9/repeat.mjs";

test("M9 camera manifest keeps the winter holdout separate and labels inside frame", () => {
  const ids = new Set();
  for (const s of views.shots) {
    assert.ok(!ids.has(s.id));
    ids.add(s.id);
    assert.ok(s.eye.every(Number.isFinite));
    assert.equal(s.eye.length, 3);
    if (s.source === views.holdout.source)
      assert.ok(s.second < 35 || s.second >= 40);
    const [w, h] = s.frame;
    for (const [, , role, pts] of s.marks) {
      assert.ok(["anchor", "check", "context", "confirmed"].includes(role));
      assert.ok(pts.every(([x, y]) => x >= 0 && x < w && y >= 0 && y < h));
    }
  }
  assert.equal(views.shots.length, 5);
  assert.ok(
    map.roads.some((r) => r.id === views.candidates.bridge && r.bridge),
  );
  assert.ok(map.buildings.some((b) => b.id === views.candidates.building));
  const stats = repeat(views);
  assert.equal(new Set(stats.rows.map((r) => r.shot)).size, 5);
  assert.ok(Number.isFinite(stats.median) && stats.max >= stats.median);
});

function fixture(changes = {}, side = 2048) {
  const doc = {
    meshes: [{}],
    buffers: [{ byteLength: 32 }],
    bufferViews: [{ buffer: 0, byteLength: 32 }],
    images: [{ bufferView: 0, mimeType: "image/webp" }],
    ...changes,
  };
  const body = JSON.stringify(doc),
    size = Math.ceil(body.length / 4) * 4;
  const b = Buffer.alloc(28 + size + 32);
  b.write("glTF");
  b.writeUInt32LE(2, 4);
  b.writeUInt32LE(b.length, 8);
  b.writeUInt32LE(size, 12);
  b.write("JSON" + body.padEnd(size), 16);
  b.writeUInt32LE(32, 20 + size);
  b.write("BIN\0RIFF", 24 + size);
  b.writeUInt32LE(24, 32 + size);
  b.write("WEBPVP8X", 36 + size);
  b.writeUIntLE(side - 1, 52 + size, 3);
  b.writeUIntLE(side - 1, 55 + size, 3);
  return b.buffer;
}
test("M9 local model preflight bounds WebP and refuses external resources", () => {
  assert.deepEqual(inspect(fixture()), [[2048, 2048]]);
  assert.throws(() => inspect(fixture({}, 2049)), /尺寸/);
  assert.throws(
    () => inspect(fixture({ buffers: [{ uri: "remote.bin" }] })),
    /外链/,
  );
  assert.throws(
    () => inspect(fixture({ images: [{ uri: "image.webp" }] })),
    /外链/,
  );
  assert.throws(
    () =>
      inspect(
        fixture({
          bufferViews: [{ buffer: 0, byteOffset: 17, byteLength: 32 }],
        }),
      ),
    /范围/,
  );
  assert.throws(
    () => inspect(fixture({ extensionsUsed: ["not-supported"] })),
    /格式/,
  );
  assert.throws(() => inspect(fixture().slice(0, 47)), /结构/);
});
