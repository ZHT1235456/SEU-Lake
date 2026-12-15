import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { bearing, place, mottoBase } from "../../packages/geo/library.ts";
import fit from "../../packages/geo/terrace-fit.json" with { type: "json" };
import deck from "../../packages/geo/deck-fit.json" with { type: "json" };

const xyz = (u, y, v) => {
  const [x, z] = place(u, v);
  return [x, y, z];
};
function look(key, eye, at, vfov, hour = 649) {
  const [x, y, z] = at.map((n, i) => n - eye[i]);
  const angles = [Math.atan2(x, -z), Math.atan2(y, Math.hypot(x, z)), 0].map(
    (a) => (a * 180) / Math.PI,
  );
  return { key, eye, angles, vfov, hour, date: "2026-12-15" };
}
const {
  terrace: [, edge, start, end],
  lower,
} = { ...fit, ...deck };
const pier = edge + 2.8;
const south = end - 2.8,
  join = (start + 3.6 + south) / 2 - 1.8;
const door = [pier, lower + 1.56, join + (south - join) * 0.325];
export const details = [
  // Pose fitted to the plinth and medallion in the 03:04.54 video frame.
  {
    key: "inscription-reference",
    eye: xyz(22, 2.218, 38.404),
    angles: [-47.051 - (bearing * 180) / Math.PI, -10.822, -2.713],
    vfov: 31.681,
    date: "2026-12-15",
  },
  look("inscription", xyz(0, 2.66, 28), xyz(0, 2.66, mottoBase.v), 37),
  look(
    "inscription-side",
    xyz(-12, 2.81, 25.7),
    xyz(-2, 2.59, mottoBase.v),
    35,
  ),
  look("bicycles", xyz(23.45, 2.46, -29.25), xyz(23.36, 1.8, -32.87), 35),
  look("entrance", [pier - 8.1, lower + 1.56, door[2]], door, 33),
  look("entrance-side", [pier - 5.7, lower + 1.58, door[2] + 5.7], door, 36),
  look("entrance-night", [pier - 7, lower + 1.56, door[2]], door, 37, 1170),
];

// These are screen coordinates, not surveyed points. The source video is
// kept off Git. Test the placement of the visible silhouettes, not a font ID.
export async function verifyDetails(page, frames) {
  assert.deepEqual(
    frames.map((f) => f.key),
    details.map((d) => d.key),
  );
  for (const frame of frames) assert.equal(frame.gl, 0, frame.key);
  const evidence = await page.evaluate(
    async (images) => {
      const ctx = new OffscreenCanvas(1280, 720).getContext("2d", {
        willReadFrequently: true,
      });
      async function pixels(uri) {
        const img = new Image();
        img.src = uri;
        await img.decode();
        ctx.drawImage(img, 0, 0);
        return ctx.getImageData(0, 0, 1280, 720).data;
      }
      const sign = await pixels(images.sign);
      const reference = [
        [596, 624, 103],
        [636, 666, 92],
        [678, 703, 90],
        [712, 740, 89],
        [748, 782, 90],
        [883, 923, 82],
        [941, 987, 85],
        [996, 1042, 72],
        [1060, 1107, 71],
        [1130, 1170, 63],
      ];
      const letters = reference.map(([a, b, t], i) => {
        let left = 1280,
          right = 0,
          top = 720;
        // Exclude the red base. Neighbouring letters are separated by blank space.
        const bottom = 137 - (18 * ((a + b) / 2 - 590)) / 588 - 3;
        for (let y = t - 14; y < bottom; y++)
          for (let x = a - 6; x < b + 6; x++) {
            const k = 4 * (1280 * y + x);
            if (
              sign[k] > 68 &&
              sign[k] > 1.65 * sign[k + 1] &&
              sign[k] > 1.42 * sign[k + 2]
            ) {
              left = Math.min(left, x);
              right = Math.max(right, x);
              top = Math.min(top, y);
            }
          }
        return {
          glyph: "以科学名世以人才报国"[i],
          reference: [a, b, t],
          rendered: [left, right, top],
          errorPx: Math.max(
            Math.abs(left - a),
            Math.abs(right - b),
            Math.abs(top - t),
          ),
        };
      });
      const bikes = await pixels(images.bikes);
      let blue = 0;
      for (let j = 0; j < bikes.length; j += 4)
        if (
          bikes[j + 2] > 128 &&
          bikes[j + 2] > 1.37 * bikes[j + 1] &&
          bikes[j + 2] > 2 * bikes[j]
        )
          blue++;
      const doors = await pixels(images.doors);
      // The two meeting stiles and the centre post are darker than the brushed metal.
      const stiles = [475, 640, 805].map((x) => {
        const line = [];
        for (const y of [174, 213, 326, 389, 453, 504, 541]) {
          let l = 0,
            n = 0;
          for (let col = x - 8; col <= x + 8; col++) {
            if (doors[(1280 * y + col) * 4 + 1] < 65) {
              l += col;
              n++;
            }
          }
          line.push(n > 0 && n < 16 ? l / n : null);
        }
        return line;
      });
      return { letters, blue, stiles };
    },
    Object.fromEntries(
      [
        ["sign", "inscription-reference"],
        ["bikes", "bicycles"],
        ["doors", "entrance"],
      ].map(([key, name]) => [key, frames.find((f) => f.key === name).image]),
    ),
  );
  console.table(evidence.letters);
  console.log(evidence.blue, evidence.stiles);
  assert.ok(evidence.blue > 12000);
  for (const l of evidence.letters) assert.ok(l.errorPx <= 4, l.glyph);
  for (const cols of evidence.stiles) {
    assert.ok(!cols.includes(null));
    assert.ok(Math.max(...cols) - Math.min(...cols) <= 1);
  }
  await writeFile(
    "docs/evidence/m20-detail.json",
    JSON.stringify(
      {
        resolution: [1280, 720],
        source: "2026-12-15 08:03:11 / 03:04.54",
        measuredEdges: ["left", "right", "top"],
        ...evidence,
        views: frames.map(({ key, gl, draws, triangles }) => ({
          key,
          gl,
          draws,
          triangles,
        })),
      },
      null,
      2,
    ) + "\n",
  );
}
