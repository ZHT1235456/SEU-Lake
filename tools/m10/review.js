const el = (id) => document.getElementById(id);
const data = JSON.parse(el("data").textContent);
const finish = data.finish;
let matte = false;
const tabs = [
  ["冬季桥楼", ["D27", "D5", "D25", "D29"]],
  ["夏季广角", ["J29", "J15"]],
  ["放艇近景", ["J23"]],
  ["冬季草坡", ["D12", "D10", "D14"]],
  ["贴水看桥", ["low"]],
  ["湖区俯视", ["plan"]],
  ["移岸试验", ["close"]],
];
const labels = {
  abutment: "东桥台",
  pierFoot: "桥墩底",
  glassFoot: "窗框底",
  glassHead: "窗框顶",
  glassEnd: "玻璃右缘",
  stairTop: "台阶上端",
  podiumRight: "平台右端",
  archCrown: "拱顶",
  nextPier: "相邻桥墩",
  stairFoot: "台阶下端",
  wing: "侧翼楼角",
  roofStep: "首层退台",
  stone0: "左石中心",
  stone1: "右石中心",
};
const fix = (v, d = 2) => Number(v).toFixed(d);
const pct = (v) => fix(v) + "%";
const press = (button, state) =>
  button.setAttribute("aria-pressed", String(state));
const fill = (id, text) => (el(id).textContent = text);
const add = (id, name, fn) => {
  const item = document.createElement("button");
  item.type = "button";
  item.textContent = name;
  item.onclick = fn;
  el(id).append(item);
  return item;
};
const stage = el("stage");
let tab = 0,
  mode = "photo",
  shot,
  selected = "",
  split = 51;
