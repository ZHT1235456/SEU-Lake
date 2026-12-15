import * as T from "three";
import { wakePass } from "../../apps/desktop/src/wake-gpu";
import { wakeField, resolution } from "../../packages/geo/wake";
import { formation } from "../../packages/vessel/formation";
import { propEffort, trackHz, trackSeconds } from "../../packages/geo/motion";
window.compare = () => {
  const renderer = new T.WebGLRenderer({
    antialias: true,
    logarithmicDepthBuffer: true,
  });
  const gpu = wakePass(renderer),
    ref = wakeField(1.1, 0.48),
    sim = formation();
  const lines = sim.state.map(() => []),
    data = new Uint8Array(resolution * resolution * 4),
    report = [];
  for (const p of ["楔形", "横队", "纵队"]) {
    sim.change(p);
    sim.advance(16, (state, k) => {
      if (k % (60 / trackHz)) return;
      state.forEach((s, i) => {
        lines[i].unshift([
          s.x,
          s.z,
          s.yaw,
          Math.hypot(s.u, s.v),
          propEffort(s),
          k / (60 / trackHz),
          s.port,
          s.starboard,
        ]);
        if (lines[i].length > trackHz * trackSeconds) lines[i].pop();
      });
    });
    ref.update([], 0, undefined, lines);
    ref.update([], 0, undefined, lines, gpu);
    gpu.render();
    renderer.readRenderTargetPixels(
      gpu.target,
      0,
      0,
      resolution,
      resolution,
      data,
    );
    const energy = [0, 0, 0],
      absolute = [0, 0, 0],
      mass = [0, 0, 0];
    for (let i = 0; i < data.length; i++) {
      const j = i % 4;
      if (j === 3) continue;
      energy[j] += ref.data[i];
      mass[j] += data[i];
      absolute[j] += Math.abs(ref.data[i] - data[i]);
    }
    report.push({
      pattern: p,
      ref: energy,
      gpu: mass,
      relative: absolute.map((v, i) => +(v / energy[i]).toFixed(5)),
      gl: renderer.getContext().getError(),
    });
  }
  return report;
};
