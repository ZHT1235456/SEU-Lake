import { readFile, writeFile, stat } from "node:fs/promises";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const hash = (data) => createHash("sha256").update(data).digest("hex");
const evidence = "docs/evidence/";
const read = async (name) =>
  JSON.parse(await readFile(evidence + name + ".json", "utf8"));
const names = ["routes", "locked", "stress", "water", "effects"];
const reports = {};
for (const name of names) {
  const raw = await read(name);
  reports[name] = raw.filter((r) => r.event === name);
  assert.equal(
    reports[name].length,
    { routes: 9, locked: 3, stress: 3, effects: 4, water: 1 }[name],
  );
  assert.ok(reports[name].every((r) => r.width === 1920 && r.height === 1080));
}
const all = reports.routes;
const worst = (key, rows = all) => Math.max(...rows.map((r) => r[key]));
const total = (key, rows = all) => rows.reduce((s, r) => s + r[key], 0);
const initial = (await read("routes-initial")).filter(
  (r) => r.event === "routes",
);
const tour = (await read("tour")).find((r) => r.event === "tour");
assert.equal(new Set(tour.samples.map((r) => r.mode)).size, 5);
assert.equal(new Set(tour.samples.map((r) => r.weather)).size, 5);
assert.equal(new Set(tour.samples.map((r) => r.season)).size, 4);
const scenes = [
  "material.json",
  "map.json",
  "terrain.bin",
  "launch.glb",
  "east.glb",
];
const files = {};
for (const name of [
  "out/SEU-Lake.exe",
  ...scenes.map((n) => "scenes/seu-lake/" + n),
  "assets/source/osm.json",
  "pnpm-lock.yaml",
  "apps/desktop/src-tauri/Cargo.lock",
]) {
  const data = await readFile(name);
  files[name] = { bytes: data.length, sha256: hash(data) };
}
const meta = (await read("routes"))[0];
const version = JSON.parse(
  await readFile("apps/desktop/src-tauri/tauri.conf.json", "utf8"),
).version;
const receipt = {
  version,
  scene: meta.version,
  package: meta.pack,
  files,
  display: [meta.width, meta.height],
  gpu: meta.gpu,
  frames: total("frames"),
  slow: total("over50"),
  maxP95: worst("p95"),
  maxP99: worst("p99"),
  longest: worst("worst"),
  lockedSlow: total("over50", reports.locked),
};
await writeFile(
  evidence + "release.json",
  JSON.stringify(receipt, null, 2) + "\n",
);
const image = async (name) =>
  "data:image/png;base64," +
  (await readFile("out/" + name + ".png")).toString("base64");
const images = [
  ["west", "西岸候选区"],
  ["above", "全湖俯视"],
  ["walk", "步行水线"],
  ["boat", "艇外跟随"],
  ["aboard", "艇载视角"],
  ["orbit", "高空绕湖"],
  ["spring", "春季 · 晴"],
  ["autumn", "秋季 · 多云"],
  ["winter", "冬季 · 阴"],
  ["rain", "夏季 · 夜雨"],
  ["fog", "雾中湖区"],
];
const figures = await Promise.all(
  images.map(
    async ([name, title], i) =>
      "<figure " +
      (i ? "hidden" : "") +
      '><img alt="' +
      title +
      '" src="' +
      (await image(name)) +
      '"></figure>',
  ),
);
const tabs = images
  .map(
    ([, title], i) =>
      '<button aria-pressed="' + !i + '">' + title + "</button>",
  )
  .join("");
