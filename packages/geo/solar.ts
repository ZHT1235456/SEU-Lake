// NOAA fractional-year approximation. Input is a Shanghai civil clock stored in UTC fields.
export function solar(ms: number, lon = 118.81, lat = 31.894) {
  const year = new Date(ms).getUTCFullYear(),
    start = Date.UTC(year, 0, 1);
  const g =
    (2 * Math.PI * (ms - start - 43200000)) /
    (Date.UTC(year + 1, 0, 1) - start);
  const { sin, cos } = Math,
    rad = Math.PI / 180;
  const eq =
    229.18 *
    (0.000075 +
      0.001868 * cos(g) -
      0.032077 * sin(g) -
      0.014615 * cos(2 * g) -
      0.040849 * sin(2 * g));
  const d =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const h = ((ms % 86400000) / 240000 + eq / 4 + lon - 120 - 180) * rad,
    p = lat * rad;
  return [
    -cos(d) * sin(h),
    sin(p) * sin(d) + cos(p) * cos(d) * cos(h),
    sin(p) * cos(d) * cos(h) - cos(p) * sin(d),
  ];
}
