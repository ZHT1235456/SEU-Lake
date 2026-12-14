import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { rig } from "../../packages/vessel/rig";
import { numbers } from "../../apps/desktop/src/vessel";

window.profileStart = async (data) => {
  const binary = Uint8Array.from(atob(data.bytes), (c) =>
    c.charCodeAt(0),
  ).buffer;
  const timings = [];
  for (let i = 0; i < 4; i++) {
    const start = performance.now();
    const { scene } = await new GLTFLoader().parseAsync(binary, "");
    const loaded = performance.now();
    const state = rig(scene, data.spec);
    const rigged = performance.now();
    const paint = numbers(state.root);
    paint("3");
    const ready = performance.now();
    paint("17");
    const changed = performance.now();
    timings.push({
      parse: loaded - start,
      rig: rigged - loaded,
      label: ready - rigged,
      change: changed - ready,
    });
  }
  return timings;
};
