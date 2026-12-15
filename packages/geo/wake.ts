import hydro from "../vessel/hydro.json" with { type: "json" };
import { trackHz, trackSeconds, type TrackSample } from "./motion.ts";

// Local patch in metres. The grid moves by whole pixels, while wave centres
// stay at the original emission positions, even when the helm changes.
export const spacing = 1 / 32,
  resolution = 960;
const scale = 1 / spacing;
// Short packets of progressively closer crests. Keep the radial profile
// identical in the CPU reference and the instanced render pass.
export const folds = [
  [0, 0.041, 0.51],
  [0.202, 0.036, 0.87],
  [0.374, 0.034, 1.0],
  [0.522, 0.033, 0.71],
  [0.652, 0.031, 0.43],
  [0.77, 0.03, 0.18],
];
// Emitted groups broaden as they travel. Use the same scale in the shader.
export const initialSpread = 0.78,
  dispersion = 0.135,
  maxSpread = 1.12;
const crest = Float32Array.from({ length: 1024 }, (_, i) => {
  const d = (i / 1024) * 1.1 - 0.18;
  return folds.reduce(
    (h, [offset, w, gain]) => h + gain * Math.exp(-(((d - offset) / w) ** 2)),
    0,
  );
});
// A deterministic one-tick variation in arrival time prevents a procession
// of identical crests. Absolute ticks make this reproducible during replay.
function emits(tick: number | undefined) {
  if (tick === undefined) return true;
  const group = Math.round(tick / 5);
  return tick === group * 5 + Math.round(1.31 * Math.sin(group * 2.4));
}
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
    const spread = Math.min(
      maxSpread,
      initialSpread + dispersion * r * spacing,
    );
    const outer = r + 0.18 * scale * spread,
      inner = Math.max(0, r - 0.92 * scale * spread);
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
        const behind =
          ((col - x) * aftX + (row - y) * aftZ) / Math.max(0.001, distance);
        const d = (r - distance) / (spread * (0.84 + 0.16 * behind * behind));
        const envelope =
          1 - bias + bias * Math.max(0, 1 - 1.64 * (behind - 0.65) ** 2) ** 2;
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
    if (
      !tracks.some((path) =>
        path.some(
          (p) =>
            Math.abs(p[3]) > 0.09 ||
            Math.max(Math.abs(p[6] ?? 0), Math.abs(p[7] ?? 0)) > 1,
        ),
      )
    )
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
          const port = p[6],
            starboard = p[7],
            twin = port !== undefined && starboard !== undefined;
          if (v <= 0.09 && !twin) continue;
          const a = age + (i + t) / trackHz;
          const fade = Math.max(0, 1 - a / trackSeconds);
          const dyaw = q[2] - p[2];
          const yaw = p[2] + t * Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
          const aft = Math.sin(yaw) * Math.sign(speed),
            south = Math.cos(yaw) * Math.sign(speed);
          // Jitter is fixed at emission. Uniform flow translates the source
          // without causing it to reorient or pulse as it crosses the lake.
          const x = p[0] + t * (q[0] - p[0]),
            z = p[1] + t * (q[1] - p[1]);
          const dx = (x + current.east * a - origin.x) * scale - 0.5,
            dz = (z - current.north * a - origin.z) * scale - 0.5;
          const power = Math.min(1, Math.max(0, (v - 0.09) / 2.3));
          const effort = p[4] ?? power;
          const jitter =
            0.875 +
            0.21 * Math.sin(x * 5.1 + z * 3.8) +
            0.135 * Math.sin(x * 2.4 - z * 6.6);
          // Spread short transverse arcs from the hull's past positions.
          // A little scattering breaks the repeated pattern on straight runs.
          const tick = p[5];
          const differential = twin
            ? (starboard - port) / (hydro.thrustForwardN + hydro.thrustReverseN)
            : 0;
          if (v > 0.09 && k === 0 && emits(tick)) {
            const drift = Math.sin(1.73 * x + 0.83 * z);
            const radius =
              width * 0.5 +
              ((0.56 + 0.222 * v + 0.125 * drift) * a) / (1 + 0.082 * a);
            const amplitude =
              ((56 + 92 * power) *
                Math.min(1, (v - 0.09) / 0.48) *
                fade ** 0.64 *
                jitter) /
              (1 + 0.3 * a);
            const angle =
              0.33 * Math.sin(3.3 * x - 1.9 * z) + 0.64 * differential;
            const cs = Math.cos(angle),
              sn = Math.sin(angle);
            ridge(
              dx + 0.18 * length * scale * aft,
              dz + 0.18 * length * scale * south,
              radius * scale,
              amplitude,
              aft * cs - south * sn,
              south * cs + aft * sn,
              0.91 * Math.min(1, Math.max(0, (v - 0.36) / 0.86)),
            );
            // Shorter secondary arcs leave the transom, overlap the
            // primary group and remain visible in the disturbed water.
            const side =
              width * (0.24 * Math.sin(5 * z + 4 * x) + 0.32 * differential);
            ridge(
              dx + scale * (0.47 * length * aft + side * south),
              dz + scale * (0.47 * length * south - side * aft),
              (0.17 + (0.45 + 0.119 * v - 0.105 * drift) * a) * scale,
              (amplitude * (0.78 + 0.27 * drift)) / (1 + 0.37 * a),
              aft * cs + south * sn,
              south * cs - aft * sn,
              0.62,
            );
          }
          // Displaced water outlasts the bubbles. It damps the small
          // wind waves even when both motors have just been cut.
          if (power > 0) {
            const stern = (length * 0.49 + 0.085 * a) * scale;
            const drift =
              (0.016 + 0.043 * a) * scale * Math.sin(4 * x - 7 * z + a);
            prop(
              dx + stern * aft + south * drift,
              dz + stern * south - aft * drift,
              (width * 0.55 + 0.231 * a) * scale,
              0,
              26 * v * power * fade ** 1.65 * jitter,
            );
          }
          // With signed thrust we can show one jet, differential turns,
          // reversing and pivoting. Older tracks contain only total effort.
          if (a > 0.46) continue;
          const ax = Math.sin(yaw),
            az = Math.cos(yaw);
          for (let side = -1; side <= 1; side += 2) {
            const force = twin
              ? side < 0
                ? port + ((q[6] ?? port) - port) * t
                : starboard + ((q[7] ?? starboard) - starboard) * t
              : 0;
            const drive = twin
              ? Math.min(
                  1,
                  Math.abs(force) /
                    (force < 0 ? hydro.thrustReverseN : hydro.thrustForwardN),
                )
              : effort;
            if (drive < 0.03) continue;
            // In straight running the wash mixes rapidly into the inflow.
            // Retain one longer jet during a strong differential turn.
            const inflow = power * (1 - Math.abs(differential));
            const life = 0.125 + (0.335 - 0.137 * inflow) * drive,
              f = 1 - a / life;
            if (f <= 0) continue;
            const sign = Math.sign(twin ? force : speed);
            const jet =
              length * 0.475 * (twin ? 1 : sign) +
              sign * (0.027 + a * (0.24 + 0.47 * drive));
            const cross =
              side * (Math.min(hydro.armM, width * 0.27) + 0.08 * a) +
              (0.016 + 0.085 * a) * Math.sin(13 * x + 8 * z + side * 2 + 5 * a);
            const spray = (0.17 + 0.047 * drive + 0.35 * a) * scale;
            prop(
              dx + scale * (ax * jet + az * cross),
              dz + scale * (az * jet - ax * cross),
              spray,
              (59 + 29 * Math.min(2.4, v)) * drive ** 1.5 * f ** 1.66 * jitter,
              61 * drive * f,
            );
          }
        }
      }
    return true;
  }
  return { data, origin, update };
}
