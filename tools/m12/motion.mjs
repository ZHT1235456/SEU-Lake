import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { ground } from "../../packages/geo/index.ts";
import { paths } from "../../packages/geo/paths.ts";
import { westLayout } from "../../packages/geo/west.ts";
import { createBoat } from "../../packages/geo/motion.ts";
import { profile } from "../../packages/vessel/profile.ts";
import map from "../../scenes/seu-lake/map.json" with { type: "json" };
import verified from "../../docs/evidence/m11-boat.json" with { type: "json" };
import { hash } from "../m9/bundle.mjs";
export function trial(shape) {
  const raw = new Int32Array(
    Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
  );
  const site = westLayout(map, true),
    { bank, bridge } = site;
  const g = ground(map, raw, site),
    roads = paths(g);
  const dock = [...[-7, 0, 7].map((t) => bank.station(t, 0.65)), [-5, 197]];
  const boat = createBoat(g, roads, shape),
    { b } = boat;
  const sites = dock.map((p) => {
    assert.notEqual(roads.walk(...p), null);
    assert.equal(boat.launch(...p, true), "");
    const placed = { ...b },
      margin = boat.edge(b.x, b.z).margin;
    assert.ok(margin >= shape.clearance);
    boat.advance(2, 1, 0, true);
    assert.ok(g.distance(b.x, b.z) < -6);
    return { p, placed, margin, moved: [b.x, b.z] };
  });
  const rejected = [
    bridge.axis(bridge.length / 2),
    [-35, 185],
    bank.station(0, 11),
  ].map((p) => {
    const before = { ...b },
      reason = boat.launch(...p, true);
    assert.ok(reason);
    assert.deepEqual(b, before);
    return { p, reason };
  });
  assert.match(rejected[0].reason, /桥面/);
  function simulate(fps) {
    const t = createBoat(g, roads, shape),
      { b } = t;
    assert.equal(t.launch(...dock[1], true), "");
    const segments = [],
      run = (seconds, throttle, turn, driving = true) => {
        let margin = Infinity;
        for (let i = 0; i < fps * seconds; i++) {
          t.advance(1 / fps, throttle, turn, driving);
          margin = Math.min(margin, t.edge(b.x, b.z).margin);
        }
        assert.ok(margin >= 0);
        segments.push({ seconds, throttle, turn, driving, ...b, margin });
      };
    run(6, 1, 0);
    assert.ok(g.distance(b.x, b.z) < -30);
    run(6, 0, 0, false);
    assert.equal(b.speed, 0);
    // 1.32 rad/s at full rudder. Damping converges to the same heading.
    run(3, 0, Math.PI / (3 * 1.32));
    run(2, 0, 0);
    run(10, 1, 0);
    assert.equal(b.speed, 0);
    assert.ok(t.edge(b.x, b.z).margin < 0.1 && b.x < -69);
    const outcomes = [];
    for (const arch of bridge.arches) {
      for (const pier of [false, true]) {
        if (pier && arch === bridge.arches[0]) continue;
        const s = pier
          ? arch.start - bridge.halfPier
          : (arch.start + arch.end) / 2;
        const [x, z] = bridge.axis(s, 12);
        Object.assign(b, {
          x,
          z,
          yaw: Math.atan2(-bridge.dz, bridge.dx),
          speed: 0,
          turn: 0,
        });
        run(5, 1, 0);
        const offset = 12 - (b.z - z) * -bridge.dx + (b.x - x) * -bridge.dz;
        if (pier) {
          assert.equal(b.speed, 0);
          assert.ok(offset > bridge.width / 2 + 0.5);
        } else assert.ok(offset < -bridge.width / 2);
        outcomes.push({ pier, offset });
      }
    }
    return { fps, segments, outcomes };
  }
  const runs = [30, 60, 144].map(simulate);
  for (const run of runs.slice(1))
    for (const [i, step] of run.segments.entries()) {
      for (const k of ["x", "z", "yaw", "speed", "turn"])
        assert.ok(Math.abs(step[k] - runs[0].segments[i][k]) < 1e-9);
    }
  return { sites, rejected, runs };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const manifest = JSON.parse(readFileSync("out/m11/parts.json")),
    fine = manifest.levels[0];
  assert.equal(fine.sha256, verified.levels[0].sha256);
  assert.equal(hash(readFileSync("out/m11/" + fine.file)), fine.sha256);
  const shape = profile(fine.parts);
  const result = {
    revision: manifest.revision,
    sha256: fine.sha256,
    shape,
    ...trial(shape),
  };
  writeFileSync(
    "docs/evidence/m12-motion.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(
    "Four launches and three rejections verified. Matched return and bridge trajectories at 30/60/144 fps.",
  );
}
