import { readFile, writeFile } from "node:fs/promises";
import { hash } from "../m9/bundle.mjs";
import { sha256 } from "./verified.mjs";
import assert from "node:assert/strict";
const base = "out/m15/",
  frozen = base + "verified/" + base,
  db = "docs/evidence/";
const read = async (p) => JSON.parse(await readFile(p));
const review = await read(db + "m15-review.json");
const alignment = await read(db + "m15-alignment.json");
const image = async (p) =>
  "data:image/jpeg;base64," + (await readFile(p)).toString("base64");
const frames = await read(base + "m15-frames.json");
const initial = await read(frozen + "m15-frames.json");
const old = await read(base + "m13-frames.json");
const shots = [];
const sheet = [
  [
    "1037",
    1037,
    "西岸草坡",
    "建模",
    "8",
    "从白干行道树向桥上看。注意树根高度、花带的走向、露出水面的石块，以及三道拱缘。",
  ],
  [
    "1018",
    1018,
    "临湖幕墙",
    "建模",
    "7",
    "上层的玻璃厅、架空翼楼、下层平台分开建模。立面网格和层次来自实拍，楼内和背面仍是近似体量。",
  ],
  [
    "1021",
    1021,
    "三拱石桥",
    "建模",
    "6",
    "沿三个拱顶、两座中墩和两侧桥台检查轮廓。临水扶手已按前后两个镜头调整，弯头和近岸坡脚仍有偏差。",
  ],
  [
    "961",
    961,
    "下行石阶",
    "建模",
    "9",
    "拍摄时手机向右倾斜，画面保留拟合的滚转角。近景扶手、石阶级数和湿润度仍待复测。",
  ],
  [
    "1066",
    1066,
    "桥头望楼",
    "建模",
    "",
    "树干遮住的部分采用邻近镜头补充。玻璃厅正面和后方阶梯式屋顶在不同距离上产生视差。",
  ],
  [
    "883",
    883,
    "南侧回望",
    "建模",
    "",
    "远景用于检查桥、楼之间的尺度关系。前景植物和精确拍摄点未定位。",
  ],
  [
    "held-950",
    950,
    "花径入口",
    "复核",
    "",
    "模型锁定后才查看这一帧。修正版增加上行石阶、入口平台及两侧花带。入口纵深和横向位置仍有偏差。",
  ],
  [
    "held-1030",
    1030,
    "桥孔复核",
    "复核",
    "",
    "三座拱孔与两座中墩的远景位置可比。近处横贯画面的不锈钢扶手没有对齐，岸边不能据此定位。",
  ],
  [
    "held-1070",
    1070,
    "平台端部",
    "复核",
    "",
    "最大的独立检查误差出现在楼前平台南端。近处行道树和蓝牌也没有对准，拟合指标不包含这些物件。",
  ],
  [
    "tiles",
    121,
    "楼前铺装",
    "样式",
    "",
    "深浅方砖、宽白条和透明护栏来自此段影像。两幅图只比较材料和设施，没有共用摄影机。",
  ],
  [
    "bench",
    201,
    "东岸砖径",
    "样式",
    "0",
    "沿现有岸线推定砖径范围，复现错缝砖、横向分隔条和木座椅。树种、座椅位置及数量未核实。",
  ],
  [
    "planters",
    441,
    "南弯花池",
    "样式",
    "",
    "视频中可见粉红铺装、玻璃栏板和木制花池。场景位置按拍摄顺序推定，不能据此确认是哪段岸线。",
  ],
  [
    "wire",
    1090,
    "桥端网栏",
    "样式",
    "",
    "18:06 至 18:17 先看到网栏，随后出现石桥栏板。复核后修正版恢复独立的深色网栏，位置和长度仍属估计。",
  ],
];
for (const [key, time, name, type, hotkey, description] of sheet) {
  const f = frames.find((v) => v.key === key),
    a = initial.find((v) => v.key === key),
    b = old.find((v) => v.key === key);
  assert.ok(f && b);
  const reference = key.startsWith("held-") ? key : "source-" + time;
  const variants = [];
  for (const [n, frame, prefix] of [
    ["M15.2", f, base + "m15-"],
    ["复核前", a, frozen + "m15-"],
    ["M13", b, base + "m13-"],
  ]) {
    if (!frame) continue;
    assert.equal(frame.gl, 0);
    assert.deepEqual(frame.matrix, f.matrix);
    assert.deepEqual(frame.projection, f.projection);
    const file = prefix + key + ".jpg";
    assert.equal(hash(await readFile(file)), frame.sha);
    variants.push({ n, uri: await image(file) });
  }
  const check = review.views.find((v) => v.key === key);
  shots.push({
    key,
    name,
    type,
    hotkey,
    description,
    stamp:
      String(Math.floor(time / 60)).padStart(2, "0") +
      ":" +
      String(time % 60).padStart(2, "0"),
    ref: await image(base + reference + ".jpg"),
    variants,
    check,
  });
}
const payload = JSON.stringify({
  shots,
  review,
  alignment: { count: alignment.count, median: alignment.median },
  seal: sha256,
});
assert.equal(
  shots.reduce((n, s) => n + s.variants.length, 0),
  38,
);
const html = (await readFile("tools/m15/report.html", "utf8")).replace(
  "/*PAYLOAD*/null",
  () => payload,
);
assert.ok(html.includes(payload));
await writeFile("out/SEU-Lake-M15.html", html);
console.log(shots.length, "shots", html.length, "characters", hash(html));
