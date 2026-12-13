import type { Tree } from "./grove.ts";
export type State = Pick<Tree, "position" | "scale" | "tone"> & {
  deleted: boolean;
};
export type Change = { id: string; base: State; after: State };
export type Layer = { scene: string; changes: Change[] };
export const state = ({ position, scale, tone }: Tree): State => ({
  position,
  scale,
  tone,
  deleted: false,
});
const equal = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const fields = ["position", "scale", "tone", "deleted"] as const;
export function check(layer: Layer) {
  if (
    typeof layer?.scene !== "string" ||
    !Array.isArray(layer.changes) ||
    layer.changes.length > 20000
  )
    throw Error("无效修正文件");
  const ids = new Set();
  for (const row of layer.changes) {
    if (typeof row.id !== "string" || ids.has(row.id)) throw Error("标识冲突");
    ids.add(row.id);
    for (const v of [row.base, row.after]) {
      if (
        !v ||
        !Array.isArray(v.position) ||
        v.position.length !== 2 ||
        !v.position.every((x) => Number.isFinite(x) && Math.abs(x) <= 900) ||
        !Number.isFinite(v.scale) ||
        v.scale < 0.3 ||
        v.scale > 25 ||
        !Number.isInteger(v.tone) ||
        v.tone < 0 ||
        v.tone > 4 ||
        typeof v.deleted !== "boolean"
      )
        throw Error("修正参数越界");
    }
  }
  return layer;
}
export function apply(base: Tree[], layer: Layer) {
  const rows = new Map(layer.changes.map((c) => [c.id, c]));
  return base
    .map((t) => {
      const r = rows.get(t.id);
      if (!r || fields.some((k) => !equal(state(t)[k], r.base[k]))) return t;
      return { ...t, ...r.after };
    })
    .filter((t) => !("deleted" in t && t.deleted));
}
export function merge(
  base: Tree[],
  local: Layer,
  incoming: Layer,
  resolve: (id: string, key: string) => boolean,
) {
  const source = new Map(base.map((t) => [t.id, t])),
    rows = new Map(local.changes.map((c) => [c.id, structuredClone(c)]));
  for (const row of check(incoming).changes) {
    const t = source.get(row.id),
      prev = rows.get(row.id);
    if (!t) {
      if (resolve(row.id, "对象失配，保留待复核记录")) rows.set(row.id, row);
      continue;
    }
    const actual = state(t);
    const after = structuredClone(prev?.after ?? actual);
    if (
      row.after.deleted !== after.deleted &&
      prev &&
      fields.some((k) => !equal(prev.base[k], after[k]))
    ) {
      if (resolve(row.id, "删除与编辑冲突"))
        rows.set(row.id, { id: row.id, base: actual, after: row.after });
      continue;
    }
    for (const k of fields) {
      if (equal(row.base[k], row.after[k]) || equal(row.after[k], after[k]))
        continue;
      if (equal(row.base[k], after[k]) || resolve(row.id, k))
        Object.assign(after, { [k]: row.after[k] });
    }
    rows.set(row.id, { id: row.id, base: actual, after });
  }
  return { scene: local.scene, changes: Array.from(rows.values()) };
}
