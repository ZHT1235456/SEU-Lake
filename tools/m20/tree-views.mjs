import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";

// 07-树木, 21 December. These are illustrative sightlines, not solved poses.
const look = (key, eye, at, vfov = 47, date = "2026-12-21", weather = 0) => {
  const [x, y, z] = at.map((v, i) => v - eye[i]),
    deg = 180 / Math.PI;
  return {
    key,
    eye,
    angles: [Math.atan2(x, -z) * deg, Math.atan2(y, Math.hypot(x, z)) * deg, 0],
    vfov,
    date,
    hour: 882,
    weather,
  };
};
const bank = (key, date, weather) =>
  look(key, [386.2, 2.62, 353.73], [391.4, 3.34, 357.6], 55, date, weather);
export const details = [
  look("stream", [484.7, 3.08, 371.1], [437.6, 4.45, 353.2], 46),
  look("opposite", [398.96, 2.45, 351.65], [438.12, 4.11, 355.53], 51),
  look("against", [378.25, 2.98, 351.54], [400.28, 4.12, 351.3], 52),
  bank("willow"),
  look("backlight", [385.9, 3.18, 352.15], [369.7, 4.39, 362.28], 50),
  look("street", [413.6, 4.26, 334], [401.32, 5.4, 340.8], 54),
  look("bed", [393.47, 3.9, 335.87], [400, 3.02, 340.72], 55),
  look("row", [384.4, 4.07, 330.02], [398.85, 5.27, 318.3], 50),
  look("crossing", [399.25, 4.05, 334.05], [365, 5.93, 331.18], 47),
  look("crown", [390.25, 3.06, 355.06], [391.62, 5.92, 358.0], 57),
  look("bank", [391.6, 2.12, 350.19], [400.83, 4.38, 360.13], 44),
  look("low", [401.2, 2.31, 354.35], [385, 1.14, 351], 35, "2026-12-15", 2),
  look("east", [574, 3.6, 459], [550, 0.55, 435], 56, "2026-12-15", 2),
  bank("spring", "2026-04-17", 1),
  bank("summer", "2026-07-17", 0),
  bank("autumn", "2026-10-20", 0),
  bank("snow", "2026-12-21", 5),
  look("overhead", [379, 66, 364], [379, 0, 350], 49),
];

// Check a single fixed camera. These patches distinguish visible paint,
// branch colour and seasonal rendering. They do not measure photo fidelity.
export async function verifyDetails(page, frames) {
  assert.deepEqual(
    frames.map((f) => f.key),
    details.map((f) => f.key),
  );
  for (const f of frames) assert.equal(f.gl, 0, f.key);
  const seasons = frames.filter((f) =>
    ["willow", "spring", "summer", "autumn", "snow"].includes(f.key),
  );
  for (const f of seasons) assert.deepEqual(f.matrix, seasons[0].matrix);
  const patches = await page.evaluate(
    async (shots) => {
      const canvas = new OffscreenCanvas(1280, 720);
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      const out = {};
      function rgb(x, y, w, h) {
        const pixels = ctx.getImageData(x, y, w, h).data;
        const total = [0, 0, 0];
        for (let i = 0; i < pixels.length; i += 4)
          for (let c = 0; c < 3; c++) total[c] += pixels[i + c];
        return total.map((n) => Math.round(n / (w * h)));
      }
      for (const { key, image } of shots) {
        const img = new Image();
        img.src = image;
        await img.decode();
        if (img.naturalWidth !== 1280 || img.naturalHeight !== 720)
          throw Error(key);
        ctx.drawImage(img, 0, 0);
        out[key] = {
          leaves: rgb(686, 36, 182, 196),
          bark: rgb(607, 407, 27, 76),
          paint: rgb(607, 535, 27, 69),
          bank: rgb(694, 527, 132, 81),
        };
      }
      return out;
    },
    seasons.map(({ key, image }) => ({ key, image })),
  );
  const { willow, summer, snow, autumn } = patches;
  assert.ok(willow.paint[2] > willow.bark[2] + 65, "whitewashed base");
  assert.ok(summer.leaves[1] > summer.leaves[0] + 10, "summer canopy");
  for (const q of [willow, autumn])
    assert.ok(q.leaves[0] > q.leaves[2] + 24, "warm leaves");
  assert.ok(
    snow.leaves[2] > willow.leaves[2] + 40 &&
      snow.bank[2] > willow.bank[2] + 70,
    "snow cover",
  );
  await writeFile(
    "docs/evidence/m20-trees.json",
    JSON.stringify(
      {
        views: frames.map((f) => f.key),
        resolution: [1280, 720],
        glErrors: 0,
        meanRGB: patches,
      },
      null,
      2,
    ) + "\n",
  );
}
