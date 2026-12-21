import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ground, boundary, segment } from "../packages/geo/index.ts";
import { westLayout } from "../packages/geo/west.ts";
import { treeForm, treeKind } from "../apps/desktop/src/tree-form.ts";
import { eastWalk, redWalk } from "../packages/geo/stream-planting.ts";
import { grove } from "../packages/geo/grove.ts";
import { route } from "../apps/desktop/src/routes.ts";
import { paths } from "../packages/geo/paths.ts";
import { createBoat, trackHz, trackSeconds } from "../packages/geo/motion.ts";
import {
  place,
  local,
  poolId,
  galleryTop,
  shoreline,
  terraceTop,
  copingTop,
  slopes,
  profile,
  mottoBase,
} from "../packages/geo/library.ts";
import { wakeField, resolution, spacing } from "../packages/geo/wake.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
const g = ground(
  map,
  new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  ),
  westLayout(map, true, true),
);
const roads = paths(g),
  plan = roads.library;
const shape = {
  radius: 0.24,
  length: 1.1,
  width: 0.48,
  clearance: 0.25,
  probes: [-0.31, 0, 0.31],
};
test("Library channel connects to the west water, while the crescent is a separate launch basin", () => {
  const pool = map.water.find((w) => w.id === poolId);
  assert.equal(map.library.ways.length, 14);
  for (const [x, z] of map.library.channel.slice(1, -1)) {
    assert.ok(boundary(x, z, g.lake).d < -0.5);
    assert.ok(g.shoreAt(x, z).d < -0.5);
    if (!roads.deck(x, z)) assert.equal(roads.walk(x, z), null);
  }
  const p = place(0, 24);
  assert.ok(boundary(...p, pool.points).d < -5);
  assert.ok(boundary(...p, g.lake).d > 40);
  assert.ok(g.shoreAt(...p).d < -5);
  assert.equal(roads.walk(...p), null);
  const boat = createBoat(g, roads, shape);
  assert.equal(boat.launch(...place(0, 36), true), "");
  assert.ok(boundary(boat.b.x, boat.b.z, pool.points).d < -1);
  assert.ok(boat.edge(boat.b.x, boat.b.z).margin > 0);
  assert.match(boat.plan(185.84, 448.79, true).reason, /桥面/);
});
test("All 14 bridge centre lines and their approaches can be walked without stepping into the water", () => {
  assert.deepEqual(
    ["glass", "slab", "ford"].map(
      (t) => plan.spans.filter((s) => s.type === t).length,
    ),
    [1, 6, 7],
  );
  for (const { type, id, points, h } of plan.spans) {
    for (let k = 1; k < points.length; k++) {
      const a = points[k - 1],
        b = points[k];
      assert.equal(roads.step(...a, h, ...b), h, id + " segment " + k);
      if (type !== "glass") {
        const x = (a[0] + b[0]) / 2,
          z = (a[1] + b[1]) / 2;
        assert.ok(createBoat(g, roads, shape).edge(x, z).margin < 0, id);
      }
    }
    for (const j of [0, points.length - 1]) {
      const a = points[j],
        b = points[j ? j - 1 : 1],
        k = 1.5 / Math.hypot(a[0] - b[0], a[1] - b[1]);
      const x = a[0] + (a[0] - b[0]) * k,
        z = a[1] + (a[1] - b[1]) * k;
      assert.ok(g.distance(x, z) > 0.24, id + " landing " + j);
      const y = roads.step(...a, h, x, z);
      assert.notEqual(y, null, id + " apron " + j);
      assert.equal(roads.step(x, z, y, ...a), h, id + " reverse " + j);
    }
  }
});
test("North bridge kerbs, tessellated approaches and rockwork match their physical surfaces", () => {
  assert.equal(plan.northBridges.filter((b) => b.wide).length, 4);
  assert.equal(plan.northBridges.filter((b) => !b.wide).length, 3);
  const boat = createBoat(g, roads, shape);
  for (const b of plan.northBridges) {
    for (const sign of [-1, 1]) {
      const p = b.at(0, sign * (b.side - 0.08));
      assert.equal(roads.walk(...p), b.h + b.rim, b.id);
      assert.equal(roads.deck(...p), b.h + b.rim, b.id);
    }
    for (const triangle of b.aprons.flat()) {
      const [s, l, y] = triangle[0].map(
        (_, i) => triangle.reduce((sum, p) => sum + p[i], 0) / 3,
      );
      const p = b.at(s, l);
      assert.ok(Math.abs(b.floor(...p) - y) < 1e-5, b.id);
      assert.ok(Math.abs(roads.walk(...p) - y) < 1e-5, b.id + " approach " + p);
    }
    if (b.sill) {
      for (const sign of [-1, 0, 1])
        assert.ok(boat.edge(...b.at(sign * b.sill.pitch, b.sill.l)).margin < 0);
    }
  }
  for (const { x, z } of [...plan.gardens.pots, ...plan.gardens.rocks]) {
    assert.ok(plan.blocked(x, z));
    assert.equal(roads.walk(x, z), null);
  }
});
test("North plantings preserve tree ids across local regeneration and avoid bridge landings", () => {
  const trees = grove(g, roads);
  assert.equal(new Set(trees.map((t) => t.id)).size, trees.length);
  const planted = trees.filter((t) => t.id.startsWith("north:"));
  assert.ok(planted.length > 30);
  for (const {
    position: [x, z],
  } of planted) {
    assert.ok(!plan.northBridges.some((b) => b.floor(x, z) !== undefined));
    assert.ok(g.distance(x, z) > 2);
  }
  for (const [x, z] of [
    [376, 351],
    [510, 387],
    [566, 476],
    [411, 331],
    [330, 328],
  ]) {
    assert.deepEqual(
      grove(g, roads, [x, z]),
      trees.filter(
        (t) => Math.hypot(t.position[0] - x, t.position[1] - z) < 50,
      ),
    );
  }
});
test("Bridge willows and divided-road rows avoid paths, water and stone gardens", () => {
  const trees = grove(g, roads);
  const extra = trees.filter((t) =>
    /^north:(?:street:|winter:rockery|\w+:(?:bend|bridge|inner):)/.test(t.id),
  );
  for (const side of ["west", "east"])
    assert.ok(extra.some((t) => t.id === "north:willow:bridge:" + side));
  assert.ok(extra.some((t) => t.id === "north:winter:rockery"));
  assert.ok(extra.filter((t) => t.id.startsWith("north:street:")).length >= 30);
  assert.ok(
    extra.filter((t) => t.id.startsWith("north:willow:bend:")).length >= 3,
  );
  const walks = [redWalk(map.library.channel), eastWalk];
  for (const {
    id,
    position: [x, z],
  } of extra) {
    assert.ok(!plan.gardens.blocked(x, z) && g.distance(x, z) >= 2.25, id);
    if (id.startsWith("north:street:")) assert.ok(z > 300 && z < 370, id);
    for (const line of walks)
      assert.ok(
        !line.some((p, i) => i && segment(x, z, line[i - 1], p).d < 1.71),
        id,
      );
    assert.ok(
      !roads.strips.some(
        (q) =>
          Math.abs(x - q.a[0]) < 15 &&
          Math.abs(z - q.a[1]) < 15 &&
          segment(x, z, q.a, q.b).d < q.width / 2 + 1.4,
      ),
      id,
    );
    assert.ok(
      !trees.some(
        (t) =>
          t.id !== id &&
          Math.hypot(x - t.position[0], z - t.position[1]) < 3.07,
      ),
      id,
    );
  }
});

