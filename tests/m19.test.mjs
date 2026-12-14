import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formation,
  course,
  progress,
  patterns,
} from "../packages/vessel/formation.ts";
import { wakeField } from "../packages/geo/wake.ts";
import { trackHz } from "../packages/geo/motion.ts";
import { boundary } from "../packages/geo/index.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };

test("Straight passage from A to B, including the trailing boat and final braking in each pattern", () => {
  const lake = map.water.find((w) => w.id === map.lakeId).points;
  for (const pattern of patterns) {
    const sim = formation();
    sim.change(pattern);
    sim.reset();
    const centre = () =>
      sim
        .read()
        .boats.reduce(([x, z], b) => [x + b.x / 5, z + b.z / 5], [0, 0]);
    const at = (p) => Math.hypot(centre()[0] - p.x, centre()[1] - p.z);
    assert.ok(at(course.a) < 1e-6);
    let last = 0;
    while (!sim.done) {
      sim.advance(0.5);
      const row = sim.read(),
        ratio = progress(row);
      assert.ok(ratio >= last - 0.0001);
      last = ratio;
      const [x, z] = centre();
      assert.ok(
        Math.abs(
          (x - course.a.x) * (course.b.z - course.a.z) -
            (z - course.a.z) * (course.b.x - course.a.x),
        ) /
          course.length <
          1e-5,
      );
      assert.ok(
        row.boats.every(
          (b) => boundary(b.x, b.z, lake).d < -15 && b.error < 0.35,
        ),
      );
    }
    assert.ok(at(course.b) < 0.01);
    assert.ok(
      sim
        .read()
        .boats.every((b) => b.speed < 0.005 && b.heading > 5 && b.heading < 7),
    );
    const end = sim.read();
    sim.change(pattern === "楔形" ? "纵队" : "楔形");
    sim.advance(300);
    assert.deepEqual(sim.read(), end);
    assert.equal(sim.frames[0].t, 0);
    sim.reset();
    assert.equal(sim.done, false);
  }
});
test("Wake packets keep their emission times and the trailing foam responds to thrust", () => {
  const grid = wakeField(1.1, 0.48);
  const energy = (channel) =>
    grid.data.reduce((sum, b, i) => (i % 4 === channel ? sum + b : sum), 0);
  const ring = [1, 2, 0, 1.5, 0, 6];
  grid.update([ring], 1 / trackHz);
  const before = energy(0);
  assert.ok(before > 0);
  assert.equal(energy(1), 0);
  grid.update([[1, 1.9, 0, 1.5, 0, 7], ring], 0);
  assert.equal(energy(0), before);
  grid.update([[1, 1.9, 0, 1.5, 1, 7], ring], 0);
  assert.equal(energy(0), before);
  assert.ok(energy(1) > 0);
  grid.update([[1, 1.9, 0, 1.5, 0, 7]], 0);
  assert.equal(energy(0), 0);
  assert.ok(energy(2) > 0);
});
