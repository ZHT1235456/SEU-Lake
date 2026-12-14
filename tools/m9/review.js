import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { inspect } from "./check-model.mjs";
const $ = (id) => document.getElementById(id);
const data = JSON.parse($("data").textContent);
const { shots, media, mesh, indoor, revision } = data.index;
const tabs = {
  views: "夏冬机位对照",
  models: "岸线、实验艇与地标",
  tests: "基线与验证记录",
};
const label = {
  anchor: "定位候选",
  check: "复核轮廓",
  context: "环境参照",
  confirmed: "团队确认",
};
const colors = {
  anchor: "#5ce5e6",
  check: "#ffc362",
  context: "#f1f6f7",
  confirmed: "#97ff84",
};
function select(root, key, id) {
  for (const b of $(root).querySelectorAll("button"))
    b.setAttribute("aria-pressed", String(b.dataset[key] === id));
}
function buttons(parent, key, fn) {
  $(parent).addEventListener("click", (e) => {
    const id = e.target.closest("button")?.dataset[key];
    if (id) {
      select(parent, key, id);
      fn(id);
    }
  });
}
const pairs = (rows) =>
  rows.map(([k, v]) => "<span>" + k + "</span><b>" + v + "</b>").join("");
let current,
  mode = "photo",
  show = true,
  active = "";
function split() {
  const pct =
    mode === "photo" ? 100 : mode === "baseline" ? 0 : +$("divider").value;
  $("original").style.clipPath = "inset(0 " + (100 - pct) + "% 0 0)";
  $("rule").style.left = pct + "%";
  $("divider").hidden = $("rule").hidden = mode !== "split";
  $("mark").disabled = mode === "baseline";
  $("ink").hidden = !show;
  $("ink").style.display = show ? "block" : "none";
  $("mark").setAttribute("aria-pressed", String(show));
}
function size() {
  const [w, h] = current.frame;
  const panel = $("stage");
  const s = Math.min(panel.clientWidth / w, panel.clientHeight / h);
  $("frame").style.width = w * s + "px";
  $("frame").style.height = h * s + "px";
}
function trace() {
  $("ink").setAttribute("viewBox", "0 0 " + current.frame.join(" "));
  $("ink").innerHTML = current.marks
    .map(([k, , role, pts]) => {
      const [x, y] = pts[0],
        on = !active || active === k;
      const polygon =
        role === "confirmed" || (k.startsWith("S") && k !== "S3" && k !== "S4");
      const tag = polygon ? "polygon" : "polyline";
      return (
        '<g opacity="' +
        (on ? 1 : 0.13) +
        '"><' +
        tag +
        ' points="' +
        pts.join(" ") +
        '" stroke="' +
        colors[role] +
        '" fill="' +
        (polygon ? colors[role] : "none") +
        '" fill-opacity=".13" stroke-width="' +
        (active === k ? 4 : 2.7) +
        '" stroke-linejoin="round"/><circle cx="' +
        x +
        '" cy="' +
        y +
        '" r="4" fill="' +
        colors[role] +
        '"/><text x="' +
        (x + 6) +
        '" y="' +
        Math.max(18, y - 8) +
        '">' +
        k +
        "</text></g>"
      );
    })
    .join("");
}
function locator(s) {
  const [x, , z] = s.eye;
  const angle = Math.atan(
    (Math.tan((s.vfov * Math.PI) / 360) * s.frame[0]) / s.frame[1],
  );
  const ray = (a) => [
    x + 118 * Math.sin((s.heading * Math.PI) / 180 + a),
    z - 118 * Math.cos((s.heading * Math.PI) / 180 + a),
  ];
  const g = data.area;
  return (
    '<svg viewBox="-167 72 345 201" role="img" aria-label="候选机位与水平视野，北朝上" preserveAspectRatio="xMidYMid slice">' +
    '<polygon fill="#b0d3d4" points="' +
    g.lake.join(" ") +
    '"/>' +
    g.buildings
      .map(
        (points) =>
          '<polygon points="' + points.join(" ") + '" fill="#c7cfc6"/>',
      )
      .join("") +
    '<polyline points="' +
    g.bridge.points.join(" ") +
    '" fill="none" stroke="#fcfaf4" stroke-width="' +
    g.bridge.width +
    '"/>' +
    '<polygon points="' +
    [[x, z], ray(-angle), ray(angle)].join(" ") +
    '" fill="#168b72" fill-opacity=".26" stroke="#168b72" stroke-width="1"/>' +
    '<circle cx="' +
    x +
    '" cy="' +
    z +
    '" r="5.5" stroke="white" stroke-width="2.5" fill="#026553"/>' +
    '<g fill="#315761" font-size="12"><text x="141" y="117">↑ N</text><text x="-150" y="231">西岸</text><text x="69" y="184">临湖建筑</text><text x="-63" y="118">两江北路</text></g></svg>'
  );
}
function choose(id) {
  const s = (current = shots.find((s) => s.id === id)),
    m = media[s.source];
  select("strip", "shot", id);
  $("base").src = data.files[s.id + ".png"];
  $("photo").src = data.files[s.id + ".jpg"];
  $("id").textContent =
    s.id + " · " + (s.second !== undefined ? "12 月 14 日" : "7 月 14 日");
  $("source").textContent = s.title;
  $("caption").textContent = s.note;
  $("tags").innerHTML = s.marks
    .map(
      ([key, name, role]) =>
        '<button title="' +
        label[role] +
        '" style="--color:' +
        colors[role] +
        '" data-point="' +
        key +
        '">' +
        key +
        "　" +
        name +
        "</button>",
    )
    .join("");
  const c = data.checks.captures.find((c) => c.id === id);
  $("zone").textContent = s.zone + " · 北向上";
  $("locator").innerHTML = locator(s);
  $("meta").innerHTML = pairs([
    [
      "拍摄",
      s.second !== undefined
        ? "08:26:30 起 · " + s.second + " 秒"
        : m.captured.slice(-8) + " · " + m.equivalent + " mm 等效",
    ],
    ["原画幅", m.size.join(" × ")],
    ["局部坐标 / m", s.eye.join("　")],
    ["朝向 / 俯仰", s.heading + "° / " + s.pitch + "°"],
    [
      "垂直视场角",
      s.vfov.toFixed(1) + "° · " + (m.equivalent ? "按对角线估算" : "暂估"),
    ],
    [
      "高于模拟地面",
      c.eyeAboveWalk == null ? "不在步行面" : c.eyeAboveWalk.toFixed(2) + " m",
    ],
  ]);
  active = "";
  trace();
  size();
  split();
}
$("strip").innerHTML = shots
  .map(
    (s) =>
      '<button data-shot="' +
      s.id +
      '"><img src="' +
      data.files[s.id + ".jpg"] +
      '" alt=""><span>' +
      s.title +
      "</span></button>",
  )
  .join("");
