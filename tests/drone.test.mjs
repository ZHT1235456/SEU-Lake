import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { Box3, Raycaster, Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { droneSite } from "../packages/geo/drone.ts";
import { terraceTop } from "../packages/geo/library.ts";

const bytes = await readFile(
  new URL("../apps/desktop/src/models/seu-410.glb", import.meta.url),
);
const { scene, parser } = await new GLTFLoader().parseAsync(
  Uint8Array.from(bytes).buffer,
  "",
);
const box = new Box3().setFromObject(scene, true);
const near = (value, expected, tolerance = 1e-5) =>
  assert.ok(Math.abs(value - expected) < tolerance, `${value} vs ${expected}`);

test("Drone loads offline with complete coloured geometry", () => {
  assert.ok(!parser.json.images?.length);
  assert.ok(parser.json.buffers.every((b) => !b.uri));
  for (const name of [
    "Airframe",
    "UpperDeck",
    "SensorHead",
    "Electronics",
    "Cooling",
    "Underframe",
    "Harness",
    "Skids",
  ])
    assert.ok(scene.getObjectByName(name)?.isMesh);
  for (const { geometry } of scene.children) {
    const { position, normal, color } = geometry.attributes;
    for (const attr of [position, normal, color, geometry.attributes._finish]) {
      assert.equal(attr.count, position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(geometry.index.array.every((i) => i < position.count));
  }
});

test("Four individual propeller axes follow the 410 mm diagonal and clear each other", () => {
  const hubs = ["FL", "FR", "RL", "RR"].map((side) => {
    const rotor = scene.getObjectByName("Rotor_" + side);
    assert.ok(scene.getObjectByName("Arm_" + side)?.isMesh);
    const hub = rotor.getWorldPosition(new Vector3());
    const { position } = rotor.geometry.attributes;
    let radius = 0;
    for (let i = 0; i < position.count; i++) {
      const p = new Vector3()
        .fromBufferAttribute(position, i)
        .applyMatrix4(rotor.matrixWorld);
      radius = Math.max(radius, Math.hypot(p.x - hub.x, p.z - hub.z));
    }
    assert.ok(radius > 0.11 && radius < 0.14);
    return hub;
  });
  const [fl, fr, rl, rr] = hubs;
  near(fl.distanceTo(rr), 0.41);
  near(fr.distanceTo(rl), 0.41);
  for (const [a, b] of [
    [fl, fr],
    [rl, rr],
    [fl, rl],
    [fr, rr],
  ])
    near(a.distanceTo(b), 0.29, 0.0005);
});

test("Both skids meet the mat at ground zero and the top is at 280 mm", () => {
  near(box.min.y, 0);
  near(box.max.y, 0.28);
  const skids = scene.getObjectByName("Skids");
  const { position } = skids.geometry.attributes;
  const sides = new Set();
  for (let i = 0; i < position.count; i++) {
    const p = new Vector3()
      .fromBufferAttribute(position, i)
      .applyMatrix4(skids.matrixWorld);
    if (Math.abs(p.y) < 1e-5) sides.add(Math.sign(p.x));
  }
  assert.deepEqual(sides, new Set([-1, 1]));
  near(droneSite.foot[1] - droneSite.thick, terraceTop);
  const target = new Vector3(...droneSite.target).sub(
    new Vector3(...droneSite.foot),
  );
  assert.ok(box.containsPoint(target));
});

test("Detachable front bracket has an open centre and four mounting holes", () => {
  const bracket = scene.getObjectByName("FrontPlate");
  const hits = (x, z) =>
    new Raycaster(
      new Vector3(x, 0.3, z),
      new Vector3(0, -1, 0),
    ).intersectObject(bracket).length;
  assert.equal(hits(0, 0.111), 0);
  for (const x of [-0.023, 0.023]) {
    assert.ok(hits(x, 0.111) > 0);
    for (const z of [0.09, 0.131]) assert.equal(hits(x, z), 0);
  }
});

test("Asymmetric roof markers and the two forward markers are present", () => {
  const upper = scene.getObjectByName("UpperDeck");
  const height = (x, z) =>
    new Raycaster(
      new Vector3(x, 0.35, z),
      new Vector3(0, -1, 0),
    ).intersectObject(upper)[0]?.point.y ?? 0;
  for (const [x, z] of [
    [-0.04, 0],
    [0.045, 0.035],
    [0.044, -0.037],
    [-0.022, 0.059],
    [0.022, 0.059],
  ])
    assert.ok(height(x, z) > 0.215);
  for (const [x, z] of [
    [0.04, 0],
    [-0.045, 0.035],
    [-0.044, -0.037],
  ])
    assert.ok(height(x, z) < 0.215);
});

function firstSurface(name, fromBelow = true) {
  const component = scene.getObjectByName(name);
  const direction = new Vector3(0, fromBelow ? 1 : -1, 0);
  return (x, z) =>
    new Raycaster(
      new Vector3(x, fromBelow ? -0.1 : 0.35, z),
      direction,
    ).intersectObject(component)[0]?.point.y;
}

test("Raised clips leave the outboard notch open to the rail seat", () => {
  const roof = firstSurface("UpperDeck", false);
  for (const sign of [-1, 1]) {
    for (const z of [0.012, -0.014]) {
      near(roof(sign * 0.023, z), 0.22);
      near(roof(sign * 0.026, z), 0.2134);
      near(roof(sign * 0.026, z - 0.004), 0.22);
    }
  }
});

test("Four diagonal slots pass through the lower X plate and the ports are inset", () => {
  const underside = firstSurface("Underframe");
  for (const sign of [-1, 1]) {
    for (const z of [0.01, -0.0545]) {
      assert.equal(underside(sign * 0.0395, z), undefined);
      near(underside(sign * 0.0395, z - 0.005), 0.0435);
    }
    const inset = underside(sign * 0.0078, -0.025);
    const rim = underside(sign * 0.0128, -0.025);
    assert.ok(inset > rim + 0.001);
  }
});

test("Each 120-degree vent sector exposes the recessed fan behind its slats", () => {
  const casing = firstSurface("Cooling");
  for (let sector = 0; sector < 3; sector++) {
    const samples = Array.from({ length: 20 }, (_, i) => {
      const angle = (sector * 2 * Math.PI) / 3 - Math.PI / 2 - 0.63 + i * 0.067;
      return casing(0.019 * Math.cos(angle), 0.013 - 0.019 * Math.sin(angle));
    });
    assert.ok(samples.filter((y) => Math.abs(y - 0.0602) < 1e-5).length >= 4);
    assert.ok(samples.filter((y) => y > 0.063 && y < 0.065).length >= 4);
  }
});
