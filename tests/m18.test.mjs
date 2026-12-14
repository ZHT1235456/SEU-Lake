import { test } from "node:test";
import assert from "node:assert/strict";
import {
  formation,
  exportTracks,
  patterns,
  historySeconds,
  sampleHz,
} from "../packages/vessel/formation.ts";
import { wakeField } from "../packages/geo/wake.ts";
test("Independent simulation steps are invariant to render rate, including turns", () => {
  function trace(hz) {
    const f = formation();
    for (const p of patterns) {
      f.change(p);
      for (let i = 0; i < hz * 16; i++) f.advance(1 / hz);
    }
    return f.read();
  }
  const a = trace(30);
  assert.deepEqual(a, trace(60));
  assert.deepEqual(a, trace(144));
  assert.ok(a.separation > 2.2);
  assert.equal(a.boats.length, 5);
  assert.ok(a.boats.every((b) => b.error < 0.15));
});
test("Changing formation moves only the references and permits interruption without teleporting", () => {
  const f = formation();
  for (let j = 0; j < 20; j++) {
    const before = f.read();
    f.change(patterns[(j + 1) % 3]);
    assert.deepEqual(f.read().boats, before.boats);
    f.advance(j % 2 ? 3.9 : 6.5);
    const frame = f.read();
    assert.ok(frame.separation > 1.4);
    assert.ok(
      frame.boats.every(
        (b) =>
          b.heading >= 0 && b.heading < 360 && b.error < 0.7 && b.speed < 2.5,
      ),
    );
  }
  f.reset();
  assert.equal(f.time, 0);
  assert.equal(f.frames.length, 1);
  assert.ok(f.read().boats.every((b) => b.speed === 0 && b.error === 0));
  assert.throws(() => f.advance(NaN));
  assert.throws(() => f.advance(-1));
});
test("120 s buffer and north-positive SI telemetry stay consistent across the 360 degree crossing", () => {
  const f = formation();
  f.advance(133);
  assert.equal(f.frames.length, historySeconds * sampleHz + 1);
  assert.equal(f.frames[0].t, 13);
  const csv = exportTracks(f.frames).trim().split("\r\n");
  assert.equal(csv.length, 1 + 5 * 1201);
  const b = f.read().boats[4],
    row = csv.at(-1).split(",");
  assert.equal(row.length, 17);
  assert.equal(row[0], "sim");
  assert.equal(row[3], "USV-05");
  assert.equal(row[5], (-b.z).toFixed(5));
  assert.equal(
    row[15],
    Math.hypot(b.x - b.target.x, b.z - b.target.z).toFixed(5),
  );
  assert.ok(!csv.some((line) => /NaN|undefined|Infinity/.test(line)));
});
test("Five wakes share the texture without replacing one another or leaking into solo mode", () => {
  const grid = wakeField(1.1, 0.48);
  const lines = [-4, -2, 0, 2, 4].map((x) => [[x, 0, 0, 1.6]]);
  grid.update([], 0, undefined, lines);
  const energy = grid.data.reduce((a, b) => a + b, 0);
  grid.update(lines[2], 0);
  assert.ok(energy > 4 * grid.data.reduce((a, b) => a + b, 0));
  assert.equal(
    grid.update(
      [],
      0,
      undefined,
      lines.map(() => []),
    ),
    false,
  );
});
