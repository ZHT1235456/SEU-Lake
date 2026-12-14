import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { covers, type Hatch } from "../../../packages/vessel/rig";
import { sweep, type Contact } from "../../../packages/vessel/clearance";
import { free, type Layout } from "../../../packages/vessel/assembly";
import type { Craft } from "./vessel";
import panel from "./fitting.html?raw";
import "./fitting.css";

const labels: Record<string, string> = {
  BowCamera: "艇首相机",
  BowDisc: "前圆盘",
  ControlPanel: "控制面板",
  Crossbar: "中部支架",
  SternDisc: "后圆盘",
  Scanner: "扫描器",
  BowHatch: "前舱盖",
  SternHatch: "后舱盖",
  Hull: "甲板",
  Free: "仅随艇体",
};
const $ = (id: string) => document.getElementById(id)!;
const input = (id: string) => $(id) as HTMLInputElement;
const select = (id: string) => $(id) as HTMLSelectElement;
const option = (text: string, key: string) => new Option(text, key);
const precision = (n: number, k = 3) => String(Number(n.toFixed(k)));

export function fitting(craft: Craft, closeOthers: () => void) {
  const open = document.createElement("button"),
    pane = document.createElement("aside");
  open.id = "fit-open";
  open.textContent = "装配";
  $("edit").before(open);
  pane.id = "fitting";
  pane.hidden = true;
  pane.innerHTML = panel;
  pane.setAttribute("aria-label", "实验艇装配");
  document.body.append(pane);
  const close = () => {
    pane.hidden = true;
    open.setAttribute("aria-pressed", "false");
  };
  $("fit-close").onclick = close;
  for (const id of ["edit", "climate", "stats"])
    $(id).addEventListener("click", close);
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
  let view: ReturnType<typeof setup> | undefined;
  open.onclick = () => {
    if (!pane.hidden) {
      close();
      return;
    }
    closeOthers();
    pane.hidden = false;
    open.setAttribute("aria-pressed", "true");
    view ??= setup(craft);
    view.resize();
  };
}
function setup(craft: Craft) {
  const storageKey = craft.key;
  const preview = craft.build(),
    s = preview.state,
    r = s.r;
  preview.apply(craft.active.state.snapshot());
  const canvas = $("fit-canvas") as HTMLCanvasElement;
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(36, 1, 0.006, 180);
  const env = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = env.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.7;
  room.dispose();
  env.dispose();
  const sun = new T.DirectionalLight(0xfff5dd, 2.3);
  sun.position.set(-1, 4, 1);
  scene.add(sun, preview.root);
  const orbit = new OrbitControls(camera, canvas);
  orbit.minDistance = 0.3;
  orbit.maxDistance = 32;
  const gizmo = new TransformControls(camera, canvas);
  gizmo.size = 0.58;
  scene.add(gizmo.getHelper());
  const target = select("fit-device"),
    model = select("fit-model"),
    base = select("fit-base");
  const flag = input("fit-on"),
    number = input("fit-number");
  for (const id of s.ids) {
    target.add(option(labels[id], id));
    model.add(option(labels[id], id));
  }
  const fields = ["fit-position", "fit-rotation"].map((id, k) => {
    const nodes = ["X", "Y", "Z"].map((key, j) => {
      const e = document.createElement("input");
      e.type = "number";
      e.step = k ? "1" : ".005";
      e.id = "fit-" + (k ? "r" : "p") + j;
      e.setAttribute("aria-label", key + (k ? " 旋转角度" : " 位置米"));
      $(id).append(e);
      e.oninput = () => {
        const v = nodes.map((n) => n.valueAsNumber);
        if (!v.every(Number.isFinite)) return;
        const { p, q } = s.pose(target.value);
        if (k)
          q.setFromEuler(
            new T.Euler(
              ...(v.map(T.MathUtils.degToRad) as [number, number, number]),
              "XYZ",
            ),
          );
        else p.fromArray(v);
        s.setPose(target.value, p, q);
        changed();
      };
      e.onchange = () => values();
      return e;
    });
    const unit = document.createElement("span");
    unit.textContent = k ? "°" : "m";
    $(id).append(unit);
    return nodes;
  });
  const sliders = { BowHatch: "fit-bow", SternHatch: "fit-stern" };
  let mode: "translate" | "rotate" | "inspect" = "translate";
  const frameBox = new T.Box3(),
    box = new T.Box3Helper(frameBox, 0x4c7d2c);
  scene.add(box);
  const contacts: Record<Hatch, Contact[]> = { BowHatch: [], SternHatch: [] };
  const warningLines = covers.map(() => {
    const helper = new T.Box3Helper(new T.Box3(), 0xb73719);
    (helper.material as T.Material).depthTest = false;
    helper.renderOrder = 100;
    scene.add(helper);
    return helper;
  });
  let pending = false,
    queued = false;
  const note = (value: string) => ($("fit-note").textContent = value);
  const draw = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if ($("fitting").hidden) return;
      frameBox.setFromObject(r.at(target.value));
      renderer.render(scene, camera);
    });
  };
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    draw();
  }
  function home() {
    orbit.target.set(0, 0.13, 0);
    camera.position.set(-1.31, 1.14, -1.12);
    orbit.update();
    draw();
  }
  function values() {
    const { p, q } = s.pose(target.value);
    const rotation = new T.Euler().setFromQuaternion(q, "XYZ");
    const list = [
      p.toArray(),
      [rotation.x, rotation.y, rotation.z].map(T.MathUtils.radToDeg),
    ];
    fields.forEach((row, k) =>
      row.forEach((e, j) => {
        if (document.activeElement !== e)
          e.value = precision(list[k][j], k ? 2 : 4);
      }),
    );
  }
  function follow() {
    const id = target.value;
    return s.unbound.has(id)
      ? free
      : (r.at(id).parent!.userData.stableId as string);
  }
  function diagnostics() {
    const id = target.value,
      slot = base.value,
      output = $("fit-gap");
    const { gap, high, outside } = s.support(id, slot);
    const mm = (v: number) => precision(Math.abs(v) * 1000, 1) + " mm";
    const info = [];
    if (gap < -0.001) info.push("估计穿入 " + mm(gap));
    if (high > 0.001) info.push("估计间隙 " + mm(high));
    if (outside) info.push("安装点在支承区外");
    if (!flag.checked) info.push("未装入");
    output.classList.toggle("warning", !!info.length);
    output.textContent = info.join(" · ") || "底座已贴合 · 间隙小于 1 mm";
    $("fit-follow").textContent =
      follow() === free ? "已解绑 · 仅随艇体" : "跟随 " + labels[follow()];
    $("fit-free").toggleAttribute("disabled", follow() === free);
    $("fit-snap").toggleAttribute("disabled", !flag.checked);
    const notes = covers.map((name, i) => {
      const first = contacts[name][0],
        angle = s.angles[name];
      const node = sliders[name];
      input(node).value = String(angle);
      $(node + "-value").textContent = angle + "°";
      const line = warningLines[i];
      line.visible = !!first && angle >= first.deg;
      if (line.visible) line.box.setFromObject(r.at(first.id));
      return (
        labels[name] +
        (first
          ? " · " +
            first.deg +
            "° 可能碰到" +
            labels[s.models.get(first.id)!] +
            (line.visible ? "（已到达）" : "")
          : " · 至 110° 未检出设备干涉")
      );
    });
    $("fit-contacts").textContent = notes.join("\n");
    $("fit-contacts").classList.toggle(
      "warning",
      warningLines.some((o) => o.visible),
    );
    draw();
  }
  function analyze() {
    clearTimeout(timer);
    for (const cover of covers) contacts[cover] = sweep(r, cover, 110);
    pending = false;
    diagnostics();
  }
  let timer = 0;
  function changed(scan = true) {
    const layout = s.snapshot();
    preview.paint(layout.number);
    craft.active.apply(layout);
    note("已应用到艇 · 尚未保存");
    values();
    diagnostics();
    if (scan) {
      pending = true;
      clearTimeout(timer);
      timer = window.setTimeout(analyze, 95);
    }
  }
  function choose() {
    const id = target.value,
      device = r.at(id);
    flag.checked = device.visible;
    model.value = s.models.get(id)!;
    base.replaceChildren(...s.available(id).map((k) => option(labels[k], k)));
    base.value = follow() === free ? "Hull" : follow();
    gizmo.detach();
    box.visible = flag.checked && mode !== "inspect";
    if (mode !== "inspect" && flag.checked) {
      gizmo.setMode(mode);
      gizmo.attach(device);
    }
    for (const key of ["translate", "rotate", "inspect"])
      $(key).setAttribute("aria-pressed", String(mode === key));
    number.value = s.snapshot().number;
    values();
    diagnostics();
  }
  for (const tool of ["translate", "rotate", "inspect"] as const)
    $(tool).onclick = () => {
      mode = tool;
      choose();
    };
  target.onchange = choose;
  base.onchange = diagnostics;
  model.onchange = () => {
    s.change(target.value, model.value);
    changed();
    choose();
  };
  flag.onchange = () => {
    s.enable(target.value, flag.checked);
    changed();
    choose();
  };
  number.oninput = () => {
    if (!/^\d{1,3}$/.test(number.value)) {
      note("请输入 1 至 3 位数字");
      return;
    }
    s.setNumber(number.value);
    changed(false);
  };
  number.onblur = () => (number.value = s.snapshot().number);
  $("fit-snap").onclick = () => {
    s.snap(target.value, base.value);
    changed();
    choose();
  };
  $("fit-free").onclick = () => {
    s.detach(target.value);
    changed();
    choose();
  };
  for (const name of covers) {
    const node = input(sliders[name]);
    node.oninput = () => {
      s.angle(name, node.valueAsNumber);
      changed(false);
    };
    node.onchange = analyze;
  }
  $("fit-home").onclick = home;
  orbit.addEventListener("change", draw);
  gizmo.addEventListener("change", draw);
  gizmo.addEventListener("dragging-changed", (e) => {
    orbit.enabled = !e.value;
    if (!e.value && pending) analyze();
  });
  gizmo.addEventListener("objectChange", () => changed());
  const cursor = new T.Vector2(),
    ray = new T.Raycaster();
  canvas.addEventListener("pointerdown", (e) =>
    cursor.set(e.clientX, e.clientY),
  );
  canvas.addEventListener("pointerup", (e) => {
    if (
      gizmo.axis ||
      cursor.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 3
    )
      return;
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((e.clientY - rect.top) / rect.height) * 2,
      ),
      camera,
    );
    let node: T.Object3D | null =
      ray.intersectObject(preview.root, true)[0]?.object ?? null;
    while (node) {
      const id = node.userData.stableId;
      if (s.ids.includes(id) && node.visible) {
        target.value = id;
        choose();
        break;
      }
      node = node.parent;
    }
  });
  $("fit-save").onclick = () => {
    try {
      const layout = s.snapshot();
      const prev = localStorage.getItem(storageKey);
      if (prev) localStorage.setItem(storageKey + ".backup", prev);
      localStorage.setItem(storageKey, JSON.stringify(layout));
      note("已保存 · 下次启动沿用");
    } catch {
      note("写入失败，请导出 JSON 保留方案");
    }
  };
  $("fit-reset").onclick = () => {
    preview.apply(s.initial);
    choose();
    changed();
    analyze();
  };
  $("fit-export").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(s.snapshot(), null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "SEU-Lake-assembly.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $("fit-import").onclick = () => input("fit-file").click();
  input("fit-file").onchange = async () => {
    const file = input("fit-file").files?.[0];
    if (!file) return;
    try {
      if (file.size > 131072) throw Error();
      const data: Layout = JSON.parse(await file.text());
      preview.apply(data);
      choose();
      changed();
      analyze();
      note("已导入 · 点击保存可保留");
    } catch {
      note("文件不兼容 · 仍使用原装配");
    } finally {
      input("fit-file").value = "";
    }
  };
  new ResizeObserver(resize).observe(canvas);
  home();
  choose();
  analyze();
  note(craft.note || craft.detail + "艇模 · 本机方案独立保存");
  return { resize };
}
