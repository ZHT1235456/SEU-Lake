import { writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

// Local east/up/south coordinates. Reusable synthetic views, not surveyed poses.
function look(key, eye, target, vfov = 43) {
  const [x, y, z] = target.map((p, i) => p - eye[i]);
  const deg = 180 / Math.PI;
  return {
    key,
    eye,
    angles: [Math.atan2(x, -z) * deg, Math.atan2(y, Math.hypot(x, z)) * deg, 0],
    vfov,
    date: "2026-12-15",
  };
}
export const details = [
  look("weir", [285.6, 2.35, 375.9], [299.8, 0.52, 370.9], 33),
  look("west", [315.2, 2.95, 369.8], [299.5, 0.68, 370.6], 38),
  look("channel", [347, 2.72, 355.3], [367.96, 0.91, 350.9], 39),
  look("walk", [368.88, 3.6, 365.8], [367.66, 0.93, 347.6], 47),
  look("pair", [376.9, 3.24, 358.48], [376.38, 0.36, 349.6], 53),
  look("face", [382.7, 3.03, 353.8], [368, 0.83, 351], 36),
  look("paving", [381.88, 3.25, 358.7], [385.3, 1.21, 353], 53),
  look("return", [401.2, 2.31, 354.35], [385, 1.14, 351], 35),
  look("east", [437.12, 3.2, 350.68], [454.1, 0.67, 359], 38),
  look("wood", [478.3, 3.7, 360.4], [461, 0.83, 360], 47),
  look("foot", [507.8, 2.56, 387.23], [518.1, 0.58, 403.82], 36),
  look("park", [510.5, 3.37, 396.21], [518.6, 0.77, 404.1], 49),
  look("above", [375.9, 51, 376], [376, 0, 352], 47),
  // More tightly cropped oblique views for checking the original footage.
  look("rockery", [376.9, 3.18, 357.63], [376.32, 0.14, 351.26], 38.5),
  look("diagonal", [374.84, 3.06, 357.18], [371.42, 0.5, 353.5], 44),
  look("bend", [510.72, 3.13, 393.1], [518.34, -0.3, 403.7], 43),
];
// Check visibility of both sides of the narrow opening, the exposed
// rock face and the dark soffit. These are image regressions, not a fit.
export async function verifyDetails(page, frames) {
  assert.deepEqual(
    frames.map((f) => f.key),
    details.map((f) => f.key),
  );
  for (const frame of frames) assert.equal(frame.gl, 0, frame.key);
  const samples = await page.evaluate(
    async (images) => {
      const ctx = new OffscreenCanvas(1280, 720).getContext("2d", {
        willReadFrequently: true,
      });
      const data = {};
      for (const [name, url] of Object.entries(images)) {
        const img = new Image();
        img.src = url;
        await img.decode();
        ctx.drawImage(img, 0, 0);
        const mean = (x, y, w, h) => {
          const pixels = ctx.getImageData(x, y, w, h).data;
          const total = [0, 0, 0];
          for (let i = 0; i < pixels.length; i += 4)
            for (let j = 0; j < 3; j++) total[j] += pixels[i + j];
          return total.map((v) => Math.round(v / (w * h)));
        };
        if (name === "pair") {
          data.left = mean(36, 328, 94, 46);
          data.right = mean(1150, 333, 85, 42);
          data.rocks = mean(408, 284, 443, 52);
        }
        if (name === "return") {
          data.facing = mean(522, 357, 231, 45);
          data.under = mean(522, 429, 231, 39);
        }
      }
      return data;
    },
    Object.fromEntries(
      frames
        .filter((f) => ["pair", "return"].includes(f.key))
        .map((f) => [f.key, f.image]),
    ),
  );
  console.log(samples);
  for (const rgb of [samples.left, samples.right, samples.facing])
    assert.ok(rgb[2] > rgb[0] + 5, "blue-grey fascia");
  assert.ok(
    samples.rocks[0] > samples.rocks[2] + 13,
    "stonework between bridges",
  );
  assert.ok(
    samples.under[1] < samples.facing[1] * 0.75,
    "sheltered water below the deck",
  );
  await writeFile(
    "docs/evidence/m20-north.json",
    JSON.stringify(
      {
        views: frames.map((f) => f.key),
        resolution: [1280, 720],
        glErrors: 0,
        meanRGB: samples,
      },
      null,
      2,
    ) + "\n",
  );
}