buttons("strip", "shot", choose);
buttons("tags", "point", (id) => {
  active = active === id ? "" : id;
  select("tags", "point", active);
  show = true;
  if (mode === "baseline") {
    mode = "photo";
    select("modes", "mode", mode);
  }
  trace();
  split();
});
buttons("modes", "mode", (m) => {
  mode = m;
  split();
});
$("mark").onclick = () => {
  show = !show;
  split();
};
$("divider").oninput = split;
select("modes", "mode", mode);
choose("D27");
new ResizeObserver(size).observe($("stage"));

const sets = {
  boat: {
    label: "通用实验艇",
    shots: [
      "B111249",
      "B105930",
      "B105731",
      "B105803",
      "B105709",
      "B105948",
      "B110534",
      "B111131",
      "V4",
      "V9",
      "V13",
    ],
    text: "从 Meshy 横截面重建艇壳，用实拍拆分支架、前后圆盘、编号和双舱盖。默认设备固定在甲板。当前检查静态外观，开合与装配在后续接入。",
    props: [
      ["参考艇长", "约 1.10 m"],
      ["口述艇宽", "0.48 m · 量取位置待核"],
      ["原型截面", "上缘 48–49 cm"],
    ],
  },
  raw: {
    label: "Meshy 原型 · 优化版",
    shots: ["B105930", "B111249", "B105731"],
    text: "原型是一个连续网格，支架与舱盖尚未分离。显示比例按长轴统一到 1.10 米。原始带贴图文件超出正式版的单文件上限。",
    props: [
      ["原网格顶点", mesh.vertices.toLocaleString()],
      ["原网格外宽", mesh.xyzMm[2] + " mm"],
      ["纹理", "4 张 WebP"],
    ],
  },
  west: {
    label: "两石与浅水口",
    shots: ["J23", "D12", "J29"],
    text: "依据夏季近景制作草坡、扁石和泥岸。冬季画面单列复核。当前摆放只表达相邻关系，未将石间距和岸段位置写入碰撞数据。",
    props: [
      ["主要参照", "J23 · S1 / S2"],
      ["水面", "局部零高"],
      ["间距", "待核实"],
    ],
  },
  east: {
    label: "拱桥与玻璃立面",
    shots: ["D27", "J29", "D12"],
    text: "分段展示桥券、石栏、临水台阶和退台立面。样件并排陈列，楼桥距离未校准。三跨为可见轮廓假设，实际孔数仍待核实。",
    props: [
      ["主要参照", "D27 · A2 / G1"],
      ["桥长依据", "两江北路地图线段"],
      ["模拟视高", "岸上 3.1 m / 艇上 0.79 m"],
      ["立面范围", "推测"],
    ],
  },
};

