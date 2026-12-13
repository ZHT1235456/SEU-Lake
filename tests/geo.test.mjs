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

test("walkable main bridge centre lines and continuous ring signed distance", () => {
  const p = paths(g);
  for (const s of p.bridges.filter((s) =>
    ["630436309", "912640875"].includes(s.id),
  )) {
    let last;
    for (let i = 0; i <= 20; i++) {
      const x = s.a[0] + ((s.b[0] - s.a[0]) * i) / 20,
        z = s.a[1] + ((s.b[1] - s.a[1]) * i) / 20;
      const y = p.walk(x, z);
      assert.notEqual(y, null);
      if (last !== undefined)
        assert.ok(Math.abs(y - last) < 0.46, [s.id, x, z, y, last].join());
      last = y;
    }
  }
  for (let j = 0; j < g.lake.length; j++) {
    const a = g.lake[j],
      b = g.lake[(j + 1) % g.lake.length];
    for (let i = 0; i < 10; i++) {
      const x = a[0] + ((b[0] - a[0]) * i) / 10,
        z = a[1] + ((b[1] - a[1]) * i) / 10;
      assert.ok(Math.abs(g.distance(x, z)) < 0.002);
      if (!p.deck(x, z)) assert.equal(p.walk(x, z), null);
    }
  }
});
