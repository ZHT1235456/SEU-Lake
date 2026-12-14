import * as T from "three";
import { rng, type Tree } from "../../../packages/geo/grove";
import { batch } from "./land";

function drySpray() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!,
    r = rng(704);
  g.translate(126, 134);
  for (let j = 0; j < 16; j++) {
    const a = r() * Math.PI * 2,
      len = 40 + 70 * r();
    g.save();
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.strokeStyle = "#a69987";
    g.lineWidth = 1.4;
    g.quadraticCurveTo(13, len / 2, 0, len);
    g.stroke();
    for (let i = 0; i < 46; i++) {
      const p = r(),
        x = 26 * p * (1 - p),
        y = p * len;
      const k = 145 + Math.floor(110 * r());
      g.strokeStyle = "rgb(" + k + "," + k + "," + k + ")";
      g.lineWidth = 0.97 + 1.22 * r();
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 38, y + 4 + 14 * r());
      g.stroke();
    }
    g.restore();
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshLambertMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: 0.32,
  });
}

// Two vertical foreground trees are strong silhouettes in the December pan.
// Their bearing is observed, their distance and branching are provisional.
export function shoreTrees(group: T.Group, count: number, whole = false) {
  const wood = batch(
    group,
    new T.CylinderGeometry(0.23, 0.5, 1, 6, 1, true),
    count * (1 + 48 * 13),
  );
  const leaves = whole
    ? batch(group, new T.PlaneGeometry(1, 1), count * 48 * 24, drySpray())
    : batch(group, new T.IcosahedronGeometry(1), count * 48 * 12);
  if (whole) leaves.mesh.material.alphaTest = 0.18;
  const winter = batch(
    group,
    new T.PlaneGeometry(1, 1),
    count * 48 * 12,
    drySpray(),
  );
  const up = new T.Vector3(0, 1, 0),
    obj = new T.Object3D(),
    bark = new T.Color(0x4c392c);
  function stem(a: T.Vector3, b: T.Vector3, diameter: number) {
    const direction = b.clone().sub(a);
    obj.position.lerpVectors(a, b, 0.5);
    obj.scale.set(diameter, direction.length(), diameter);
    obj.quaternion.setFromUnitVectors(up, direction.normalize());
    obj.updateMatrix();
    wood.mesh.setMatrixAt(wood.mesh.count, obj.matrix);
    wood.mesh.setColorAt(wood.mesh.count++, bark);
  }
  function add(tree: Tree, y: number) {
    const starts = batches.map((b) => b.mesh.count);
    const {
      position: [x, z],
      scale: h,
      tone,
    } = tree;
    const r = rng(
      whole
        ? 349 + 127 * Number(tree.id.slice(-1))
        : tree.id.endsWith("0")
          ? 322
          : 181,
    );
    const origin = new T.Vector3(x, y - 0.05, z),
      tip = new T.Vector3(x + 0.08, y + h, z - 0.025);
    stem(origin, tip, (whole ? 0.014 : 0.018) * h);
    for (let i = 0; i < 48; i++) {
      const t =
          (whole && tree.id.endsWith("4") ? 0.122 : 0.18) +
          0.8 * ((i + 0.48 * r()) / 48),
        angle = 2.4 * i + 0.2 * r();
      const u = new T.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const v = new T.Vector3(-u.z, 0, u.x);
      const start = origin.clone().lerp(tip, t);
      const len = h * (0.07 + 0.14 * r()) * (1 - 0.85 * t);
      const bend = start
        .clone()
        .addScaledVector(u, len * 0.48)
        .addScaledVector(up, len * (0.22 * r() - 0.08));
      const end = bend
        .clone()
        .addScaledVector(u, len * 0.52)
        .addScaledVector(up, len * (0.08 + r() * 0.42));
      stem(start, bend, 0.021 * len);
      for (let j = 0; j < 6; j++) {
        const q = (j + 1) / 6;
        const foot = bend.clone().lerp(end, j / 6);
        const elbow = bend.clone().lerp(end, q);
        stem(foot, elbow, 0.012 * len * (1 - 0.76 * q));
        const turn = j % 2 ? 1 : -1;
        const twig = foot
          .clone()
          .addScaledVector(v, turn * (0.08 + 0.26 * r()) * len)
          .addScaledVector(u, 0.19 * len)
          .addScaledVector(up, (r() - 0.28) * 0.34 * len);
        stem(foot, twig, 0.006 * len);
        for (const p of [twig, elbow]) {
          const d = (0.07 + 0.1 * r()) * len;
          if (whole) {
            const lean = r();
            for (const a of [angle, angle + Math.PI / 2])
              leaves.put(
                p.x,
                p.y,
                p.z,
                d * 4.3,
                d * 2.72,
                1,
                [0x88aa58, 0x96b064, 0x71994e, 0x98ae5c, 0x9db662][tone],
                a,
                lean - 0.18,
                turn * 0.27,
              );
            continue;
          }
          leaves.put(
            p.x,
            p.y,
            p.z,
            d * 1.45,
            d * 0.73,
            d,
            [0x627842, 0x70834b, 0x4e683b, 0x647443, 0x68743d][tone],
            angle,
            r() * 0.4,
          );
        }
        if (r() > 0.21) {
          const d = len * (whole ? 0.33 + r() * 0.54 : 0.19 + r() * 0.34);
          for (const a of [angle, angle + Math.PI / 2])
            winter.put(
              twig.x,
              twig.y,
              twig.z,
              d,
              d * 0.76,
              1,
              tree.id.endsWith("0") ? 0x725044 : j % 3 ? 0xa57656 : 0x855142,
              a,
              0.35,
              r(),
            );
        }
      }
    }
    for (const [i, b] of batches.entries()) {
      const row = owners.get(b.mesh)!;
      row.length = b.mesh.count;
      row.fill(tree, starts[i]);
    }
  }
  const batches = [wood, leaves, winter];
  const owners = new Map<T.Object3D, Tree[]>(batches.map((b) => [b.mesh, []]));
  function season(index: number) {
    leaves.mesh.visible = index !== 0;
    winter.mesh.visible = index === 0 || index === 3;
    leaves.mesh.material.color.setHex(
      index === 3 ? 0xe99753 : index === 1 ? 0xc6df77 : 0xffffff,
    );
  }
  return {
    add,
    season,
    owners,
    clear() {
      for (const b of batches) {
        b.mesh.count = 0;
        owners.get(b.mesh)!.length = 0;
      }
    },
    update() {
      for (const { mesh } of batches) {
        mesh.castShadow = true;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
    },
  };
}
