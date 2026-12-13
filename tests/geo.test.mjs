import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ground,
  project,
  geographic,
  boundary,
} from "../packages/geo/index.ts";
import { paths } from "../packages/geo/paths.ts";
const m = JSON.parse(readFileSync("scenes/seu-lake/map.json"));
const g = ground(
  m,
  new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  ),
);
test("east X, north -Z, 3-4-5 metres, shore normals", () => {
  const [x, z] = project(m, geographic(m, 3, -4));
  assert.ok(
    Math.abs(x - 3) < 1e-8 &&
      Math.abs(z + 4) < 1e-8 &&
      Math.abs(Math.hypot(x, z) - 5) < 1e-8,
  );
  const square = [
    [0, 0],
    [0, 10],
    [10, 10],
    [10, 0],
  ];
  assert.equal(boundary(4, 5, square).d, -4);
  assert.equal(boundary(-3, -4, square).d, 5);
});
test("west candidate, lake, eastern walls, north bridge and soil grid", () => {
  const p = paths(g);
  assert.ok(p.walk(...m.west) > 1);
  assert.equal(p.walk(-44, 185), null);
  assert.equal(p.walk(85, 160), null);
  assert.ok(p.walk(-40, 128) > 2);
  let count = 0;
  for (let x = -550; x < 550; x += 11)
    for (let z = -450; z < 850; z += 11) {
      if (g.distance(x, z) > 0.01) {
        assert.ok(g.height(x, z) > 0, [x, z].join());
        count++;
      } else if (g.distance(x, z) < -0.01) assert.equal(g.height(x, z), 0);
    }
  assert.ok(count > 9000);
});