test("Canopies, bare twigs and willow sprays follow their own branch tips through an edit", () => {
  const base = grove(g, roads).filter((t) => t.id.startsWith("north:"));
  for (const t of base) {
    const kind = treeKind(t),
      a = treeForm(t, kind);
    assert.deepEqual(
      a,
      treeForm({ ...t, position: [-23, 175], tone: (t.tone + 1) % 5 }, kind),
    );
    const tips = new Set(a.limbs.map((b) => b.b));
    assert.equal(a.limbs.length, a.willow ? 114 : a.winter ? 95 : 55);
    assert.equal(a.sprays.length, a.willow ? 96 : 0);
    assert.equal(a.shoots.length + a.hearts.length, a.willow ? 30 : 25);
    for (const limb of a.limbs) {
      assert.ok(limb.diameter > 0 && limb.a.distanceTo(limb.b) > 0);
      assert.ok(limb.b.y > 0 && limb.b.y <= t.scale);
    }
    for (const s of [...a.sprays, ...a.shoots, ...a.hearts, ...a.understorey])
      assert.ok(tips.has(s.tip), t.id);
    if (a.low) assert.ok(a.rise < 1 && a.understorey.length === 20);
  }
});

test("Northern benchmark route clears the decks throughout the loop", () => {
  for (let i = 0; i <= 360; i++) {
    const {
      pos: { x, y, z },
    } = route(6, i / 360);
    assert.ok(y > Math.max(g.height(x, z), roads.deck(x, z)) + 1.5);
  }
});
test("The full width of the letter plinth is solid with walkable space on both sides", () => {
  const { width, depth, v } = mottoBase;
  for (const side of [-1, 1]) {
    for (const u of [-width / 2, 0, width / 2]) {
      assert.equal(roads.walk(...place(u, v + (side * depth) / 2)), null);
      assert.ok(roads.walk(...place(u, v + side * (depth / 2 + 0.4))) !== null);
    }
  }
});
test("Plaza stairs, rails and rock ridge have matching physical limits", () => {
  for (const [u, v] of [
    [0, 0],
    [120, 6],
    [-135, -85],
  ]) {
    const [a, b] = local(...place(u, v));
    assert.ok(Math.hypot(a - u, b - v) < 1e-6);
  }
  assert.equal(roads.step(...place(0, 8), 1.26, ...place(0, -96)), galleryTop);
  assert.equal(roads.walk(...place(0, 10.36)), null);
  assert.equal(roads.walk(...place(42, -2.56)), null);
  for (const { a, b } of plan.rail)
    assert.equal(roads.walk((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), null);
  const contact = createBoat(g, roads, shape).edge(...plan.ridge[45]);
  assert.equal(contact.obstacle, "岸石");
  assert.ok(contact.margin < 0);
  assert.ok(plan.piers.length > 0);
});
test("Signed twin propellers leave independent short jets while turning in place", () => {
  const grid = wakeField(1.1, 0.48);
  function foam(port, starboard, age = 0) {
    grid.update([[0, 0, 0, 0, 0.5, 6, port, starboard]], age);
    let sides = [0, 0];
    for (let i = 0; i < resolution * resolution; i++) {
      const x = grid.origin.x + ((i % resolution) + 0.5) * spacing;
      sides[+(x > 0)] += grid.data[i * 4 + 1];
    }
    return sides;
  }
  const left = foam(36, 0),
    right = foam(0, 36);
  assert.ok(left[0] > 0 && left[0] > left[1] * 5);
  assert.ok(right[1] > 0 && right[1] > right[0] * 5);
  assert.ok(foam(36, -19).every((x) => x > 0));
  assert.deepEqual(foam(36, 36, 0.5), [0, 0]);
  assert.equal(grid.update([[0, 0, 0, 0, 0, 6, 0, 0]], 0), false);
});
test("A coasting hull leaves moving arcs in the original water, without motor foam", () => {
  const field = wakeField(1.1, 0.48);
  const record = [];
  const writer = {
    ring: (...p) => record.push(p),
    wash: (_x, _z, _r, foam) => assert.equal(foam, 0),
  };
  const tick = [0, 0, Math.PI / 2, 1.7, 0, 6, 0, 0];
  field.update([tick], 0.35, { east: 0, north: 0 }, undefined, writer);
  assert.equal(record.length, 2);
  assert.notEqual(record[0][2], record[1][2]);
  const centre = field.origin.x + spacing * (record[0][0] + 0.5);
  field.update(
    [[0.1, 0.1, 0, 0, 0, 7, 0, 0], tick],
    0.35,
    { east: 0.6, north: 0 },
    undefined,
    writer,
  );
  assert.ok(record[2][2] > record[0][2]);
  assert.ok(
    Math.abs(
      field.origin.x +
        spacing * (record[2][0] + 0.5) -
        centre -
        0.6 * (0.35 + 1 / trackHz),
    ) < 1e-6,
  );
  field.update([tick], 0.35, { east: 0.52, north: 0.16 }, undefined, writer);
  assert.deepEqual(record[4].slice(2), record[0].slice(2));
  assert.deepEqual(record[5].slice(2), record[1].slice(2));
  const boat = createBoat(g, roads, shape, "hydro");
  boat.launch(-55, 183);
  boat.advance(trackSeconds, 1, 0.65, true);
  assert.ok(boat.track.some((p) => p[7] > p[6]));
});

test("A hard differential turn retains a longer jet than a straight pass at the same hull speed", () => {
  const grid = wakeField(1.1, 0.48);
  const at = (left, right) => {
    let white = 0;
    const writer = {
      ring: () => {},
      wash: (_x, _z, _r, foam) => {
        white += foam;
      },
    };
    grid.update(
      [[0, 0, 0, 2.4, 1, 6, left, right]],
      0.34,
      undefined,
      undefined,
      writer,
    );
    return white;
  };
  assert.equal(at(36, 36), 0);
  assert.ok(at(36, 0) > 0);
  assert.ok(at(0, 36) > 0);
});

test("Both crescent arcs and all offset courses stay concentric and never double back", () => {
  assert.equal(map.library.revision, "library-m20.2");
  for (const [section, arc, sign] of [
    [plan.stone, map.library.inner, -1],
    [plan.walk, map.library.outer, 1],
  ]) {
    assert.ok(arc.maxOffset < 0.4);
    assert.deepEqual(section.row(0), section.line);
    const rows =
      sign < 0
        ? Array.from(
            { length: shoreline.count + 1 },
            (_, i) => i * shoreline.run,
          )
        : [
            0,
            shoreline.cap,
            shoreline.stripe,
            shoreline.drain,
            shoreline.width,
          ];
    for (const offset of rows) {
      const row = section.row(offset);
      for (let j = 1; j < row.length; j++) {
        const p = row[j],
          a = row[j - 1];
        assert.ok((local(...p)[0] - local(...a)[0]) * sign < 0);
        if (j > row.length - (sign < 0 ? 3 : 2)) continue;
        const d = Math.hypot(p[0] - arc.center[0], p[1] - arc.center[1]);
        assert.ok(Math.abs(d - arc.radius - sign * offset) < 0.002);
        if (j > 1) assert.ok(Math.hypot(p[0] - a[0], p[1] - a[1]) < 0.8);
      }
    }
  }
});
test("Walking follows the seven stone courses, cap and path with no landing bumps", () => {
  const point = (section, d, i) => section.row(d)[i];
  const mid = Math.floor(plan.north.length / 2);
  for (const i of [mid - 26, mid, mid + 26]) {
    let last = point(plan.stone, 0.33, i);
    assert.equal(roads.walk(...point(plan.stone, -0.1, i)), null);
    for (let j = 1; j <= shoreline.count; j++) {
      const p = point(plan.stone, shoreline.run * j - 0.082, i);
      const height = (terraceTop * j) / shoreline.count;
      assert.equal(roads.walk(...p), height);
      assert.equal(roads.step(...last, roads.walk(...last), ...p), height);
      assert.equal(roads.step(...p, height, ...last), roads.walk(...last));
      last = p;
    }
  }
  for (const i of [
    2,
    Math.floor(plan.south.length / 2),
    plan.south.length - 3,
  ]) {
    assert.equal(
      roads.walk(...point(plan.walk, 0.32, i)),
      copingTop + shoreline.rise,
    );
    for (const d of [
      shoreline.cap + 0.05,
      shoreline.stripe,
      shoreline.drain,
      shoreline.width - 0.02,
    ]) {
      assert.equal(roads.walk(...point(plan.walk, d, i)), copingTop);
    }
  }
  for (const { u, half } of plan.mouths) {
    const a = place(u - half - 0.3, 8.05),
      b = place(u + half + 0.3, 8.05);
    assert.equal(roads.step(...a, copingTop, ...b), copingTop);
    assert.equal(roads.deck(...place(u, 8.05)), 0);
  }
});
test("Grass profiles reach the adjoining plaza on both sides of the entrance", () => {
  for (const side of [-1, 1])
    for (const [a, b] of [...slopes, [48.3, 53.7], [83.3, 88.7]]) {
      const at = (v) => place((side * (a + b)) / 2, -v);
      for (const [d, y] of profile.slice(b - a > 6 ? 0 : 1))
        assert.ok(Math.abs(roads.walk(...at(d)) - y) < 1e-5);
      const top = roads.step(...at(36), terraceTop, ...at(70));
      assert.equal(top, 4.36);
      assert.equal(roads.step(...at(70), top, ...at(36)), terraceTop);
    }
});

test("Exact deployment across all three waters resets motion and rejects dry or clipped points atomically", () => {
  const sim = createBoat(g, roads, shape, "hydro");
  for (const [x, z] of [
    [-40, 10],
    [360, 620],
    [-100, -450],
  ]) {
    assert.equal(sim.launchAt(x, z), "");
    assert.deepEqual(
      [sim.b.x, sim.b.z, sim.track.length, sim.groundSpeed],
      [x, z, 0, 0],
    );
    assert.ok(sim.edge(x, z).margin >= shape.clearance);
    sim.advance(1, 1, 0, true);
    assert.ok(sim.track.length > 0);
  }
  const before = sim.state;
  for (const p of [[-550, 850], [-100, -510], roads.piers[0]]) {
    assert.ok(sim.launchAt(...p));
    assert.deepEqual(sim.state, before);
  }
});
test("Hydro stops at the northern terrain cut and can reverse away", () => {
  const sim = createBoat(g, roads, shape, "hydro");
  assert.equal(sim.launchAt(-100, -495), "");
  sim.b.yaw = 0;
  for (let i = 0; i < 480; i++) {
    sim.advance(1 / 60, 1, 0, true);
    assert.ok(sim.edge(sim.b.x, sim.b.z).margin >= 0);
  }
  assert.equal(sim.contact, "地图边界");
  assert.ok(sim.groundSpeed < 0.01);
  const z = sim.b.z;
  sim.advance(4, -1, 0, true);
  assert.ok(sim.b.z > z + 1);
});

test("Oblique hydro contact sheds normal speed and preserves sliding motion", () => {
  const sim = createBoat(g, roads, shape, "hydro");
  assert.equal(sim.launchAt(-100, -495), "");
  sim.b.yaw = -Math.PI / 4;
  let touched = false;
  for (let i = 0; i < 600; i++) {
    const before = sim.groundSpeed;
    sim.advance(1 / 60, 1, 0, true);
    assert.ok(sim.edge(sim.b.x, sim.b.z).margin >= 0);
    if (sim.contact && !touched) {
      assert.ok(sim.groundSpeed > 0 && sim.groundSpeed < before);
      const x = sim.b.x;
      sim.advance(0.5, 1, 0, true);
      assert.ok(sim.b.x > x + 0.05);
      touched = true;
    }
  }
  assert.ok(touched);
});
test("Full throttle stays within each mapped basin", () => {
  for (const [x, z] of [
    [-40, 10],
    [360, 620],
    [-100, -450],
  ]) {
    const sim = createBoat(g, roads, shape, "hydro");
    assert.equal(sim.launchAt(x, z), "");
    let hit = "";
    for (let i = 0; i < 7200 && !hit; i++) {
      sim.advance(1 / 60, 1, 0, true);
      assert.ok(sim.edge(sim.b.x, sim.b.z).margin >= 0);
      hit = sim.contact;
    }
    assert.ok(hit);
  }
});

test("Reset keeps pose, retrieval removes the hull and trail", () => {
  const sim = createBoat(g, roads, shape, "hydro");
  assert.equal(sim.launchAt(-40, 10), "");
  sim.advance(2, 1, 0.5, true);
  const { x, z, yaw } = sim.b;
  sim.reset();
  assert.deepEqual(sim.b, { x, z, yaw, exists: true, speed: 0, turn: 0 });
  assert.equal(sim.groundSpeed, 0);
  assert.equal(sim.track.length, 0);
  sim.advance(1, 1, 0, true);
  sim.retrieve();
  sim.advance(1, 1, 0, true);
  assert.equal(sim.b.exists, false);
  assert.equal(sim.track.length, 0);
  assert.equal(sim.state.port, 0);
});
