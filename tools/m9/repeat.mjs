// Second readings on 640 px wide uncropped frames estimate annotation noise,
// not registration error or ground truth.
export function repeat(views) {
  const byId = new Map();
  for (const s of views.shots) {
    for (const [id, , , coords] of s.marks) {
      if (byId.has(id)) throw Error("重复的标注编号");
      byId.set(id, { s, coords });
    }
  }
  const rows = views.repeatPicks640.map(([id, i, x, y]) => {
    const { s, coords } = byId.get(id);
    const [u, v] = coords[i],
      width = s.frame[0];
    const percent = 100 * Math.hypot(u / width - x / 640, v / width - y / 640);
    return { shot: s.id, id, i, percent: +percent.toFixed(3) };
  });
  const sorted = rows.map((r) => r.percent).sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    unit: "percent of frame width",
    rows,
    median: (sorted[middle] + sorted[sorted.length - 1 - middle]) / 2,
    max: sorted.at(-1),
  };
}
