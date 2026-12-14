import { writeFile, readFile } from "node:fs/promises";
import { hash } from "../m9/bundle.mjs";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const load = async (name) =>
  JSON.parse(await readFile("docs/evidence/m12-" + name + ".json"));
const trace = await load("trace"),
  motion = await load("motion"),
  assembly = await load("fitting");
assert.equal(motion.sha256, trace.sha);
assert.equal(assembly.errors.length, 0);
const groups = [
  [
    "岸上与湖心",
    [
      ["west", "西岸草坡", "从候选步道回望玻璃楼。坡面和树位为推测。"],
      ["bank", "岸边止步", "沿坡面走近水线，可以沿岸选择位置。"],
      ["launch", "选点放艇", "默认两盖关闭，圆盘、相机和支架固定在甲板上。"],
      ["middle", "驶向湖心", "W 加速，A 和 D 转向。尾迹和风浪只改变显示。"],
      ["bow", "艇首视角", "按 V 切换到艇首相机附近。视高与吃水均为模型估计。"],
      ["flight", "离开驾驶", "切换飞行后，艇继续滑行并自行减速。"],
      ["map", "局部俯视", "向上为北，切换时围绕原有观察点抬升。"],
      ["movie", "电影漫游", "从当前观察点进入西岸路线。"],
      ["return", "重新接管", "切回驾驶时复用原艇，保留设备与编号。"],
    ],
  ],
  [
    "装配与开盖",
    [
      [
        "workshop",
        "装配工作台",
        "点选设备，拖动三维坐标轴，或逐项输入位置与旋转角。",
      ],
      [
        "blocked",
        "检查后舱盖",
        "逐度预检开盖路径。超过提示角仍可继续，实艇限位待核实。",
      ],
      [
        "bound",
        "随盖转动",
        "将前圆盘临时贴合前盖，改为 17 号，前盖打开至 55°。",
      ],
      [
        "detached",
        "解除绑定",
        "合盖后圆盘仍留在解绑位置。底座间隙与穿入为估计值。",
      ],
      [
        "compact",
        "离线重开",
        "隔离存档重开后，装配方案、编号、绑定和开盖角度都恢复。",
      ],
      [
        "onwater",
        "自定义装配下水",
        "沿用本机保存方案。测试装配没有改动默认艇模。",
      ],
      ["wake", "行驶检查", "查看尾号、随动设备和尾迹。"],
      ["aboard", "艇载回看", "艇首视点避开了相机外壳。"],
      [
        "default",
        "恢复初始配置",
        "工作台中点初始装配，恢复两块白盖上均无设备的布局。",
      ],
    ],
  ],
  [
    "过桥与回望",
    [
      ["bridge", "岸上远望", "参照冬季视频的估计机位，桥孔数量待核实。"],
      ["approach", "桥前", "单独从第二个候选桥孔的轴线开始测试。"],
      ["portal", "接近拱圈", "观察桥下暗部、倒影与桥墩交界。"],
      ["under", "桥下通行", "使用简化的船体碰撞和桥下净空。"],
      ["exit", "驶离桥孔", "水面反射随镜头和艇身移动。"],
      ["lookback", "出桥回望", "转动跟随镜头回望桥和候选楼体。"],
    ],
  ],
];
for (const [, frames] of groups)
  for (const item of frames) {
    const shot = trace.shots.find((s) => s.label === item[0]);
    const image = await readFile(
      "out/m12/" + (shot ? "trace-" : "") + item[0] + ".png",
    );
    assert.equal(hash(image), shot?.sha ?? assembly.images[item[0]]);
    item.push("data:image/png;base64," + image.toString("base64"));
  }
const output = "out/SEU-Lake-M12.html";
const html = (await readFile("tools/m12/report.html", "utf8")).replace(
  "<!--SHOTS-->",
  () => JSON.stringify(groups),
);
await writeFile(output, html);
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 820 },
  });
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(output).href);
  const titles = [];
  for (let i = 0; i < groups.length; i++) {
    await page.locator("nav button").nth(i).click();
    for (let j = 0; j < groups[i][1].length; j++) {
      await page.locator("#strip button").nth(j).click();
      await page.locator("img").evaluate((e) => e.decode());
      titles.push(await page.locator("h1").innerText());
    }
  }
  assert.deepEqual(
    titles,
    groups.flatMap((g) => g[1].map((x) => x[1])),
  );
  await page.screenshot({ path: "out/m12/report.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.locator("h1").innerText(), "驶离桥孔");
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log(titles.length, "offline review frames verified");
} finally {
  await browser.close();
}
