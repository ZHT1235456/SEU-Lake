import * as T from "three";
import { boundary } from "../../../packages/geo";
import { place } from "../../../packages/geo/library";
import { nearest, createBoat } from "../../../packages/geo/motion";
import { boatVisuals } from "./wake";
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
  renderer?: T.WebGLRenderer,
) {
  const { g, roads, launch } = world;
  const shape = world.craft?.shape;
  const boat = createBoat(g, roads, shape, world.field ? "hydro" : "simple"),
    b = boat.b;
  if (world.field) {
    el("dynamics").hidden = false;
    const selector = el("steering") as HTMLSelectElement;
    const east = el("flow-east") as HTMLInputElement,
      north = el("flow-north") as HTMLInputElement;
    function configure() {
      const simple = selector.value === "simple";
      el("flow").hidden = simple;
      el("flow-e").textContent = (+east.value).toFixed(2);
      el("flow-n").textContent = (+north.value).toFixed(2);
      boat.configure(
        simple ? "simple" : "hydro",
        simple ? undefined : { east: +east.value, north: +north.value },
      );
    }
    selector.onchange = east.oninput = north.oninput = configure;
    configure();
  }
  const updateBoat = boatVisuals(world, boat, renderer);
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 3500);
  const keys = new Set<string>();
  const axis = (a: string, c: string) =>
    Number(keys.has(a)) - Number(keys.has(c));
  // Alias keys never multiply the climb rate.
  const lift = () =>
    Number(keys.has("Space") || keys.has("KeyE")) -
    Number(
      keys.has("ControlLeft") || keys.has("ControlRight") || keys.has("KeyQ"),
    );
  const presets = [
    { name: "西岸远眺", p: [-86, 3.25, 185], pitch: -0.135 },
    { name: "贴水观澜", p: [-45, 0.8, 185], pitch: 0.035 },
    { name: "湖区俯瞰", p: [76, 876, 212], pitch: -Math.PI / 2 },
    { name: "对岸建筑", p: [19, 6, 168], pitch: 0.126 },
  ];
  const site = g.site;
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
      pitch: site.field ? 0.027 : -0.31,
    };
    presets[3] = { name: "对岸建筑", p: [-13, 5, 154], pitch: 0.23 };
    if (site.field) {
      presets[3] = {
        name: "麦当劳 · 临湖平台",
        p: [-25.3, 5.27, 162.4],
        pitch: 0.119,
      };
    }
    const angles = site.fit.projection.angles;
    presets.push({
      name: "冬季桥楼机位",
      p: site.fit.eye,
      pitch: T.MathUtils.degToRad(angles[1]),
    });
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
    }
    el("view").textContent = presets[0].name;
  }
  const libraryIndex = presets.length;
  function forecourt(u: number, y: number, v: number) {
    const [x, z] = place(u, v);
    return [x, y, z];
  }
  const campusViews = roads.library
    ? [
        {
          name: "图书馆 · 月牙湾",
          p: forecourt(0.15, 3.65, 37.1),
          to: forecourt(0, 6.32, -45),
          fov: 47,
        },
        {
          name: "石阶 · 长池",
          p: forecourt(135, 2.23, 8.13),
          to: forecourt(103, 1.18, 1.3),
          fov: 54,
        },
        { name: "九曲桥", p: [143, 22.8, 463], to: [194, 1, 442], fov: 55 },
        {
          name: "桥上 · 望图书馆",
          p: [185.84, 2.69, 448.79],
          to: [294, 9.72, 466],
          fov: 52,
        },
        {
          name: "北溪 · 石桥",
          p: [401.2, 2.31, 354.35],
          to: [385, 1.14, 351],
          fov: 35,
        },
        {
          name: "东溪 · 林径",
          p: [574, 3.6, 459],
          to: [550, 0.55, 435],
          fov: 56,
        },
        {
          name: "图书馆 · 全景",
          p: [440, 295, 771],
          to: [364, 0, 489],
          fov: 57,
        },
        {
          name: "大草坪 · 望图书馆",
          p: forecourt(-14, 1.04, 91),
          to: forecourt(-13.3, 0.57, 85),
          fov: 48,
        },
        {
          name: "图书馆 · 停车区",
          p: forecourt(23.1, 2.39, -29.85),
          to: forecourt(23.61, 1.84, -32.8),
          fov: 36,
        },
      ].map((v) => {
        const dx = v.p[0] - v.to[0],
          dz = v.p[2] - v.to[2];
        return {
          ...v,
          yaw: Math.atan2(dx, dz),
          pitch: Math.atan2(v.to[1] - v.p[1], Math.hypot(dx, dz)),
        };
      })
    : [];
  presets.push(...campusViews);
  const chooser = document.createElement("select");
  if (campusViews.length) {
    chooser.id = "places";
    chooser.setAttribute("aria-label", "选择水域与机位");
    chooser.title = "图书馆与周边水域 · 按 L 切换机位";
    chooser.add(new Option("西岸 · 实验水域", "0"));
    campusViews.forEach(({ name }, i) =>
      chooser.add(new Option(name, String(libraryIndex + i))),
    );
    chooser.onchange = () => {
      select(+chooser.value);
      chooser.blur();
    };
    document.querySelector(".brand")!.append(chooser);
  }
  const modes = ["步行", "飞行", "俯视", "跟随"];
  let mode = 1,
    selected = 0,
    pitch = presets[0].pitch,
    roll = 0,
    yaw = site?.field ? -1.376 : -Math.PI / 2,
    fov = site?.field ? 58 : 56,
    oldFov = fov,
    span = 900,
    since = -2000,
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
    if (shape && mode === 3 && b.exists && !first)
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
    ...(roads.library
      ? [
          { text: "李文正图书馆", x: 387, z: 467, left: false },
          { text: "月牙湾", x: 393, z: 631, left: false },
        ]
      : []),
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
      if (j === 4) switchTo(3);
      else if (roads.library && (j === 5 || j === 6 || j === 3))
        select(libraryIndex + (j === 3 ? 2 : j === 5 ? 6 : 0));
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
  let placing = false;
  let saved = { mode, pos: pos.clone(), pitch, yaw, roll, fov, span };
  function cancelPlacement() {
    placing = false;
    canvas.style.cursor = "";
  }
  function restore() {
    pos.copy(saved.pos);
    ({ pitch, yaw, roll, fov, span } = saved);
    begin(saved.mode);
  }
  function begin(i: number, name = modes[i]) {
    cancelPlacement();
    overlay.hidden = true;
    clear();
    since = time();
    oldFov = camera.fov;
    from.copy(camera.position);
    old.copy(camera.quaternion);
    mode = i;
    retain = false;
    el("view").textContent = name;
    el("basin").hidden = i !== 2;
    document
      .querySelectorAll("[data-mode]")
      .forEach((btn, j) => btn.setAttribute("aria-pressed", String(i === j)));
  }
  function select(i: number) {
    selected = i;
    begin(i === 2 ? 2 : 1, presets[i].name);
    pos.fromArray(presets[i].p);
    pitch = presets[i].pitch;
    yaw = i === 2 ? 0 : site?.field && i === 0 ? -1.376 : -Math.PI / 2;
    fov = site?.field && i === 0 ? 58 : site?.field && i === 3 ? 34 : 56;
    roll = 0;
    chooser.value = String(i >= libraryIndex ? i : 0);
    if (i >= libraryIndex) {
      const v = campusViews[i - libraryIndex];
      yaw = v.yaw;
      fov = v.fov;
    } else if (i >= 4 && site) {
      const projection = i === 4 ? site.fit.projection : photos[i - 5];
      yaw = -T.MathUtils.degToRad(projection.angles[0]);
      roll = T.MathUtils.degToRad(projection.angles[2]);
      fov = projection.vfov;
    }
    span = 1000;
  }
  function switchTo(i: number, relaunch = false) {
    if (i === 3 && mode !== 3)
      saved = { mode, pos: pos.clone(), pitch, yaw, roll, fov, span };
    roll = 0;
    const target = focus(),
      prev = mode;
    const x = clamp(target.x, -570, 570),
      z = clamp(target.z, -470, 870);
    if (i === 3) {
      if (shape) fov = 56;
      if (
        !b.exists &&
        prev === 0 &&
        roads.access &&
        g.distance(pos.x, pos.z) <= 6
      ) {
        const reason = boat.launch(pos.x, pos.z, true);
        if (reason) {
          el("launch").title = reason;
          return;
        }
      } else if (!b.exists || relaunch) boat.launch(x, z);
      offset = 0;
      pitch = first ? -0.065 : shape ? -0.203 : -0.23;
      if (
        shape &&
        prev !== 3 &&
        !relaunch &&
        Math.hypot(x - b.x, z - b.z) > 1.3
      ) {
        offset = Math.atan2(b.x - x, b.z - z) - b.yaw;
      }
    } else if (i === 0) {
      const eye = camera.position;
      const h = roads.walk(eye.x, eye.z);
      const local =
        prev === 1 &&
        (roads.access || roads.library) &&
        eye.y - g.height(eye.x, eye.z) < 4 &&
        (g.distance(eye.x, eye.z) > 0 || roads.deck(eye.x, eye.z) > 0);
      let [a, c] = nearest(
        local ? eye.x : x,
        local ? eye.z : z,
        (X, Z) => roads.walk(X, Z) !== null,
      );
      // At pedestrian height stay on this bank even if the gaze crosses the lake.
      // If the launch strip is one step ahead, approach it only over walkable ground.
      if (local && h !== null && !roads.deck(a, c)) {
        const shore = g.shoreAt(a, c);
        if (shore.d > 6 && shore.d <= 7.25) {
          const fraction = (shore.d - 5.85) / shore.d;
          const sx = a + fraction * (shore.x - a),
            sz = c + fraction * (shore.z - c);
          if (roads.step(a, c, h, sx, sz) !== null) {
            a = sx;
            c = sz;
          }
        }
      }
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
    }
    begin(i);
    if (shape && !relaunch && prev !== i) {
      anchor.copy(target);
      retain = true;
    }
  }
  document
    .querySelectorAll<HTMLButtonElement>("[data-mode]")
    .forEach((btn, i) => (btn.onclick = () => switchTo(i)));
  const basin = el("basin") as HTMLSelectElement;
  function deploy(x: number, z: number) {
    const reason = boat.launchAt(x, z);
    if (reason) {
      el("view").textContent = reason;
      return;
    }
    cancelPlacement();
    el("view").textContent = modes[mode];
  }
  basin.onchange = () => {
    if (!basin.value) return;
    const [x, z] = basin.value.split(",").map(Number);
    basin.value = "";
    basin.blur();
    deploy(x, z);
  };
  el("place-boat").onclick = () => {
    if (placing) cancelPlacement();
    else {
      placing = true;
      canvas.style.cursor = "crosshair";
    }
  };
  let downX = 0,
    downY = 0;
  canvas.addEventListener("pointerdown", (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });
  function pickWater(e: MouseEvent) {
    if (
      mode > 2 ||
      (mode === 2 && overlay.hidden) ||
      document.body.matches(".clean,.monitoring") ||
      Math.hypot(e.clientX - downX, e.clientY - downY) > 4
    )
      return;
    const rect = canvas.getBoundingClientRect(),
      ray = new T.Raycaster();
    ray.setFromCamera(
      new T.Vector2(
        (2 * (e.clientX - rect.left)) / rect.width - 1,
        1 - (2 * (e.clientY - rect.top)) / rect.height,
      ),
      mode === 2 ? ortho : camera,
    );
    const p = ray.ray.intersectPlane(
      new T.Plane(new T.Vector3(0, 1, 0), -world.water.position.y),
      new T.Vector3(),
    );
    if (p) deploy(p.x, p.z);
    else el("view").textContent = "请选择水面";
  }
  canvas.addEventListener("click", (e) => {
    if (placing) pickWater(e);
  });
  canvas.addEventListener("dblclick", (e) => {
    if (mode === 2 && !placing) pickWater(e);
  });
  el("again").onclick = () => {
    clear();
    boat.reset();
  };
  el("retrieve").onclick = () => {
    boat.retrieve();
    clear();
    if (mode === 3) restore();
    first = false;
  };
  el("launch").onclick = () => {
    const reason = boat.launch(pos.x, pos.z, true);
    if (reason) el("launch").title = reason;
  };
  function viewBoat(onboard: boolean) {
    if (mode === 3 && first === onboard) {
      restore();
      return;
    }
    first = onboard;
    switchTo(3);
    offset = 0;
    retain = false;
    el("view").textContent = first ? "艇载" : "跟随";
  }
  el("follow").onclick = () => viewBoat(false);
  el("aboard").onclick = () => viewBoat(true);
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("keydown", (e) => {
    if (document.body.classList.contains("monitoring")) return;
    if (
      e.target instanceof HTMLInputElement ||
      e.target instanceof HTMLSelectElement ||
      e.target instanceof HTMLTextAreaElement ||
      (e.target instanceof HTMLElement && e.target.isContentEditable) ||
      e.isComposing ||
      document.querySelector("dialog[open]")
    )
      return;
    if (e.code === "Escape") {
      cancelPlacement();
      if (mode === 3) restore();
      clear();
      el("info").hidden = true;
      return;
    }
    if (mode === 1) {
      // A click on 飞行 can leave that button focused. Space must not
      // click it again on keyup or trigger a new camera transition.
      if (e.code === "Space" && !e.altKey && !e.metaKey) e.preventDefault();
      if (e.ctrlKey && /^Key[WASDEQ]$/.test(e.code)) e.preventDefault();
    }
    if (b.exists && e.code.startsWith("Arrow")) e.preventDefault();
    if (e.repeat || e.altKey || e.metaKey) return;
    keys.add(e.code);
    if (e.code === "KeyR") select(selected);
    if (
      e.code === "KeyL" &&
      campusViews.length &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey
    ) {
      const n = campusViews.length;
      select(
        libraryIndex +
          (selected < libraryIndex
            ? 0
            : (selected - libraryIndex + (e.shiftKey ? -1 : 1) + n) % n),
      );
    }
    if (e.code === "KeyI") el("stats").click();
    if (e.code === "KeyV" && b.exists) viewBoat(mode === 3 ? !first : false);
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
    if (mode === 3) offset -= dx * 0.003;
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
    boat.advance(
      dt,
      axis("ArrowUp", "ArrowDown") || (mode === 3 ? throttle : 0),
      axis("ArrowLeft", "ArrowRight") || (mode === 3 ? turn : 0),
      true,
    );
    updateBoat(now, wave);
    if (mode === 0 || mode === 1 || mode === 2) {
      const ds =
        dt *
        (mode === 2 ? span * 0.6 : mode === 0 ? 2.6 : 12) *
        (keys.has("ShiftLeft") ? (mode === 0 ? 1.8 : 4) : 1);
      const dx = ds * (-Math.sin(yaw) * throttle - Math.cos(yaw) * turn),
        dz = ds * (-Math.cos(yaw) * throttle + Math.sin(yaw) * turn);
      if (mode === 0) {
        const tryStep = (x: number, z: number) => {
          const h = roads.step(pos.x, pos.z, pos.y - 1.65, x, z);
          if (h === null) return false;
          pos.set(x, h + 1.65, z);
          return true;
        };
        if (!tryStep(pos.x + dx, pos.z + dz)) {
          tryStep(pos.x + dx, pos.z);
          tryStep(pos.x, pos.z + dz);
        }
      } else {
        pos.x = clamp(pos.x + dx, -580, 590);
        pos.z = clamp(pos.z + dz, -480, 880);
        pos.y =
          mode === 2
            ? span / (2 * Math.tan(T.MathUtils.degToRad(fov / 2)))
            : clamp(
                pos.y + ds * lift(),
                Math.max(
                  g.height(pos.x, pos.z),
                  roads.library?.footway(pos.x, pos.z) ?? 0,
                  roads.deck(pos.x, pos.z),
                ) + 0.45,
                1150,
              );
      }
      goal.rotation.set(pitch, yaw, roll, "YXZ");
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
          if (roads.library && x > 130 && z > 320) {
            // The south pool has a vertical coping above the terrain.
            // Keep a low chase camera on the water side of the stone lip.
            if (z > 568 && y < 1.46 && g.shoreAt(x, z).d > -0.18) break;
            const deck = roads.deck(x, z);
            if (deck && y > deck - 0.49 && y < deck + 0.15) break;
            if (
              roads.library.limits.some(
                (s) =>
                  s.id === "S-ridge" &&
                  y < 1.25 &&
                  boundary(x, z, s.points).d < 0.14,
              )
            )
              break;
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
    }
    el("drive").hidden = !b.exists;
    el("speed").textContent =
      "方向键控艇 · " +
      boat.groundSpeed.toFixed(1) +
      " m/s" +
      (boat.contact ? " · " + boat.contact : "");
    el("follow").textContent = mode === 3 && !first ? "返回" : "跟随";
    el("aboard").textContent = mode === 3 && first ? "返回" : "艇载";
    el("place-boat").hidden = b.exists || mode === 0;
    el("place-boat").textContent = placing ? "单击水面放艇 · 点击取消" : "放艇";
    const nearby = !b.exists && mode === 0 && g.shoreAt(pos.x, pos.z).d <= 6;
    el("launch").hidden =
      b.exists ||
      mode !== 0 ||
      (!shape && (!nearby || !!roads.deck(pos.x, pos.z)));
    if (shape && mode === 0) {
      const reason = nearby
        ? boat.plan(pos.x, pos.z, true).reason
        : "请靠近岸边";
      el("launch").textContent = !nearby
        ? "放艇 · 请靠近岸边"
        : reason
          ? reason.includes("挡住")
            ? reason.split("挡住")[0] + "阻挡"
            : "此处受阻"
          : "此处虚拟放艇";
      (el("launch") as HTMLButtonElement).disabled = !!reason;
      el("launch").title = reason;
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
    updateBoat,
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
