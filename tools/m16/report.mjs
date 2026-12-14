import { readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
const root = "out/m16/";
const read = async (p) => JSON.parse(await readFile(p));
const review = await read("docs/evidence/m16-final.json");
assert.equal(
  hash(await readFile("packages/geo/terrace-fit.json")),
  review.model,
);
assert.equal(
  hash(await readFile("packages/geo/deck-fit.json")),
  review.deckSHA256,
);
const frames = await read(root + "lake-frames.json");
const history = "out/m15/m15-frames.json";
const old = existsSync(history) ? await read(history) : [];
const image = async (path, digest) => {
  const b = await readFile(path);
  if (digest) assert.equal(hash(b), digest, path);
  return "data:image/jpeg;base64," + b.toString("base64");
};
const current = (key) => frames.find((f) => f.key === key);
const render = (key) => image(root + "lake-" + key + ".jpg", current(key).sha);
const clock = (t) =>
  String(Math.floor(t / 60)).padStart(2, "0") +
  ":" +
  String(Math.floor(t % 60)).padStart(2, "0") +
  (Number.isInteger(t) ? "" : (t % 1).toFixed(2).slice(1));
const views = [
  [
    "1066",
    "树间望麦当劳",
    "",
    "透过白干行道树看楼前两层店面。上层金拱门位于玻璃内侧。留意树干、蓝牌与白色平台彼此遮挡的位置。",
  ],
  [
    "1037",
    "放艇草坡",
    "8",
    "沿白色树干看向桥孔。核对坡顶到水线的高度变化、零散岸石和两段花带之间留出的裸土。下水点按一段岸线处理。",
  ],
  [
    "1018",
    "西岸望平台",
    "7",
    "查看楼梯、玻璃栏板、挑檐和内收的店面。近处扶手和枯苇与实拍还有明显错位。",
  ],
  [
    "1019",
    "退台与连廊",
    "",
    "上层楼体的后退、深色架空层和侧翼竖向构件仍是外观估计。树丛后的小木构只按轮廓补全。",
  ],
  [
    "1065",
    "坡顶林下",
    "",
    "两棵浅色树干之间可见麦当劳。对照叶层和树冠的覆盖范围。树种、树距和涂白高度均为推测。",
  ],
  [
    "1070",
    "行道树近景",
    "",
    "以树根为基准观察地面起伏和冬季落叶。此时刻已用于本轮建模，不能再当作新样本。",
  ],
  [
    "961",
    "入湖石阶",
    "9",
    "俯视栈道入口。镜头保留手机画面的倾斜，扶手与岸坡纵深仍待校正。",
  ],
  [
    "1021",
    "三拱桥",
    "6",
    "用栏杆、桥拱和桥墩核对场景关系。桥上路灯、岸线及桥台细部仍有差异。",
  ],
];
const shots = [];
async function add(key, name, type, hotkey, description, time, other, view) {
  const f = current(key);
  assert.equal(f.gl, 0);
  if (view) {
    for (const k of ["eye", "angles", "vfov"]) assert.deepEqual(f[k], view[k]);
  }
  const variants = [
    {
      n: other ? (key === "night" ? "夜间" : "傍晚") : "本轮",
      uri: await render(key),
    },
  ];
  const previous = old.find((m) => m.key === key);
  if (
    previous &&
    ["1037", "1021", "launch"].includes(key) &&
    existsSync("out/m15/m15-" + key + ".jpg")
  ) {
    for (const k of ["matrix", "projection"])
      assert.deepEqual(f[k], previous[k]);
    variants.push({
      n: "上轮",
      uri: await image("out/m15/m15-" + key + ".jpg", previous.sha),
    });
  }
  if (other)
    for (const k of ["matrix", "projection"])
      assert.deepEqual(f[k], current(other)[k]);
  const ref = other
    ? await render(other)
    : await image(root + "source-" + time + ".jpg");
  shots.push({
    key,
    name,
    type,
    hotkey,
    description,
    stamp: other ? "昼夜" : clock(time),
    ref,
    variants,
    check: view?.n ? view : undefined,
    sim: !!other,
  });
}
for (const [key, title, hotkey, text] of views)
  await add(key, title, "建模", hotkey, text, +key);
await add(
  "night",
  "金拱门",
  "漫游",
  "4",
  "同一机位白天和夜间的渲染。金拱门是立体构件，玻璃、窗框与灯带分层显示。夜景采用模拟照明。",
  null,
  "close",
);
await add(
  "dusk",
  "走上平台",
  "漫游",
  "",
  "模型内的步行高度。白天与傍晚使用相同相机，观察玻璃、栏杆、铺装和店面纵深。门店内部陈设为示意。",
  null,
  "landing",
);
await add(
  "launch",
  "岸边花带",
  "漫游",
  "",
  "从水边斜看草坡，两边机位不同，仅对照裸土、花床、岸石与草叶的材质。",
  1026,
);
const labels = {
  945.5: "花径起点",
  955.5: "坡顶回折",
  1018.5: "挑檐转角",
  1065.5: "树间平台",
  1072.5: "桥头草坡",
  953.25: "远望北阶",
  1017.75: "近岸枯苇",
  1064.75: "桥头北阶",
  1068.35: "商铺正面",
};
for (const fresh of [true, false])
  for (const view of review.views.filter((v) => v.fresh === fresh)) {
    const t = view.key.slice(6);
    await add(
      view.key,
      labels[t],
      fresh ? "预留" : "复测",
      "",
      view.note,
      +t,
      null,
      view,
    );
  }
const payload = JSON.stringify({ shots, review }).replaceAll("<", "\\u003c");
const html = (await readFile("tools/m16/report.html", "utf8")).replace(
  "/*PAYLOAD*/null",
  () => payload,
);
assert.ok(html.includes(payload));
await writeFile("out/SEU-Lake-Compare.html", html);
console.log(shots.length, "shots", html.length, "characters", hash(html));
