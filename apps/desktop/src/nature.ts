import * as T from "three";
import { batch } from "./land";
import { northTrees } from "./north-trees";
import { shoreTrees } from "./shore-trees";
import { crown } from "./lakeside";
import { rng, grove, type Tree } from "../../../packages/geo/grove";
import type { Ground } from "../../../packages/geo";
import type { Paths } from "../../../packages/geo/paths";
function foliage() {
  const canvas = document.createElement("canvas"),
    r = rng(998);
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  function branch(x: number, y: number, a: number, length: number, n: number) {
    const X = x + Math.cos(a) * length,
      Y = y + Math.sin(a) * length;
    c.lineWidth = 0.3 + n * n * 0.28;
    c.strokeStyle = "#4c4131";
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.stroke();
    if (n <= 2) {
      const light = Math.floor(54 + (0.9 - Y / 512) * 120 + 40 * r());
      for (let i = 0; i < 22; i++) {
        const t = r() * 6.28,
          d = Math.sqrt(r()) * 28,
          l = light + Math.floor(75 * r());
        c.fillStyle = "rgb(" + l + "," + l + "," + l + ")";
        c.beginPath();
        c.ellipse(
          X + d * Math.cos(t),
          Y + d * Math.sin(t),
          2 + r() * 4,
          1 + r() * 2,
          r() * 3,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
    }
    if (n > 0)
      for (let i = -1; i <= 1; i++)
        branch(
          X,
          Y,
          a * 0.75 - 0.39 + i * (0.32 + r() * 0.59),
          length * (0.58 + r() * 0.21),
          n - 1,
        );
  }
  for (let i = -2; i <= 2; i++)
    branch(256, 445, -Math.PI / 2 + i * 0.38, 88 + r() * 22, 5);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function soil(surface: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>) {
  const data = new Uint8Array(512 * 512 * 4),
    r = rng(113);
  for (let i = 0; i < data.length; i += 4) {
    const x = (((i / 4) % 512) * Math.PI) / 256,
      y = (Math.floor(i / 2048) * Math.PI) / 256;
    const k =
      198 +
      54 * (r() - 0.5) +
      22 * Math.cos(7 * x + 3 * Math.sin(8 * y)) +
      20 * Math.sin(9 * y + Math.cos(21 * x)) +
      13 * Math.cos(40 * x + 19 * y);
    data[i] = data[i + 1] = data[i + 2] = Math.min(255, k);
    data[i + 3] = 255;
  }
  const tex = new T.DataTexture(data, 512, 512);
  tex.magFilter = T.LinearFilter;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  const p = surface.geometry.getAttribute("position"),
    uv = [];
  for (let i = 0; i < p.count; i++) uv.push(p.getX(i) / 6, p.getZ(i) / 6);
  surface.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  surface.material.map = tex;
}
export function nature(
  scene: T.Scene,
  g: Ground,
  roads: Paths,
  surface: Parameters<typeof soil>[0],
  whole = false,
) {
  soil(surface);
  const group = new T.Group();
  scene.add(group);
  const base = grove(g, roads),
    clock = { value: 0 };
  const canopy = whole ? crown() : undefined;
  const mat = new T.MeshLambertMaterial({
    map: canopy?.map ?? foliage(),
    vertexColors: whole,
    alphaTest: 0.26,
    side: T.DoubleSide,
  });
  mat.onBeforeCompile = (s) => {
    s.uniforms.breeze = clock;
    s.vertexShader =
      "uniform float breeze;\n" +
      s.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntransformed.x+=.012*uv.y*sin(breeze+instanceMatrix[3].x+uv.y*3.);",
      );
  };
  const leaves = batch(
    group,
    canopy?.leaves ?? new T.PlaneGeometry(1, 1, 1, 1),
    base.length * (whole ? 1 : 3),
    mat,
  );
  const trunks = batch(
    group,
    canopy?.wood ?? new T.CylinderGeometry(0.25, 0.5, 1, 5, 1, true),
    base.length,
  );
  leaves.mesh.castShadow = true;
  trunks.mesh.castShadow = true;
  const palette = [0x78904b, 0x667c37, 0x9ba24e, 0x516939, 0x889a4f];
  let active: Tree[] = [];
  const regular: Tree[] = [];
  const shore = g.site
    ? shoreTrees(group, g.site.bank.trees.length, whole)
    : undefined;
  const north =
    roads.library && canopy
      ? northTrees(group, base, clock, surface.geometry, g)
      : undefined;
  function redraw(trees: Tree[]) {
    active = trees;
    regular.length = 0;
    shore?.clear();
    north?.clear();
    leaves.mesh.count = trunks.mesh.count = 0;
    for (const tree of trees) {
      const {
        position: [x, z],
        scale: h,
        tone,
      } = tree;
      const y = g.height(x, z);
      if (shore && tree.id.startsWith("west:shore:")) {
        shore.add(tree, y);
        continue;
      }
      if (north?.ids.has(tree.id)) {
        north.add(tree, y);
        continue;
      }
      regular.push(tree);
      if (canopy) {
        const spread =
          h * (0.69 + 0.22 * Math.sin(x * 3.64 + z) + tone * 0.043);
        trunks.put(x, y, z, spread, h, spread, 0x584536, x + z);
        leaves.put(
          x,
          y + 0.599 * h,
          z,
          spread,
          h * 0.86,
          spread,
          palette[tone],
          x + z,
        );
        continue;
      }
      trunks.put(x, y + 0.21 * h, z, h * 0.04, h * 0.48, h * 0.04, 0x574332);
      for (let k = 0; k < 3; k++)
        leaves.put(
          x,
          y + 0.61 * h,
          z,
          h * 0.94,
          h * 0.89,
          1,
          palette[tone],
          x + (k * Math.PI) / 3,
        );
    }
    shore?.update();
    north?.update();
    for (const { mesh } of [leaves, trunks]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  redraw(base);
  const r = rng(881);
  const stones = batch(group, new T.IcosahedronGeometry(1), 900);
  const blades: number[] = [],
    colors: number[] = [],
    c = new T.Color();
  for (let i = 0; i < 8500; i++) {
    const x = -97 + 29 * r(),
      z = 164 + 47 * r(),
      d = g.distance(x, z);
    if (d < -0.05 || d > 13) continue;
    if (g.site) {
      const { along } = g.site.bank.coordinates(x, z);
      if (
        (Math.abs(along - 0.28 * d - 0.14 * Math.sin(3 * d)) < 0.48 && d < 9) ||
        (d >= 9 && d < 11 && Math.abs(along) < 20) ||
        (Math.abs(along) < 2.45 && d < 0.68)
      )
        continue;
    }
    const y = g.height(x, z);
    if (d < 1.6 && stones.mesh.count < 900) {
      const s = 0.01 + 0.13 * r() ** 3;
      stones.put(
        x,
        y,
        z,
        s,
        0.55 * s,
        0.8 * s,
        r() > 0.5 ? 0x65534a : 0x968467,
        r() * 6,
      );
    }
    if (d > r() * 1.9 + 0.36 || (d < 0.45 && Math.sin(z * 1.4) > 0.6)) {
      const h =
        (d < 1 ? 0.51 : whole ? 0.118 : 0.18) *
        (0.22 + r()) *
        (1 + 0.23 * Math.cos(z * 5));
      for (let j = 0; j < 11; j++) {
        const a = 6.28 * r(),
          dx = Math.cos(a),
          dz = Math.sin(a),
          l = h * (0.6 + 0.6 * r()),
          w = l * (whole ? 0.029 : 0.056);
        const X = x + 0.09 * dx,
          Z = z + 0.09 * dz;
        const root = whole ? g.height(X, Z) - 0.014 : y - 0.04;
        blades.push(
          X - w * dz,
          root,
          Z + w * dx,
          X + w * dz,
          root,
          Z - w * dx,
          X + dx * l * 0.47,
          root + l,
          Z + dz * l * 0.47,
        );
        c.setHex(r() < 0.24 ? 0xbfa35a : 0x94a347).multiplyScalar(
          0.67 + r() * 0.5,
        );
        colors.push(
          c.r * 0.3,
          c.g * 0.3,
          c.b * 0.25,
          c.r * 0.48,
          c.g * 0.48,
          c.b * 0.34,
          c.r,
          c.g,
          c.b,
        );
      }
    }
  }
  const grass = new T.BufferGeometry();
  grass.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  grass.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const meadow = new T.Mesh(
    grass,
    new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
  );
  group.add(meadow);
  return {
    shore,
    north,
    pick(ray: T.Raycaster) {
      const extra = shore
        ? [...shore.owners.keys()].filter((o) => o.visible)
        : [];
      const hit = ray.intersectObjects(
        [
          trunks.mesh,
          leaves.mesh,
          ...extra,
          ...[...(north?.owners.keys() ?? [])].filter((o) => o.visible),
        ],
        false,
      )[0];
      if (hit?.instanceId === undefined) return undefined;
      const { object, instanceId } = hit;
      if (north?.owners.has(object))
        return north.owners.get(object)![instanceId];
      if (shore?.owners.has(object))
        return shore.owners.get(object)![instanceId];
      return regular[
        Math.floor(instanceId / (object === leaves.mesh && !whole ? 3 : 1))
      ];
    },
    meadow,
    base,
    redraw,
    group,
    clock,
    leaves,
    trunks,
    mat,
    get active() {
      return active;
    },
  };
}
