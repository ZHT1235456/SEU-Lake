import * as T from "three";
import type { Hatch, rig } from "./rig.ts";

export type Vessel = ReturnType<typeof rig>;
export type Contact = { id: string; deg: number };
// Evaluate in the CLOSED hinge frame. This handles a moving parent even when the
// vessel is rotated in world space. Only test independent equipment.
export function sweep(r: Vessel, name: Hatch, limit: number) {
  if (!Number.isFinite(limit) || limit < 0 || limit > 180)
    throw Error("舱盖预览角度超出范围");
  const cover = r.at(name),
    saved = cover.quaternion.clone();
  r.root.updateWorldMatrix(true, true);
  r.angle(name, 0);
  const local = cover.matrixWorld.clone().invert();
  cover.quaternion.copy(saved);
  cover.updateWorldMatrix(true, true);
  const [lo, hi] = r.measured[name].map((p) => new T.Vector3().fromArray(p));
  const detail = r.spec.find((s) => s.id === name)?.volumes;
  const boxes = detail?.length
    ? detail.map(
        (p) =>
          new T.Box3(
            new T.Vector3().fromArray(p.bounds[0]),
            new T.Vector3().fromArray(p.bounds[1]),
          ),
      )
    : [new T.Box3(lo.clone(), hi.clone())];
  // Gear bolted to this lid sweeps with it. Compute its local envelope
  // in the current hinge frame so the result is independent of lid angle.
  const hinge = cover.matrixWorld.clone().invert();
  for (const { id } of r.mounts) {
    const part = r.at(id);
    if (part.userData.removed || !cover.getObjectById(part.id)) continue;
    const bounds = new T.Box3();
    function envelope(node: T.Object3D) {
      if (node !== part && node.userData.stableId) return;
      if (node instanceof T.Mesh) {
        const geom = node.geometry as T.BufferGeometry;
        if (!geom.boundingBox) geom.computeBoundingBox();
        bounds.union(
          geom
            .boundingBox!.clone()
            .applyMatrix4(hinge.clone().multiply(node.matrixWorld)),
        );
      }
      for (const child of node.children) envelope(child);
    }
    envelope(part);
    if (!bounds.isEmpty()) {
      boxes.push(bounds);
      lo.min(bounds.min);
      hi.max(bounds.max);
    }
  }
  const radial = Math.hypot(
    Math.max(Math.abs(lo.y), Math.abs(hi.y)),
    Math.max(Math.abs(lo.z), Math.abs(hi.z)),
  );
  const broad = new T.Box3(
    new T.Vector3(lo.x, -radial, -radial),
    new T.Vector3(hi.x, radial, radial),
  );
  const samples: { id: string; vertices: T.Vector3[] }[] = [];
  const triangle = new T.Triangle();
  for (const { id } of r.mounts) {
    const device = r.at(id);
    if (device.userData.removed) continue;
    let attached = false;
    device.traverseAncestors((o) => {
      if (o === cover) attached = true;
    });
    if (attached) continue;
    const vertices: T.Vector3[] = [];
    function add(node: T.Object3D) {
      if (node !== device && node.userData.stableId) return;
      if (node instanceof T.Mesh) {
        const tr = local.clone().multiply(node.matrixWorld);
        const geom = node.geometry as T.BufferGeometry;
        const a = geom.getAttribute("position"),
          idx = geom.getIndex();
        const p = (i: number) =>
          new T.Vector3()
            .fromBufferAttribute(a, idx ? idx.getX(i) : i)
            .applyMatrix4(tr);
        for (let i = 0; i < (idx?.count ?? a.count); i += 3) {
          const u = p(i),
            v = p(i + 1),
            w = p(i + 2);
          if (broad.intersectsTriangle(triangle.set(u, v, w)))
            vertices.push(u, v, w);
        }
      }
      for (const child of node.children) add(child);
    }
    add(device);
    if (vertices.length) samples.push({ id, vertices });
  }
  const contacts: Contact[] = [];
  for (let i = 0; i <= Math.ceil(limit); i++) {
    const deg = Math.min(limit, i),
      a = T.MathUtils.degToRad(deg);
    const c = Math.cos(a),
      s = Math.sin(a);
    const rotate = (out: T.Vector3, v: T.Vector3) =>
      out.set(v.x, v.y * c + v.z * s, v.z * c - v.y * s);
    for (const { id, vertices } of samples) {
      for (let j = 0; j < vertices.length; j += 3) {
        rotate(triangle.a, vertices[j]);
        rotate(triangle.b, vertices[j + 1]);
        rotate(triangle.c, vertices[j + 2]);
        if (boxes.some((b) => b.intersectsTriangle(triangle))) {
          contacts.push({ id, deg });
          break;
        }
      }
    }
  }
  return contacts;
}
