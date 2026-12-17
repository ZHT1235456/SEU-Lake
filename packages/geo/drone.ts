import { bearing, place, terraceTop } from "./library.ts";

// The location is an illustrative display point on a level part of the
// forecourt. The footage was recorded indoors and provides no georeference.
const u = 7,
  v = -9.6;
const [x, z] = place(u, v);
const [ex, ez] = place(u - 0.53, v + 0.626);
const thick = 0.008;
const y = terraceTop + thick;
export const droneSite = {
  foot: [x, y, z] as [number, number, number],
  bearing,
  thick,
  target: [x, y + 0.143, z] as [number, number, number],
  eye: [ex, y + 0.608, ez] as [number, number, number],
  fov: 32,
  name: "月牙湾 · 无人机",
};
