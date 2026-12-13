import test from "node:test";
import assert from "node:assert/strict";
import { createBoat } from "../packages/geo/motion.ts";
const make = () =>
  createBoat(
    {
      lake: [
        [0, 0],
        [0, 100],
        [100, 100],
        [100, 0],
      ],
    },
    { piers: [[50, 50]], deck: () => 0 },
  );
test("head-on, reverse, diagonal slide, pier and idle", () => {
  const { b, advance, launch } = make();
  launch(94, 40);
  b.yaw = -Math.PI / 2;
  advance(4, 1, 0, true);
  assert.ok(b.x < 99.06 && b.x > 98.9 && b.speed === 0);
  advance(1, -1, 0, true);
  assert.ok(b.x < 98.5);
  b.yaw = -Math.PI / 4;
  advance(4, 1, 0, true);
  assert.ok(b.x < 99.06 && b.z < 35);
  launch(44, 50);
  b.yaw = -Math.PI / 2;
  advance(5, 1, 0, true);
  assert.ok(b.x < 48.31);
  launch(20, 20);
  advance(2, 1, 0, true);
  advance(6, 0, 0, false);
  const x = b.x,
    z = b.z;
  advance(5, 0, 0, false);
  assert.ok(b.exists && b.speed === 0 && b.x === x && b.z === z);
});
test("30, 60 and 144 Hz replay", () => {
  const traces = [30, 60, 144].map((f) => {
    const { b, advance, launch } = make();
    launch(20, 20);
    for (let i = 0; i < f * 12; i++)
      advance(1 / f, i < 8 * f ? 1 : -1, i < 3 * f ? 1 : 0, true);
    return [b.x, b.z, b.yaw];
  });
  assert.deepEqual(traces[0], traces[1]);
  assert.deepEqual(traces[1], traces[2]);
});
