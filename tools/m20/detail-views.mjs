import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { details as crescent } from "./crescent-views.mjs";
import { droneSite } from "../../packages/geo/drone.ts";
import { place, mottoBase } from "../../packages/geo/library.ts";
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
  {
    ...crescent.find((view) => view.key === "red"),
    key: "inscription-reference",
  },
  look("inscription", xyz(0, 2.66, 28), xyz(0, 2.66, mottoBase.v), 37),
  look(
    "inscription-side",
    xyz(-12, 2.81, 25.7),
    xyz(-2, 2.59, mottoBase.v),
    35,
  ),
  look("bicycles", xyz(23.45, 2.46, -29.25), xyz(23.36, 1.8, -32.87), 35),
  look("parking", xyz(24.18, 2.43, -29.7), xyz(23.31, 1.8, -32.8), 36),
  look("assist-side", xyz(24.38, 2.24, -30.23), xyz(24.15, 1.78, -32.69), 33),
  look("assist-front", xyz(22.3, 2.08, -30.76), xyz(24.18, 1.72, -32.73), 34),
  look("pedal-side", xyz(22.98, 2.38, -30.33), xyz(22.68, 1.73, -32.73), 37),
  look("pedal-basket", xyz(22.61, 2.99, -33.94), xyz(23.09, 2.04, -33.19), 41),
  look("assist-rear", xyz(26.2, 2.42, -33.85), xyz(24.19, 1.73, -32.7), 39),
  look("assist-cowl", xyz(25.11, 3.17, -33.57), xyz(24.01, 1.81, -32.61), 43),
  look("drone", droneSite.eye, droneSite.target, droneSite.fov),
  look("drone-deck", xyz(7, 2.15, -9.601), droneSite.target, 21.5),
  look("drone-top", xyz(7, 2.53, -9.599), droneSite.target, 36),
  look("drone-side", xyz(7.78, 1.49, -9.63), droneSite.target, 29),
  look("drone-rear", xyz(6.63, 1.73, -10.16), droneSite.target, 36),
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
      // The two parked bikes in this fixed camera have distinct paint colours.
      // Test each silhouette so a large blue fairing cannot mask a missing bicycle.
      const paint = { pedalIce: 0, assistCyan: 0, assistNavy: 0 };
      for (let j = 0; j < bikes.length; j += 4) {
        const x = (j / 4) % 1280,
          y = Math.floor(j / 5120);
        if (y <= 160) continue;
        const r = bikes[j],
          g = bikes[j + 1],
          b = bikes[j + 2];
        if (
          x < 665 &&
          r > 72 &&
          b > 142 &&
          b > r + 36 &&
          g > r + 25 &&
          g < b - 4
        )
          paint.pedalIce++;
        if (x > 700 && r < 87 && b > 132 && g > r + 52 && b > g + 19)
          paint.assistCyan++;
        if (
          x > 735 &&
          x < 1070 &&
          y > 252 &&
          y < 500 &&
          r < 70 &&
          b > 57 &&
          b < 133 &&
          b > g + 16 &&
          g > r + 11
        )
          paint.assistNavy++;
      }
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
      return { letters, paint, stiles };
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
  console.log(evidence.paint, evidence.stiles);
  for (const [name, count] of Object.entries(evidence.paint))
    assert.ok(count > 12000, name);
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
