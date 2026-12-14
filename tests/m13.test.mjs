import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { start } from "../tools/asset-server/server.mjs";
import map from "../scenes/seu-lake/map.json" with { type: "json" };
import layers from "../scenes/seu-lake/history.json" with { type: "json" };
import fit from "../packages/geo/west-fit.json" with { type: "json" };
import { solar } from "../packages/geo/solar.ts";

test("season and temporary water observations cannot date a permanent change", () => {
  assert.deepEqual(layers.reference.originWGS84, map.origin);
  const { permanent, transient } = layers;
  assert.ok(permanent.every((v, i) => !i || permanent[i - 1].date <= v.date));
  assert.equal(permanent[0].id, map.lakeId);
  assert.equal(permanent[1].id, fit.revision);
  assert.equal(permanent[1].base, map.version);
  assert.equal(permanent[2].base, permanent[1].id);
  assert.equal(permanent[2].structuralChange, false);
  assert.equal(transient.water.relativeMetres, fit.structure.waterLevel);
  assert.equal(transient.water.observations.length, 0);
  assert.equal(transient.water.surveyDate, null);
});

test("Nanjing daylight and sun path remain continuous over 2026", () => {
  let minHours = 24,
    maxHours = 0,
    prev;
  for (let d = 1; d <= 365; d++) {
    let intervals = 0;
    for (let minute = 0; minute < 1440; minute += 10) {
      const v = solar(Date.UTC(2026, 0, d, 0, minute), ...map.origin);
      assert.ok(Math.abs(Math.hypot(...v) - 1) < 1e-10);
      if (prev) assert.ok(Math.hypot(...v.map((a, i) => a - prev[i])) < 0.046);
      prev = v;
      if (v[1] > 0) intervals++;
      if (minute === 12 * 60) assert.ok(v[1] > 0 && v[2] > 0);
      if (minute === 0) assert.ok(v[1] < 0);
    }
    minHours = Math.min(minHours, intervals / 6);
    maxHours = Math.max(maxHours, intervals / 6);
  }
  assert.ok(minHours > 9 && minHours < 11 && maxHours > 13 && maxHours < 15);
});

test("boat is an opt-in chunk endpoint, not part of the legacy map manifest", async (t) => {
  const off = await start(0),
    on = await start(0, true);
  t.after(() => {
    off.close();
    on.close();
  });
  const url = (s) => "http://127.0.0.1:" + s.address().port + "/";
  assert.equal(on.address().address, "127.0.0.1");
  const manifest = async (s) => (await fetch(url(s) + "manifest.json")).json();
  assert.deepEqual(await manifest(off), await manifest(on));
  assert.equal((await fetch(url(off) + "vessel.glb?chunk=0")).status, 404);
  for (const p of [
    "vessel.glb",
    "vessel.glb?chunk=-1",
    "vessel.glb?chunk=0&x=1",
    "usv-0.glb",
    "parts.json",
    "history.json",
  ]) {
    assert.equal((await fetch(url(on) + p)).status, 404);
  }
  const endpoint = url(on) + "vessel.glb?chunk=";
  assert.equal(
    (
      await fetch(endpoint + "0", {
        headers: { Origin: "https://example.test" },
      })
    ).status,
    403,
  );
  const glb = "out/m11/usv-0.glb";
  if (!existsSync(glb)) {
    assert.equal((await fetch(endpoint + "0")).status, 503);
    return;
  }
  const expected = readFileSync(glb),
    parts = [];
  for (let i = 0; i < Math.ceil(expected.length / 131072); i++) {
    const r = await fetch(endpoint + i, {
      headers: { Origin: "http://tauri.localhost" },
    });
    assert.equal(
      r.headers.get("access-control-allow-origin"),
      "http://tauri.localhost",
    );
    assert.equal(r.status, 200);
    const b = Buffer.from(await r.arrayBuffer());
    assert.ok(b.length <= 131072);
    parts.push(b);
  }
  assert.deepEqual(Buffer.concat(parts), expected);
  assert.equal((await fetch(endpoint + parts.length)).status, 416);
});
