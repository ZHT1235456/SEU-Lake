import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { ground } from "../packages/geo/index.ts";
import { westLayout } from "../packages/geo/west.ts";
import { paths } from "../packages/geo/paths.ts";
import { createBoat } from "../packages/geo/motion.ts";
import { profile } from "../packages/vessel/profile.ts";
import { grove } from "../packages/geo/grove.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
const site = westLayout(map, true, true),
  { bridge, bank, field } = site;
const g = ground(
  map,
  new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  ),
  site,
);
const roads = paths(g);
test("M15 has three arches on the mapped axis and retains historical M13 geometry", () => {
  const old = westLayout(map, true);
  assert.equal(old.bridge.arches.length, 4);
  assert.equal(bridge.arches.length, 3);
  assert.equal(bridge.piers.length, 4);
  assert.equal(site.fit.revision, "west-m20.1");
  assert.equal(bridge.dx, old.bridge.dx);
  assert.equal(bridge.dz, old.bridge.dz);
  assert.equal(site.fence.id, "F1");
  const { a, b } = site.fence;
  assert.equal(roads.walk((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), null);
  for (const { x, z, h } of roads.path.sections)
    assert.equal(roads.walk(x, z), h);
  assert.equal(
    roads.obstructions.length,
    bridge.piers.length + bank.rocks.length + 2,
  );
  for (let s = 0; s < bridge.length; s += 0.1)
    assert.equal(roads.walk(...bridge.axis(s)), bridge.deck);
  for (const t of roads.treads)
    assert.equal(roads.walk(site.terrace.edge + 0.7, (t.lo + t.hi) * 0.5), t.y);
  assert.equal(roads.walk(...site.marks.dining), null);
});
test("Every west stair and landing is connected, dry and below the rail", () => {
  const route = roads.path;
  assert.equal(route.runs.length, 9);
  assert.equal(route.railHeight, 1.11);
  const n = route.runs.length;
  assert.equal(route.rails.length, 2 * n);
  for (const [i, { a, b }] of route.rails.entries()) {
    if (i % n) assert.deepEqual(route.rails[i - 1].b, a);
    const run = route.runs[i % n];
    // A reversed interval would double back through the previous post.
    assert.ok(
      (b[0] - a[0]) * Math.sin(run.yaw) + (b[1] - a[1]) * Math.cos(run.yaw) >
        0.2,
    );
    assert.equal(route.sample((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), null);
  }
  let previous = null;
  for (const r of route.runs) {
    for (let i = 0; i < 100; i++) {
      const [x, z] = r.at(i / 100),
        top = roads.walk(x, z);
      assert.ok(top > 0 && g.distance(x, z) > 0.4);
      assert.ok(g.height(x, z) < top + 0.035);
      if (previous !== null) assert.ok(Math.abs(top - previous) < 0.155);
      previous = top;
    }
    for (const d of [-1, 1]) {
      const [x, z] = r.at(0.5, d * route.width * 0.5);
      assert.equal(roads.walk(x, z), null);
    }
  }
  for (const {
    eye: [x, y, z],
  } of field.views.filter((v) => ["1018", "1021"].includes(v.key))) {
    const h = route.sample(x, z);
    assert.ok(h && y - h > 1.48 && y - h < 1.78);
  }
  const near = grove(g, roads, site.marks.west);
  assert.equal(
    near.filter((t) => t.id.startsWith("west:shore:")).length,
    bank.trees.length,
  );
});
test("East trail furniture follows the land and the walk mask", () => {
  const path = roads.east;
  for (let i = 20; i <= 357; i++) {
    const [x, z, y] = path.at(i, path.center(i));
    assert.ok(g.distance(x, z) > 1.9 && Math.abs(roads.walk(x, z) - y) < 0.001);
  }
  for (const r of path.runs) assert.equal(roads.walk(r.a[0], r.a[1]), null);
  for (const {
    p: [x, z],
  } of path.benches)
    assert.equal(roads.walk(x, z), null);
  for (const b of site.supports) assert.ok(g.building(...b.points[0]));
  const base = grove(g, roads);
  for (const label of ["west:north", "west:south"])
    assert.ok(base.find((t) => t.id === label));
});
test(
  "Three passages, two pier stops and the west launch zone using the real hull probes",
  { skip: !existsSync("out/m11/parts.json") },
  () => {
    const shape = profile(
      JSON.parse(readFileSync("out/m11/parts.json")).levels[0].parts,
    );
    const boat = createBoat(g, roads, shape);
    for (const fps of [30, 60, 144]) {
      for (const [j, arch] of bridge.arches.entries())
        for (const pier of j ? [true, false] : [false]) {
          const s = pier
            ? arch.start - bridge.halfPier
            : (arch.start + arch.end) / 2;
          const [x, z] = bridge.axis(s, 12);
          Object.assign(boat.b, {
            x,
            z,
            yaw: Math.atan2(-bridge.dz, bridge.dx),
            exists: true,
            speed: 0,
            turn: 0,
          });
          for (let k = 0; k < fps * 5; k++) {
            boat.advance(1 / fps, 1, 0, true);
            assert.ok(boat.edge(boat.b.x, boat.b.z).margin >= 0);
          }
          const d =
            12 + (boat.b.z - z) * bridge.dx - (boat.b.x - x) * bridge.dz;
          if (pier) {
            assert.equal(boat.b.speed, 0);
            assert.equal(boat.edge(boat.b.x, boat.b.z).obstacle, "桥墩");
            assert.ok(d > bridge.width / 2 + 0.5);
          } else assert.ok(d < -bridge.width / 2);
        }
    }
    for (const k of [-8, -4, 0, 4, 8]) {
      const [x, z] = bank.station(k, 1.8);
      const r = boat.plan(x, z, true);
      assert.ok(!r.reason, r.reason);
    }
  },
);
