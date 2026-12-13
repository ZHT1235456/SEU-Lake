import * as T from "three";
import type { World } from "./explore";
import { grove, type Tree } from "../../../packages/geo/grove";
import {
  apply,
  check,
  merge,
  state,
  type Layer,
  type State,
} from "../../../packages/geo/patch";
const el = (id: string) => document.getElementById(id) as HTMLInputElement;

export function editor(w: World, renderer: T.WebGLRenderer, test = false) {
  const key = test ? "seu.test.v1" : "seu.personal.v1",
    backup = key + ".previous";
  const panel = el("editor"),
    status = el("revision"),
    { trees, g, roads } = w;
  let base = trees.base,
    layer: Layer = { scene: g.map.version, changes: [] },
    selected = base.find((t) => t.id === "west:north") ?? base[0];
  const marker = new T.Mesh(
    new T.RingGeometry(0.85, 1.05, 48),
    new T.MeshBasicMaterial({
      color: 0x72ffe3,
      depthTest: false,
      transparent: true,
    }),
  );
  marker.rotation.x = -Math.PI / 2;
  marker.renderOrder = 100;
  marker.visible = false;
  w.scene.add(marker);
  function select(t: Tree) {
    selected = t;
    el("treeName").textContent = t.id;
    if (layer.changes.some((r) => r.id === t.id)) history.value = t.id;
    el("east").value = t.position[0].toFixed(3);
    el("south").value = t.position[1].toFixed(3);
    el("height").value = t.scale.toFixed(3);
    el("tone").value = String(t.tone);
    marker.position.set(
      t.position[0],
      g.height(t.position[0], t.position[1]) + 0.1,
      t.position[1],
    );
    marker.visible = !panel.hidden;
  }
  const history = document.getElementById("history") as HTMLSelectElement;
  function valid(x: number, z: number) {
    return g.height(x, z) > 0.05 && !g.building(x, z);
  }
  function redraw() {
    const pending = new Set<string>();
    const lookup = new Map(base.map((t) => [t.id, t]));
    const changes = layer.changes.filter((r) => {
      const t = lookup.get(r.id);
      const [x, z] = r.after.position;
      if (
        !t ||
        JSON.stringify(state(t)) !== JSON.stringify(r.base) ||
        (!r.after.deleted && !valid(x, z))
      ) {
        pending.add(r.id);
        return false;
      }
      return true;
    });
    history.replaceChildren(
      ...layer.changes.map(
        (r) =>
          new Option(
            (pending.has(r.id)
              ? "待复核"
              : r.after.deleted
                ? "已移除"
                : "已修正") +
              " · " +
              r.id,
            r.id,
          ),
      ),
    );
    history.hidden = el("discard").hidden = !history.length;
    trees.redraw(apply(base, { ...layer, changes }));
    renderer.shadowMap.needsUpdate = true;
    const current = trees.active.find((t) => t.id === selected.id);
    select(current ?? selected);

    status.textContent =
      layer.changes.length +
      " 条本地修正" +
      (pending.size ? " · " + pending.size + " 条失配待复核" : "");
  }
  const parse = (value: string) => check(JSON.parse(value));
  try {
    const saved = localStorage.getItem(key);
    if (saved) layer = parse(saved);
    redraw();
  } catch {
    status.textContent = "本地数据损坏，已停止写入";
    return;
  }
  history.onchange = () => {
    const t =
      trees.active.find((t) => t.id === history.value) ??
      base.find((t) => t.id === history.value);
    if (t) select(t);
  };
  el("discard").onclick = () =>
    save({
      ...layer,
      changes: layer.changes.filter((r) => r.id !== history.value),
    });
  function save(next: Layer) {
    try {
      check(next);
      localStorage.setItem(key, JSON.stringify(next));
      layer = next;
      redraw();
    } catch (e) {
      status.textContent = String(e);
    }
  }
  function change(v: State | null) {
    if (v && !v.deleted && !valid(v.position[0], v.position[1])) {
      status.textContent = "树位需在可用陆地上";
      return;
    }
    const t = base.find((t) => t.id === selected.id)!;
    const changes = layer.changes.filter((r) => r.id !== t.id);
    if (v) changes.push({ id: t.id, base: state(t), after: v });
    save({ scene: g.map.version, changes });
  }
  el("edit").onclick = () => {
    panel.hidden = !panel.hidden;
    el("environment").hidden = el("info").hidden = true;
    select(selected);
  };
  el("apply").onclick = () =>
    change({
      position: [+el("east").value, +el("south").value],
      tone: +el("tone").value,
      scale: +el("height").value,
      deleted: false,
    });
  el("remove").onclick = () => change({ ...state(selected), deleted: true });
  el("resetTree").onclick = () => change(null);
  el("westTree").onclick = () =>
    select(
      trees.active.find((t) => t.id === "west:north") ??
        base.find((t) => t.id === "west:north") ??
        base[0],
    );
  el("regen").onclick = () => {
    const [x, z] = selected.position;
    const near = (t: Tree) =>
      Math.hypot(t.position[0] - x, t.position[1] - z) < 50;
    base = base
      .filter((t) => !near(t))
      .concat(grove(g, roads, [x, z]).filter(near));
    redraw();
  };
  el("export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(layer, null, 2)], { type: "application/json" }),
    );
    a.download = "SEU-Lake-changes.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  };
  el("restore").onclick = () => {
    const saved = localStorage.getItem(backup);
    if (saved) save(parse(saved));
    else status.textContent = "尚无导入备份";
  };
  el("import").onclick = () => el("file").click();
  const dialog = document.querySelector("dialog")!;
  const ask = (msg: string) =>
    new Promise<string>((ok) => {
      el("question").textContent = msg;
      dialog.returnValue = "cancel";
      dialog.onclose = () => ok(dialog.returnValue);
      dialog.showModal();
    });
  el("file").onchange = async () => {
    const f = el("file").files?.[0];
    if (!f) return;
    el("file").value = "";
    try {
      if (f.size > 5000000) throw Error("文件过大");
      const imported = parse(await f.text());
      const conflicts: string[] = [];
      const run = (resolve: (id: string, k: string) => boolean) =>
        merge(base, { ...layer, scene: g.map.version }, imported, resolve);
      run((id, k) => {
        conflicts.push(id + " · " + k);
        return false;
      });
      const answers: boolean[] = [];
      for (const c of conflicts) {
        const answer = await ask("冲突　" + c);
        if (answer === "cancel") return;
        answers.push(answer === "accept");
      }
      if (
        (await ask(
          "合并 " + imported.changes.length + " 条记录？原修正将自动备份。",
        )) !== "accept"
      )
        return;
      let i = 0;
      const next = run(() => answers[i++]);
      localStorage.setItem(backup, JSON.stringify(layer));
      save(next);
    } catch (e) {
      status.textContent = String(e);
    }
  };
  const ray = new T.Raycaster();
  function pick(e: PointerEvent, camera: T.Camera) {
    if (panel.hidden || e.button !== 0) return false;
    ray.setFromCamera(
      new T.Vector2(
        (2 * e.clientX) / innerWidth - 1,
        1 - (2 * e.clientY) / innerHeight,
      ),
      camera,
    );
    const hit = ray.intersectObjects(
      [trees.trunks.mesh, trees.leaves.mesh],
      false,
    )[0];
    if (hit?.instanceId === undefined) return false;
    select(
      trees.active[
        Math.floor(hit.instanceId / (hit.object === trees.leaves.mesh ? 3 : 1))
      ],
    );
    return true;
  }
  return {
    pick,
    hide() {
      panel.hidden = true;
      marker.visible = false;
    },
  };
}
