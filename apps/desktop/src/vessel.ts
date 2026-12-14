import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { rig } from "../../../packages/vessel/rig";
import {
  assembly,
  storageKey,
  type Layout,
} from "../../../packages/vessel/assembly";
import { profile } from "../../../packages/vessel/profile";
import type input from "virtual:seu-vessel";
import { fineModel } from "./source";

// Project an ink decal onto both hull sides and the flat transom. This lives
// outside the device hierarchy, so changing a number cannot move a sensor.
export function numbers(body: T.Object3D) {
  const original = body.getObjectByName("Number_03")!,
    hull = body.getObjectByName("Hull")!;
  const paper = document.createElement("canvas");
  paper.width = paper.height = 256;
  const pen = paper.getContext("2d")!,
    tex = new T.CanvasTexture(paper);
  const ink = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const decals = new T.Group();
  const shell = hull.children.filter((c) => !c.userData.stableId);
  // Preselect hull triangles that cross the two label patches. Keep the
  // projection in hull coordinates even if the first edit happens mid-turn.
  function stamp() {
    hull.updateWorldMatrix(true, true);
    const inverse = hull.matrixWorld.clone().invert(),
      faces: T.Triangle[] = [];
    for (const group of shell)
      group.traverse((node) => {
        if (!(node instanceof T.Mesh)) return;
        const geom = node.geometry as T.BufferGeometry;
        const tr = inverse.clone().multiply(node.matrixWorld);
        const a = geom.getAttribute("position"),
          ix = geom.getIndex();
        const get = (p: T.Vector3, i: number) =>
          p.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(tr);
        const face = new T.Triangle();
        for (let i = 0; i < (ix?.count ?? a.count); i += 3) {
          const u = get(face.a, i),
            v = get(face.b, i + 1),
            w = get(face.c, i + 2);
          if (
            Math.max(u.y, v.y, w.y) < 0.025 ||
            Math.min(u.y, v.y, w.y) > 0.109 ||
            Math.max(u.z, v.z, w.z) < -0.255 ||
            Math.min(u.z, v.z, w.z) > -0.171
          )
            continue;
          faces.push(face.clone());
        }
      });
    const ray = new T.Ray(),
      point = new T.Vector3();
    for (const side of [1, -1, 0]) {
      const size = side ? 0.084 : 0.128;
      const plane = new T.PlaneGeometry(size, size, 12, 12);
      const p = plane.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i),
          v = p.getY(i);
        if (side) {
          const z = -0.213 - side * u,
            y = 0.067 + v;
          ray.origin.set(side * 0.64, y, z);
          ray.direction.set(-side, 0, 0);
          let outer = 0;
          for (const { a, b, c } of faces)
            if (ray.intersectTriangle(a, b, c, true, point))
              outer = Math.max(outer, point.x * side);
          p.setXYZ(i, side * ((outer || 0.25) + 0.001), y, z);
        } else p.setXYZ(i, u, 0.017 + v, 0.552);
      }
      decals.add(new T.Mesh(plane, ink));
    }
  }
  hull.add(decals);
  let previous = "";
  return (value: string) => {
    if (value === previous) return;
    previous = value;
    original.visible = value === "3";
    decals.visible = !original.visible;
    if (original.visible) return;
    if (!decals.children.length) stamp();
    pen.clearRect(0, 0, 256, 256);
    pen.fillStyle = pen.strokeStyle = "#151d24";
    pen.lineWidth = 6;
    pen.beginPath();
    pen.arc(128, 128, 118, 0, Math.PI * 2);
    pen.stroke();
    pen.font = "bold 158px Arial";
    pen.textAlign = "center";
    pen.textBaseline = "middle";
    pen.fillText(value, 128, 138, 196);
    tex.needsUpdate = true;
  };
}
export async function vessel(data: NonNullable<typeof input>, audit = false) {
  const key = audit ? "seu.audit.assembly.1" : storageKey;
  const cached = data.upgrade
    ? await fineModel(data.upgrade, false).catch(() => null)
    : null;
  const level = (cached && data.upgrade) || data.level;
  const source = cached ?? (await (await fetch(data.url)).arrayBuffer());
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", source)),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
  if (hash !== level.sha256) throw Error("艇模与部件表不匹配");
  const { scene } = await new GLTFLoader().parseAsync(source, "");
  const shape = profile((data.upgrade ?? level).parts);
  function build() {
    const root = scene.clone(true);
    const state = assembly(rig(root, level.parts), data.revision, data.deck);
    const paint = numbers(root);
    paint("3");
    function apply(l: Layout) {
      state.restore(l);
      paint(l.number);
    }
    return { root, state, paint, apply };
  }
  const active = build();
  active.root.position.z = -shape.centre;
  let note = "";
  try {
    const saved = localStorage.getItem(key);
    if (saved) active.apply(JSON.parse(saved));
  } catch {
    note = "存档待核对，正在使用初始方案";
  }
  let ready = false;
  async function upgrade() {
    if (!data.upgrade || cached) return "";
    if (!ready) {
      await fineModel(data.upgrade, true);
      ready = true;
    }
    return " · 精细艇下次启动启用";
  }
  const detail = data.upgrade && !cached ? "中等" : "精细";
  return {
    shape,
    active,
    build,
    note,
    key,
    revision: data.upgrade ? "west-m13.1" : "west-m12.1",
    sha: hash,
    upgrade,
    detail,
  };
}
export type Craft = Awaited<ReturnType<typeof vessel>>;
