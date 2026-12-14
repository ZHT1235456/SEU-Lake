import * as T from "three";

export type PartSpec = {
  id: string;
  kind: string;
  mount: string;
  origin: number[];
  bounds: number[][];
  testAngleDeg: number | null;
  volumes?: { name: string; bounds: number[][] }[];
};
export const covers = ["BowHatch", "SternHatch"] as const;
export type Hatch = (typeof covers)[number];

// Check the node contract before offering a hand-edited GLB to the application.
export function rig(root: T.Object3D, spec: PartSpec[]) {
  const ids = new Set(spec.map((p) => p.id));
  if (
    ids.size !== spec.length ||
    !ids.has("Hull") ||
    !covers.every((k) => ids.has(k))
  )
    throw Error("缺少独立艇体或舱盖");
  const parts = new Map<string, T.Object3D>(),
    measured: Record<string, number[][]> = {};
  const at = (id: string) => {
    const part = parts.get(id);
    if (!part) throw Error("缺少部件 " + id);
    return part;
  };
  root.updateMatrixWorld(true);
  for (const entry of spec) {
    const name = entry.id;
    const group = root.getObjectByName(name);
    if (
      !group ||
      group.userData.stableId !== name ||
      group.userData.kind !== entry.kind
    )
      throw Error(name + " 标识或分类不匹配");
    const inverse = group.matrixWorld.clone().invert();
    const local = new T.Box3(),
      point = new T.Vector3();
    if (
      group
        .getWorldPosition(point)
        .distanceTo(new T.Vector3().fromArray(entry.origin)) > 1e-5
    )
      throw Error(name + " 枢轴不匹配");
    group.traverse((o) => {
      if (!(o instanceof T.Mesh)) return;
      const a = o.geometry.attributes.position;
      const m = inverse.clone().multiply(o.matrixWorld);
      for (let i = 0; i < a.count; i++)
        local.expandByPoint(point.fromBufferAttribute(a, i).applyMatrix4(m));
    });
    if (local.isEmpty()) throw Error(name + " 为空");
    measured[name] = [local.min.toArray(), local.max.toArray()];
    for (let i = 0; i < 2; i++)
      if (
        measured[name][i].some(
          (n, k) =>
            !Number.isFinite(n) || Math.abs(n - entry.bounds[i][k]) > 1e-5,
        )
      )
        throw Error(name + " 局部尺寸不匹配");
    parts.set(name, group);
  }
  const deck = at("Hull");
  const span = new T.Box3()
    .setFromObject(root, true)
    .getSize(new T.Vector3())
    .toArray();
  const mounts = spec.filter((p) => p.kind === "equipment");
  if (mounts.some((s) => covers.includes(s.mount as Hatch)))
    throw Error("默认装配不应连接到盖板");
  for (const entry of spec) {
    if (entry.kind === "fixed") continue;
    const mount =
      entry.mount === "Deck" || entry.mount === "Hull" ? deck : at(entry.mount);
    mount.attach(at(entry.id));
  }
  const rest = new Map(
    covers.map((name) => [name, at(name).quaternion.clone()]),
  );
  function angle(name: Hatch, deg: number) {
    const group = at(name);
    group.quaternion
      .copy(rest.get(name)!)
      .multiply(
        new T.Quaternion().setFromAxisAngle(
          new T.Vector3(1, 0, 0),
          T.MathUtils.degToRad(deg),
        ),
      );
    group.updateWorldMatrix(true, true);
  }
  return { root, at, measured, span, mounts, angle, parts, spec };
}
