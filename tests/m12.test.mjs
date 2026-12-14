import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { rig } from "../packages/vessel/rig.ts";
import { assembly, free } from "../packages/vessel/assembly.ts";
import { sweep } from "../packages/vessel/clearance.ts";
import { trial } from "../tools/m12/motion.mjs";
import measured from "../docs/evidence/m12-motion.json" with { type: "json" };
import model from "../docs/evidence/m11-boat.json" with { type: "json" };

function example() {
  const root = new T.Group(),
    spec = [];
  function part(
    id,
    kind,
    origin,
    dimensions,
    offset = [0, 0, 0],
    mount = "Deck",
  ) {
    const g = new T.Group(),
      mesh = new T.Mesh(new T.BoxGeometry(...dimensions));
    g.name = id;
    g.userData = { stableId: id, kind };
    g.position.fromArray(origin);
    mesh.position.fromArray(offset);
    g.add(mesh);
    root.add(g);
    spec.push({
      id,
      kind,
      mount,
      origin,
      bounds: [-1, 1].map((s) =>
        dimensions.map((v, i) => offset[i] + (v * s) / 2),
      ),
    });
  }
  part("Hull", "fixed", [0, 0, 0], [0.55, 0.1, 1.1], [0, -0.1, 0]);
  part("BowHatch", "hinged", [0, 0.02, 0], [0.34, 0.015, 0.24], [0, 0, -0.12]);
  part(
    "SternHatch",
    "hinged",
    [0, 0.02, 0.4],
    [0.34, 0.015, 0.24],
    [0, 0, -0.12],
  );
  part("BowDisc", "equipment", [0, 0, -0.12], [0.04, 0.12, 0.04], [0, 0.06, 0]);
  part("Crossbar", "equipment", [0, 0.1, -0.35], [0.04, 0.06, 0.04]);
  part(
    "Scanner",
    "equipment",
    [0, 0.14, -0.35],
    [0.04, 0.02, 0.04],
    [0, 0, 0],
    "Crossbar",
  );
  return assembly(rig(root, spec), "test", 0);
}
const near = (a, b) => assert.ok(a.distanceTo(b) < 1e-8);
test("six-axis fitting & a moving hull preserve the world transform on detach", () => {
  const s = example(),
    lid = "BowHatch",
    id = "BowDisc";
  const body = new T.Group(),
    node = s.r.at(id);
  body.add(s.r.root);
  assert.equal(s.support(id, "Hull").outside, true);
  s.snap(id, lid);
  assert.equal(s.support(id, lid).outside, false);
  s.angle(lid, 55);
  const bound = s.pose(id);
  assert.ok(bound.p.y > 0.09);
  body.rotation.set(0.026, -1.24, 0.03);
  body.position.set(-62, 0.05, 178);
  const world = node.getWorldPosition(new T.Vector3()),
    attitude = node.getWorldQuaternion(new T.Quaternion());
  s.detach(id);
  s.angle(lid, 0);
  near(world, node.getWorldPosition(new T.Vector3()));
  assert.ok(
    node.getWorldQuaternion(new T.Quaternion()).angleTo(attitude) < 1e-7,
  );
  body.rotation.y += 1;
  body.position.z += 0.5;
  near(bound.p, s.pose(id).p);
  assert.ok(s.support(id, "Hull").high > 0.05);
  const p = new T.Vector3(0.2, 0.15, 0.18),
    q = new T.Quaternion().setFromEuler(new T.Euler(0.22, 0.12, -0.4));
  s.setPose(id, p, q);
  near(s.pose(id).p, p);
  assert.ok(s.pose(id).q.angleTo(q) < 1e-7);
  s.snap(id, "Crossbar");
  assert.ok(Math.abs(s.support(id, "Crossbar").gap) < 1e-6);
  s.enable("Crossbar", false);
  assert.ok(
    s
      .snapshot()
      .devices.filter((d) => [id, "Scanner"].includes(d.id))
      .every((d) => d.parent === free),
  );
});
test("device bolted to a lid is swept against the remaining independent devices", () => {
  const s = example();
  s.snap("BowDisc", "BowHatch");
  s.setPose("Crossbar", new T.Vector3(0, 0.14, -0.12), new T.Quaternion());
  assert.ok(sweep(s.r, "BowHatch", 2).some((c) => c.id === "Crossbar"));
  s.enable("BowDisc", false);
  assert.ok(!sweep(s.r, "BowHatch", 2).length);
});
test("restore persists a reconfigured slot, label and pose, rejecting cycles and wrong revisions atomically", () => {
  const s = example();
  s.change("BowDisc", "Scanner");
  s.setNumber("017");
  s.snap("BowDisc", "BowHatch");
  s.angle("BowHatch", 74);
  const config = s.snapshot();
  s.restore(s.initial);
  s.restore(structuredClone(config));
  assert.deepEqual(s.snapshot(), config);
  const invalid = structuredClone(config);
  invalid.devices.find((d) => d.id === "Crossbar").parent = "Scanner";
  for (const l of [
    invalid,
    { ...config, revision: "old" },
    { ...config, number: "<>" },
    { ...config, devices: config.devices.slice(1) },
  ]) {
    assert.throws(() => s.restore(l));
    assert.deepEqual(s.snapshot(), config);
  }
});
test("four launches, 60 Hz fixed steps, turn, coast, shore, piers and every bridge opening", () => {
  assert.equal(measured.sha256, model.levels[0].sha256);
  const { shape, sites, rejected, runs } = measured;
  const actual = trial(shape);
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), {
    sites,
    rejected,
    runs,
  });
});
