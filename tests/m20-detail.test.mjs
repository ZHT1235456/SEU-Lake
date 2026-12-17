import { test } from "node:test";
import assert from "node:assert/strict";
import { Raycaster, Vector3, Mesh } from "three";
import { campusBike, pedalAxle } from "../apps/desktop/src/campus-bike.ts";
import { assistAxle, assistBike } from "../apps/desktop/src/assist-bike.ts";
import { shopEntrance } from "../apps/desktop/src/entrance.ts";
import { westLayout } from "../packages/geo/west.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };

const { terrace, field } = westLayout(map, true, true);
const north = terrace.start + 3.6,
  south = terrace.end - 2.8,
  join = (north + south) * 0.5 - 1.8;
const { pane, posts, pairs, jambs } = shopEntrance(
  join,
  south,
  terrace.top - field.thickness - field.lower - 0.29,
);

test("Each door pair is centred in its opening and all five stops are vertical", () => {
  const { position } = pane.attributes;
  assert.equal(pairs.length, 2);
  assert.equal(jambs.length, 3);
  pairs.forEach((seam, i) => {
    assert.ok(Math.abs(seam - (jambs[i] + jambs[i + 1]) / 2) < 1e-6);
  });
  assert.ok(Math.abs(jambs[2] - jambs[1] - (jambs[1] - jambs[0])) < 1e-6);
  pane.rotateY(-Math.PI / 2);
  for (let j = 0; j < position.count; j++) {
    assert.ok(Math.abs(position.getX(j)) < 1e-6);
    assert.ok(
      Math.abs(
        (join + south) / 2 + position.getZ(j) - posts[j % posts.length],
      ) < 1e-6,
    );
  }
});

test("The two door seams sample the angled marks without stretching or reversing the glass", () => {
  const { uv } = pane.attributes;
  const rows = uv.count / posts.length;
  for (let row = 0; row < rows; row++) {
    const start = row * posts.length;
    assert.equal(uv.getX(start), 0);
    assert.equal(uv.getX(start + posts.length - 1), 1);
    for (let i = 1; i < posts.length; i++)
      assert.ok(uv.getX(start + i) > uv.getX(start + i - 1));
    for (const [i, top, bottom] of [
      [2, 205, 183],
      [3, 286, 272],
      [4, 369, 356],
      [5, 454, 444],
      [6, 534, 527],
    ]) {
      const target = bottom + (top - bottom) * uv.getY(start + i);
      assert.ok(Math.abs(1100 * uv.getX(start + i) - target) < 0.001);
    }
  }
});

const pedal = campusBike(),
  assist = assistBike();

for (const [name, model, axle] of [
  ["pedal", pedal, pedalAxle],
  ["assist", assist, assistAxle],
]) {
  test(`Campus ${name} bike has two grounded wheels under the fenders`, () => {
    const { position, normal, color, snowExposure } = model.body.attributes;
    for (const attr of [position, normal, color, snowExposure]) {
      assert.equal(attr.count, position.count);
      assert.ok(attr.array.every(Number.isFinite));
    }
    assert.ok(model.body.index.array.every((i) => i < position.count));
    assert.ok(model.print.attributes.uv.array.every((n) => n >= 0 && n <= 1));
    const contact = new Set();
    let exposed = false;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i);
      assert.ok(y >= -1e-5, "part below the paving");
      if (y < 1e-5 && Math.abs(Math.abs(x) - axle) < 0.001) {
        contact.add(Math.sign(x));
        assert.equal(snowExposure.getX(i), 0, "snow under tyre");
      }
      if (y > 0.4 && snowExposure.getX(i) > 0.9) exposed = true;
    }
    assert.deepEqual(contact, new Set([-1, 1]));
    assert.ok(exposed);
  });
}

test("The pedal bike has a tall open basket and visible rear spokes. The assist bike has a low tray, full apron and a wide footboard", () => {
  function points(model, inside) {
    const v = model.body.attributes.position;
    let n = 0;
    for (let i = 0; i < v.count; i++)
      if (inside(v.getX(i), v.getY(i), Math.abs(v.getZ(i)))) n++;
    return n;
  }
  const basket = (x, y, z) => x > 0.56 && y > 0.8 && z > 0.13;
  const tray = (x, y, z) => x > 0.68 && y > 0.53 && y < 0.7 && z > 0.06;
  const apron = (x, y, z) =>
    x > 0.24 && x < 0.46 && y > 0.48 && y < 0.8 && z > 0.18;
  const deck = (x, y, z) =>
    Math.abs(x) < 0.15 && y > 0.185 && y < 0.225 && z > 0.12;
  // Sight lines across the rear wheel must reach the spokes on the pedal
  // bike. Stop 4 cm before the centre plane to exclude the spokes themselves.
  function sideCover(model, x) {
    const ray = new Raycaster(
      new Vector3(x, 0.51, 1),
      new Vector3(0, 0, -1),
      0,
      0.96,
    );
    return ray.intersectObject(new Mesh(model.body)).length > 0;
  }
  for (const x of [-0.61, -0.55, -0.49]) {
    assert.equal(sideCover(pedal, x), false);
    assert.equal(sideCover(assist, x), true);
  }
  assert.ok(points(pedal, basket) > 0);
  assert.equal(points(assist, basket), 0);
  for (const part of [tray, apron, deck])
    assert.ok(points(assist, part) > 0, part.name);
});
