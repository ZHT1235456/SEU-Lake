import * as T from "three";
import { boundary } from "../../../packages/geo";
import { route } from "./routes";
import { nearest, createBoat } from "../../../packages/geo/motion";
import { rng } from "../../../packages/geo/grove";
import type { makeWorld } from "./scene";
export type World = Awaited<ReturnType<typeof makeWorld>>;
const el = (id: string) => document.getElementById(id)!;
const clamp = T.MathUtils.clamp;
export function explore(
  world: World,
  camera: T.PerspectiveCamera,
  canvas: HTMLCanvasElement,
  release: () => void,
  time = () => performance.now(),
) {
  const { g, roads, launch, scene } = world;
  const shape = world.craft?.shape;
  const boat = createBoat(g, roads, shape),
    b = boat.b;
  const bubbles = document.createElement("canvas");
  bubbles.width = bubbles.height = 64;
  const pen = bubbles.getContext("2d")!;
  const noise = shape ? rng(819) : Math.random;
  for (let j = 0; j < (shape ? 910 : 350); j++) {
    const x = noise() - 0.5,
      y = noise() - 0.5;
    pen.fillStyle =
      "rgba(255,255,255," + Math.max(0, 1 - 4 * (x * x + y * y)) + ")";
    pen.beginPath();
    pen.arc(
      x * 64 + 32,
      y * 64 + 32,
      noise() * (shape ? 1.55 : 3),
      0,
      Math.PI * 2,
    );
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
  if (shape) {
    const fade = new T.InstancedBufferAttribute(new Float32Array(90), 1);
    foam.geometry.setAttribute("strength", fade);
    foam.material.onBeforeCompile = (s) => {
      s.vertexShader =
        "attribute float strength;varying float opacityScale;\n" +
        s.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nopacityScale=strength;",
        );
      s.fragmentShader =
        "varying float opacityScale;\n" +
        s.fragmentShader.replace(
          "#include <opaque_fragment>",
          "diffuseColor.a*=opacityScale;\n#include <opaque_fragment>",
        );
    };
  }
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
  const site = g.site;
  const caption =
    (site?.field
      ? "西岸实景拟合"
      : world.craft?.revision === "west-m13.1"
        ? "M13"
        : shape
          ? "M12"
          : world.finish
            ? "M11"
            : "M10") + " · 常用放艇岸段，几何位置待校准";
  const photos = site?.field
    ? ["1021", "1018", "1037", "961"].map((key) =>
        site.field!.views.find((v) => v.key === key)!,
      )
    : [];
  if (site) {
    const [x, z] = site.bank.station(2, 6.5);
    presets[0] = {
      name: "西岸草坡",
      p: [x, g.height(x, z) + 1.65, z],
      pitch: site.field ? -0.047 : -0.31,
    };
    presets[3] = { name: "对岸建筑", p: [-13, 5, 154], pitch: 0.23 };
    if (site.field) {
      presets[3] = {
        name: "麦当劳 · 临湖平台",
        p: [-25.3, 5.27, 162.4],
        pitch: 0.119,
      };
      const button =
        document.querySelector<HTMLButtonElement>('[data-camera="3"]')!;
      button.textContent = "麦当劳";
      button.title = "麦当劳与楼前平台（4）";
    }
    const angles = site.fit.projection.angles;
    presets.push({
      name: "冬季桥楼机位",
      p: site.fit.eye,
      pitch: T.MathUtils.degToRad(angles[1]),
    });
    const presetButton = document.createElement("button");
    presetButton.dataset.camera = "4";
    presetButton.textContent = "桥楼";
    presetButton.title = "冬季第 27 秒候选机位（5）";
    document.querySelector("footer .switches")!.append(presetButton);
    photos.forEach((view, j) => {
      const label = ["三拱", "幕墙", "草坡", "栈道"][j];
      const stamp =
        Math.floor(+view.key / 60) +
        ":" +
        String(+view.key % 60).padStart(2, "0");
      presets.push({
        name: stamp + " · " + label,
        p: view.eye,
        pitch: T.MathUtils.degToRad(view.angles[1]),
      });
      const btn = document.createElement("button");
      btn.dataset.camera = String(5 + j);
      btn.setAttribute("aria-pressed", "false");
      btn.title = "12 月 14 日 · " + stamp + " 估计机位（" + (6 + j) + "）";
      btn.textContent = label;
      presetButton.parentElement!.append(btn);
    });
    if (roads.east) {
      const path = roads.east;
      const [x, z, y] = path.at(122, path.center(122));
      photos.push({
        key: "trail",
        eye: [x, y + 1.65, z],
        angles: [180 - T.MathUtils.radToDeg(path.axis(122).yaw), -9, 0],
        vfov: 51,
      });
      presets.push({
        name: "东岸砖径",
        p: [x, y + 1.65, z],
        pitch: T.MathUtils.degToRad(-9),
      });
      const btn = document.createElement("button");
      btn.dataset.camera = "9";
      btn.setAttribute("aria-pressed", "false");
      btn.title = "03:21 · 东岸步道推测段（0）";
      btn.textContent = "砖径";
      presetButton.parentElement!.append(btn);
    }
    document
      .querySelectorAll<HTMLButtonElement>("[data-camera]")
      .forEach((btn, i) =>
        btn.setAttribute("aria-keyshortcuts", String((i + 1) % 10)),
      );
    el("view").textContent = presets[0].name;
    el("caption").textContent = caption;
  }
  const modes = ["步行", "飞行", "俯视", "电影", "驾驶"];
  let mode = 1,
    selected = 0,
    pitch = presets[0].pitch,
    roll = 0,
    yaw = -Math.PI / 2,
    fov = site?.field ? 32 : 56,
    oldFov = fov,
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
  const anchor = new T.Vector3();
  let retain = false;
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
    if (shape && mode === 4 && b.exists && !first)
      return new T.Vector3(b.x, launch.position.y + 0.16, b.z);
    if (shape && camera.position.y < 65) {
      const p = camera.position.clone();
      for (let i = 1; i <= 320; i++) {
        p.addScaledVector(dir, 0.5);
        const wall = g.building(p.x, p.z, 0);
        if (
          (wall && p.y < wall.height + 2.4) ||
          p.y <= Math.max(g.height(p.x, p.z), 0)
        )
          return p;
      }
    }
    const d = dir.y < -0.035 ? -camera.position.y / dir.y : 40;
    return camera.position.clone().addScaledVector(dir, clamp(d, 2, 1000));
  }
  // Labels use exactly the orthographic camera's ground scale.
  const overlay = document.createElement("section");
  overlay.id = "map-key";
  overlay.hidden = true;
  document.body.append(overlay);
  const { west, dining, bridge } = site?.marks ?? {
    west: g.map.west,
    dining: [76, 185],
    bridge: [-36, 128],
  };
  const marks = [
    {
      text: site ? "西岸放艇段 · 估计" : "西岸候选点",
      x: west[0],
      z: west[1],
      left: true,
    },
    { text: "湖滨餐厅方向 · 推测", x: dining[0], z: dining[1], left: false },
    { text: "两江北路桥", x: bridge[0], z: bridge[1], left: true },
    { text: "九曲桥", x: 186, z: 443, left: false },
    { text: "实验艇", x: 0, z: 0, left: false },
    ...(roads.path
      ? [
          {
            text: "临水步道 · 推测",
            x: roads.path.runs[1].a[0],
            z: roads.path.runs[1].a[1],
            left: true,
          },
        ]
      : []),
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
        span = Math.min(span, j === 0 && site ? 45 : 220);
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
    since = time();
    oldFov = camera.fov;
    from.copy(camera.position);
    old.copy(camera.quaternion);
    mode = i;
    retain = false;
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
    fov = site?.field && i === 0 ? 32 : site?.field && i === 3 ? 34 : 56;
    roll = 0;
    if (i >= 4 && site) {
      const projection = i === 4 ? site.fit.projection : photos[i - 5];
      yaw = -T.MathUtils.degToRad(projection.angles[0]);
      roll = T.MathUtils.degToRad(projection.angles[2]);
      fov = projection.vfov;
    }
    span = 916;
    document
      .querySelector('[data-camera="' + i + '"]')
      ?.setAttribute("aria-pressed", "true");
    el("caption").textContent =
      [
        site ? caption : "西岸候选区 · 位置未实测",
        "虚拟水面 · 贴水视角",
        "北向上 · 拖动平移 · 滚轮缩放",
        site?.field
          ? "上层玻璃后方 · 店面与平台按实拍拟合"
          : "建筑外观为推测复原",
        "12 月第 27 秒 · 仅恢复机位，时间天气独立",
      ][i] ??
      (i === 9
        ? "参照 03:21 · 路段与位置为推测"
        : "12 月 14 日 · 视频估计机位，时间天气独立");
  }
  function switchTo(i: number, relaunch = false) {
    roll = 0;
    const target = focus(),
      prev = mode;
    const x = clamp(target.x, -570, 570),
      z = clamp(target.z, -470, 870);
    if (i === 4) {
      if (shape) fov = 56;
      if (!b.exists || relaunch) boat.launch(x, z);
      offset = 0;
      pitch = first ? -0.065 : shape ? -0.203 : -0.23;
      if (
        shape &&
        prev !== 4 &&
        !relaunch &&
        Math.hypot(x - b.x, z - b.z) > 1.3
      ) {
        offset = Math.atan2(b.x - x, b.z - z) - b.yaw;
      }
    } else if (i === 0) {
      const [a, c] = nearest(x, z, (X, Z) => roads.walk(X, Z) !== null);
      pos.set(a, roads.walk(a, c)! + 1.65, c);
      if (Math.hypot(a - x, c - z) > 0.5) yaw = Math.atan2(a - x, c - z);
      pitch = shape
        ? clamp(
            Math.atan2(target.y - pos.y, Math.max(2, Math.hypot(a - x, c - z))),
            -1.1,
            0.85,
          )
        : -0.1;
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
    if (shape && !relaunch && prev !== i) {
      anchor.copy(target);
      retain = true;
    }
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-mode]")
    .forEach((btn, i) => (btn.onclick = () => switchTo(i)));
  document
    .querySelectorAll<HTMLButtonElement>("[data-camera]")
    .forEach((btn, i) => (btn.onclick = () => select(i)));
  el("again").onclick = () => switchTo(4, true);
  el("launch").onclick = () => {
    const reason = boat.launch(pos.x, pos.z, true);
    if (reason) {
      el("caption").textContent = reason;
      return;
    }
    switchTo(4);
    if (shape) offset = 0;
  };
  el("aboard").onclick = () => {
    first = !first;
    offset = 0;
    pitch = first ? -0.065 : shape ? -0.203 : -0.23;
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
    if (e.key === "0" && roads.east) select(9);
    if (/^[1-9]$/.test(e.key) && Number(e.key) <= presets.length)
      select(Number(e.key) - 1);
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
    launch.position.set(
      b.x,
      world.water.position.y +
        (shape?.heave ?? 0.04) +
        wave * (shape ? 0.018 : 0.035) * Math.sin(now * 0.003),
      b.z,
    );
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
        const phase = 2.75 * x + z * 3.2 + k * 6.7;
        const d =
          k *
          ((shape ? shape.width * 0.39 + 0.043 * Math.sin(phase) : 0.31) +
            j * 0.039);
        const aft = shape ? shape.length * 0.48 : 0.76;
        item.position.set(
          x + Math.cos(a) * d + Math.sin(a) * aft,
          world.water.position.y + 0.035,
          z - Math.sin(a) * d + Math.cos(a) * aft,
        );
        item.rotation.set(
          -Math.PI / 2,
          a - k * 0.2 + (shape ? 0.12 * Math.sin(phase) : 0),
          0,
          "YXZ",
        );
        if (shape) {
          item.scale.set(0.34 + 0.013 * j, 0.19 + v * 0.112, 1);
          foam.geometry
            .getAttribute("strength")
            .setX(
              foam.count,
              (1 - j / 45) ** 1.6 *
                Math.min(v / 2.8, 1) *
                (0.8 + 0.2 * Math.sin(phase)),
            );
        } else item.scale.set((1 - j / 45) * 0.58, 0.1 + v * 0.09, 1);
        item.updateMatrix();
        foam.setMatrixAt(foam.count++, item.matrix);
      }
    });
    foam.instanceMatrix.needsUpdate = true;
    if (shape) foam.geometry.getAttribute("strength").needsUpdate = true;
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
      goal.rotation.set(pitch, yaw, roll, "YXZ");
    } else if (mode === 3) {
      movieTime += dt;
      const r = route(film, (movieTime % 60) / 60);
      pos.copy(r.pos);
      goal.position.copy(pos);
      if (shape && retain)
        r.target.lerp(anchor, 1 - T.MathUtils.smoothstep(movieTime, 0.95, 4.0));
      goal.lookAt(pos.clone().multiplyScalar(2).sub(r.target));
    } else {
      yaw = b.yaw + offset;
      if (shape && first) {
        pos
          .set(0, shape.eye[0], shape.eye[1])
          .applyQuaternion(launch.quaternion)
          .add(launch.position);
      } else if (shape) {
        // Keep the chase camera between hull and first obstacle. Shortening
        // the arm avoids passing through a pier while the vessel turns.
        const arm = shape.length * 2.55;
        const start = launch.position.y + 0.192;
        pos.set(b.x, start, b.z);
        for (let j = 1; j <= 18; j++) {
          const d = (arm * j * Math.cos(Math.min(pitch, 0))) / 18;
          const x = b.x + Math.sin(yaw) * d,
            z = b.z + Math.cos(yaw) * d;
          const y = start + Math.max(0.14, -Math.tan(pitch)) * d;
          if (site) {
            const bridge = site.bridge,
              [x0, z0] = bridge.axis(0);
            const offset = (x - x0) * -bridge.dz + (z - z0) * bridge.dx;
            if (Math.abs(offset) <= bridge.width / 2 + 0.15) {
              const s = (x - x0) * bridge.dx + (z - z0) * bridge.dz;
              const arch = bridge.arches.find(
                (v) => s >= v.start && s <= v.end,
              );
              if (arch) {
                const u = (2 * (s - arch.start)) / (arch.end - arch.start) - 1;
                if (
                  y + 0.13 >=
                  arch.spring +
                    (arch.crown - arch.spring) *
                      Math.sqrt(Math.max(0, 1 - u * u))
                )
                  break;
              }
            }
          }
          if (
            g.building(x, z, 0.13) ||
            g.height(x, z) > y - 0.12 ||
            roads.obstructions.some(
              (o) =>
                (!("top" in o) ||
                  typeof o.top !== "number" ||
                  y < o.top + 0.13) &&
                boundary(x, z, o.points).d < 0.13,
            ) ||
            roads.piers.some(([a, c]) => Math.hypot(a - x, c - z) < 0.86)
          )
            break;
          pos.set(x, y, z);
        }
      } else
        pos.set(
          b.x + (first ? 0 : Math.sin(yaw) * 5),
          first ? launch.position.y + 0.79 : 2,
          b.z + (first ? 0 : Math.cos(yaw) * 5),
        );
      pos.y = Math.max(pos.y, g.height(pos.x, pos.z) + (shape ? 0.13 : 0.45));
      goal.rotation.set(pitch, yaw, 0, "YXZ");
      el("speed").textContent = Math.abs(b.speed).toFixed(1) + " m/s";
    }
    const nearby = mode === 0 && boundary(pos.x, pos.z, g.lake).d <= 6;
    el("launch").hidden = !nearby || (!shape && !!roads.deck(pos.x, pos.z));
    if (shape && mode === 0) {
      const reason = nearby ? boat.plan(pos.x, pos.z, true).reason : "";
      el("launch").textContent = reason ? "此处受阻" : "此处虚拟放艇";
      el("caption").textContent =
        reason ||
        (nearby
          ? "沿岸移动选点 · 可放艇"
          : "WASD 移动 · Shift 快走 · 水边可放艇");
    }
    const f = T.MathUtils.smoothstep(now - since, 0, 950);
    camera.position.lerpVectors(from, pos, f);
    camera.quaternion.slerpQuaternions(old, goal.quaternion, f);
    if (shape && f < 1 && retain && mode === 2) {
      // Orbit the existing sightline into the map, expanding range smoothly.
      // A straight camera translation loses near targets before the tilt catches up.
      const range = T.MathUtils.lerp(
        Math.log(Math.max(0.1, from.distanceTo(anchor))),
        Math.log(pos.y),
        f,
      );
      camera.getWorldDirection(dir);
      camera.position.copy(anchor);
      camera.position.y *= 1 - f;
      camera.position.addScaledVector(dir, -Math.exp(range));
      camera.position.y = Math.max(
        camera.position.y,
        g.height(camera.position.x, camera.position.z) + 0.13,
      );
    } else if (shape && f < 1) {
      camera.position.y = Math.max(
        camera.position.y,
        g.height(camera.position.x, camera.position.z) + 0.13,
      );
      if (retain && camera.position.distanceToSquared(anchor) > 1) {
        const look = new T.Quaternion()
          .setFromUnitVectors(
            camera.getWorldDirection(dir),
            anchor.clone().sub(camera.position).normalize(),
          )
          .multiply(camera.quaternion);
        camera.quaternion.slerp(look, Math.sin(Math.PI * f) ** 2);
      }
    }
    const nextFov = shape && f < 1 ? T.MathUtils.lerp(oldFov, fov, f) : fov;
    if (camera.fov !== nextFov) {
      camera.fov = nextFov;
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
    focus,
    get mode() {
      return mode;
    },
  };
}
