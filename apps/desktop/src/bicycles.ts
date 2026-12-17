import * as T from "three";
import { place, bearing, terraceTop } from "../../../packages/geo/library";
import { assistBike, assistAxle } from "./assist-bike";
import { campusBike, pedalAxle } from "./campus-bike";
import { lettering } from "./bike-parts";
import { batch } from "./land";
import type { Stone } from "./masonry";

function letteringMap() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = lettering.length * 160;
  const ctx = canvas.getContext("2d")!;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  function pill(x: number, y: number, w: number, h: number, paint: string) {
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, h / 2);
    ctx.fill();
  }
  for (const [i, line] of lettering.entries()) {
    ctx.save();
    ctx.translate(0, i * 160);
    ctx.font = 'bold 116px "Microsoft YaHei", sans-serif';
    ctx.fillStyle = "#173556";
    if (line === "哈啰蓝鲸号") {
      ctx.fillStyle = "#165e9c";
      ctx.fillText("哈啰", 322, 85);
      pill(458, 12, 365, 136, "#1166ad");
      ctx.fillStyle = "#ffffff";
      ctx.font = 'bold 94px "Microsoft YaHei", sans-serif';
      ctx.fillText("蓝鲸号", 640, 85);
    } else if (line === "哈啰校园") {
      ctx.fillText("哈啰", 384, 83);
      pill(505, 13, 265, 134, "#203d59");
      ctx.fillStyle = "#fff";
      ctx.font = 'bold 109px "Microsoft YaHei", sans-serif';
      ctx.fillText("校园", 638, 84);
    } else if (line === "东南大学") {
      pill(18, 10, 988, 140, "#f6faf9");
      pill(180, 30, 100, 100, "#8b905e");
      pill(191, 41, 78, 78, "#f6faf9");
      ctx.fillStyle = "#1c354a";
      ctx.font = 'bold 98px "KaiTi", "Microsoft YaHei", serif';
      ctx.fillText("东 南 大 学", 561, 85);
    } else if (line === "鲸纹") {
      ctx.fillStyle = "rgba(229,250,255,.8)";
      ctx.beginPath();
      ctx.moveTo(106, 110);
      ctx.bezierCurveTo(340, 149, 376, 96, 538, 70);
      ctx.bezierCurveTo(756, 34, 813, 105, 915, 9);
      ctx.bezierCurveTo(863, 121, 721, 85, 553, 109);
      ctx.bezierCurveTo(331, 171, 197, 151, 106, 110);
      ctx.fill();
      pill(552, 27, 22, 22, "#d5f5fc");
      pill(604, 11, 15, 15, "#d5f5fc");
    } else if (line === "爪印") {
      for (let j = 0; j < 3; j++) {
        const y = 30 + 50 * j;
        for (let n = 0; n < 3; n++) {
          const x = 200 + n * 276 - (j === 1 ? 154 : 0);
          pill(x, y - 23, 270, 46, "#7dd5ef");
          pill(x + 38, y - 9, 34, 18, "#226590");
          for (let d = -1; d <= 1; d++)
            pill(x + 20 + 9 * d * d, y + 12 * d - 4, 11, 8, "#226590");
        }
      }
    } else ctx.fillText(line, 512, 83, 970);
    ctx.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Preserve the positions and seed sequence of the 04:08 forecourt layout.
// Both models are built once. Each parking row can be culled independently.
export function bicycles(parent: T.Group, { r }: Stone) {
  const rows = [-96, -64, -42, -22, 23, 48, 71, 92];
  const limit = rows.length * 5;
  const pedal = campusBike(),
    assist = assistBike();
  const enamel = new T.MeshPhongMaterial({
    vertexColors: true,
    specular: 0x252932,
    shininess: 32,
  });
  const ink = new T.MeshLambertMaterial({
    map: letteringMap(),
    transparent: true,
    depthWrite: false,
  });
  function row(model: typeof pedal, label: string, capacity: number) {
    const body = new T.InstancedMesh(model.body, enamel, capacity);
    const print = new T.InstancedMesh(model.print, ink, capacity);
    body.name = label;
    print.name = label + " · 字样";
    body.count = print.count = 0;
    parent.add(body, print);
    return (x: number, z: number, angle: number) => {
      if (body.count >= capacity) throw Error("停车区车辆超出容量");
      const m = new T.Matrix4()
        .makeRotationY(angle)
        .setPosition(x, terraceTop, z);
      body.setMatrixAt(body.count++, m);
      print.setMatrixAt(print.count++, m);
    };
  }
  // Short contact shadows still read on the paving under the overcast sky.
  const mask = document.createElement("canvas");
  mask.width = mask.height = 64;
  const ctx = mask.getContext("2d")!;
  const falloff = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  falloff.addColorStop(0, "rgba(0,0,0,.52)");
  falloff.addColorStop(0.4, "rgba(0,0,0,.22)");
  falloff.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = falloff;
  ctx.fillRect(0, 0, 64, 64);
  const shade = batch(
    parent,
    new T.PlaneGeometry(1, 1),
    3 * limit,
    new T.MeshLambertMaterial({
      map: new T.CanvasTexture(mask),
      transparent: true,
      depthWrite: false,
    }),
  );

  for (const u of rows) {
    const placePedal = row(pedal, "哈啰校园单车", 3),
      placeAssist = row(assist, "哈啰校园助力车", 2);
    const n = 2 + Math.floor(4 * r());
    for (let i = 0; i < n; i++) {
      const variation = r(),
        angle =
          bearing +
          (i === 1 ? Math.PI : 0) +
          (u === 23 ? 0.73 + 0.15 * variation : 0.79 + variation * 0.68),
        co = Math.cos(angle),
        si = Math.sin(angle);
      // Stagger the foreground pair so the pedal basket clears the assist bike's shroud.
      const [x, z] = place(
        u + i * 1.18 - (u === 23 && i === 0 ? 0.27 : 0),
        -33.1 + r() * 0.65,
      );
      const at = (a: number, h: number, d = 0): [number, number, number] => [
        x + co * a + si * d,
        terraceTop + h,
        z - si * a + co * d,
      ];
      // Consume the original colour variation sample to keep other rows fixed.
      r();
      const electric = i === 1 || i === 4;
      if (electric) placeAssist(x, z, angle);
      else placePedal(x, z, angle);
      shade.put(
        ...at(0, 0.005),
        electric ? 1.91 : 2.12,
        electric ? 0.82 : 0.67,
        1,
        0xffffff,
        angle,
        -Math.PI / 2,
      );
      const axle = electric ? assistAxle : pedalAxle;
      for (const a of [-axle, axle]) {
        shade.put(
          ...at(a, 0.006),
          0.5,
          electric ? 0.23 : 0.16,
          1,
          0xffffff,
          angle,
          -Math.PI / 2,
        );
      }
    }
  }
  shade.mesh.computeBoundingSphere();
}
