import * as T from "three";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
import { batch } from "./land";

// All four samples are restricted to their individual facade planes. The
// underside, parapets, reveals, slab edges and end elevations are true solids.
export function hall(
  scene: T.Scene,
  g: Ground,
  roads: Paths,
  tex: Record<string, T.Texture>,
) {
  const site = g.site!,
    f = site.field!,
    { terrace } = site;
  const [x, n, s] = f.front,
    [low, h] = f.glass,
    [wx, wn, ws, wh, wl, back] = f.wing;
  const w = s - n,
    m = (n + s) / 2,
    top = h + f.lip,
    depth = back - x;
  const group = new T.Group();
  group.name = "Lake hall · December";
  scene.add(group);
  const solids = batch(group, new T.BoxGeometry(), 4700),
    box = solids.put;
  solids.mesh.receiveShadow = solids.mesh.castShadow = true;
  const trim = 0xf6f6f5,
    shade = 0xbcbfc2,
    black = 0x20232b,
    dark = 0x16202d,
    lite = 0xdce2ec,
    rust = 0x71403b;
  const glazing = new T.MeshLambertMaterial({
    color: 0xbcd5dc,
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
  });
  const panels = batch(group, new T.BoxGeometry(), 120, glazing);
  function face(
    key: string,
    X: number,
    Y: number,
    Z: number,
    width: number,
    height: number,
    side = false,
  ) {
    const mat = new T.MeshLambertMaterial({
      map: tex[key],
      emissiveMap: tex[key],
      emissive: 0x999999,
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(width, height), mat);
    mesh.name = key;
    mesh.position.set(X, Y, Z);
    mesh.rotation.y = side ? 0 : -Math.PI * 0.5;
    group.add(mesh);
  }
  const slab = (
    x1: number,
    x2: number,
    y: number,
    z1: number,
    z2: number,
    t: number,
    c: number,
  ) => box((x1 + x2) / 2, y - t * 0.5, (z1 + z2) / 2, x2 - x1, t, z2 - z1, c);
  function grid(
    x1: number,
    x2: number,
    z1: number,
    z2: number,
    a: number,
    b: number,
    cols: number,
    rows: number,
    sideCols: number,
  ) {
    box(
      (x1 + x2) / 2,
      (a + b) / 2,
      (z1 + z2) / 2,
      x2 - x1,
      b - a,
      z2 - z1,
      0x405466,
    );
    const W = z2 - z1,
      H = b - a;
    for (let i = 0; i <= cols; i++) {
      const z = z1 + (W * i) / cols;
      box(
        x1 - 0.19,
        (a + b) * 0.5,
        z,
        0.44,
        H + 0.28,
        i % 3 === 0 ? 0.18 : 0.093,
        i % 3 === 0 ? trim : lite,
      );
      if (i < cols)
        box(
          x1 - 0.11,
          (a + b) * 0.5,
          z + (W * 0.5) / cols,
          0.08,
          H,
          0.043,
          black,
        );
    }
    for (let j = 0; j <= rows; j++) {
      const y = a + ((b - a) * j) / rows;
      box(x1 - 0.24, y, (z1 + z2) * 0.5, 0.54, 0.21, W + 0.1, trim);
      box((x1 + x2) * 0.5, y, z2 + 0.15, x2 - x1, 0.2, 0.43, trim);
      box((x1 + x2) * 0.5, y, z1 - 0.15, x2 - x1, 0.2, 0.42, shade);
    }
    for (let i = 0; i <= sideCols; i++) {
      const X = x1 + ((x2 - x1) * i) / sideCols;
      box(X, (a + b) / 2, z2 + 0.17, 0.16, H, 0.5, trim);
      box(X, (a + b) / 2, z1 - 0.14, 0.15, H, 0.4, shade);
    }
    slab(x1 - 0.32, x2 + 0.25, b + 0.19, z1 - 0.32, z2 + 0.32, 0.3, shade);
  }
  // Front atrium, a recessed dark shopfront under the wrap-around glazed overhang.
  const { edge, start, end, stepRun, top: y, width } = terrace;
  box((back + x) / 2, (low + 2) * 0.5, m, depth, low - 2, w, 0x111a24);
  for (let j = 0; j < 18; j++) {
    const z = n + (w * (j + 0.5)) / 18;
    box(
      x - 0.085,
      (y + low) / 2,
      z,
      0.11,
      low - y,
      w / 18 - 0.055,
      [0x334559, 0x253448, 0x293341, 0x344759][j % 4],
    );
    box(x - 0.19, (y + low) / 2, z - w / 36, 0.1, low - y, 0.057, shade);
    box(x - 0.1, (2 + y) / 2, z, 0.1, y - 2, w / 18 - 0.07, 0x202630);
    if (j % 4 !== 3)
      box(
        x - 0.16,
        y + 1,
        z,
        0.11,
        0.12,
        w / 18 - 0.39,
        j % 3 === 0 ? 0xe9cc87 : 0x677481,
      );
  }
  const r = new T.Color();
  for (let j = 0; j < 24; j++) {
    const z = n + ((j + 0.5) * w) / 24;
    const shade = 0.35 + 0.46 * Math.cos(j * 4.9) ** 2;
    for (const [a, b] of [
      [2, y - 1.12],
      [y + 0.22, y + 3.43],
      [y + 3.5, low],
    ]) {
      box(
        x - 0.187,
        (a + b) * 0.5,
        z,
        0.04,
        b - a - 0.08,
        w / 24 - 0.039,
        r
          .setHex(a > y + 3 ? 0x435267 : 0x1d2b35)
          .multiplyScalar(shade)
          .getHex(),
      );
      if ((j * 7) % 11 < 3)
        box(x - 0.213, a + 0.88, z, 0.037, 0.82, 0.124, 0x5f656d);
    }
  }
  for (let i = 0; i < 18; i++)
    box(
      x - 0.22,
      y + 1.93,
      n + 1 + i * 0.132,
      0.025,
      0.074,
      0.039,
      i % 4 === 0 ? 0xe1a867 : 0xeee5bc,
    );
  for (const Y of [y + 2.8, low - 0.4, 3.65])
    box(x - 0.236, Y, m, 0.17, 0.08, w, black);
  box((back + x) / 2, (h + low) / 2, m, depth, h - low, w, 0x587088);
  face("curtain", x - 0.03, (low + h) / 2, m, w, h - low);
  face(
    "returnwall",
    (back + x) / 2,
    (low + h) / 2,
    s + 0.03,
    depth,
    h - low,
    true,
  );
  for (let i = 0; i <= 14; i++)
    box(
      x - 0.12,
      (low + h) / 2,
      n + (w * i) / 14,
      0.15,
      h - low,
      0.068,
      i < 3 ? lite : 0x344253,
    );
  for (let i = 0; i <= 5; i++)
    box(x - 0.095, low + ((h - low) * i) / 5, m, 0.155, 0.065, w, 0x3e5265);
  for (const z of [n, n + w * 0.173, s])
    box(x - 0.22, (h + low) / 2, z, 0.55, h - low + 0.15, 0.31, trim);
  slab(x - 0.52, back, low + 0.11, n - 0.23, n + w * 0.2, 0.31, trim);
  slab(x - 0.52, back, low + 0.1, s - 2, s + 0.38, 0.29, trim);
  for (let k = 0; k <= 24; k++)
    box(
      x + (depth * k) / 24,
      (low + top) / 2,
      s + 0.25,
      0.17,
      top - low,
      0.59,
      k % 4 === 0 ? trim : lite,
    );
  grid(x, back, n, s, h, top, 14, 1, 24);
  slab(x - 0.5, back, h + 0.1, n - 0.18, s + 0.38, 0.3, trim);
  // Shadowed loggia, raised south wing, piers and the red vertical screen.
  box((back + wx) / 2, (wl + top) / 2, s - 6, wx - back, top - wl, 18, black);
  grid(wx, wx + 28, wn, ws, wl, wh, 29, 3, 16);
  face(
    "overhang",
    wx - 0.044,
    wl + (wh - wl) * 0.55,
    (wn + ws) / 2,
    ws - wn,
    0.89 * (wh - wl),
  );
  slab(wx - 0.15, wx + 29, wl, wn, ws, 0.42, black);
  box(wx + 17, (wl + 2) / 2, wn + 14, 17, wl - 2, 27, 0x14161c);
  box(
    (wx + back) * 0.5,
    (wl + 2) / 2,
    s - 2,
    wx - back + 1,
    wl - 2,
    14,
    0x14171e,
  );
  box(wx + 18, (wl + 2) * 0.5, wn - 1, 38, wl - 2, 13, 0x171725);
  for (let i = 0; i < 24; i++)
    box(
      wx + 8.41,
      (wl + 2) * 0.5,
      wn + i * 1.26,
      0.23,
      wl - 2,
      0.125,
      0x42404b,
    );
  for (let j = 0; j < 4; j++) {
    box(wx + 1.7, (wl + 2) / 2, wn + 5 + 10.1 * j, 0.68, wl - 2, 0.62, trim);
    box(wx + 1.7, wl - 0.61, wn + 5 + 10.1 * j, 0.91, 0.77, 0.89, black);
  }
  box(wx + 9, 9, ws - 6, 22, 14, 14, 0x292637);
  for (let i = 0; i <= 16; i++) {
    box(wx - 2.32, 9, ws - 13 + 0.95 * i, 1, 14, 0.26, rust);
    box(wx - 2.8, 9, ws - 13 + 0.95 * i, 0.13, 14, 0.3, 0x96554d);
    box(wx + i * 1.25, 9, ws + 1.75, 0.28, 14, 1.2, rust);
  }
  // Stepped upper storeys. Depth and unseen elevations remain estimates.
  grid(x + 14, back + 16, n + 3, s + 3, top + 0.2, top + 6.8, 15, 2, 24);
  grid(back + 4, wx + 43, n - 6, s + 1, 24, 56, 18, 8, 23);
  grid(wx + 37, wx + 79, n + 3, ws - 1, 24, 48, 31, 6, 22);
  face("office", back + 3.95, 40, (n + s - 5) / 2, s - n + 7, 31.8);
  face("office", wx + 36.95, 36, (n + ws + 2) / 2, ws - n - 4, 23.8);
  box(wx + 16, 57, n + 11, 39, 6, 25, 0x442b30);
  for (let j = 0; j < 68; j++)
    box(wx - 3.57, 57, n - 1.5 + j * 0.37, 0.24, 6, 0.095, 0x8c5151);
  for (let j = 0; j < 88; j++)
    box(wx - 3.5 + j * 0.45, 57, n + 23.6, 0.11, 6, 0.36, 0x663932);
  // Deck, independent glass safety panels, nosings, railing shoes and risers.
  slab(edge, x + 0.12, y, start, end, 1.26, trim);
  slab(edge + 0.3, x + 0.15, y - 0.94, start, end, 0.52, 0x27282a);
  slab(x, back, y, s, end, 0.98, shade);
  for (let z = start + 0.9; z < end; z += 5.4)
    box(edge + 1.57, y / 2, z, 0.56, y, 0.55, shade);
  for (let z = start; z < end; z += 0.96) {
    box(edge + 0.12, y + 0.58, z, 0.045, 1.18, 0.052, 0x67727b);
    panels.put(edge + 0.15, y + 0.64, z + 0.466, 0.02, 1.02, 0.91, 0xffffff);
  }
  for (const Y of [y + 0.12, y + 1.19])
    box(edge + 0.12, Y, (start + end) / 2, 0.071, 0.067, end - start, lite);
  for (const t of roads.treads) {
    box(
      edge + width / 2,
      t.y - 0.59,
      (t.lo + t.hi) / 2,
      width,
      1.18,
      t.hi - t.lo + 0.003,
      trim,
    );
    box(edge + width / 2, t.y - 0.027, t.lo, width, 0.053, 0.04, shade);
  }
  for (const X of [edge + 0.1, edge + width - 0.1]) {
    const rise = y - f.foot;
    box(
      X,
      y - rise * 0.5 + 1.16,
      start - stepRun * 0.5,
      0.065,
      0.084,
      Math.hypot(rise, stepRun),
      shade,
      0,
      -Math.atan2(rise, stepRun),
    );
    for (let i = 0; i <= 5; i++)
      box(
        X,
        y - (rise * i) / 5 + 0.56,
        start - (stepRun * i) / 5,
        0.07,
        1.17,
        0.067,
        shade,
      );
  }
  box(
    edge + width * 0.5,
    f.foot * 0.5,
    start - stepRun + 0.26,
    width,
    f.foot,
    0.53,
    trim,
  );
  if (solids.mesh.count > 4700) throw Error("临湖建筑实例过多");
}
