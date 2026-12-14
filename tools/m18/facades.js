import * as T from "three";
import { boatVisuals } from "../../apps/desktop/src/wake";
import { createBoat } from "../../packages/geo/motion";
// Move parallel to the facade by a small fraction of a projected pixel per frame.
export function facades(world, renderer, env) {
  const cam = new T.PerspectiveCamera(35, 16 / 9, 0.08, 3600);
  const sync = boatVisuals(
    world,
    createBoat(world.g, world.roads, world.craft.shape),
  );
  renderer.setSize(1280, 720);
  const gl = renderer.getContext(),
    results = [];
  document.getElementById("weather").value = "2";
  document.getElementById("date").value = "2026-12-14";
  document.getElementById("hour").value = "649";
  document.getElementById("date").onchange();
  for (const [name, x, y, z, dx, dy, dz, w, h] of [
    ["campus", -7, 36, 184, -140, 15, 184, 420, 94],
    ["distant", 150, 76, 195, -140, 15, 195, 254, 57],
    ["hall", -158, 76, 170, 61, 40, 170, 88, 133],
    ["tower", -299, 102, 177, 61, 40, 177, 50, 81],
    ["glass", -103, 24, 162, 13, 16.5, 162, 201, 68],
  ]) {
    const a = new Uint8Array(w * h * 4),
      prev = new Uint8Array(w * h);
    let sum = 0,
      n = 0,
      jump = 0,
      image;
    for (let i = 0; i < 24; i++) {
      cam.position.set(x, y, z + i * 0.023);
      cam.lookAt(dx, dy, dz + i * 0.023);
      sync(0, env.update(0, cam));
      world.banks.update(cam, 1);
      renderer.render(world.scene, cam);
      gl.readPixels(
        Math.floor(640 - w / 2),
        Math.floor(360 - h / 2),
        w,
        h,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        a,
      );
      if (gl.getError()) throw Error("WebGL error");
      if (i === 3) image = renderer.domElement.toDataURL("image/jpeg", 0.96);
      for (let j = 0; j < w * h; j++) {
        const k = 4 * j,
          lum = Math.round(0.21 * a[k] + 0.72 * a[k + 1] + 0.07 * a[k + 2]);
        if (i) {
          const d = Math.abs(lum - prev[j]);
          sum += d;
          n++;
          if (d >= 24) jump++;
        }
        prev[j] = lum;
      }
    }
    results.push({
      name,
      w,
      h,
      delta: +(sum / n).toFixed(4),
      jumpPercent: +((jump * 100) / n).toFixed(4),
      image,
    });
  }
  return results;
}
