import * as T from "three";
import { place, bearing } from "../../packages/geo/library";
import { createBoat } from "../../packages/geo/motion";
import { boatVisuals } from "../../apps/desktop/src/wake";

// Drive the desktop boat at a fixed timestep for a repeatable, local review.
export async function trial(world, renderer, env, samples, pool = false) {
  const boat = createBoat(world.g, world.roads, world.craft.shape, "hydro");
  const sync = boatVisuals(world, boat, renderer);
  const b = boat.b;
  Object.assign(b, { x: -55, z: 183, yaw: -Math.PI / 2, exists: true });
  if (pool) {
    const [x, z] = place(-5.25, 25.9);
    Object.assign(b, { x, z, yaw: bearing - Math.PI / 2 });
  }
  const cam = new T.PerspectiveCamera(43, 16 / 9, 0.08, 3600);
  const el = (id) => document.getElementById(id);
  el("date").value = "2026-11-21";
  el("hour").value = "860";
  el("weather").value = "2";
  el("waves").value = "0.35";
  el("date").onchange();
  renderer.setSize(pool ? 1280 : 960, pool ? 720 : 540);
  const frames = [];
  let x = b.x,
    z = b.z;
  const fps = 24;
  const lead = pool ? 5 : 0;
  for (let i = 0; i < fps * (14 + lead); i++) {
    const t = i / fps - lead;
    boat.advance(
      1 / fps,
      t >= 0.25 && t < 6 ? (t > 5 ? 0.35 : 1) : 0,
      t >= 3.1 && t < 5.85 ? 1 : 0,
      true,
    );
    // Keep the observation camera continuous between the 15 Hz emission points.
    x += 0.116 * (b.x - x);
    z += 0.116 * (b.z - z);
    if (
      samples &&
      !(pool && [0, 51, 88, 99].includes(i)) &&
      ![0, 36, 72, 107, 129, 157, 184, 200, 226, 335].includes(i - fps * lead)
    )
      continue;
    cam.position.set(x - 1.7, 6.7, z + 6.1);
    cam.lookAt(x, 0, z);
    if (pool) {
      const k = T.MathUtils.smootherstep(t, -5, 1);
      const [A, B] = place(1.6, 42);
      cam.position.set(
        T.MathUtils.lerp(A, x - 1.18, k),
        T.MathUtils.lerp(4.18, 6.28, k),
        T.MathUtils.lerp(B, z + 6.23, k),
      );
      const [u, v] = place(0, 5);
      cam.lookAt(
        T.MathUtils.lerp(u, x, k),
        3.58 * (1 - k),
        T.MathUtils.lerp(v, z, k),
      );
    }
    const wave = env.update((t + lead) * 1000, cam);
    sync((t + lead) * 1000, wave);
    world.library?.update(cam);
    world.banks.update(cam, 1);
    renderer.render(world.scene, cam);
    if (renderer.getContext().getError() !== 0) throw Error("WebGL");
    await window.captureFrame(
      i,
      renderer.domElement.toDataURL("image/jpeg", 0.96),
    );
    frames.push({
      frame: i,
      x: b.x,
      z: b.z,
      speed: b.speed,
      active: world.water.material.uniforms.wakePatch.value.w,
    });
  }
  return frames;
}
