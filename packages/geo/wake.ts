import { trackHz, trackSeconds, type TrackSample } from "./motion.ts";

// Local patch in metres. The grid moves by whole pixels, while wave centres
// stay at the original emission positions, even when the helm changes.
export const spacing = 0.05,
  resolution = 600;
const scale = 1 / spacing;
// Short packets of progressively closer crests. Keep the radial profile
// identical in the CPU reference and the instanced render pass.
export const folds = [
  [0, 0.056, 0.58],
  [0.244, 0.052, 0.94],
  [0.453, 0.052, 0.83],
  [0.635, 0.048, 0.59],
  [0.793, 0.046, 0.31],
];
const crest = Float32Array.from({ length: 1024 }, (_, i) => {
  const d = (i / 1024) * 1.1 - 0.18;
  return folds.reduce(
    (h, [offset, w, gain]) => h + gain * Math.exp(-(((d - offset) / w) ** 2)),
    0,
  );
});
export function wakeField(length: number, width: number) {
  const data = new Uint8Array(resolution * resolution * 4);
  // R is the wave height, G the aerated prop wash, B the darker disturbed water.
  function ring(
    x: number,
    y: number,
    r: number,
    amplitude: number,
    aftX: number,
    aftZ: number,
    bias: number,
  ) {
    const outer = r + 0.18 * scale,
      inner = Math.max(0, r - 0.92 * scale);
    const end = Math.min(resolution - 1, Math.floor(y + outer));
    for (let row = Math.max(0, Math.ceil(y - outer)); row <= end; row++) {
      const dy2 = (row - y) ** 2;
      const dx = Math.sqrt(Math.max(0, outer * outer - dy2));
      const gap = Math.sqrt(Math.max(0, inner * inner - dy2));
      const last = Math.min(resolution - 1, Math.floor(x + dx));
      const skip = Math.ceil(x + gap);
      for (let col = Math.max(0, Math.ceil(x - dx)); col <= last; col++) {
        if (col > x - gap && col < skip) {
          col = skip;
          if (col > last) break;
        }
        const distance = Math.sqrt((col - x) ** 2 + dy2);
        const d = r - distance;
        const behind =
          ((col - x) * aftX + (row - y) * aftZ) / Math.max(0.001, distance);
        const envelope =
          1 - bias + bias * Math.max(0, 1 - 2.45 * (behind - 0.53) ** 2) ** 2;
        const h =
          crest[
            Math.min(
              1023,
              Math.max(0, ((d * spacing + 0.18) * (1024 / 1.1)) | 0),
            )
          ];
        const idx = 4 * (row * resolution + col);
        data[idx] = Math.min(255, data[idx] + amplitude * envelope * h + 0.5);
      }
    }
  }

  function wash(x: number, y: number, r: number, foam: number, slick: number) {
    const end = Math.min(resolution - 1, Math.floor(y + r));
    for (let j = Math.max(0, Math.ceil(y - r)); j <= end; j++) {
      const dy2 = (j - y) ** 2;
      const right = Math.min(resolution - 1, Math.floor(x + r));
      for (let i = Math.max(0, Math.ceil(x - r)); i <= right; i++) {
        const f = 1 - ((i - x) ** 2 + dy2) / (r * r);
        if (f <= 0) continue;
        const k = 4 * (j * resolution + i);
        data[k + 1] = Math.min(255, data[k + 1] + f ** 4 * foam + 0.5);
        data[k + 2] = Math.min(255, data[k + 2] + f * f * slick + 0.5);
      }
    }
  }
  const origin = { x: 0, z: 0 };
  function update(
    track: readonly TrackSample[],
    age: number,
    current = { east: 0, north: 0 },
    tracks: readonly (readonly TrackSample[])[] = [track],
    writer?: { ring: typeof ring; wash: typeof wash },
  ) {
    if (!tracks.some((path) => path.some((p) => Math.abs(p[3]) > 0.09)))
      return false;
    const center = (last: boolean) => {
      const p = [0, 0];
      let n = 0;
      for (const path of tracks)
        if (path.length) {
          const q = path[last ? path.length - 1 : 0];
          p[0] += q[0];
          p[1] += q[1];
          n++;
        }
      return [p[0] / n, p[1] / n];
    };
    const newest = center(false),
      oldest = center(true);
    // Bias the patch towards older sources which have wider rings.
    origin.x =
      (Math.round((0.36 * newest[0] + 0.64 * oldest[0]) * scale) -
        resolution / 2) *
      spacing;
    origin.z =
      (Math.round((0.36 * newest[1] + 0.64 * oldest[1]) * scale) -
        resolution / 2) *
      spacing;
    if (!writer) data.fill(0);
    const ridge = writer?.ring ?? ring,
      prop = writer?.wash ?? wash;
    for (const track of tracks)
      for (let i = 0; i < track.length; i++) {
        const p = track[i],
          q = track[i + 1] ?? p;
        // Only the narrow prop wash is continuous. Ring packets are emitted
        // at fixed simulation ticks, never relative to the moving array head.
        const count = i + 1 < track.length ? 2 : 1;
        for (let k = 0; k < count; k++) {
          const t = k * 0.5;
          const speed = p[3] + t * (q[3] - p[3]),
            v = Math.abs(speed);
          if (v <= 0.09) continue;
          const a = age + (i + t) / trackHz;
          const fade = Math.max(0, 1 - a / trackSeconds);
          const yaw = p[2] + t * (q[2] - p[2]);
          const aft = Math.sin(yaw) * Math.sign(speed),
            south = Math.cos(yaw) * Math.sign(speed);
          const x = p[0] + t * (q[0] - p[0]) + current.east * a,
            z = p[1] + t * (q[1] - p[1]) - current.north * a;
          const dx = (x - origin.x) * scale - 0.5,
            dz = (z - origin.z) * scale - 0.5;
          const power = Math.min(1, (v - 0.09) / 2.3);
          const effort = p[4] ?? power;
          const jitter =
            0.88 +
            0.09 * Math.sin(x * 5.1 + z * 3.8) +
            0.09 * Math.sin(x * 2.4 - z * 6.6);
          // Radiating wavelets are strongest on the two curved shoulders.
          // During a slow manoeuvre they spread nearly all the way around.
          // A continuous moving source here previously drew two rigid rails.
          const tick = p[5];
          if (k === 0 && (tick === undefined || tick % 6 === 0)) {
            const drift = Math.sin(1.73 * x + 0.83 * z);
            const radius =
              width * 0.5 +
              ((0.56 + 0.223 * v + 0.073 * drift) * a) / (1 + 0.082 * a);
            const amplitude =
              ((45 + 85 * power) *
                Math.min(1, (v - 0.09) / 0.48) *
                fade ** 0.78 *
                jitter) /
              (1 + 0.3 * a);
            ridge(
              dx + 0.18 * length * scale * aft,
              dz + 0.18 * length * scale * south,
              radius * scale,
              amplitude,
              aft,
              south,
              Math.min(1, Math.max(0, (v - 0.36) / 0.86)),
            );
          }
          const stern = (length * 0.49 + 0.09 * a) * scale;
          const drift =
            (0.019 + 0.054 * a) * scale * Math.sin(4 * x - 7 * z + a);
          prop(
            dx + stern * aft + south * drift,
            dz + stern * south - aft * drift,
            (width * 0.56 + 0.25 * a) * scale,
            102 *
              v *
              effort ** 1.6 *
              Math.max(0, 1 - a / (0.44 + 0.49 * effort)) ** 1.8 *
              jitter,
            31 * v * power * fade ** 2 * jitter,
          );
        }
      }
    return true;
  }
  return { data, origin, update };
}
