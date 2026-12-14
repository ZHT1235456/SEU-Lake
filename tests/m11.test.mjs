import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as T from "three";
import { rig } from "../packages/vessel/rig.ts";
import { sweep } from "../packages/vessel/clearance.ts";
import { ground } from "../packages/geo/index.ts";
import { westLayout } from "../packages/geo/west.ts";
import { paths } from "../packages/geo/paths.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
import shots from "../docs/evidence/m11-frames.json" with { type: "json" };
import baseline from "../docs/evidence/m10-spatial.json" with { type: "json" };
import boat from "../docs/evidence/m11-boat.json" with { type: "json" };

function fixture() {
  const root = new T.Group(),
    spec = [];
  function part(id, kind, origin, dimensions, offset = [0, 0, 0]) {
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
      mount: "Deck",
      origin,
      bounds: [-1, 1].map((s) =>
        dimensions.map((v, i) => offset[i] + (v * s) / 2),
      ),
    });
  }
  part("Hull", "fixed", [0, 0, 0], [0.55, 0.1, 1.1], [0, -0.1, 0]);
  part("BowHatch", "hinged", [0, 0, 0], [0.34, 0.015, 0.24], [0, 0, -0.12]);
  part("SternHatch", "hinged", [0, 0, 0.4], [0.34, 0.015, 0.24], [0, 0, -0.12]);
  part("Probe", "equipment", [0, 0.15, -0.15], [0.025, 0.025, 0.025]);
  return rig(root, spec);
}
test("clearance detects a mid-arc obstacle when both endpoints clear and does not move the lid", () => {
  const r = fixture(),
    name = "BowHatch";
  r.angle(name, 65);
  const q = r.at(name).quaternion.clone();
  const collisions = sweep(r, name, 110);
  assert.ok(
    collisions.length > 0 &&
      collisions.every((x) => x.id === "Probe" && x.deg > 30 && x.deg < 60),
  );
  assert.ok(collisions.some((x) => x.deg === 45));
  assert.deepEqual(sweep(r, "SternHatch", 110), []);
  assert.deepEqual(sweep(r, name, 20), []);
  assert.ok(r.at(name).quaternion.equals(q));
  r.root.position.set(-80, 0.25, 160);
  r.root.rotation.set(0.09, 2.12, -0.07);
  assert.deepEqual(sweep(r, name, 110), collisions);
  r.at(name).attach(r.at("Probe"));
  assert.deepEqual(sweep(r, name, 110), []);
  r.at("Hull").attach(r.at("Probe"));
  assert.deepEqual(sweep(r, name, 110), collisions);
  assert.throws(() => sweep(r, name, Infinity));
});
test("detail fence stops walkers without changing the three slope sections", () => {
  const raw = new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  );
  const simple = westLayout(map),
    detail = westLayout(map, true);
  const before = paths(ground(map, raw, simple)),
    g = ground(map, raw, detail),
    after = paths(g);
  assert.equal(simple.fence, null);
  const { a, b } = detail.fence,
    x = (a[0] + b[0]) / 2,
    z = (a[1] + b[1]) / 2;
  assert.notEqual(before.walk(x, z), null);
  assert.equal(after.walk(x, z), null);
  assert.ok(g.building(detail.skyline.x, detail.skyline.z));
  for (const s of [-7, 0, 7])
    for (let t = 0; t < 110; t++) {
      const p = detail.bank.station(s, t / 10);
      assert.equal(before.walk(...p), after.walk(...p));
    }
});
test("material and clay use the M10 camera and exposure in every M11 study", () => {
  assert.equal(shots.layout, baseline.layout);
  assert.equal(shots.color.length, 5);
  for (const [i, color] of shots.color.entries()) {
    const clay = shots.clay[i],
      source = baseline.current.records.find((f) => f.id === color.id);
    assert.notEqual(clay.sha256, color.sha256);
    assert.equal(color.clay, false);
    assert.equal(clay.clay, true);
    for (const k of [
      "id",
      "matrix",
      "projection",
      "time",
      "season",
      "exposure",
      "toneMapping",
      "floor",
    ]) {
      assert.deepEqual(color[k], clay[k]);
      if (k in source) assert.deepEqual(color[k], source[k]);
    }
    assert.deepEqual(
      shots.shots[i],
      baseline.shots.find((s) => s.id === color.id),
    );
  }
  assert.equal(boat.measures.length, 3);
  for (const v of boat.measures) {
    assert.equal(v.maxMotion, 0);
    assert.ok(
      Math.abs(v.span[0] - 0.55) < 0.002 && Math.abs(v.span[2] - 1.16) < 0.002,
    );
  }
});
