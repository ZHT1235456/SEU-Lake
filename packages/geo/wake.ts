import { trackHz, trackSeconds, type TrackSample } from "./motion.ts";

// Local patch in metres. The grid moves by whole pixels, while wave centres
// stay at the original emission positions, even when the helm changes.
export const spacing = 0.05,
  resolution = 600;
const scale = 1 / spacing;
// A narrow leading ridge and two weaker crests behind it. Sample the same
// profile for every source instead of evaluating exponentials per pixel.
const crest = Float32Array.from({ length: 1024 }, (_, i) => {
  const s = (i / 1024) * 1.1 - 0.18;
  return (
    Math.exp(-((s / 0.063) ** 2)) +
    0.66 * Math.exp(-(((s - 0.31) / 0.092) ** 2)) +
    0.33 * Math.exp(-(((s - 0.66) / 0.12) ** 2))
  );
});
export function wakeField(length: number, width: number) {
  const data = new Uint8Array(resolution * resolution * 4);
  // R is the wave height, G the aerated prop wash, B the darker disturbed water.
  function ring(x: number, y: number, r: number, amplitude: number) {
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
        const d = r - Math.sqrt((col - x) ** 2 + dy2);
        const h =
          crest[
            Math.min(
              1023,
              Math.max(0, ((d * spacing + 0.18) * (1024 / 1.1)) | 0),
            )
          ];
        const idx = 4 * (row * resolution + col);
        data[idx] = Math.min(255, data[idx] + amplitude * h + 0.5);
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
        // Insert midpoints at speed to prevent scalloping on straight runs.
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
          const r = (width * 0.35 + a * (0.76 + 0.17 * v)) * scale;
          const jitter =
            0.88 +
            0.09 * Math.sin(x * 5.1 + z * 3.8) +
            0.09 * Math.sin(x * 2.4 - z * 6.6);
          ridge(
            dx - 0.32 * length * scale * aft,
            dz - 0.32 * length * scale * south,
            r,
            ((17 + v * 11) * power * fade ** 1.1 * jitter) / (1 + 0.57 * a),
          );
          const stern = length * 0.49 * scale;
          prop(
            dx + stern * aft,
            dz + stern * south,
            (width * 0.61 + 0.32 * a) * scale,
            35 * v * power * Math.max(0, 1 - a / 0.43) ** 2 * jitter,
            29 * v * power * fade ** 2 * jitter,
          );
        }
      }
    return true;
  }
  return { data, origin, update };
}
