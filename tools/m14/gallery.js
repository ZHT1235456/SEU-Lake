import * as T from "three";
import "../m12/trace.js";
import { source, fineModel } from "../../apps/desktop/src/source";
import { environment } from "../../apps/desktop/src/environment";
import { makeWorld } from "../../apps/desktop/src/scene";
import { vessel } from "../../apps/desktop/src/vessel";

window.prime = async (data) => {
  await fineModel(data.upgrade, true);
};
window.gallery = async (data, shots) => {
  const craft = await vessel(data);
  if (craft.detail !== "精细") throw Error("Missing validated model");
  const { config } = await source();
  const w = await makeWorld(config, "m11", craft);
  await w.details;
  const el = (id) => document.getElementById(id);
  const renderer = new T.WebGLRenderer({
    antialias: true,
    preserveDrawingBuffer: true,
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const env = environment(w, renderer);
  const result = [];
  for (const shot of shots) {
    const [width, height] = shot.frame;
    renderer.setSize(width, height);
    const camera = new T.PerspectiveCamera(
      shot.vfov,
      width / height,
      0.08,
      3600,
    );
    camera.position.fromArray(shot.eye);
    if (shot.target) camera.lookAt(...shot.target);
    else
      camera.rotation.set(
        (shot.pitch * Math.PI) / 180,
        (-shot.heading * Math.PI) / 180,
        ((shot.roll || 0) * Math.PI) / 180,
        "YXZ",
      );
    const clock = shot.clock;
    el("date").value =
      shot.date || (shot.second === undefined ? "2026-07-14" : "2026-12-14");
    el("hour").value = String(
      +clock.slice(0, 2) * 60 +
        Number(clock.slice(2, 4)) +
        Math.floor((Number(clock.slice(4)) + (shot.second || 0)) / 60),
    );
    el("rate").value = "0";
    el("weather").value = String(shot.weather);
    el("date").onchange();
    w.key.target.position.copy(camera.position);
    w.key.target.position.y = 0;
    env.update(0, camera);
    w.key.position.copy(w.key.target.position).addScaledVector(w.sun, 100);
    renderer.shadowMap.needsUpdate = true;
    w.trees.meadow.visible = camera.position.y < 300;
    w.banks.update(camera, 1);
    renderer.render(w.scene, camera);
    result.push({
      ...shot,
      date: el("date").value,
      time: el("stamp").textContent,
      season: el("season").textContent,
      sun: w.sun.toArray(),
      matrix: camera.matrixWorld.toArray(),
      projection: camera.projectionMatrix.toArray(),
      triangles: renderer.info.render.triangles,
      draws: renderer.info.render.calls,
      gl: renderer.getContext().getError(),
      image: renderer.domElement.toDataURL("image/jpeg", 0.95),
    });
  }
  return { revision: craft.revision, sha: craft.sha, frames: result };
};
