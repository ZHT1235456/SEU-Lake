import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ground } from "../packages/geo/index.ts";
import { westLayout } from "../packages/geo/west.ts";
import { createBoat, trackHz, trackSeconds } from "../packages/geo/motion.ts";
import { wakeField, resolution, spacing } from "../packages/geo/wake.ts";
import { paths } from "../packages/geo/paths.ts";
import { refineBank } from "../packages/geo/west.ts";
import { grove } from "../packages/geo/grove.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
const site = westLayout(map, true, true),
  { terrace, bank, field } = site;
const g = ground(
  map,
  new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  ),
  site,
);
const roads = paths(g);

test("The upper promenade joins the glass, the north stair and the guarded return", () => {
  const { top, edge, front, start, end, width, stepRun } = terrace;
  const [shop, left, right, ceiling] = field.storefront;
  const [signZ, signY] = field.arches;
  assert.equal(front, shop);
  assert.ok(
    signZ - 0.91 > left &&
      signZ + 0.91 < right &&
      signY + 0.84 < ceiling &&
      signY - 0.8 > top,
  );
  const x = edge + width / 2;
  let prev = roads.walk(x, start - stepRun - 0.06);
  for (let z = start - stepRun; z < end - 0.29; z += 0.071) {
    const y = roads.walk(x, z);
    assert.ok(
      y !== null && prev !== null && Math.abs(prev - y) < 0.21,
      `${z} at ${prev}->${y}`,
    );
    prev = y;
  }
  assert.equal(prev, top);
  assert.equal(roads.walk(shop - 0.8, signZ), top);
  assert.equal(roads.walk(shop, signZ), null);
  for (let q = x; q < field.returnEnd - 0.86; q += 0.17) {
    assert.equal(roads.walk(q, end - 0.9), top);
    assert.equal(roads.walk(q, end - 0.12), null);
  }
  // The terminal wall is 0.5 m forward of the rear, plus a 0.35 m body clearance.
  assert.equal(roads.walk(field.returnEnd - 0.84, end - 0.9), null);
  assert.equal(roads.walk(edge + 0.13, signZ), null);
  assert.equal(roads.walk(edge + width - 0.15, start - stepRun / 2), null);
});
test("Four shallow risers meet the lower paving without a step to the upper level", () => {
  const z = field.arches[0];
  assert.equal(terrace.lowerSteps.length, 4);
  let last = roads.walk(terrace.edge - 4.54, z);
  for (const step of terrace.lowerSteps) {
    const y = roads.walk(step.x + 0.5 * step.width, z);
    assert.equal(y, step.y);
    assert.ok(y > last && y - last < 0.21);
    assert.ok(g.height(step.x + 0.5 * step.width, z) < y);
    last = y;
  }
  assert.equal(last, field.lower);
  assert.equal(roads.walk(terrace.edge - 0.52, z), last);
  assert.equal(roads.walk(site.shelter.x, site.shelter.z), null);
});
test("Bank amendments retain the editable trees and the grass verge", () => {
  const trees = grove(g, roads, site.marks.west);
  assert.equal(bank.trees.length, 5);
  for (const [i, p] of bank.trees.entries()) {
    const tree = trees.find((t) => t.id === "west:shore:" + i);
    assert.deepEqual(tree.position, p);
    assert.ok(g.distance(...p) > 0.45 && g.height(...p) > 0.09);
    assert.equal(roads.walk(...p), g.height(...p));
  }
  for (const [x, z] of [
    [-92.65, 193.94],
    [-93.02, 148.16],
    [-91.04, 145.84],
  ]) {
    const strips = roads.strips.filter((s) => s.id === "630686733");
    for (const { a, b, width } of strips) {
      const u = b[0] - a[0],
        v = b[1] - a[1];
      const k = Math.max(
        0,
        Math.min(1, ((x - a[0]) * u + (z - a[1]) * v) / (u * u + v * v)),
      );
      assert.ok(
        Math.hypot(a[0] + u * k - x, a[1] + v * k - z) > width / 2 + 0.25,
      );
    }
  }
  assert.ok(Math.abs(g.height(-92.65, 193.94) - 2.35) < 0.14);
});
test("Midpoint subdivisions agree across the two west slope resolutions", () => {
  const raw = Int32Array.from([
    -64800, 159000, -60800, 159000, -60800, 165000, -60800, 165000, -64800,
    165000, -64800, 159000,
  ]);
  const r = refineBank(raw, site),
    edges = new Map();
  let area = 0;
  for (let i = 0; i < r.length; i += 6) {
    const [a, b, c, d, e, f] = r.slice(i, i + 6);
    area += Math.abs((c - a) * (f - b) - (e - a) * (d - b)) / 2;
    for (let k = 0; k < 3; k++) {
      const j = i + 2 * k,
        l = i + ((2 * k + 2) % 6);
      if (
        (r[j] === r[l] && [-64800, -60800].includes(r[j])) ||
        (r[j + 1] === r[l + 1] && [159000, 165000].includes(r[j + 1]))
      )
        continue;
      const id = [
        [r[j], r[j + 1]],
        [r[l], r[l + 1]],
      ]
        .sort()
        .join("/");
      edges.set(id, (edges.get(id) ?? 0) + 1);
    }
  }
  assert.equal(area, 24000000);
  assert.ok(
    edges.size > 50 && Array.from(edges.values()).every((n) => n === 2),
  );
});