const shift = () => shot.id === "close";
function cut(p) {
  split = Math.max(0, Math.min(100, Math.round(p)));
  stage.style.setProperty("--split", split + "%");
  el("range").value = split;
  fill("value", split + "%");
  stage.setAttribute("aria-valuenow", split);
  el("lt").hidden = split < 16;
  el("rt").hidden = split > 84;
  el("divider").hidden = split === 0 || split === 100;
  press(el("only"), shift() ? split === 100 : split === 0);
}
const drag = (e) => {
  const r = stage.getBoundingClientRect();
  cut((100 * (e.clientX - r.left)) / r.width);
};
stage.onpointerdown = (e) => {
  stage.setPointerCapture(e.pointerId);
  drag(e);
};
stage.onpointermove = (e) => {
  if (stage.hasPointerCapture(e.pointerId)) drag(e);
};
stage.onkeydown = (e) => {
  const next = {
    ArrowLeft: split - 2,
    ArrowRight: split + 2,
    Home: 0,
    End: 100,
  }[e.key];
  if (next !== undefined) {
    e.preventDefault();
    cut(next);
  }
};
el("range").oninput = (e) => cut(+e.target.value);
el("reset").onclick = () => cut(50);
el("only").onclick = () => cut(shift() ? 100 : 0);
el("version").textContent = data.revision + "　 /　 2026.12.14";
function compare(next) {
  mode = next;
  const ref = mode === "photo";
  el("left").src = shift() ? shot.current : ref ? shot.ref : shot.before;
  el("right").src = shift() ? data.shifted : matte ? shot.clay : shot.current;
  fill(
    "lt",
    shift()
      ? "M10 原岸线"
      : ref
        ? "现场实拍"
        : finish
          ? "M10 简模"
          : "原版 V0.1",
  );
  fill(
    "rt",
    shift()
      ? "临时东移 2 m"
      : finish
        ? matte
          ? "M11 灰模"
          : "M11 材质"
        : "M10 推测模型",
  );
  el("photo").hidden = !shot.ref;
  el("base").hidden = shift();
  el("only").hidden = shift();
  press(el("photo"), ref);
  press(el("base"), !ref);
  cut(split > 9 && split < 91 ? split : 51);
  if (!ref && !shift()) selected = "";
  draw();
}
el("photo").onclick = () => compare("photo");
el("base").onclick = () => compare("base");
function draw() {
  const svg = el("points");
  const [w, h] = shot.id === "J23" ? [920, 690] : [960, 540];
  svg.setAttribute("viewBox", "0 0 " + w + " " + h);
  let markup = "";
  const marker = (x, y, text, color) => {
    const u = ((x - shot.eye[0]) * w) / shot.orthoSpan + w / 2,
      v = ((y - shot.eye[2]) * w) / shot.orthoSpan + h / 2;
    const dx = u > w * 0.7 ? -136 : 12;
    return (
      '<circle cx="' +
      u +
      '" cy="' +
      v +
      '" r="5.5" fill="' +
      color +
      '" stroke="white" stroke-width="2"/><rect x="' +
      (u + dx) +
      '" y="' +
      (v - 15) +
      '" width="124" height="28" rx="5" fill="#082a2fd9"/><text x="' +
      (u + dx + 62) +
      '" y="' +
      (v + 4) +
      '" text-anchor="middle" fill="white" font-size="13">' +
      text +
      "</text>"
    );
  };
  if (shift()) {
    markup = marker(...data.before.p, "同一测试坐标", "#f3b54e");
  } else if (shot.id === "plan") {
    for (const [key, text] of [
      ["west", "常用草坡 · 估计"],
      ["dining", "湖滨餐厅方向"],
      ["bridge", "两江北路桥"],
    ])
      markup += marker(...data.marks[key], text, "#5fdcbc");
    markup +=
      '<text x="36" y="495" fill="white" font-size="17">↑ 北</text><path d="M800 490v6h119.25v-6" stroke="white" stroke-width="2" fill="none"/><text x="859" y="483" fill="white" font-size="14" text-anchor="middle">20 m</text>';
  }
  let label = "点选地物，查看两点连线。";
  for (const [key, v] of Object.entries(shot.points)) {
    const chosen = selected === key;
    const button = el(key);
    if (button) press(button, chosen);
    if (!chosen && selected !== "*") continue;
    const [u, y] = v.uv,
      [du, dy] = v.delta;
    const x1 = u - du,
      y1 = y - dy,
      x2 = Math.min(w - 5, Math.max(5, u)),
      y2 = Math.min(h - 5, Math.max(5, y));
    const off = x2 !== u || y2 !== y;
    const c = v.role === "fit" ? "#71ffde" : "#ffd57a";
    markup +=
      '<g stroke="' +
      c +
      '" fill="none" stroke-width="2"><path d="M' +
      x1 +
      " " +
      y1 +
      " L" +
      x2 +
      " " +
      y2 +
      '"/><circle cx="' +
      x1 +
      '" cy="' +
      y1 +
      '" r="9"/>';
    if (!off)
      markup +=
        '<path d="M' +
        (u - 6) +
        " " +
        y +
        "h12 M" +
        u +
        " " +
        (y - 6) +
        'v12"/>';
    else markup += '<path d="M' + (x2 - 6) + " " + (y2 - 6) + 'l6 6 -6 6"/>';
    markup += "</g>";
    if (chosen)
      label =
        labels[key] +
        " · " +
        { fit: "参与拟合", check: "复核假设", near: "候选石块" }[v.role] +
        " · " +
        pct(v.percent) +
        (off ? "，投影超出画面。" : "。");
  }
  if (selected === "*")
    label = tab === 0 ? "青色为拟合点，金色为复核点。" : "金色为两处假定石心。";
  svg.innerHTML = markup;
  fill("selection", label);
  fill("all", selected ? "隐藏标记" : "显示全部");
}
function pick(key) {
  const next = selected === key ? "" : key;
  if (mode !== "photo") compare("photo");
  selected = next;
  draw();
}
el("all").onclick = () => pick(selected ? selected : "*");
const metrics = (a, b, c, d, warning = false) => {
  el("stats").innerHTML =
    '<div class="stat"><small>' +
    a +
    "</small><b>" +
    b +
    '</b></div><div class="stat ' +
    (warning ? "warn" : "") +
    '"><small>' +
    c +
    "</small><b>" +
    d +
    "</b></div>";
};
function describe() {
  const s = shot,
    bridge = tab === 0,
    near = tab === 3,
    july = tab === 2;
  const [title, detail, caption] = [
    [
      "桥台吻合，侧翼存疑",
      "四帧使用同一视点和焦距。复核点中位偏差 " +
        pct(data.check.median) +
        "，侧翼候选楼角的投影落在画外。",
      "四跨是当前建模假设。三跨也保留在计算记录中。",
    ],
    [
      "右岸为常用草坡",
      "广角画面右侧的草坡由团队确认。相机暂放在桥面南缘外侧，按放艇岸段拟合广角朝向。远处楼顶和栏杆仍需核对。",
      "广角与长焦使用相近的候选机位。人、艇和临时物件不参与定位。",
    ],
    [
      "两块石头夹着水口",
      "七月按石心反推机位，石缘、水线与裸土仍待精修。岸边可沿多处放艇，图中真人和临时船只没有建模。",
      "石心参与估计机位，较低的偏差不能证明真实间距。",
    ],
    [
      "冬夏对应仍待核实",
      "沿用七月两石几何和冬季桥楼视点，只调整拍摄角度。树干和水线仍有偏差，暂时保留两石对应的疑问。",
      "室外视频取第 10、12、14 秒，未使用第 35 至 39 秒的保留画面。",
    ],
    [
      "从水面看桥孔",
      "按演示艇的现有净空测试。四条孔中心线可驶通，正对三处内墩会停船。桥宽和净高仍需实测。",
      finish
        ? "左侧为 M10，右侧为 M11。相机、时间和天气保持一致。"
        : "左侧为原版，右侧为 M10。两者使用完全一致的相机和环境条件。",
    ],
    [
      "同一张地图上的三处地物",
      "正北朝上。桥面、台阶、扁石和岸线共用局部米制坐标。湖滨餐厅只标方向，玻璃楼的使用范围待核实。",
      "叠加标记表示 M10 位置。建筑底图和西岸常用段均有位置不确定性。",
    ],
    [
      "同一坐标，水面变陆地",
      "临时把岸段向东移动两米。圆点处原先可行船，移岸后可站立、会挡艇。四个分块重新生成后与全量结果一致，原地图已复原。",
      "拖动分界线越过圆点。草坡、扁石、地图标记与放艇位置一同移动。",
    ],
  ][tab];
  fill("title", title);
  fill("detail", detail);
  fill(
    "caption",
    finish
      ? [
          "桥灯、玻璃分格、芦苇和反射已加入。点位统计仍采用 M10 的四帧配准结果。",
          "远楼与右前方围栏按画面补足。远楼位置和实际建筑归属仍待核实。",
          "扁石边缘、草簇、裸土与浅水按同一段岸线生成。实拍中的人员和临时船只不作为地物。",
          "与夏季共用同一组扁石。第 12 秒的两处石心依然有偏差。",
          caption,
        ][tab]
      : caption,
  );
  fill("kicker", "0" + (tab + 1) + "  /  " + tabs[tab][0]);
  if (bridge)
    metrics(
      "拟合中位 · 28 点",
      pct(data.fit.median),
      "复核最大 · 19 点",
      pct(data.check.maximum),
      true,
    );
  else if (july || near)
    metrics(
      "左石偏差",
      pct(s.points.stone0.percent),
      "右石偏差",
      pct(s.points.stone1.percent),
      near,
    );
  else if (shift())
    metrics(
      "原艇体余量",
      fix(data.before.hull) + " m",
      "移动后余量",
      fix(data.after.hull) + " m",
      true,
    );
  else if (tab === 1)
    metrics(
      "候选视高",
      fix(s.eye[1]) + " m",
      "垂直视场角",
      fix(s.vfov, 1) + "°",
    );
  else if (tab === 4) metrics("通航中心线", "4 / 4", "内墩碰撞", "3 / 3");
  else metrics("水平范围", "161 m", "可选放艇段", "18 m");
  const n = s.id.startsWith("J") ? "2026.07.14 · 夏季" : "2026.12.14 · 冬季";
  fill(
    "conditions",
    n +
      "　" +
      s.time +
      "　" +
      (s.weather === 2 ? "阴" : "晴") +
      "　/　" +
      s.frame.join(" × ") +
      "　/　" +
      (s.orthoSpan ? "正交" : "透视 · 机位估计"),
  );
  const entries = [
    ["相机 X / Y / Z", s.eye.map((v) => fix(v, 1)).join("  /  ") + " m"],
    ["方位 / 俯仰", fix(s.heading, 1) + "°  /  " + fix(s.pitch, 1) + "°"],
    s.orthoSpan
      ? ["视野宽度", s.orthoSpan + " m"]
      : ["垂直视场角", fix(s.vfov, 2) + "°"],
    ["地理检查点", "0 · 精度待核"],
    ...(finish ? [["曝光系数", fix(s.exposure)]] : []),
  ];
  el("camera").innerHTML = entries
    .map(([k, v]) => "<dt>" + k + "</dt><dd>" + v + "</dd>")
    .join("");
  el("landmarks").hidden = !Object.keys(s.points).length;
  el("list").replaceChildren();
  for (const [key, p] of Object.entries(s.points)) {
    const btn = add("list", labels[key], () => pick(key));
    btn.id = key;
    if (p.percent > 3) btn.className = "warn";
    const n = document.createElement("span");
    n.className = "num";
    n.textContent = pct(p.percent);
    btn.append(n);
  }
}
function select(i, id = tabs[i][1][0]) {
  tab = i;
  shot = data.views[id];
  selected = "";
  const [w, h] = shot.frame;
  stage.style.aspectRatio = w + "/" + h;
  stage.style.maxWidth = "min(100%, " + (w / h) * 69 + "vh)";
  Array.from(el("nav").children).forEach((v, j) => press(v, i === j));
  const ids = tabs[i][1];
  fill("view", ids.length === 1 ? tabs[i][0] : i === 1 ? "镜头" : "取帧");
  el("times").replaceChildren();
  if (ids.length > 1)
    for (const key of [...ids].sort(
      (a, b) => data.views[a].second - data.views[b].second,
    )) {
      const label =
        i === 1
          ? key === "J29"
            ? "广角"
            : "长焦"
          : data.views[key].second + " 秒";
      const btn = add("times", label, () => select(i, key));
      btn.id = key;
      press(btn, key === id);
    }
  describe();
  compare(shot.ref ? "photo" : "base");
}
if (finish) {
  tabs.splice(5);
  for (const row of tabs) row[1] = row[1].filter((id) => data.views[id]);
  fill("base", "M10");
  const button = document.createElement("button");
  button.id = "matte";
  button.textContent = "灰模";
  button.onclick = () => {
    matte = !matte;
    press(button, matte);
    button.textContent = matte ? "切回材质" : "灰模";
    const at = split;
    compare(mode);
    cut(at);
  };
  el("only").before(button);
  const boat = document.createElement("a");
  boat.href = "SEU-Lake-M11-Boat.html";
  boat.textContent = "通用艇检查 ↗";
  boat.style.cssText =
    "align-self:center;color:#14645d;font-weight:600;margin-left:auto;text-decoration:none;padding:7px";
  el("nav").append(boat);
}
tabs.forEach(([label], i) => add("nav", label, () => select(i)));
if (finish) el("nav").append(el("nav").querySelector("a"));
select(finish ? 2 : 0);
