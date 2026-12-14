import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { ground, boundary } from "../../packages/geo/index.ts";
import { westLayout } from "../../packages/geo/west.ts";
import { paths } from "../../packages/geo/paths.ts";
import { createBoat } from "../../packages/geo/motion.ts";
import { grove } from "../../packages/geo/grove.ts";
import { apply, state, merge } from "../../packages/geo/patch.ts";
import { hash } from "../m9/bundle.mjs";
import map from "../../scenes/seu-lake/map.json" with { type: "json" };
import motion from "../../docs/evidence/m12-motion.json" with { type: "json" };
const bytes = readFileSync("scenes/seu-lake/terrain.bin");
const site = westLayout(map, true);
const g = ground(map, new Int32Array(Uint8Array.from(bytes).buffer), site),
  roads = paths(g);
const tiles = map.tiles.map(([x, z, start, len, sha]) => {
  const b = bytes.subarray(start * 4, (start + len) * 4);
  assert.equal(hash(b), sha);
  return [x, z, len / 6];
});
assert.equal(tiles.length, 168);
const X = g.lake.map((p) => p[0]),
  Z = g.lake.map((p) => p[1]);
const padding = [
  600 + Math.min(...X),
  600 - Math.max(...X),
  500 + Math.min(...Z),
  900 - Math.max(...Z),
];
assert.ok(padding.every((v) => v >= 200));
const seams = new Map(),
  heights = new Map();
let diff = 0;
for (let i = 0; i < g.xyz.length; i += 9) {
  const tri = [0, 3, 6].map((j) =>
    Array.from(g.xyz.subarray(i + j, i + j + 3)),
  );
  for (let n = 0; n < 3; n++) {
    const [x, y, z] = tri[n],
      [u, , v] = tri[(n + 1) % 3];
    const id = x + "," + z;
    if (heights.has(id)) diff = Math.max(diff, Math.abs(heights.get(id) - y));
    heights.set(id, y);
    if (
      (x === u && x % 100 === 0 && Math.abs(x) < 600) ||
      (z === v && z % 100 === 0 && z > -500 && z < 900)
    ) {
      const edge = [id, u + "," + v].sort().join("|");
      seams.set(edge, (seams.get(edge) ?? 0) + 1);
    }
  }
}
assert.equal(diff, 0);
assert.ok([...seams.values()].every((n) => n === 2));
const bridges = [];
const conflicts = new Map();
let walkable = 0,
  nonBridge = 0;
for (const road of map.roads) {
  let prior = null,
    maxRise = 0,
    blocked = 0,
    count = 0;
  for (const { a, b } of roads.strips.filter((s) => s.id === road.id)) {
    const steps = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.32);
    for (let j = 0; j <= steps; j++) {
      const x = a[0] + ((b[0] - a[0]) * j) / steps,
        z = a[1] + ((b[1] - a[1]) * j) / steps;
      if (
        road.bridge === false &&
        (Math.abs(x) > 575 || z < -475 || z > 875 || g.distance(x, z) > 200)
      )
        continue;
      const y = roads.walk(x, z);
      count++;
      if (y === null) {
        blocked++;
        if (!road.bridge) {
          const wall = g.building(x, z);
          const reason = wall
            ? "wall:" + wall.id
            : g.distance(x, z) < site.bank.walkMargin
              ? "water:" +
                map.water.find(
                  (w) => boundary(x, z, w.points).d < site.bank.walkMargin,
                ).id
              : "fence";
          // Check for an inland path within the mapped strip. Never move a wall,
          // road or bank to turn a map feature into a usable walking centreline.
          const half = road.width / 2,
            dx = b[0] - a[0],
            dz = b[1] - a[1];
          const factor = 1 / Math.hypot(dx, dz);
          const offsets = [-1, 1].flatMap((s) =>
            [0.6, 1.2, 1.8, 2.4].filter((v) => v <= half).map((v) => s * v),
          );
          const alternate = offsets.find(
            (d) =>
              roads.walk(x + dz * factor * d, z - dx * factor * d) !== null,
          );
          const key = road.id + "/" + reason;
          const item = conflicts.get(key) ?? {
            road: road.id,
            reason,
            samples: 0,
            first: [x, z],
            last: null,
            onWaterEdge: 0,
            insideStrip: 0,
          };
          item.samples++;
          item.last = [x, z];
          if (Math.abs(g.distance(x, z)) < 1e-6) item.onWaterEdge++;
          if (alternate !== undefined) item.insideStrip++;
          conflicts.set(key, item);
        }
      } else {
        if (prior !== null) maxRise = Math.max(maxRise, Math.abs(y - prior));
        if (!road.bridge) walkable++;
      }
      prior = y;
    }
  }
  if (road.bridge) {
    assert.ok(
      count > 0 && blocked === 0 && maxRise <= 0.46,
      [road.id, blocked, maxRise].join(),
    );
    bridges.push({ id: road.id, count, maxRise });
  } else nonBridge += count;
}
let walls = 0;
for (const building of map.buildings) {
  for (let j = 0; j < building.points.length; j++) {
    const a = building.points[j],
      b = building.points[(j + 1) % building.points.length];
    const x = (a[0] + b[0]) / 2,
      z = (a[1] + b[1]) / 2;
    assert.equal(roads.walk(x, z), null);
    walls++;
  }
}
const boat = createBoat(g, roads, motion.shape);
const waterPaths = [],
  footPaths = [];