const labels = ["西岸漫步", "贴水航行", "高空绕湖"];
function table(data, variants = false) {
  return (
    '<div class="scroll"><table><thead><tr><th>镜位</th><th>平均 FPS</th><th>P95</th><th>P99</th><th>最长帧</th><th>超 50 ms</th></tr></thead><tbody>' +
    data
      .map(
        (r) =>
          "<tr><td>" +
          (variants
            ? ["全部效果", "停反射更新", "隐藏植被", "关闭阴影"][r.phase]
            : labels[r.index] +
              (data.length === 9
                ? " · " + (1 + Math.floor(r.phase / 3))
                : "")) +
          "</td><td>" +
          r.fps.toFixed(2) +
          '</td><td class="' +
          (r.p95 > 33.34 && r.event !== "locked" ? "warn" : "") +
          '">' +
          r.p95.toFixed(1) +
          "</td><td>" +
          r.p99.toFixed(1) +
          "</td><td>" +
          r.worst.toFixed(1) +
          "</td><td>" +
          r.over50 +
          "</td></tr>",
      )
      .join("") +
    "</tbody></table></div>"
  );
}
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SEU Lake · 内部验收</title>
<style>
*{box-sizing:border-box}body{background:#f4f6f2;color:#143937;font:16px/1.72 system-ui,"Microsoft YaHei UI",sans-serif;margin:0}
main{max-width:1060px;margin:auto;padding:52px 30px}header{display:flex;justify-content:space-between;align-items:center;letter-spacing:.15em;font-size:13px;font-weight:700;color:#146854}
h1{font-size:clamp(34px,5vw,60px);letter-spacing:-.035em;font-weight:640;margin:29px 0 4px}
h2{font-size:24px;margin:45px 0 12px}p{color:#45605e;max-width:850px}figure{margin:0}img{width:100%;border-radius:14px;display:block}nav{display:flex;gap:6px;flex-wrap:wrap;margin:14px 0 24px}
button{cursor:pointer;font:inherit;font-size:14px;padding:5px 12px;border-radius:10px;background:white;color:#235047;border:1px solid #cfded7}
button[aria-pressed=true],button:hover{background:#185548;color:#fff}
.stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:18px 0}
.stats div{background:#e2eee9;padding:18px;border-radius:12px}
b{display:block;font-size:clamp(20px,3.4vw,36px);font-weight:550;font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse;background:white;font-variant-numeric:tabular-nums;font-size:15px}th,td{text-align:right;padding:9px 14px;border-bottom:1px solid #dae5e1;white-space:nowrap}
th:first-child,td:first-child{text-align:left}th{color:#58716e;font-size:13px}.scroll{overflow:auto;border-radius:10px}details{margin:18px 0}summary{cursor:pointer;font-weight:600;padding:6px 0}.warn{color:#a64325;font-weight:700}
footer{border-top:1px solid #bdcfc5;margin:36px 0 0;padding-top:16px;font-size:13px;overflow-wrap:anywhere}
@media(max-width:600px){main{padding:25px 12px}.stats div{padding:11px;font-size:12px}header{font-size:11px}}
</style><main>
<header>SEU LAKE <span>V${version}　/　内部验收</span></header>
<h1>九龙湖实验水域</h1>
<p>场景 ${meta.version}　·　2026 年 12 月 13 日　·　东南大学九龙湖校区</p>
${figures.join("")}<nav>${tabs}</nav>
<p>选择镜位切换程序截图。西岸草坡和临湖建筑仍为推测复原。浏览器截图用于画面对照，下面的性能数据来自全屏桌面程序。</p>
<h2>实机表现</h2>
<p>Intel Arc 140V　·　1920 × 1080　·　精细画质　·　WebView2 / D3D11</p>
<div class="stats"><div>最低分段平均帧率<b>${Math.min(...all.map((r) => r.fps)).toFixed(2)} FPS</b></div><div>最高分段 P95<b>${worst("p95").toFixed(1)} ms</b></div><div>超过 50 ms<b>${total("over50")} 帧</b></div></div>
<p>每段预热 2 秒后采样 60 秒，连续三轮。P95、P99 和最长帧以毫秒计，分别反映较慢帧和最严重停顿。以各段 P95 不超过 33.3 ms 初筛。${worst("p95") <= 33.3 ? "本轮九段均通过初筛。" : "部分路段未通过初筛。"}</p>
${table(all)}
<details><summary>锁定 30 FPS · 各 10 秒</summary>${table(reports.locked)}</details>
<details><summary>夏季、雨夜和雾天 · 各 10 秒</summary>${table(reports.stress)}</details>
<details><summary>单独复测贴水航行 · 60 秒</summary>${table(reports.water)}</details>
<details><summary>西岸效果开关 · 各 5 秒</summary>${table(reports.effects, true)}</details>
<details><summary>优化前的九段记录</summary><p>第三轮出现明显停顿，后续观察到整机负载饱和。新版本精简了植被几何。两次负载不同，无法单独量化优化收益。</p>${table(initial)}</details>
<h2>验收边界</h2>
<p>正式程序走通五种漫游、五种天气、四季、放艇驾驶、返回原艇和本地编辑。服务中断、恢复续传、校验失败和更新切换另有测试记录。</p>
<p>湖岸和道路有地图依据，高程、植被、临湖建筑立面及候选实验点仍需校准。尚无独立检查点，无法确认米级误差。画面尚未达到 3A 写实，不可用于现场导航或实艇控制。</p>
<footer>© OpenStreetMap contributors · ODbL 1.0 · openstreetmap.org/copyright<br>EXE SHA-256　${files["out/SEU-Lake.exe"].sha256}</footer>
</main><script>const all=document.querySelectorAll("button");all.forEach((b,i)=>b.onclick=()=>{all.forEach((v,j)=>v.setAttribute("aria-pressed",i===j));document.querySelectorAll("figure").forEach((f,j)=>f.hidden=i!==j)})</script></html>`;
await writeFile("out/SEU-Lake-report.html", html);
console.log(
  receipt.scene,
  receipt.frames,
  receipt.slow,
  receipt.maxP95,
  (await stat("out/SEU-Lake-report.html")).size,
);
