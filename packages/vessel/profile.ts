import type { PartSpec } from "./rig.ts";

// Closed, default equipment. A virtual rearrangement of sensors does not
// change the waterline or turn a cable into a new collision hull.
export function profile(parts: PartSpec[]) {
  const hull = parts.find((p) => p.id === "Hull");
  if (!hull) throw Error("缺少艇壳");
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (const part of parts)
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], part.origin[i] + part.bounds[0][i]);
      max[i] = Math.max(max[i], part.origin[i] + part.bounds[1][i]);
    }
  const length = max[2] - min[2],
    width = max[0] - min[0],
    centre = (min[2] + max[2]) / 2;
  if (!(length > 0.85 && length < 1.5 && width > 0.3 && width < 0.8))
    throw Error("艇型尺寸待检查");
  const keel = -(hull.origin[1] + hull.bounds[0][1]);
  const camera = parts.find((p) => p.id === "BowCamera");
  const draft = keel * 0.72;
  // Five overlapping discs cover the five rectangular sections even at the corners.
  const step = length / 5,
    radius = Math.hypot(width / 2, step / 2) + 0.012;
  return {
    length,
    width,
    centre,
    radius,
    draft,
    heave: keel - draft,
    probes: [-2, -1, 0, 1, 2].map((i) => i * step),
    clearance: width * 0.85,
    eye: [
      (camera?.origin[1] ?? 0) + (camera?.bounds[1][1] ?? max[1]) + 0.024,
      (camera?.origin[2] ?? min[2]) +
        (camera?.bounds[0][2] ?? 0) -
        centre -
        0.005,
    ],
  };
}
export type Profile = ReturnType<typeof profile>;
