import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { rig, covers } from "../../packages/vessel/rig.ts";
import { sweep } from "../../packages/vessel/clearance.ts";
const $ = (id) => document.getElementById(id);
const data = JSON.parse($("payload").textContent);
const renderer = new T.WebGLRenderer({
  antialias: true,
  canvas: $("canvas"),
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.23;
const scene = new T.Scene();
const pmrem = new T.PMREMGenerator(renderer),
  room = new RoomEnvironment();
scene.environment = pmrem.fromScene(room, 0.04).texture;
scene.environmentIntensity = 0.65;
room.dispose();
pmrem.dispose();
scene.background = new T.Color(0xe9edea);
const sun = new T.DirectionalLight(0xfff8ee, 2.25);
sun.position.set(2, 4, -2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {
  left: -1.2,
  right: 1.2,
  top: 1.2,
  bottom: -1.2,
  near: 0.1,
  far: 10,
});
sun.shadow.normalBias = 0.0004;
sun.shadow.bias = -0.0002;
scene.add(sun);
const rim = new T.DirectionalLight(0xd2e5ff, 1.45);
rim.position.set(-3, 1.6, 2);
scene.add(rim);
const floor = new T.Mesh(
  new T.PlaneGeometry(30, 30),
  new T.ShadowMaterial({ opacity: 0.16 }),
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.197;
floor.receiveShadow = true;
scene.add(floor);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 20);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.minZoom = 0.42;
orbit.maxZoom = 6;
orbit.enablePan = false;
const modes = [
  ["斜上方", [1.25, 0.84, -1.63], "B105803"],
  ["艇首", [0, 0.19, -2], "B105709"],
  ["艇尾", [0, 0.23, 2], "B105731"],
  ["侧面", [-2, 0.04, 0], "B111249"],
  ["俯视", [0, 2, 0.0001], "B105930"],
  ["开盖", [-1.4, 1.54, -0.68], "V9"],
];
const rigs = [];
const contacts = {};
const defaults = {};
const equipmentNames = {
  Crossbar: "中部支架",
  SternDisc: "艇尾圆盘",
  Scanner: "上方传感器",
  BowDisc: "艇首圆盘",
  BowCamera: "艇首设备",
  ControlPanel: "甲板面板",
};
let current = 0,
  view = 0;
function draw() {
  renderer.render(scene, camera);
}
function resize() {
  const { clientWidth: w, clientHeight: h } = $("studio");
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  const half = Math.max(0.535, (0.735 * h) / w);
  camera.left = (-half * w) / h;
  camera.right = -camera.left;
  camera.top = half;
  camera.bottom = -half;
  camera.updateProjectionMatrix();
  draw();
}
const press = (btn, on) => btn.setAttribute("aria-pressed", String(on));
function change() {
  const { at, angle, mounts } = rigs[current];
  const alerts = [];
  const touched = new Set();
  for (const name of covers) {
    const deg = Number($(name).value);
    angle(name, deg);
    $(name + "Value").textContent = deg + "°";
    const first = contacts[name][0];
    if (first && first.deg <= deg) {
      for (const p of contacts[name]) if (p.deg <= deg) touched.add(p.id);
      alerts.push(
        (name === "BowHatch" ? "前盖" : "后盖") +
          "约 " +
          first.deg +
          "° 起可能碰到" +
          (equipmentNames[first.id] ?? first.id),
      );
    }
  }
  for (const { id } of mounts) {
    at(id).visible = $("instruments").checked;
    at(id).traverse((o) => {
      if (!o.isMesh) return;
      let part = o;
      while (part && !part.userData.stableId) part = part.parent;
      o.material.emissive.setHex(touched.has(part?.name) ? 0xbb2504 : 0);
    });
  }
  $("clearance").textContent = alerts.length
    ? alerts.join("。") + "。"
    : "当前开度内未检出设备干涉";
  $("clearance").classList.toggle("alert", alerts.length > 0);
  at("Number_03").visible = $("number").checked;
  draw();
}
function selectLevel(i) {
  current = i;
  for (const [k, r] of rigs.entries()) r.root.visible = k === i;
  $("lod").value = String(i);
  $("tris").textContent =
    data.parts.levels[i].triangles.toLocaleString("en-US") + " 个三角面";
  change();
}
function preset(i) {
  view = i;
  const [, position, reference] = modes[i];
  for (const [k, el] of [...$("angles").children].entries()) press(el, k === i);
  orbit.target.set(0, 0.13, 0);
  camera.position.fromArray(position).add(orbit.target);
  camera.zoom = i === 4 ? 0.74 : i === 1 || i === 2 ? 1.18 : i === 0 ? 1.05 : 1;
  camera.updateProjectionMatrix();
  orbit.update();
  $("original").src = data.refs[reference];
  $("refLabel").textContent =
    reference === "V9" ? "12 月室内视频 · 9 秒" : "6 月实拍 · " + modes[i][0];
  for (const name of covers) $(name).value = i === 5 ? defaults[name] : 0;
  change();
}
async function start() {
  for (const [i, info] of data.parts.levels.entries()) {
    const bytes = Uint8Array.from(atob(data.models[i]), (v) => v.charCodeAt(0));
    const { scene: root } = await new GLTFLoader().parseAsync(bytes.buffer, "");
    let count = 0;
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      count +=
        (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3;
      o.receiveShadow = o.castShadow = true;
    });
    const r = rig(root, info.parts);
    r.count = count;
    rigs.push(r);
    scene.add(root);
  }
  for (const [i, [text]] of modes.entries()) {
    const btn = document.createElement("button");
    btn.textContent = text;
    btn.onclick = () => preset(i);
    $("angles").append(btn);
  }
  $("lod").onchange = (e) => selectLevel(Number(e.target.value));
  for (const key of covers) {
    defaults[key] = data.parts.levels[0].parts.find(
      (p) => p.id === key,
    ).testAngleDeg;
    $(key).max = 110;
    contacts[key] = sweep(rigs[0], key, 110);
    $(key).oninput = change;
  }
  $("instruments").onchange = $("number").onchange = change;
  $("reset").onclick = () => preset(view);
  orbit.addEventListener("change", draw);
  new ResizeObserver(resize).observe($("studio"));
  selectLevel(0);
  preset(0);
  resize();
  window.study = { rigs, preset, selectLevel, draw, renderer, contacts };
  $("load").hidden = true;
}
start().catch((e) => {
  $("load").textContent = String(e);
  console.error(e);
});
