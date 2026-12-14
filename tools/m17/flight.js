import * as T from "three";
import { boatVisuals } from "../../apps/desktop/src/wake";
import { createBoat } from "../../packages/geo/motion";

// Follow a band over open water. Compare neighbouring frames in display space.
// Fixed-camera rows isolate surface motion from translation of the viewpoint.
export async function flight(world, renderer, env) {
  const cam = new T.PerspectiveCamera(56, 16 / 9, 0.08, 3600);
  const boat = createBoat(world.g, world.roads, world.craft.shape);
  const sync = boatVisuals(world, boat);
  renderer.setSize(960, 540);
  const gl = renderer.getContext(),
    W = 336,
    H = 82,
    pixels = new Uint8Array(W * H * 4);
  const el = (id) => document.getElementById(id);
  const results = [];
  for (const [name, y, pitch, weather, speed] of [
    ["bank", 3.5, 6, 2, 0],
    ["flight", 8, 10, 2, 12],
    ["high", 37, 44, 2, 12],
    ["sun", 12, 16, 0, 12],
    ["sunStill", 12, 16, 0, 0],
    ["overhead", 720, 89, 2, 12],
  ]) {
    el("weather").value = String(weather);
    el("hour").value = "649";
    el("date").value = "2026-12-14";
    el("date").onchange();
    const histogram = new Uint32Array(256);
    let count = 0,
      sum = 0,
      large = 0,
      previous = null,
      mean = 0,
      bias = 0,
      maxBias = 0,
      image;
    for (let i = 0; i < 20; i++) {
      const t = i / 30;
      cam.position.set(y > 600 ? -40 : -63, y, 184 + t * speed);
      cam.rotation.set((-pitch * Math.PI) / 180, -Math.PI / 2, 0, "YXZ");
      sync(1000 * t, env.update(1000 * t, cam));
      world.banks.update(cam, 1);
      renderer.render(world.scene, cam);
      gl.readPixels(
        (960 - W) / 2,
        270 - H / 2,
        W,
        H,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        pixels,
      );
      if (gl.getError()) throw Error("Flight WebGL error");
      if (i === 3) image = renderer.domElement.toDataURL("image/jpeg", 0.96);
      const row = new Uint8Array(W * H);
      let value = 0;
      for (let k = 0; k < row.length; k++) {
        const j = 4 * k;
        value += row[k] = Math.round(
          0.21 * pixels[j] + 0.72 * pixels[j + 1] + 0.07 * pixels[j + 2],
        );
        if (!previous) continue;
        const d = Math.abs(row[k] - previous[k]);
        histogram[d]++;
        sum += d;
        count++;
        if (d >= 32) large++;
      }
      value /= row.length;
      if (previous) maxBias = Math.max(maxBias, Math.abs(value - bias));
      mean += value;
      bias = value;
      previous = row;
    }
    let n = 0,
      p99 = 0;
    for (; p99 < 255; p99++) if ((n += histogram[p99]) >= count * 0.99) break;
    const round = (n) => Number(n.toFixed(4));
    results.push({
      name,
      y,
      pitch,
      weather,
      speed,
      mean: round(mean / 20),
      maxBias: round(maxBias),
      delta: round(sum / count),
      p99,
      largePercent: round((100 * large) / count),
      image,
    });
  }
  return results;
}
