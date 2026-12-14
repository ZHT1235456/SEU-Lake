import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Matrix4, Vector3 } from "three";
import spatial from "../docs/evidence/m10-spatial.json" with { type: "json" };
import ties from "../tools/m10/ties.json" with { type: "json" };
import { ground, boundary } from "../packages/geo/index.ts";
import { westLayout } from "../packages/geo/west.ts";
import { paths } from "../packages/geo/paths.ts";
import { createBoat } from "../packages/geo/motion.ts";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
import fit from "../docs/evidence/m10-fit.json" with { type: "json" };

const site = westLayout(map);
const raw = new Int32Array(
  Uint8Array.from(readFileSync("scenes/seu-lake/terrain.bin")).buffer,
);
const g = ground(map, raw, site);
const roads = paths(g);
const { bank, bridge } = site;
test("Python image fit and actual Three.js captures agree for all 47 bridge points and 8 stone centres", () => {
  assert.deepEqual(site.fit.structure, ties.structure);
  assert.deepEqual(site.fit.rocks, ties.rockLayout);
  const project = (id, point, [width, height]) => {
    const shot = spatial.current.records.find((s) => s.id === id);
    const v = new Vector3(...point)
      .applyMatrix4(new Matrix4().fromArray(shot.matrix).invert())
      .applyMatrix4(new Matrix4().fromArray(shot.projection));
    return [((v.x + 1) * width) / 2, ((1 - v.y) * height) / 2];
  };
  let n = 0;
  for (const { second, points } of fit.views) {
    for (const [key, { uv, role }] of Object.entries(points)) {
      assert.ok(ties[role].includes(key));
      project("D" + second, fit.control[key], fit.frame).forEach((v, k) =>
        close(v, uv[k], 0.0001),
      );
      n++;
    }
  }
  assert.equal(n, 47);
  for (const [
    i,
    {
      centre: [x, z],
      top,
    },
  ] of bank.rocks.entries()) {
    const pt = [x, top, z];
    pt.forEach((v, k) => close(v, fit.shoreline.rocks[i][k]));
    for (const { second, deltaPx } of fit.shoreline.near) {
      const tie = ties.near.find((s) => s.second === second);
      assert.ok(second < 35 || second >= 40);
      const pair = tie[i ? "stoneRight" : "stoneLeft"];
      project("D" + second, pt, fit.frame).forEach((v, k) =>
        close(v, pair[k] + deltaPx[i][k]),
      );
    }
    project("J23", pt, [920, 690]).forEach((v, k) =>
      close(
        v,
        ties.rockCentresJ23[i][k] + fit.shoreline.J23.deltaPx[2 * i + k],
      ),
    );
  }
});
const close = (a, b, t = 0.001) =>
  assert.ok(Math.abs(a - b) < t, [a, b, t].join());