let modelID,
  refPos = 0,
  three,
  version = 0;
function reference(dir) {
  const a = sets[modelID].shots;
  refPos = (refPos + dir + a.length) % a.length;
  const id = a[refPos],
    s = [...indoor, ...shots].find((i) => i.id === id);
  $("reference").src = data.files[id + ".jpg"];
  $("stamp").textContent =
    (s.second !== undefined
      ? "视频 " + s.second + " 秒"
      : s.clock.match(/../g).join(":")) +
    " · " +
    (refPos + 1) +
    " / " +
    a.length;
}
$("prev").onclick = () => reference(-1);
$("next").onclick = () => reference(1);
$("enlarge").onclick = () => {
  document.querySelector("dialog img").src = $("reference").src;
  document.querySelector("dialog").showModal();
};
function studio() {
  const renderer = new T.WebGLRenderer({
    canvas: $("model"),
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.91;
  renderer.shadowMap.enabled = true;
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.002, 800);
  const pmrem = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  world.environment = pmrem.fromScene(room, 0.04).texture;
  world.environmentIntensity = 0.42;
  room.dispose();
  pmrem.dispose();
  const key = new T.DirectionalLight(0xfff5e7, 1.91);
  const fill = new T.HemisphereLight(0xe7f6ff, 0xc9b49b, 0.84);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, {
    left: -1.6,
    right: 1.6,
    top: 1.6,
    bottom: -1.6,
    near: 0.01,
    far: 10,
  });
  key.shadow.normalBias = 0.002;
  key.position.set(2, 4, 2.5);
  const ground = new T.Mesh(
    new T.PlaneGeometry(50, 50),
    new T.ShadowMaterial({ opacity: 0.19 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  const group = new T.Group();
  world.add(key, fill, ground, group);
  const controls = new OrbitControls(camera, $("model"));
  controls.minDistance = 0.32;
  controls.maxDistance = 10;
  controls.enablePan = false;
  const render = () => renderer.render(world, camera);
  controls.addEventListener("change", render);
  const resize = () => {
    const { clientWidth: w, clientHeight: h } = $("studio");
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    render();
  };
  new ResizeObserver(resize).observe($("studio"));
  resize();
  function pose(kind) {
    const distant = modelID === "east",
      shore = modelID === "west";
    const ray =
      kind === "top"
        ? [0, 1, 0.0001]
        : kind === "side"
          ? distant || shore
            ? [0, 0.09, 1]
            : [1, 0.09, 0]
          : distant
            ? [-0.31, 0.17, 1]
            : shore
              ? [-0.13, 0.84, -1]
              : [1.05, 0.72, -0.69];
    const factor =
      (distant ? 2.26 : shore ? 3.06 : 3.28) *
      Math.max(1, 1.36 / camera.aspect);
    camera.position.fromArray(ray).normalize().multiplyScalar(factor);
    controls.target.set(0, 0, 0);
    if (distant && (kind === "bank" || kind === "aboard") && cache.east) {
      const h = kind === "bank" ? 3.1 : 0.79;
      const radius = Math.max(1, 1.45 / camera.aspect);
      camera.position.set(
        -0.69 * radius,
        (cache.east.holder.position.y + h) * group.scale.y,
        1.92 * radius,
      );
      controls.target.set(-0.018, -0.08, 0);
    }
    controls.update();
    render();
  }
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const cache = {};
  async function show(id) {
    if (!cache[id]) {
      const buf = Uint8Array.from(atob(data.models[id]), (c) =>
        c.charCodeAt(0),
      ).buffer;
      inspect(buf);
      const { scene } = await loader.parseAsync(buf, "");
      if (id === "raw") scene.rotation.y = -Math.PI / 2;
      scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        if (o.name === "Waterline" || o.name === "Channel") {
          o.castShadow = false;
          o.material.onBeforeCompile = (shader) => {
            shader.fragmentShader = shader.fragmentShader.replace(
              "#include <color_fragment>",
              `
           #include <color_fragment>
           vec2 lake = (cameraPosition + (vec4(-vViewPosition,0.0)*viewMatrix).xyz).xz;
           float band = sin(lake.y*237. + 2.1*sin(lake.x*49.+lake.y*53.));
           float crest = sin(lake.x*56.+lake.y*103.+1.8*band);
           diffuseColor.rgb *= .85 + .18*band + .12*crest;
           diffuseColor.rgb += vec3(.13,.15,.14)*pow(max(0.,crest*band),4.);
         `,
            );
          };
        }
      });
      const bounds = new T.Box3().setFromObject(scene, true);
      const holder = new T.Group();
      holder.add(scene);
      holder.position.copy(bounds.getCenter(new T.Vector3())).negate();
      const boxSize = bounds.getSize(new T.Vector3());
      cache[id] = { holder, boxSize };
    }
    if (id !== modelID) return;
    group.clear();
    const { holder, boxSize } = cache[id];
    group.add(holder);
    const scale = 1.92 / Math.max(...boxSize.toArray());
    group.scale.setScalar(scale);
    ground.position.y = (-boxSize.y * scale) / 2 - 0.006;
    pose("hero");
  }
  return { pose, show };
}
async function viewModel(id) {
  const request = ++version;
  modelID = id;
  refPos = 0;
  const config = sets[id];
  for (const el of document.querySelectorAll(
    '[data-pose="bank"],[data-pose="aboard"]',
  ))
    el.hidden = id !== "east";
  $("label").textContent = config.label;
  $("description").textContent = config.text;
  $("properties").innerHTML = pairs(config.props);
  reference(0);
  select("choices", "model", id);
  $("loading").textContent = "载入本机模型…";
  $("studio").dataset.ready = "";
  try {
    three ??= studio();
    await three.show(id);
    if (request !== version) return;
    $("loading").textContent = "";
    $("studio").dataset.ready = id;
    select("poses", "pose", "hero");
  } catch (err) {
    $("loading").textContent = "无法显示样件 · " + err.message;
    console.error(err);
  }
}
buttons("choices", "model", viewModel);
buttons("poses", "pose", (p) => three?.pose(p));
function tab(id) {
  for (const key in tabs) $(key).hidden = id !== key;
  $("title").textContent = tabs[id];
  $("kicker").textContent = {
    views: "01　/　现场影像与 V0.1",
    models: "02　/　Blender 与 Three.js",
    tests: "03　/　" + revision,
  }[id];
  if (id === "models" && !modelID) viewModel("boat");
  select("nav", "tab", id);
}
buttons("nav", "tab", tab);
tab("views");
const rows = data.routes.filter((r) => r.event === "routes");
const stats = data.checks.trials;
$("tests").innerHTML =
  '<div class="layout"><div class="report panel"><h2>V0.1 实机路线 · 1920 × 1080</h2><p>Intel Arc 140V · WebView2 · 每轮预热 2 秒，采样 60 秒。此处仅记录原场景性能，独立样件尚未并入全湖。</p><table><thead><tr><th>路线</th><th>均值 FPS</th><th>P95 ms</th><th>P99 ms</th><th>最慢 ms</th><th>超 50 ms</th></tr></thead><tbody>' +
  rows
    .map(
      (r) =>
        "<tr><td>" +
        ["西岸", "贴水", "高空"][r.index] +
        " · " +
        (1 + Math.floor(r.phase / 3)) +
        "</td>" +
        [r.fps, r.p95, r.p99, r.worst]
          .map((x) => "<td>" + x.toFixed(1) + "</td>")
          .join("") +
        "<td>" +
        r.over50 +
        "</td></tr>",
    )
    .join("") +
  '</tbody></table></div><aside class="panel"><h2>复拍与试载</h2><div class="pairs">' +
  pairs([
    [
      "重新载入",
      data.checks.identicalAfterReload ? "五组基线逐字节一致" : "待检查",
    ],
    ["基础艇独立网格", stats[0].online.parts],
    [
      "离线复读",
      stats.every((r) => r.offlineIdentical) ? "两组一致" : "待检查",
    ],
    ["本机解码", stats[1].online.images.length + " 张 WebP"],
    ["重复取点", data.checks.annotationRepeat.rows.length + " 处"],
    [
      "取点差异中位数",
      "画面宽度的 " + data.checks.annotationRepeat.median + "%",
    ],
    ["独立地理检查点", "0"],
  ]) +
  "</div><hr><b>观察边界</b><p>取点差异衡量同一张图在两个分辨率下的标注波动。场景与实拍之间的误差仍待配准后计算，当前没有可报告的地理精度。</p><p>12 月室外视频第 35 至 39 秒未用于本轮比对。实验解码器仅用于本机试载，驾驶系统保留演示艇。</p></aside></div>";
