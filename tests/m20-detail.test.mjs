import { test } from "node:test";
import assert from "node:assert/strict";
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
