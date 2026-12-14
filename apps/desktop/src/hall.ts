import { arcade } from "./arcade";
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
  const f = g.site!.field!;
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
    ribs = batch(
      group,
      new T.BoxGeometry(),
      4700,
      new T.MeshLambertMaterial({ transparent: true, depthWrite: false }),
    );
  // The photo already contains mullions. Keep their relief up close, but
  // dissolve the duplicate geometry before it falls below the pixel grid.
  const viewport = { value: 1080 },
    size = new T.Vector2();
  ribs.mesh.onBeforeRender = (renderer) => {
    viewport.value =
      renderer.getRenderTarget()?.height ??
      renderer.getDrawingBufferSize(size).y;
  };
  ribs.mesh.material.onBeforeCompile = (shader) => {
    shader.uniforms.facadeHeight = viewport;
    shader.vertexShader =
      "uniform float facadeHeight; varying float coveragePx;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
      float width=min(length(instanceMatrix[0].xyz),min(length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz)));
      coveragePx=width*.5*facadeHeight*abs(projectionMatrix[1][1])/max(.01,gl_Position.w);`,
      );
    shader.fragmentShader =
      "varying float coveragePx;\n" +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `diffuseColor.a*=smoothstep(.45,2.6,coveragePx);
      #include <opaque_fragment>`,
      );
  };
  function box(...args: Parameters<typeof solids.put>) {
    const [, , , w, h, d] = args;
    const trim =
      Math.min(w, h, d) < 0.22 &&
      Math.max(w, h, d) > 1 &&
      Math.max(w * d, h * d, w * h) < Math.max(w, h, d) * 1.3;
    (trim ? ribs : solids).put(...args);
  }
  solids.mesh.receiveShadow = solids.mesh.castShadow = true;
  const trim = 0xf6f6f5,
    shade = 0xbcbfc2,
    black = 0x20232b,
    lite = 0xdce2ec,
    rust = 0x71403b;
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
      emissive: key === "curtain" ? 0xbababa : 0xa9a9a9,
    });
    // Resolve the photographed glass as individual panels near the camera.
    // Keep frame coverage stable as a bay gets smaller than a pixel.
    const panels: Record<string, [number, number]> = {
      curtain: [14, 5],
      returnwall: [24, 5],
      overhang: [29, 3],
      tower: [16, 8],
      office: [29, 9],
    };
    const division = panels[key] ?? [0, 0];
    // Apply the same minification filter to both albedo and emission.
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.panelCount = { value: new T.Vector2(...division) };
      shader.fragmentShader =
        "uniform vec2 panelCount;\n" +
        shader.fragmentShader
          .replace(
            "#include <map_fragment>",
            `
        float facadeBias=.95*smoothstep(42.,165.,length(vViewPosition));
        vec4 facadeTexel=texture2D(map,vMapUv,facadeBias);
        vec2 cell=vMapUv*panelCount;
        vec2 footprint=max(vec2(.001),fwidth(cell));
        vec2 uv=fract(cell);
        float visibility=1.-smoothstep(.031,.11,max(footprint.x,footprint.y));
        if(panelCount.x>0.){
          vec2 frame=min(uv,1.-uv);
          vec2 clearPane=smoothstep(vec2(.015)-footprint*.5,vec2(.037)+footprint*.5,frame);
          float pane=clearPane.x*clearPane.y;
          float k=fract(sin(dot(floor(cell),vec2(49.31,31.67)))*789.32);
          float sky=pow(clamp(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),0.,1.),2.);
          float shade=smoothstep(.03,.2,uv.x)*smoothstep(.03,.17,1.-uv.y);
          vec3 reflection=vec3(.16,.235,.326)*(.67+.45*uv.y+sky);
          vec3 glazing=mix(facadeTexel.rgb,reflection,.31);
          glazing*=.78+.22*shade;
          glazing*=.81+.31*k;
          float line=smoothstep(.645-footprint.y*.5,.645+footprint.y*.5,uv.y);
          glazing*=1.-.095*line;
          vec3 joint=mix(vec3(.038,.059,.089),vec3(.13,.169,.2),smoothstep(.004,.044,frame.y));
          facadeTexel.rgb=mix(facadeTexel.rgb,mix(joint,glazing,pane),visibility*.89);
        }
        diffuseColor*=facadeTexel;
      `,
          )
          .replace(
            "#include <emissivemap_fragment>",
            "totalEmissiveRadiance*=facadeTexel.rgb;",
          );
    };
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
    // Thick cap, a shadow joint and a metal drip edge on the exposed returns.
    box(x1 - 0.34, b - 0.18, (z1 + z2) * 0.5, 0.4, 0.18, W + 0.37, 0x374957);
    box(x1 - 0.42, b + 0.16, (z1 + z2) * 0.5, 0.31, 0.16, W + 0.72, 0xe3e7ec);
    box((x1 + x2) * 0.5, b - 0.15, z2 + 0.27, x2 - x1, 0.14, 0.45, 0x3f5261);
    slab(x1 - 0.32, x2 + 0.25, b + 0.19, z1 - 0.32, z2 + 0.32, 0.3, shade);
  }
  // Shopfronts are recessed below the overhanging glass hall.
  const illuminate = arcade(group, g, roads, tex);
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
      i < 3 ? lite : 0x566c84,
    );
  for (let i = 0; i <= 5; i++)
    box(x - 0.095, low + ((h - low) * i) / 5, m, 0.155, 0.052, w, 0x566c84);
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
  face("rib", x - 0.05, (top + h) * 0.5, m, w, top - h);
  face("south", (back + x) * 0.5, low - 2.85, s + 0.02, depth, 5.52, true);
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
  // The shaded return reads as a deep entrance from across the water.
  // Keep its piers, glazing, spandrels and canopy within the existing wing.
  function loggia(X: number, A: number, B: number) {
    const centre = (A + B) / 2;
    const count = Math.ceil((B - A) / 1.72);
    for (let j = 0; j < 3; j++) {
      const bottom = 2.1 + (j * (wl - 2.1)) / 3,
        height = (wl - 2.1) / 3;
      for (let i = 0; i < count; i++) {
        const bay = (B - A) / count;
        const z = A + (i + 0.5) * bay;
        box(
          X,
          bottom + height * 0.49,
          z,
          0.19,
          height - 0.47,
          bay - 0.067,
          [0x485864, 0x374353, 0x3d5363, 0x445361, 0x536677][
            (i * 7 + 3 * j) % 5
          ],
        );
        box(
          X - 0.13,
          bottom + height * 0.47,
          z - bay * 0.5,
          0.11,
          height - 0.16,
          0.058,
          0x8a959b,
        );
      }
      box(
        X - 0.18,
        bottom + height * 0.885,
        centre,
        0.31,
        0.47,
        B - A,
        0x30373d,
      );
      box(
        X - 0.27,
        bottom + height * 0.809,
        centre,
        0.28,
        0.089,
        B - A,
        0x969fa1,
      );
    }
    for (let i = 0; i <= count; i += 4)
      box(
        X - 0.38,
        (wl + 2) * 0.5,
        A + ((B - A) * i) / count,
        0.54,
        wl - 2,
        0.36,
        0x898b8b,
      );
    box(X - 0.88, 5.72, centre, 2.31, 0.32, B - A + 0.41, 0x9aa4ac);
    box(X - 1, 5.5, centre, 2.12, 0.12, B - A + 0.17, 0x32383b);
  }
  loggia(back - 0.68, s - 7.3, s + 4.92);
  loggia(wx - 1.32, wn - 7.37, wn + 5.48);
  loggia(wx + 8.16, wn + 5.58, ws - 13.2);
  box(wx + 9, 9, ws - 6, 22, 14, 14, 0x292637);
  face("logs", wx - 2.06, 9, ws - 5.34, 15, 14);
  for (let i = 0; i <= 16; i++) {
    box(wx - 2.32, 9, ws - 13 + 0.95 * i, 1, 14, 0.26, rust);
    box(wx - 2.8, 9, ws - 13 + 0.95 * i, 0.13, 14, 0.3, 0x96554d);
    box(wx + i * 1.25, 9, ws + 1.75, 0.28, 14, 1.2, rust);
  }
  // Stepped upper storeys. Depth and unseen elevations remain estimates.
  grid(x + 18, back + 13, n + 9.4, s + 1.3, top + 0.2, top + 7.4, 12, 2, 19);
  face("rib", x + 17.94, top + 3.8, m + 5.35, w - 8.1, 6.9);
  const north = n + 10.9,
    south = s + 6;
  grid(back + 4, wx + 24, north, south, 24, 56, 16, 8, 18);
  grid(wx + 37, wx + 79, n + 10, ws - 1, 24, 58, 29, 9, 22);
  for (const [X, A, B, base, cap, bays] of [
    [back + 4, north, south, 24, 56, 16],
    [wx + 37, n + 10, ws - 1, 24, 58, 29],
    [wx, wn, ws, wl, wh, 29],
  ]) {
    for (let i = 0; i <= bays; i += 2) {
      const Z = A + ((B - A) * i) / bays;
      ribs.put(
        X - 0.55,
        (base + cap) * 0.5,
        Z,
        0.53,
        cap - base + 0.27,
        0.198,
        0xe4e6e2,
      );
    }
    ribs.put(
      X - 0.92,
      (base + cap) * 0.5,
      A + 0.16,
      0.17,
      cap - base + 0.36,
      0.67,
      trim,
    );
    ribs.put(
      X - 0.84,
      base - 0.036,
      (A + B) * 0.5,
      0.42,
      0.19,
      B - A + 0.48,
      0xccd4d9,
    );
  }
  face("tower", back + 3.95, 40, (north + south) / 2, south - north, 31.8);
  face("office", wx + 36.95, 41, (n + ws + 9) / 2, ws - n - 11, 33.8);
  face("rib", wx + 36.93, 26, (n + ws + 9) / 2, ws - n - 11, 3.91);
  box(back + 21.1, 59, n + 21, 30, 6, 18, 0x442b30);
  for (let j = 0; j < 54; j++)
    box(back + 6.04, 59, n + 12.17 + j * 0.334, 0.31, 6, 0.112, 0x975855);
  for (let j = 0; j < 72; j++)
    box(back + 6.1 + j * 0.42, 59, n + 30.06, 0.125, 6, 0.34, 0x824641);
  // The small brown roof at the break in the reed bed is visible at
  // 16:58 and 16:59. The reverse and the contents are unknown.
  const hut = g.site!.shelter;
  const { x: X, z: Z, width: W, span: L } = hut,
    H = g.height(X, Z);
  for (const u of [-1, 1]) {
    for (const v of [-1, 1])
      box(
        X + u * W * 0.45,
        H + 0.66,
        Z + v * L * 0.45,
        0.14,
        1.94,
        0.15,
        0x543527,
      );
    box(
      X + u * W * 0.365,
      H + 1.904,
      Z,
      W * 0.97,
      0.12,
      L + 0.55,
      0x633c32,
      0,
      0,
      -u * 0.441,
    );
    for (let j = 0; j < 15; j++)
      box(
        X + u * W * 0.365,
        H + 1.963,
        Z - (L + 0.54) / 2 + j * 0.21,
        W * 0.96,
        0.05,
        0.045,
        0x815442,
        0,
        0,
        -u * 0.441,
      );
  }
  box(X, H + 2.18, Z, 0.13, 0.153, L + 0.61, 0x4f3229);
  box(X, H + 1.03, Z, 0.18, 1.06, L - 0.18, 0x523729);
  for (let i = 0; i < 16; i++)
    box(
      X - 0.103,
      H + 1.01,
      Z - L * 0.43 + i * L * 0.057,
      0.054,
      0.83,
      0.123,
      i % 3 === 0 ? 0x846858 : 0x856050,
    );
  box(X - 0.162, H + 0.48, Z, 0.32, 0.094, L - 0.13, 0x573728);
  if (solids.mesh.count + ribs.mesh.count > 4700)
    throw Error("临湖建筑实例过多");
  return illuminate;
}
