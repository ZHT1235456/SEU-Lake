import * as T from "three";
import { boundary } from "../../../packages/geo";
import { route } from "./routes";
import { nearest, createBoat } from "../../../packages/geo/motion";
import type { makeWorld } from "./scene";
export type World = Awaited<ReturnType<typeof makeWorld>>;
const el = (id: string) => document.getElementById(id)!;
const clamp = T.MathUtils.clamp;
export function explore(
  world: World,
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  release: () => void,
) {
  const { g, roads, launch, scene } = world;
  const boat = createBoat(g, roads),
    b = boat.b;
  const bubbles = document.createElement("canvas");
  bubbles.width = bubbles.height = 64;
  const pen = bubbles.getContext("2d")!;
  for (let j = 0; j < 350; j++) {
    const x = Math.random() - 0.5,
      y = Math.random() - 0.5;
    pen.fillStyle =
      "rgba(255,255,255," + Math.max(0, 1 - 4 * (x * x + y * y)) + ")";
    pen.beginPath();
    pen.arc(x * 64 + 32, y * 64 + 32, Math.random() * 3, 0, Math.PI * 2);
    pen.fill();
  }
  const foam = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(bubbles),
      color: 0xe2faf8,
      transparent: true,
      opacity: 0.39,
      depthWrite: false,
    }),
    90,
  );
  foam.frustumCulled = false;
  scene.add(foam);
  const item = new T.Object3D();
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3500);
  const keys = new Set<string>();
  const axis = (a: string, c: string) =>
    Number(keys.has(a)) - Number(keys.has(c));
  const presets = [
    { name: "西岸远眺", p: [-86, 3.25, 185], pitch: -0.135 },
    { name: "贴水观澜", p: [-45, 0.8, 185], pitch: 0.035 },
    { name: "湖区俯瞰", p: [10, 876, 174], pitch: -Math.PI / 2 },
    { name: "对岸建筑", p: [19, 6, 168], pitch: 0.126 },
  ];
  const modes = ["步行", "飞行", "俯视", "电影", "驾驶"];
  let mode = 1,
    selected = 0,
    pitch = -0.135,
    yaw = -Math.PI / 2,
    fov = 56,
    span = 900,
    since = -2000,
    film = 0,
    movieTime = 0,
    first = false,
    offset = 0;
  const pos = new T.Vector3(...presets[0].p),
    from = pos.clone(),
    old = new T.Quaternion(),
    goal = new T.Object3D();
  const dir = new T.Vector3();
  camera.position.copy(pos);
  camera.rotation.set(pitch, yaw, 0, "YXZ");
  const clear = () => {
    keys.clear();
    release();
  };
  window.addEventListener("blur", clear);
  function focus() {
    if (mode === 2) return new T.Vector3(pos.x, 0, pos.z);
    camera.getWorldDirection(dir);
    const d = dir.y < -0.035 ? -camera.position.y / dir.y : 40;
    return camera.position.clone().addScaledVector(dir, clamp(d, 2, 1000));
  }
  // Labels use exactly the orthographic camera's ground scale.
  const overlay = document.createElement("section");
  overlay.id = "map-key";
  overlay.hidden = true;
  document.body.append(overlay);
  const marks = [
    { text: "西岸候选点", x: g.map.west[0], z: g.map.west[1], left: true },
    { text: "湖滨餐厅方向 · 推测", x: 76, z: 185, left: false },
    { text: "两江北路桥", x: -36, z: 128, left: true },
    { text: "九曲桥", x: 186, z: 443, left: false },
    { text: "实验艇", x: 0, z: 0, left: false },
  ].map((v, j) => {
    const node = document.createElement("button");
    node.textContent = v.text;
    node.className = v.left ? "west" : "east";
    if (j === 4) node.className = "vessel";
    node.onclick = () => {
      if (j === 4) switchTo(4);
      else {
        pos.x = v.x;
        pos.z = v.z;
        span = Math.min(span, 220);
      }
    };
    overlay.append(node);
    return { v, node };
  });
  const ruler = document.createElement("span");
  overlay.append(ruler);
  function mark() {
    overlay.hidden = false;
    const pixels = innerHeight / span;
    for (const { v, node } of marks) {
      const boatMark = node.className === "vessel";
      const x = innerWidth / 2 + ((boatMark ? b.x : v.x) - pos.x) * pixels;
      const z = innerHeight / 2 + ((boatMark ? b.z : v.z) - pos.z) * pixels;
      node.hidden =
        (boatMark && !b.exists) ||
        x < 0 ||
        x > innerWidth ||
        z < 110 ||
        z > innerHeight - 70;
      node.style.left = x + "px";
      node.style.top = z + "px";
    }
    const m =
      [1, 2, 5, 10, 20, 50, 100, 200, 500].find((n) => n * pixels >= 58) ?? 500;
    ruler.style.width = m * pixels + "px";
    ruler.textContent = "↑ 北　" + m + " m";
  }
  function begin(i: number, name = modes[i]) {
    overlay.hidden = true;
    clear();
    since = performance.now();
    from.copy(camera.position);
    old.copy(camera.quaternion);
    mode = i;
    el("view").textContent = name;
    el("caption").textContent = [
      "WASD 移动 · Shift 快走 · 水边可放艇",
      "WASD 移动 · E 升 Q 降 · Shift 加速",
      "北向上 · 拖动平移 · 滚轮缩放",
      "自动巡游 · 点击路线切换",
      "W / S 前进倒车 · A / D 转向 · V 切换视角",
    ][i];
    el("film").hidden = i !== 3;
    el("drive").hidden = i !== 4;
    document
      .querySelectorAll("[data-mode]")
      .forEach((btn, j) => btn.setAttribute("aria-pressed", String(i === j)));
    document
      .querySelectorAll("[data-camera]")
      .forEach((btn) => btn.setAttribute("aria-pressed", "false"));
  }
  function select(i: number) {
    selected = i;
    begin(i === 2 ? 2 : 1, presets[i].name);
    pos.fromArray(presets[i].p);
    pitch = presets[i].pitch;
    yaw = i === 2 ? 0 : -Math.PI / 2;
    fov = 56;
    span = 916;
    document
      .querySelector('[data-camera="' + i + '"]')
      ?.setAttribute("aria-pressed", "true");
    el("caption").textContent = [
      "西岸候选区 · 位置未实测",
      "虚拟水面 · 贴水视角",
      "北向上 · 拖动平移 · 滚轮缩放",
      "建筑外观为推测复原",
    ][i];
  }
  function switchTo(i: number, relaunch = false) {
    const target = focus(),
      prev = mode;
    const x = clamp(target.x, -570, 570),
      z = clamp(target.z, -470, 870);
    if (i === 4) {
      if (!b.exists || relaunch) boat.launch(x, z);
      offset = 0;
      pitch = first ? -0.065 : -0.23;
    } else if (i === 0) {
      const [a, c] = nearest(x, z, (X, Z) => roads.walk(X, Z) !== null);
      pos.set(a, roads.walk(a, c)! + 1.65, c);
      if (Math.hypot(a - x, c - z) > 0.5) yaw = Math.atan2(a - x, c - z);
      pitch = -0.1;
    } else if (i === 2) {
      span = clamp(camera.position.distanceTo(target) * 1.45, 55, 1000);
      pos.set(x, span / (2 * Math.tan(T.MathUtils.degToRad(fov / 2))), z);
      pitch = -Math.PI / 2;
      yaw = 0;
    } else if (i === 1) {
      pos.copy(camera.position);
      if (prev === 2) {
        pos.z += pos.y * 0.4;
        pitch = -Math.atan(2.5);
        yaw = 0;
      } else {
        yaw = camera.rotation.y;
        pitch = camera.rotation.x;
      }
    } else movieTime = 0;
    begin(i);
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-mode]")
    .forEach((btn, i) => (btn.onclick = () => switchTo(i)));
  document
    .querySelectorAll<HTMLButtonElement>("[data-camera]")
    .forEach((btn, i) => (btn.onclick = () => select(i)));
  el("again").onclick = () => switchTo(4, true);
  el("launch").onclick = () => {
    boat.launch(pos.x, pos.z);
    switchTo(4);
  };
  el("aboard").onclick = () => {
    first = !first;
    offset = 0;
    pitch = first ? -0.065 : -0.23;
    begin(4);
  };
  el("film").onchange = (e) => {
    film = Number((e.target as HTMLSelectElement).value);
    switchTo(3);
  };
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("keydown", (e) => {
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement
    )
      return;
    if (e.code === "Escape") {
      clear();
      el("info").hidden = true;
      return;
    }
    if (e.repeat) return;
    keys.add(e.code);
    if (e.code === "KeyR") select(selected);
    if (e.code === "KeyH") document.body.classList.toggle("clean");
    if (e.code === "KeyI") el("stats").click();
    if (e.code === "KeyV" && mode === 4) el("aboard").click();
    if (/^[1-4]$/.test(e.key)) select(Number(e.key) - 1);
  });
  function drag(dx: number, dy: number) {
    if (mode === 2) {
      pos.x -= (dx * span) / innerHeight;
      pos.z -= (dy * span) / innerHeight;
      return;
    }
    if (mode === 3) return;
    if (mode === 4) offset -= dx * 0.003;
    else yaw -= dx * 0.003;
    pitch = clamp(pitch - dy * 0.003, -1.53, 1.4);
  }
  canvas.onwheel = (e) => {
    if (mode === 2) span = clamp(span * Math.exp(e.deltaY * 0.001), 15, 1450);
    else fov = clamp(fov + e.deltaY * 0.035, 24, 85);
  };
  function update(now: number, dt: number, wave: number) {
    const throttle = axis("KeyW", "KeyS"),
      turn = axis("KeyA", "KeyD");
    boat.advance(dt, throttle, turn, mode === 4);
    launch.visible = b.exists;
    launch.position.set(b.x, 0.04 + wave * 0.035 * Math.sin(now * 0.003), b.z);
    launch.rotation.set(
      wave * 0.035 * Math.cos(now * 0.003),
      b.yaw,
      wave * 0.06 * Math.sin(now * 0.002),
      "YXZ",
    );
    foam.count = 0;
    boat.track.forEach(([x, z, a, v], j) => {
      if (v < 0.15) return;
      for (const k of [-1, 1]) {
        const d = k * (0.31 + j * 0.039);
        item.position.set(
          x + Math.cos(a) * d + Math.sin(a) * 0.76,
          0.035,
          z - Math.sin(a) * d + Math.cos(a) * 0.76,
        );
        item.rotation.set(-Math.PI / 2, a - k * 0.2, 0, "YXZ");
        item.scale.set((1 - j / 45) * 0.58, 0.1 + v * 0.09, 1);
        item.updateMatrix();
        foam.setMatrixAt(foam.count++, item.matrix);
      }
    });
    foam.instanceMatrix.needsUpdate = true;
    if (mode === 0 || mode === 1 || mode === 2) {
      const ds =
        dt *
        (mode === 2 ? span * 0.6 : mode === 0 ? 2.6 : 12) *
        (keys.has("ShiftLeft") ? (mode === 0 ? 1.8 : 4) : 1);
      const dx = ds * (-Math.sin(yaw) * throttle - Math.cos(yaw) * turn),
        dz = ds * (-Math.cos(yaw) * throttle + Math.sin(yaw) * turn);
      if (mode === 0) {
        const tryStep = (x: number, z: number) => {
          const h = roads.walk(x, z);
          if (h === null || Math.abs(h + 1.65 - pos.y) > 0.46) return false;
          pos.set(x, h + 1.65, z);
          return true;
        };
        if (!tryStep(pos.x + dx, pos.z + dz)) {
          tryStep(pos.x + dx, pos.z);
          tryStep(pos.x, pos.z + dz);
        }
      } else {
        pos.x = clamp(pos.x + dx, -580, 580);
        pos.z = clamp(pos.z + dz, -480, 880);
        pos.y =
          mode === 2
            ? span / (2 * Math.tan(T.MathUtils.degToRad(fov / 2)))
            : clamp(
                pos.y + ds * axis("KeyE", "KeyQ"),
                g.height(pos.x, pos.z) + 0.45,
                1150,
              );
      }
      goal.rotation.set(pitch, yaw, 0, "YXZ");
    } else if (mode === 3) {
      movieTime += dt;
      const r = route(film, (movieTime % 60) / 60);
      pos.copy(r.pos);
      goal.position.copy(pos);
      goal.lookAt(pos.clone().multiplyScalar(2).sub(r.target));
    } else {
      yaw = b.yaw + offset;
      pos.set(
        b.x + (first ? 0 : Math.sin(yaw) * 5),
        first ? launch.position.y + 0.79 : 2,
        b.z + (first ? 0 : Math.cos(yaw) * 5),
      );
      pos.y = Math.max(pos.y, g.height(pos.x, pos.z) + 0.45);
      goal.rotation.set(pitch, yaw, 0, "YXZ");
      el("speed").textContent = Math.abs(b.speed).toFixed(1) + " m/s";
    }
    el("launch").hidden =
      mode !== 0 ||
      boundary(pos.x, pos.z, g.lake).d > 6 ||
      !!roads.deck(pos.x, pos.z);
    const f = T.MathUtils.smoothstep(now - since, 0, 950);
    camera.position.lerpVectors(from, pos, f);
    camera.quaternion.slerpQuaternions(old, goal.quaternion, f);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    if (mode === 2 && f === 1) {
      const h = span / 2,
        w = h * camera.aspect;
      Object.assign(ortho, { left: -w, right: w, bottom: -h, top: h });
      ortho.position.copy(pos);
      ortho.quaternion.copy(goal.quaternion);
      ortho.updateProjectionMatrix();
      mark();
      return ortho;
    }
    return camera;
  }
  return {
    update,
    drag,
    clear,
    select,
    switchTo,
    boat,
    get mode() {
      return mode;
    },
  };
}
