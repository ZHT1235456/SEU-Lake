import * as T from "three";
import { createBoat } from "../../packages/geo/motion";
import { boatVisuals } from "../../apps/desktop/src/wake";

// Drive the desktop boat at a fixed timestep for a repeatable, local review.
export async function trial(world, renderer, env, samples) {
  const boat = createBoat(world.g, world.roads, world.craft.shape, "hydro");
  const sync = boatVisuals(world, boat);
  const b = boat.b;
  Object.assign(b, { x: -55, z: 183, yaw: -Math.PI / 2, exists: true });
  const cam = new T.PerspectiveCamera(43, 16 / 9, 0.08, 3600);
  const el = (id) => document.getElementById(id);
  el("date").value = "2026-11-21";
  el("hour").value = "860";
  el("weather").value = "2";
  el("waves").value = "0.35";
  el("date").onchange();
  renderer.setSize(960, 540);
  const frames = [];
  let x = b.x,
    z = b.z;
  const fps = 24;
  for (let i = 0; i < fps * 14; i++) {
    const t = i / fps;
    boat.advance(
      1 / fps,
      t >= 0.25 && t < 6 ? (t > 5 ? 0.35 : 1) : 0,
      t >= 3.1 && t < 5.85 ? 1 : 0,
      true,
    );
    // Keep the observation camera continuous between the 15 Hz emission points.
    x += 0.116 * (b.x - x);
    z += 0.116 * (b.z - z);
    if (samples && ![0, 36, 72, 107, 129, 157, 184, 200, 226, 335].includes(i))
      continue;
    cam.position.set(x - 1.7, 6.7, z + 6.1);
    cam.lookAt(x, 0, z);
    const wave = env.update(t * 1000, cam);
    sync(t * 1000, wave);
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
