import * as T from "three";

// 2026-12-14 01:38. Pixel columns in the existing 1100 × 310 crop.
// Each row gives [rectified column, original top, original bottom].
// In between the four leaves the metal stops are thinner than the jambs.
const guides = [
  [0, 0, 0],
  [75, 84, 66],
  [190, 205, 183],
  [274, 286, 272],
  [358, 369, 356],
  [442, 454, 444],
  [526, 534, 527],
  [642, 649, 643],
  [758, 761, 759],
  [874, 878, 877],
  [990, 995, 996],
  [1100, 1100, 1100],
];

// The mullions stay vertical in model space. Only the sampled columns
// change with height. Subdivide to limit affine error across diagonals.
export function shopEntrance(start: number, end: number, height: number) {
  const rows = 10,
    width = end - start;
  const pane = new T.PlaneGeometry(width, height, guides.length - 1, rows);
  const { position, uv } = pane.attributes;
  const posts = guides.map(([column, top, bottom], i) => {
    const offset = (width * column) / 1100;
    for (let row = 0; row <= rows; row++) {
      const j = row * guides.length + i;
      position.setX(j, offset - width / 2);
      uv.setX(j, T.MathUtils.lerp(top, bottom, row / rows) / 1100);
    }
    return start + offset;
  });
  return {
    pane,
    posts,
    jambs: [posts[2], posts[4], posts[6]],
    pairs: [posts[3], posts[5]],
  };
}
