import test from "node:test";
import assert from "node:assert/strict";
import { solar } from "../packages/geo/solar.ts";
test("Shanghai clock, equinox east and west, solstice elevations", () => {
  const s = (m, d, h) => solar(Date.UTC(2026, m - 1, d, h));
  assert.ok(s(3, 21, 6)[0] > 0.99 && s(3, 21, 18)[0] < -0.99);
  assert.ok(
    s(6, 21, 12)[1] > 0.98 &&
      s(12, 21, 12)[1] < 0.59 &&
      s(12, 21, 12)[1] > 0.55,
  );
  assert.ok(s(3, 21, 0)[1] < 0 && s(3, 21, 12)[2] > 0);
});
