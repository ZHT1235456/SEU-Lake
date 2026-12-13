import test from "node:test";
import assert from "node:assert/strict";
import { apply, merge, state, check } from "../packages/geo/patch.ts";
const tree = { id: "west:north", position: [-83, 176], scale: 9, tone: 1 };
const make = (values) => ({
  scene: "test",
  changes: [
    { id: tree.id, base: state(tree), after: { ...state(tree), ...values } },
  ],
});
test("regeneration, disjoint edits, move-vs-move, deletion, lost object and restoration", () => {
  const saved = make({ position: [-85, 175] });
  const same = structuredClone(saved);
  const merged = merge([tree], saved, make({ scale: 11 }), assert.fail);
  assert.equal(apply([tree], merged)[0].scale, 11);
  assert.deepEqual(apply([tree], merged)[0].position, [-85, 175]);
  let n = 0;
  for (const value of [{ deleted: true }, { position: [-86, 175] }])
    assert.deepEqual(
      merge([tree], saved, make(value), () => {
        n++;
        return false;
      }),
      saved,
    );
  merge([], saved, make({ tone: 3 }), () => {
    n++;
    return false;
  });
  assert.equal(n, 3);
  assert.deepEqual(saved, same);
  assert.deepEqual(apply([], saved), []);
  assert.deepEqual(apply([tree], saved)[0].position, [-85, 175]);
  assert.throws(() => check(make({ scale: NaN })));
});