test("Wake crests travel outwards in world space while the foam dissipates at the stern", () => {
  const field = wakeField(1.1, 0.48);
  const pixel = (x, z, channel = 0) => {
    const u = Math.floor((x - field.origin.x) / spacing);
    const v = Math.floor((z - field.origin.z) / spacing);
    return field.data[4 * (resolution * v + u) + channel];
  };
  const src = [-42, 181, -Math.PI / 2, 4];
  // Stopped samples retain the wavefront from the last point of motion.
  const tail = [src];
  function radius() {
    for (let i = 120; i >= 0; i--) {
      const r = i * spacing;
      // Probe abeam of the new wave packet, just aft of midships.
      if (pixel(src[0] - 0.18 * 1.1, src[1] + r) > 1) return r;
    }
    return 0;
  }
  assert.ok(field.update(tail, 0));
  const start = radius();
  assert.ok(pixel(src[0] - 0.54, src[1], 1) > 0);
  assert.equal(pixel(src[0] + 0.54, src[1], 1), 0);
  for (let i = 0; i < trackHz; i++) tail.unshift([-41 + i * 0.03, 181.2, 0, 0]);
  field.update(tail, 0.03);
  assert.ok(radius() - start > 1.25);
  assert.equal(pixel(src[0] - 0.54, src[1], 1), 0);
  assert.ok(pixel(src[0] - 0.54, src[1], 2) > 0);
  field.update([[-42, 181, -Math.PI / 2, -2]], 0);
  assert.ok(pixel(src[0] + 0.54, src[1], 1) > 0);
});
test("Wake sampling survives a turn and coasting, clears on relaunch, and ignores display rate", () => {
  const run = (fps) => {
    const sim = createBoat(g, roads);
    Object.assign(sim.b, { x: -55, z: 183, yaw: -Math.PI / 2, exists: true });
    for (let i = 0; i < fps * 4; i++)
      sim.advance(1 / fps, 1, i >= fps * 3 ? 0.7 : 0, true);
    return sim;
  };
  const sim = run(30),
    other = run(60);
  assert.deepEqual(sim.track, other.track);
  assert.equal(sim.track.length, trackHz * trackSeconds);
  assert.ok(Math.abs(sim.trackAge - other.trackAge) < 1e-8);
  assert.ok(Math.abs(sim.track[0][2] - sim.track.at(-1)[2]) > 0.7);
  const wake = wakeField(1.1, 0.48);
  sim.advance(1, 0, 0, false);
  assert.ok(wake.update(sim.track, sim.trackAge));
  sim.advance(7, 0, 0, false);
  assert.ok(!wake.update(sim.track, sim.trackAge));
  other.launch(-55, 183);
  assert.equal(other.track.length, 0);
  assert.equal(other.trackAge, 0);
  assert.ok(!wake.update(other.track, 0));
});