for (const axis of [0, 1]) {
  for (let line = -400; line <= 700; line += 100) {
    for (let i = -440; i < 750; i += 11) {
      const at = (v) => (axis === 0 ? [line + v, i] : [i, line + v]);
      const [x, z] = at(0),
        d = boundary(x, z, g.lake).d;
      if (d < -9 && !roads.deck(x, z)) {
        const start = at(-3.5);
        Object.assign(boat.b, {
          exists: true,
          x: start[0],
          z: start[1],
          speed: 0,
          yaw: axis === 0 ? -Math.PI / 2 : Math.PI,
          turn: 0,
        });
        if (boat.edge(...start).margin < 0) continue;
        boat.advance(2, 1, 0, true);
        const end = [boat.b.x, boat.b.z];
        if (end[axis] > line && boat.edge(...end).margin >= 0)
          waterPaths.push({ start, end });
      } else if (d > 6 && d < 190) {
        let prev = null,
          ok = true;
        for (let j = -20; j <= 20; j++) {
          const v = roads.walk(...at(j * 0.15));
          if (v === null || (prev !== null && Math.abs(v - prev) > 0.46)) {
            ok = false;
            break;
          }
          prev = v;
        }
        if (ok) footPaths.push({ start: at(-3), end: at(3) });
      }
    }
  }
}
assert.ok(waterPaths.length > 40 && footPaths.length > 50);
const base = grove(g, roads),
  tree = base.find((t) => t.id === "west:north"),
  local = {
    scene: map.version,
    changes: [
      { id: tree.id, base: state(tree), after: { ...state(tree), scale: 12 } },
    ],
  };
const rocks = JSON.stringify(site.bank.rocks);
const near = (t) =>
  Math.hypot(
    t.position[0] - tree.position[0],
    t.position[1] - tree.position[1],
  ) < 50;
const partial = base
  .filter((t) => !near(t))
  .concat(grove(g, roads, tree.position).filter(near));
const sort = (a) => a.toSorted((a, b) => a.id.localeCompare(b.id));
assert.deepEqual(sort(apply(base, local)), sort(apply(partial, local)));
assert.equal(rocks, JSON.stringify(westLayout(map, true).bank.rocks));
const incoming = structuredClone(local);
incoming.changes[0].after = { ...state(tree), tone: 4 };
const combined = merge(partial, local, incoming, () =>
  assert.fail("disjoint edits must combine"),
);
assert.equal(combined.changes[0].after.scale, 12);
assert.equal(combined.changes[0].after.tone, 4);
const pending = merge(
  [],
  { scene: map.version, changes: [] },
  local,
  () => true,
);
assert.deepEqual(pending.changes, local.changes);
const result = {
  revision: "west-m13.1",
  base: map.version,
  source: map.sourceSHA256,
  padding,
  tiles,
  seams: seams.size,
  deltaY: diff,
  bridges,
  wallEdges: walls,
  roads: {
    count: map.roads.length,
    nonBridge,
    walkable,
    conflicts: [...conflicts.values()],
  },
  paths: {
    water: waterPaths.length,
    foot: footPaths.length,
    examples: [waterPaths[0], footPaths[0]],
  },
  treeCount: base.length,
  rocks: hash(rocks),
  preserved: [tree.id, pending.changes[0].id],
};
writeFileSync(
  "docs/evidence/m13-coverage.json",
  JSON.stringify(result, null, 2) + "\n",
);
console.log({
  tiles: tiles.length,
  seams: seams.size,
  deltaY: diff,
  bridges: bridges.length,
  wallEdges: walls,
  nonBridge,
  walkable,
  conflicts: conflicts.size,
  paths: result.paths,
});
