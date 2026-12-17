import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { ground } from "../packages/geo/index.ts";
import { paths } from "../packages/geo/paths.ts";
import { westLayout } from "../packages/geo/west.ts";
import { place, terraceTop } from "../packages/geo/library.ts";
import { droneSite } from "../packages/geo/drone.ts";
import { createDroneFlight } from "../packages/geo/drone-flight.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };

const g = ground(
  map,
  new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  ),
  westLayout(map, true, true),
);
const roads = paths(g);
const [x, y, z] = droneSite.foot;
const step = (d, seconds, keys = {}, hz = 60) => {
  for (let i = 0; i < Math.round(seconds * hz); i++)
    d.advance(1 / hz, {
      forward: 0,
      right: 0,
      lift: 0,
      turn: 0,
      fast: false,
      ...keys,
    });
};
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.0001, `${a} vs ${b}`);

test("Map and perspective rays land on the same paving, rejected placements preserve the pose", () => {
  const d = createDroneFlight(g, roads);
  const [a, b] = place(-10, -16);
  const hit = d.pick({ x: a, y: 1000, z: b }, { x: 0, y: -1, z: 0 });
  assert.deepEqual(hit, { x: a, y: terraceTop, z: b });
  const near = d.pick(
    { x: a + 3, y: terraceTop + 4, z: b },
    { x: -0.6, y: -0.8, z: 0 },
  );
  close(near.x, a);
  close(near.y, terraceTop);
  assert.match(d.pick({ x: a, y: 10, z: b }, { x: 0, y: 1, z: 0 }), /向下/);
  assert.equal(d.place(a, b), "");
  const start = { ...d.pose };
  for (const [X, Z] of [
    [360, 620],
    [392, 467],
    [-40, 10],
    [960, 35],
    place(1, -38),
  ]) {
    assert.ok(d.place(X, Z));
    assert.deepEqual(d.pose, start);
  }
  for (const point of [[-95, 187], place(-14, 91), [x, z]])
    assert.equal(d.place(...point), "");
  close(d.pose.y, y);
});

test("Fixed steps give identical takeoff, strafe, yaw, climb and hover at different frame rates", () => {
  function flight(hz) {
    const d = createDroneFlight(g, roads);
    d.takeoff();
    step(d, 3, {}, hz);
    const a = d.pose;
    assert.equal(a.phase, "flying");
    close(a.y, y + 1.8);
    assert.ok(a.spin > 0);
    step(d, 1, { right: 1, lift: 1 }, hz);
    assert.ok(a.x < x - 2 && a.y > y + 3 && a.roll > 0);
    step(d, 1, { turn: 1 }, hz);
    assert.ok(a.yaw > 1.5);
    step(d, 1, { forward: 1 }, hz);
    assert.ok(a.vx > 3 && a.pitch > 0.05);
    step(d, 2, {}, hz);
    assert.equal(Math.hypot(a.vx, a.vy, a.vz), 0);
    return d.pose;
  }
  const a = flight(60);
  for (const hz of [30, 144]) assert.deepEqual(flight(hz), a);
});

test("Overflight is allowed over the lake, touchdown is refused until back on land", () => {
  const d = createDroneFlight(g, roads);
  const a = d.pose;
  d.takeoff();
  step(d, 3);
  step(d, 7.5, { forward: 1 });
  step(d, 2);
  assert.ok(g.distance(a.x, a.z) < -1);
  d.land();
  assert.match(a.notice, /水面/);
  assert.equal(a.phase, "flying");
  assert.ok(d.place(-95, 187));
  step(d, 7.5, { forward: -1 });
  step(d, 2);
  close(a.x, x);
  close(a.z, z);
  d.land();
  step(d, 0.5);
  d.land();
  assert.equal(a.phase, "flying");
  const suspended = a.y;
  step(d, 1);
  close(a.y, suspended);
  d.land();
  step(d, 4);
  assert.equal(a.phase, "parked");
  close(a.y, y);
  close(a.spin, 0);
  d.takeoff();
  step(d, 1);
  d.retrieve();
  step(d, 5, { forward: 1 });
  assert.equal(a.phase, "stored");
  close(a.spin, 0);
  assert.equal(d.place(-95, 187), "");
  close(a.y, roads.walk(-95, 187));
  close(a.vy, 0);
});

test("Tree edits and building footprints constrain the aircraft without blocking high overflight", () => {
  const trees = [];
  const d = createDroneFlight(g, roads, () => trees);
  d.takeoff();
  step(d, 3);
  trees.push({ position: place(7, -6.6), scale: 5 });
  step(d, 1.5, { forward: 1, fast: true });
  assert.match(d.pose.notice, /受阻/);
  assert.ok(d.pose.z < z + 2);
  step(d, 2, { lift: 1, fast: true });
  step(d, 1, { forward: 1 });
  assert.ok(d.pose.z > z + 4);
  d.retrieve();
  assert.match(d.place(...trees[0].position), /树木/);
  trees.pop();
  assert.equal(d.place(...place(7, -6.6)), "");
  assert.match(
    d.pick({ x: 392, y: 120, z: 467 }, { x: 0, y: -1, z: 0 }),
    /建筑/,
  );
});
