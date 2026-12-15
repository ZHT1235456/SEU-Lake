import { facades } from "../m18/facades";
import { flight } from "../m17/flight";
import { trial } from "./trial";
import * as T from "three";
import { source } from "../../apps/desktop/src/source";
import { environment } from "../../apps/desktop/src/environment";
import { makeWorld } from "../../apps/desktop/src/scene";
import { vessel } from "../../apps/desktop/src/vessel";
window.renderField = async ({
  shots,
  textures,
  boat,
  wake,
  samples,
  pool,
  survey,
  facade,
}) => {
  const { config } = await source(),
    craft = await vessel(boat);
  const world = await makeWorld(config, "m11", craft, textures);
  await world.details;
  const renderer = new T.WebGLRenderer({
    antialias: true,
    logarithmicDepthBuffer: true,
    preserveDrawingBuffer: true,
  });
  renderer.setSize(1280, 720);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  const env = environment(world, renderer);
  if (facade) return facades(world, renderer, env);
  if (survey) return flight(world, renderer, env);
  if (wake) return trial(world, renderer, env, samples, pool);
  const el = (id) => document.getElementById(id);
  const result = [];
  for (const {
    key,
    angles,
    eye,
    vfov,
    weather = 2,
    hour = 649,
    date = "2026-12-14",
  } of shots) {
    const cam = new T.PerspectiveCamera(vfov, 16 / 9, 0.08, 3600);
    cam.position.fromArray(eye);
    cam.rotation.set(
      (angles[1] * Math.PI) / 180,
      (-angles[0] * Math.PI) / 180,
      (angles[2] * Math.PI) / 180,
      "YXZ",
    );
    el("date").value = date;
    el("hour").value = String(hour);
    el("rate").value = "0";
    el("waves").value = "0.8";
    el("weather").value = String(weather);
    el("date").onchange();
    world.key.target.position.copy(cam.position);
    world.key.target.position.y = 0;
    env.update(0, cam);
    world.key.position
      .copy(world.key.target.position)
      .addScaledVector(world.sun, 100);
    renderer.shadowMap.needsUpdate = true;
    world.banks.update(cam, 1);
    world.library?.update(cam);
    world.field?.update(cam);
    renderer.render(world.scene, cam);
    result.push({
      key,
      eye,
      angles,
      vfov,
      weather,
      hour,
      date,
      matrix: cam.matrixWorld.toArray(),
      projection: cam.projectionMatrix.toArray(),
      triangles: renderer.info.render.triangles,
      draws: renderer.info.render.calls,
      gl: renderer.getContext().getError(),
      image: renderer.domElement.toDataURL("image/jpeg", 0.96),
    });
  }
  return result;
};
