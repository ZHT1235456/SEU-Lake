import * as T from "three";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";
import {
  bearing,
  place,
  terraceTop,
  mottoBase,
} from "../../../packages/geo/library";
import type { Stone } from "./masonry";
import outlines from "./motto.svg?raw";

// A diagram of the round plaque visible at 03:07. No photograph or school
// identity artwork is embedded. It sits on the same plinth as the letters.
function plaque(radius: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#bb1930";
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.fillStyle = c.strokeStyle = "#fff3e5";
  c.lineWidth = 6;
  for (const radius of [244, 178]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, 2 * Math.PI);
    c.stroke();
  }
  c.textAlign = "center";
  c.font = "bold 37px Georgia, serif";
  const name = "SOUTHEAST UNIVERSITY";
  for (let i = 0; i < name.length; i++) {
    c.save();
    c.rotate((i - (name.length - 1) / 2) * 0.164);
    c.fillText(name[i], 0, -197);
    c.restore();
  }
  c.font = "bold 33px serif";
  c.fillText("东 南 大 学", 0, -105);
  c.font = "bold 26px Georgia, serif";
  c.fillText("1902", 0, 98);
  c.lineWidth = 9;
  c.beginPath();
  c.moveTo(-176, -86);
  c.lineTo(176, -86);
  c.lineTo(0, 221);
  c.closePath();
  c.stroke();
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(-114, -14);
  c.lineTo(0, -82);
  c.lineTo(114, -14);
  c.moveTo(-68, 63);
  c.lineTo(68, 63);
  c.stroke();
  for (const side of [-1, 1]) {
    c.fillRect(side * 145 - 21, -2, 42, 6);
    c.fillRect(side * 145 - 21, 10, 42, 6);
    c.fillRect(side * 145 - 21, 22, 42, 6);
    c.beginPath();
    c.arc(
      0,
      0,
      211,
      Math.PI / 2 + side * 0.23,
      Math.PI / 2 + side * 1.14,
      side < 0,
    );
    c.stroke();
  }
  // Arched opening in the centre of the plaque.
  c.beginPath();
  c.arc(0, 4, 55, Math.PI, 2 * Math.PI);
  c.lineTo(55, 54);
  c.lineTo(-55, 54);
  c.fill();
  c.fillStyle = "#bb1930";
  for (const x of [-29, 0, 29]) {
    c.beginPath();
    c.arc(x, 5, 8.5, Math.PI, 2 * Math.PI);
    c.lineTo(x + 8.5, 39);
    c.lineTo(x - 8.5, 39);
    c.fill();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  const disc = new T.CylinderGeometry(radius, radius, 0.17, 80).rotateX(
    Math.PI / 2,
  );
  const { position, normal, uv } = disc.attributes;
  for (let i = 0; i < position.count; i++) {
    if (normal.getZ(i) > 0.9)
      uv.setXY(
        i,
        0.5 + position.getX(i) / (2 * radius),
        0.5 + position.getY(i) / (2 * radius),
      );
    else uv.setXY(i, 0.02, 0.02);
  }
  return new T.Mesh(disc, new T.MeshLambertMaterial({ map: tex }));
}

export function inscription(parent: T.Group, { blocks }: Stone) {
  const { v, width, depth, height, scale } = mottoBase;
  const top = terraceTop + height;
  const sign = new T.Group();
  const [x, z] = place(0, v);
  sign.name = "以科学名世　以人才报国";
  sign.position.set(x, top, z);
  sign.rotation.y = bearing;
  sign.scale.setScalar(scale);
  parent.add(sign);

  // The sign uses centimetres in its own front plane. Reflecting both Y
  // and Z preserves winding and keeps the counters open in the solid.
  const paths = new SVGLoader().parse(outlines).paths;
  const shapes = paths.flatMap((p) => p.toShapes());
  const geometry = new T.ExtrudeGeometry(shapes, {
    curveSegments: 5,
    depth: 10,
    bevelEnabled: false,
  });
  geometry.scale(0.01, -0.01, -0.01).translate(-width / (2 * scale), 2, 0.05);
  // Dark returns and a lighter top edge keep the scaled relief legible
  // even in the diffuse overcast preset. All ten letters share one draw.
  const normals = geometry.attributes.normal;
  const paint = new T.Color(),
    edge = new T.Color(0xe07b79),
    colors = new T.Float32BufferAttribute(
      new Float32Array(normals.count * 3),
      3,
    );
  for (let i = 0; i < normals.count; i++) {
    if (Math.abs(normals.getZ(i)) > 0.99) paint.setHex(0xc72233);
    else paint.setHex(0x931524).lerp(edge, Math.max(0, normals.getY(i)) ** 5);
    colors.setXYZ(i, paint.r, paint.g, paint.b);
  }
  geometry.setAttribute("color", colors);
  const letters = new T.Mesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true }),
  );
  letters.castShadow = true;
  sign.add(letters);

  const badge = plaque(0.79);
  badge.position.y = 0.79;
  sign.add(badge);
  const plinth = new T.Mesh(
    new T.BoxGeometry(width / scale, height / scale, depth / scale),
    new T.MeshLambertMaterial({ color: 0xc22435 }),
  );
  plinth.position.y = -height / (2 * scale);
  sign.add(plinth);

  // Thin ties on the reverse hold the separated dots in 科、学、国.
  for (const [u, y0, y1] of [
    [271, 117, 130],
    [407, 96, 129],
    [428, 91, 119],
    [1879, 144, 156],
  ]) {
    blocks(
      (u / 100) * scale - width / 2,
      top + (2 - (y0 + y1) / 200) * scale,
      v - 0.054 * scale,
      0.017,
      ((y1 - y0) / 100) * scale,
      0.025,
      0x8c1929,
    );
  }
  // Stop each pin just inside the lowest stroke above its actual location.
  const rings = shapes.map((s) => s.getPoints(5));
  for (const u of [
    30, 64, 106, 238, 296, 425, 452, 539, 574, 617, 716, 759, 1155, 1187, 1229,
    1340, 1421, 1530, 1555, 1675, 1705, 1825, 1894,
  ]) {
    let bottom = 0;
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length];
        if (a.x <= u === b.x <= u) continue;
        bottom = Math.max(
          bottom,
          a.y + ((b.y - a.y) * (u - a.x)) / (b.x - a.x),
        );
      }
    }
    if (!bottom) throw Error("题字支脚未接触字面 " + u);
    const h = ((202 - bottom) / 100) * scale;
    blocks(
      (u / 100) * scale - width / 2,
      top + h / 2,
      v - 0.022,
      0.022,
      h,
      0.027,
      0x9e2332,
    );
  }
}
