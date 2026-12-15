import * as T from "three";
import { rng } from "../../../packages/geo/grove";
let cached: T.DataTexture | undefined;
// Three periodic noise scales packed into one mipmapped tile. Filtered
// texture samples keep the speckles still as the camera rises.
export function granite() {
  if (cached) return cached;
  const size = 512,
    pixels = new Uint8Array(size * size * 4),
    r = rng(3137);
  for (const [channel, n] of [512, 42, 11].entries()) {
    const field = Float32Array.from({ length: n * n }, () => r());
    const sample = (x: number, y: number) => field[(y % n) * n + (x % n)];
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size,
          v = (y * n) / size;
        const a = Math.floor(u),
          b = Math.floor(v);
        const m = T.MathUtils.smoothstep(u - a, 0, 1),
          t = T.MathUtils.smoothstep(v - b, 0, 1);
        const val = T.MathUtils.lerp(
          T.MathUtils.lerp(sample(a, b), sample(a + 1, b), m),
          T.MathUtils.lerp(sample(a, b + 1), sample(a + 1, b + 1), m),
          t,
        );
        pixels[(y * size + x) * 4 + channel] = Math.round(val * 255);
      }
  }
  const tex = new T.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cached = tex;
  return tex;
}
