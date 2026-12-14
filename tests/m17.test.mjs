import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
import { ground } from "../packages/geo/index.ts";
import { westLayout } from "../packages/geo/west.ts";
import { paths } from "../packages/geo/paths.ts";
import { createBoat } from "../packages/geo/motion.ts";
import {
  hydrodynamics,
  atRest,
  groundVelocity,
  setVelocity,
  mixControls,
} from "../packages/vessel/hydrodynamics.ts";

const model = hydrodynamics();
const p = model.parameters;
const no = mixControls(0, 0);
const near = (a, b, tol = 1e-8) =>
  assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
function run(seconds, cmd, flow, h = 1 / 60, start = atRest()) {
  let s = start;
  for (let i = 0; i < Math.round(seconds / h); i++)
    s = model.step(s, cmd, h, flow);
  return s;
}
test("With zero thrust and drag the Coriolis terms do no work; positive drag dissipates energy", () => {
  const free = hydrodynamics({
    ...p,
    linearSurge: 0,
    linearSway: 0,
    linearYaw: 0,
    quadraticSurge: 0,
    quadraticSway: 0,
    quadraticYaw: 0,
  });
  let s = { ...atRest(), u: 1.8, v: -0.43, r: 0.62 },
    coast = { ...s };
  const initial = free.energy(s);
  for (let i = 0; i < 600; i++) {
    s = free.step(s, no);
    const prev = model.energy(coast);
    coast = model.step(coast, no);
    assert.ok(model.energy(coast) < prev);
  }
  near(free.energy(s), initial, 1e-5);
  assert.ok(model.energy(coast) < 1e-4);
});
test("Linear and quadratic resistance balance steady thrust in both directions", () => {
  for (const t of [1, -1]) {
    const s = run(20, mixControls(t, 0));
    const f = t > 0 ? p.thrustForwardN : p.thrustReverseN;
    near(s.u * (p.linearSurge + p.quadraticSurge * Math.abs(s.u)), 2 * t * f);
    near(s.v, 0);
    near(s.r, 0);
    near(s.x, 0);
    assert.ok(s.z * t < 0);
  }
  const a = run(1, mixControls(1, 0));
  near(a.port, p.thrustForwardN * (1 - Math.exp(-1 / p.responseSeconds)), 1e-5);
});
test("Port and starboard manoeuvres mirror each other with nonzero sway and converge as dt halves", () => {
  const left = run(7, mixControls(0.7, 0.6)),
    right = run(7, mixControls(0.7, -0.6));
  assert.ok(left.r < 0 && left.v > 0.01 && left.yaw > 0);
  for (const k of ["x", "v", "r", "yaw"]) near(left[k], -right[k]);
  near(left.z, right.z);
  const fine = run(7, mixControls(0.7, 0.6), undefined, 1 / 120);
  for (const k of ["x", "z", "u", "v", "yaw", "r"])
    near(fine[k], left[k], 0.00001);
});
test("A spatially uniform current translates the path without doing work on relative velocity", () => {
  const flow = { east: 0.37, north: -0.21 };
  const s = run(10, no, flow);
  near(s.x, 3.7);
  near(s.z, 2.1);
  near(model.energy(s), 0);
  const a = run(10, mixControls(1, -0.7)),
    b = run(10, mixControls(1, -0.7), flow);
  near(b.x - a.x, 3.7);
  near(b.z - a.z, 2.1);
  near(b.r, a.r);
  near(b.v, a.v);
  setVelocity(b, 1, -2, flow);
  const v = groundVelocity(b, flow);
  near(v.east, 1);
  near(v.north, -2);
  assert.throws(() => hydrodynamics({ ...p, massKg: 0 }));
  assert.throws(() => model.step(s, no, 1));
});
const site = westLayout(map, true, true),
  g = ground(
    map,
    new Int32Array(
      Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
    ),
    site,
  ),
  roads = paths(g);
// Conservative test envelope. No private model file is needed in CI.
const hull = {
  radius: 0.31,
  probes: [-0.44, -0.22, 0, 0.22, 0.44],
  length: 1.1,
  clearance: 0.42,
};
test("Walkable paving does not permit carrying the boat through rails and beds", () => {
  const boat = createBoat(g, roads, hull, "hydro");
  for (const [s, k] of [
    [32, "玻璃栏杆"],
    [117, "密苇带"],
    [190, "木栏杆"],
    [302, "玻璃栏杆"],
  ]) {
    const [x, z] = roads.east.at(s, roads.east.center(s));
    assert.ok(roads.walk(x, z) !== null);
    assert.ok(boat.plan(x, z, true).reason.includes(k));
  }
  const [x, z] = roads.path.runs[2].at(0.5);
  assert.ok(boat.plan(x, z, true).reason.includes("栈道扶手"));
  assert.ok(
    boat.plan(14, 469, true).reason.includes("挺水植物") ||
      boat.plan(14, 469, true).reason.includes("花箱"),
  );
  for (const l of roads.access.planters)
    assert.equal(roads.walk(l.a[0], l.a[1]), null);
  for (const a of [-8, -4, 0, 4, 8]) {
    const [u, v] = site.bank.station(a, 1.8);
    assert.equal(boat.launch(u, v, true), "");
  }
  const old = { ...boat.b };
  assert.ok(boat.launch(x, z, true));
  assert.deepEqual(boat.b, old);
});
test("Fast and diagonal movement cannot skip a narrow glass rail", () => {
  const [x, z] = roads.east.at(43, 1.78),
    h = roads.walk(x, z);
  assert.ok(h !== null);
  for (const s of [43, 43.21]) {
    const [u, v] = roads.east.at(s, 1.27);
    assert.equal(roads.walk(u, v), null);
    assert.equal(roads.step(x, z, h, u, v), null);
  }
});
test("Desktop motion preserves a fixed time step, stops at land and clears all states on relaunch", () => {
  function drive(fps) {
    const sim = createBoat(g, roads, hull, "hydro");
    assert.equal(sim.launch(-55, 183), "");
    sim.b.yaw = -Math.PI / 2;
    for (let i = 0; i < fps * 4; i++)
      sim.advance(1 / fps, 1, i < fps ? 0 : 0.4, true);
    return sim;
  }
  const sim = drive(60);
  for (const fps of [30, 144]) assert.deepEqual(drive(fps).state, sim.state);
  sim.advance(10, 0, 0, false);
  near(sim.groundSpeed, 0);
  const [x, z] = site.bank.station(0, 1.8);
  assert.equal(sim.launch(x, z, true), "");
  near(sim.state.starboard, 0);
  near(sim.state.port, 0);
  near(sim.state.r, 0);
  for (let i = 0; i < 550; i++) {
    sim.advance(1 / 60, -1, 0, true);
    assert.ok(sim.edge(sim.b.x, sim.b.z).margin >= 0);
  }
  near(sim.groundSpeed, 0);
  assert.ok(sim.edge(sim.b.x, sim.b.z).margin < 0.1);
});
