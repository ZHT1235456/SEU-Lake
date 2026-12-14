import * as T from "three";
import { covers, type Hatch, type PartSpec } from "./rig.ts";
import type { Vessel } from "./clearance.ts";

export type Device = {
  id: string;
  model: string;
  parent: string;
  position: number[];
  rotation: number[];
  enabled: boolean;
};
export type Layout = {
  schema: 1;
  revision: string;
  number: string;
  angles: Record<Hatch, number>;
  devices: Device[];
};
export const storageKey = "seu.personal.assembly.1";
export const free = "Free";
const error = () => {
  throw Error("方案与当前艇模不匹配，已保留原布局");
};
const vector = (a: number[], n: number) =>
  Array.isArray(a) && a.length === n && a.every(Number.isFinite);
const rootOf = (o: T.Object3D) => String(o.userData.stableId);
function matrixIn(part: T.Object3D, base: T.Object3D) {
  base.updateWorldMatrix(true, false);
  part.updateWorldMatrix(true, false);
  return base.matrixWorld.clone().invert().multiply(part.matrixWorld);
}
export function assembly(r: Vessel, revision: string, deck: number) {
  const hull = r.at("Hull"),
    templates = new Map<string, T.Object3D[]>(),
    models = new Map<string, string>(),
    unbound = new Set<string>();
  const specs = new Map<string, PartSpec>(r.mounts.map((m) => [m.id, m]));
  const ids = [...specs.keys()];
  const angles = { BowHatch: 0, SternHatch: 0 };
  let number = "3";
  for (const id of ids) {
    models.set(id, id);
    templates.set(
      id,
      r
        .at(id)
        .children.filter((c) => !c.userData.stableId)
        .map((c) => c.clone()),
    );
  }
  function validate(l: Layout) {
    if (
      !l ||
      l.schema !== 1 ||
      l.revision !== revision ||
      typeof l.number !== "string" ||
      !/^\d{1,3}$/.test(l.number) ||
      !Array.isArray(l.devices) ||
      l.devices.length !== ids.length ||
      !l.angles
    )
      error();
    for (const name of covers)
      if (
        !Number.isFinite(l.angles[name]) ||
        l.angles[name] < 0 ||
        l.angles[name] > 110
      )
        error();
    const links = new Map(l.devices.map((d) => [d.id, d]));
    for (const d of l.devices) {
      if (
        !specs.has(d.id) ||
        !specs.has(d.model) ||
        !vector(d.position, 3) ||
        !vector(d.rotation, 4) ||
        Math.abs(Math.hypot(...d.rotation) - 1) > 1e-5 ||
        typeof d.enabled !== "boolean"
      )
        error();
      if (d.position.some((x) => Math.abs(x) > 1e4)) error();
      const seen = new Set([d.id]);
      let next = d.parent;
      while (links.has(next)) {
        if (seen.has(next) || !links.get(next)!.enabled) error();
        seen.add(next);
        next = links.get(next)!.parent;
      }
      if (![free, "Hull", ...covers].includes(next)) error();
    }
    if (links.size !== ids.length) error();
  }
  function snapshot(): Layout {
    const devices = ids.map((id) => {
      const part = r.at(id);
      return {
        id,
        model: models.get(id)!,
        enabled: part.visible,
        parent: unbound.has(id) ? free : rootOf(part.parent!),
        position: part.position.toArray(),
        rotation: part.quaternion.toArray(),
      };
    });
    return { schema: 1, revision, number, angles: { ...angles }, devices };
  }
  function change(id: string, model: string) {
    if (!templates.has(model) || !models.has(id)) error();
    if (models.get(id) === model) return;
    const part = r.at(id);
    for (const c of [...part.children])
      if (!c.userData.stableId) c.removeFromParent();
    for (const c of templates.get(model)!) part.add(c.clone());
    models.set(id, model);
  }
  function setNumber(s: string) {
    if (!/^\d{1,3}$/.test(s)) error();
    number = s;
  }
  function angle(name: Hatch, value: number) {
    if (!Number.isFinite(value) || value < 0 || value > 110) error();
    angles[name] = value;
    r.angle(name, value);
  }
  function restore(l: Layout) {
    validate(l);
    setNumber(l.number);
    for (const name of covers) angle(name, l.angles[name]);
    unbound.clear();
    for (const id of ids) r.at(id).removeFromParent();
    for (const d of l.devices) {
      change(d.id, d.model);
      const part = r.at(d.id);
      if (d.parent === free) unbound.add(d.id);
      (d.parent === free ? hull : r.at(d.parent)).add(part);
      part.visible = d.enabled;
      part.userData.removed = !d.enabled;
      part.position.fromArray(d.position);
      part.quaternion.fromArray(d.rotation).normalize();
    }
    r.root.updateWorldMatrix(true, true);
  }
  const initial = snapshot();
  function detach(id: string) {
    if (!specs.has(id)) error();
    hull.attach(r.at(id));
    unbound.add(id);
  }
  function enable(id: string, enabled: boolean) {
    if (!specs.has(id)) error();
    const part = r.at(id);
    if (!enabled)
      for (const child of [...part.children]) {
        if (specs.has(rootOf(child))) detach(rootOf(child));
      }
    part.visible = enabled;
    part.userData.removed = !enabled;
  }
  function available(id: string) {
    return ["Hull", ...covers, ...ids].filter((p) => {
      const mount = r.at(p);
      if (!mount.visible || p === id) return false;
      let cycle = false;
      mount.traverseAncestors((o) => {
        if (o === r.at(id)) cycle = true;
      });
      return !cycle;
    });
  }
  // Support patches in local metres. The scanner's hanging lead is not a foot.
  function patch(parent: string) {
    if (parent === "Hull") return { x: 0, z: 0, y: deck, w: 0.226, d: 0.52 };
    if (parent === "BowHatch" || parent === "SternHatch")
      return { x: 0, z: -0.11, y: 0.0072, w: 0.158, d: 0.091 };
    const spec = specs.get(models.get(parent)!)!;
    if (spec.id === "Crossbar")
      return { x: 0, y: 0.2855, z: 0.003, w: 0.055, d: 0.052 };
    const [a, b] = spec.bounds;
    return {
      x: (a[0] + b[0]) / 2,
      y: b[1],
      z: (a[2] + b[2]) / 2,
      w: (b[0] - a[0]) / 2,
      d: (b[2] - a[2]) / 2,
    };
  }
  function pose(id: string, parent = "Hull") {
    const m = matrixIn(r.at(id), r.at(parent)),
      p = new T.Vector3(),
      q = new T.Quaternion();
    m.decompose(p, q, new T.Vector3());
    return { p, q };
  }
  function setPose(id: string, p: T.Vector3, q: T.Quaternion) {
    if (
      !specs.has(id) ||
      !vector(p.toArray(), 3) ||
      !vector(q.toArray(), 4) ||
      q.lengthSq() < 1e-6
    )
      error();
    const obj = r.at(id),
      m = matrixIn(hull, obj.parent!).multiply(
        new T.Matrix4().compose(p, q, new T.Vector3(1, 1, 1)),
      );
    m.decompose(obj.position, obj.quaternion, new T.Vector3());
    obj.updateWorldMatrix(true, true);
  }
  function support(id: string, parent: string) {
    const { x, y, z, w, d } = patch(parent);
    const { p, q } = pose(id, parent);
    const a = specs.get(models.get(id)!)!.bounds;
    let min = Infinity,
      max = -Infinity;
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        const foot = new T.Vector3(a[i][0], 0, a[j][2])
          .applyQuaternion(q)
          .add(p);
        min = Math.min(min, foot.y - y);
        max = Math.max(max, foot.y - y);
      }
    const outside =
      Math.abs(p.x - x) > w + 0.001 ||
      Math.abs(p.z - z) > d + 0.001 ||
      (parent === "Hull" &&
        Math.abs(p.x) < 0.154 &&
        ((p.z > -0.25 && p.z < -0.011) || (p.z > 0.217 && p.z < 0.458)));
    return { gap: min, high: max, outside };
  }
  function snap(id: string, parent: string) {
    if (!available(id).includes(parent)) error();
    const { x, y, z, w, d } = patch(parent);
    const { p, q } = pose(id, parent);
    const yaw = new T.Euler().setFromQuaternion(q, "YXZ").y;
    if (Math.abs(p.x - x) > w || Math.abs(p.z - z) > d) {
      p.x = x;
      p.z = z;
    }
    if (
      parent === "Hull" &&
      Math.abs(p.x) < 0.154 &&
      ((p.z > -0.25 && p.z < -0.011) || (p.z > 0.217 && p.z < 0.458))
    )
      p.x = p.x < 0 ? -0.194 : 0.194;
    const part = r.at(id);
    r.at(parent).add(part);
    part.position.set(p.x, y, p.z);
    part.rotation.set(0, yaw, 0, "YXZ");
    part.updateWorldMatrix(true, true);
    unbound.delete(id);
  }
  return {
    r,
    ids,
    initial,
    snapshot,
    restore,
    change,
    setNumber,
    angle,
    detach,
    enable,
    pose,
    setPose,
    snap,
    support,
    available,
    models,
    angles,
    unbound,
  };
}
export type Assembly = ReturnType<typeof assembly>;