test("west cross sections from path to mud, water stop and three distinct launches", () => {
  const results = [];
  for (const station of [-7, 0, 7]) {
    let last;
    for (let i = 110; i >= 0; i--) {
      const pt = bank.station(station, i / 10);
      const y = roads.walk(...pt);
      if (i < 4) {
        assert.equal(y, null);
        continue;
      }
      assert.notEqual(y, null);
      if (last !== undefined) assert.ok(Math.abs(y - last) < 0.14);
      last = y;
    }
    const boat = createBoat(g, roads);
    boat.launch(...bank.station(station, 0.65));
    const { b } = boat;
    close(bank.coordinates(b.x, b.z).along, station);
    assert.ok(boat.edge(b.x, b.z).margin > 1.2);
    results.push([b.x, b.z]);
    boat.advance(2, 1, 0, true);
    assert.ok(g.distance(b.x, b.z) < -6);
  }
  assert.equal(new Set(results.map((p) => p.join())).size, 3);
  for (const rock of bank.rocks) {
    const [x, z] = rock.points[1];
    assert.ok(
      g.distance(x, z) < 0 && createBoat(g, roads).edge(x, z).margin < -0.9,
    );
  }
});
test("bridge approaches, all openings navigable, actual pier width blocks the hull", () => {
  let last;
  for (let s = -19.05; s < bridge.length + 19.08; s += 0.05) {
    const y = roads.walk(...bridge.axis(s));
    assert.notEqual(y, null);
    if (last !== undefined)
      assert.ok(Math.abs(last - y) < 0.14, [s, last, y].join());
    last = y;
  }
  function cross(s) {
    const [x, z] = bridge.axis(s, 12),
      boat = createBoat(g, roads);
    Object.assign(boat.b, {
      x,
      z,
      exists: true,
      yaw: Math.atan2(-bridge.dz, bridge.dx),
    });
    for (let i = 0; i < 300; i++) {
      boat.advance(1 / 60, 1, 0, true);
      assert.ok(boat.edge(boat.b.x, boat.b.z).margin >= 0);
    }
    return {
      offset: 12 - (boat.b.z - z) * -bridge.dx + (boat.b.x - x) * -bridge.dz,
      speed: boat.b.speed,
    };
  }
  for (const arch of bridge.arches) {
    const middle = (arch.start + arch.end) / 2;
    assert.ok(cross(middle).offset < -bridge.width / 2);
    close(roads.walk(...bridge.axis(middle)), bridge.deck);
  }
  for (const arch of bridge.arches.slice(1)) {
    const hit = cross(arch.start - 0.83);
    close(hit.offset, bridge.width / 2 + 0.95, 0.12);
    assert.equal(hit.speed, 0);
  }
});
test("terrace, façade and fitted bridge use the same coordinates as the structural layer", () => {
  const t = site.terrace;
  const x = t.edge + t.width / 2;
  let last;
  for (let z = t.start - t.stepRun - 0.1; z < t.start + 0.5; z += 0.05) {
    const y = roads.walk(x, z);
    assert.notEqual(y, null);
    if (last !== undefined) assert.ok(Math.abs(y - last) < 0.25);
    last = y;
  }
  close(last, t.top);
  assert.equal(roads.walk(site.fit.front[0] + 0.5, 149), null);
  const [px, pz] = bridge.axis(bridge.length, bridge.width / 2);
  assert.deepEqual([px, bridge.deck, pz], fit.control.abutment);
  assert.deepEqual(
    [site.fit.front[0], site.fit.glass[1], site.fit.front[1]],
    fit.control.glassHead,
  );
  assert.equal(fit.views.length, 4);
  assert.ok(fit.views.every((r) => r.second < 35 || r.second >= 40));
  assert.ok(fit.check.maximum > 3);
});
test("deterministic refinement preserves projected land area and all interior edge pairs", () => {
  const base = ground(map, raw);
  function area(terrain) {
    let sum = 0;
    const edges = new Set();
    for (let i = 0; i < terrain.xyz.length; i += 9) {
      const [x, , z, a, , b, c, , d] = terrain.xyz.subarray(i, i + 9);
      const det = (a - x) * (d - z) - (b - z) * (c - x);
      assert.ok(det <= 0);
      sum -= det / 2;
      if (Math.abs(x - bank.centre.x) > 52 || Math.abs(z - bank.centre.z) > 52)
        continue;
      for (const [u, v, w, q] of [
        [x, z, a, b],
        [a, b, c, d],
        [c, d, x, z],
      ]) {
        if (
          Math.abs((u + w) / 2 - bank.centre.x) > 26 ||
          Math.abs((v + q) / 2 - bank.centre.z) > 26
        )
          continue;
        const key = [
          [u, v],
          [w, q],
        ]
          .sort()
          .join();
        if (edges.has(key)) edges.delete(key);
        else edges.add(key);
      }
    }
    for (const key of edges) {
      const [x, z, u, v] = key.split(",").map(Number);
      assert.ok(
        Math.abs(boundary((x + u) / 2, (z + v) / 2, g.lake).d) < 0.002,
        key,
      );
    }
    return sum;
  }
  close(area(g), area(base), 0.004);
});
