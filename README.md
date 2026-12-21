<div align="center">

# SEU Lake · 东南大学九龙湖水面数字孪生系统

**基于实拍视频、地理拓扑与三自由度水动力仿真的三维湖面数字孪生与无人艇五艇上位机平台**

[![Release](https://img.shields.io/github/v/release/ZHT1235456/SEU-Lake?display_name=tag&style=flat-square&color=2e7d32)](https://github.com/ZHT1235456/SEU-Lake/releases)
[![Platform](https://img.shields.io/badge/Platform-Windows%20x64-0078D6?style=flat-square)](https://github.com/ZHT1235456/SEU-Lake/releases)
[![Tech](https://img.shields.io/badge/Stack-Three.js%20%7C%20TypeScript%20%7C%20Tauri%202%20%7C%20Blender%205.1-1565c0?style=flat-square)](#技术架构与核心原理)
[![Paper](https://img.shields.io/badge/技术报告-PDF%20(LaTeX)-b71c1c?style=flat-square)](docs/%E5%9F%BA%E4%BA%8E%E5%AE%9E%E6%8B%8D%E8%A7%86%E9%A2%91%E7%9A%84%E4%B8%9C%E5%8D%97%E5%A4%A7%E5%AD%A6%E6%B9%96%E9%9D%A2%E6%95%B0%E5%AD%97%E5%AD%AA%E7%94%9F%E7%B3%BB%E7%BB%9F%28%E7%AC%AC%E4%BA%8C%E6%9C%9F%29.pdf)

[下载免安装版 EXE (Release)](https://github.com/ZHT1235456/SEU-Lake/releases/latest) · [第二期技术报告 (PDF)](docs/%E5%9F%BA%E4%BA%8E%E5%AE%9E%E6%8B%8D%E8%A7%86%E9%A2%91%E7%9A%84%E4%B8%9C%E5%8D%97%E5%A4%A7%E5%AD%A6%E6%B9%96%E9%9D%A2%E6%95%B0%E5%AD%97%E5%AD%AA%E7%94%9F%E7%B3%BB%E7%BB%9F%28%E7%AC%AC%E4%BA%8C%E6%9C%9F%29.pdf) · [开发进度与验收记录](docs/STATUS.md) · [素材与数据台账](docs/ASSETS.md)

</div>

---

## 1. 项目简介

**SEU Lake** 是面向东南大学九龙湖校区西北实验水域、李文正图书馆及周边水系研发的轻量级桌面端水面数字孪生与无人艇（USV）仿真系统（本地开发版 `V0.1 / M20`）。系统融合 OpenStreetMap 地理轮廓、现场环湖实拍视频的相机重投影约束、Blender 分级艇体建模以及基于 Fossen 简化模型的水面三自由度动力学积分，在 Windows 桌面端（Tauri 2 + WebView2 + WebGL 2 / Three.js）实现可离线运行的单文件三维湖区漫游、单艇差速驾驶、四旋翼模拟飞行、多工况环境模拟与五艇编队上位机仿真。

![默认首屏：从西岸草坡向东眺望九龙湖水面、三拱桥、临湖玻璃楼与餐厅](docs/screenshots/lake.jpg)

> **工程边界声明**：本系统当前为科研与工程仿真原型。湖区岸线与建筑基于开源地图轮廓与现场实拍视频约束重建，未实测的屋面、背面立面与植被分布包含推测成分；三自由度水动力参数与五艇编队航线均为待标定仿真假设，上位机仅展示本地 10 Hz 仿真数据，**尚未接入实艇通信，请勿用于真实导航、测绘或实艇控制**。

---

## 2. 系统实景与界面展示

### 图书馆、月牙湾与九曲桥

在左上角选择「图书馆 · 月牙湾」或按 `L`。在这个机位切到「步行」，点击「此处虚拟放艇」，就能从南岸朝图书馆试航。切换到「桥上 · 望图书馆」可沿桥面步行。下图均为程序渲染，地图数据来自 © OpenStreetMap contributors，遵循 [ODbL 1.0](https://www.openstreetmap.org/copyright)。

选择「大草坪 · 望图书馆」可从低机位观察随风摆动的草叶，切到步行后向下看可近看草丛。草叶、修剪带与路缘颜色为模拟效果。

| 阴天 · 大草坪望图书馆 | 降雪 · 同一机位 |
| :---: | :---: |
| ![近景草叶和图书馆南立面](docs/screenshots/lawn-view.jpg) | ![降雪后草坪和林带的积雪](docs/screenshots/snow-lawn.jpg) |
| **步行低头观察草叶** | **航拍图书馆两侧水系** |
| ![步行时低头观察草叶](docs/screenshots/lawn-blades.jpg) | ![从空中俯瞰图书馆和大草坪](docs/screenshots/lawn-aerial.jpg) |

![图书馆正立面、前广场、弧形石阶和月牙湾倒影](docs/screenshots/hall-new.jpg)

| 南岸弯道与铺装 | 弧形台阶与入水处 |
| :---: | :---: |
| ![有孔排水带、灰色步道和石质压顶](docs/screenshots/crescent-paving.jpg) | ![七级石阶与接近水面的深色石材](docs/screenshots/crescent-steps.jpg) |

南岸铺装在 02:52 和 02:57 从左下角入画，转向题字后退出。用[六帧拟合](tools/m20/fit_crescent.py)检查机位、弧岸和题字比例，再用[实际渲染矩阵](docs/evidence/m20-crescent.json)核对前景。图中尺寸为影像和地图约束下的估计，详见[校准说明](docs/M20.md#月牙湾岸线与南岸铺装)。

在左上角选择「图书馆 · 停车区」，可以看到按校内实拍重建的[哈啰校园单车](docs/screenshots/pedal-side.jpg)和[哈啰蓝鲸号助力车](docs/screenshots/assist-side.jpg)。切换到[步行视角](docs/screenshots/parking-walk.jpg)可以近看车架、车篮与仪表，在「环境 → 天气 → 雪」下可以查看[车辆积雪](docs/screenshots/parking-snow.jpg)。两种车都是静态陈设，尺寸和排列为估计。

| 图书馆停车区 | 同一停车区的积雪效果 |
| :---: | :---: |
| ![校园单车与蓝鲸号助力车](docs/screenshots/parking.jpg) | ![挡泥板、脚踏区与轮组积雪差异](docs/screenshots/parking-snow.jpg) |

月牙湾的「以科学名世　以人才报国」按步行视频手绘成[矢量轮廓](apps/desktop/src/motto.svg)。Three.js 把十个字一起挤出成有厚度的实体，保留每个字的起落、镂空和细支脚。可查看[题字近景](docs/screenshots/inscription.jpg)、[哈啰单车与共享助力车](docs/screenshots/parking.jpg)和[湖滨餐厅一楼入口](docs/screenshots/entrance.jpg)。[画面对照记录](docs/M20.md#题字单车与餐厅入口)说明了校正方法和精度范围。

选「北溪 · 石桥」可从水面看[两座并排的低桥](docs/M20.md#北溪石桥与林带)。把日期调到 12 月 21 日、时间调到 14:42，选晴天，可以看到桥头的金褐色垂柳和对岸的常绿行道树。树形参考五张冬季照片，树位和尺寸仍为估计。详见[实拍依据与树木生成方法](docs/M20.md#北溪树木的冬季参考)。

| 北溪双桥与林带 | 桥间叠石与分块侧板 |
| :---: | :---: |
| ![向西看北溪双桥、绿篱与涂白树干](docs/screenshots/north.jpg) | ![双桥之间的石岸与低路缘](docs/screenshots/north-pair.jpg) |
| **桥头垂柳与红色步道** | **向东看两岸树带** |
| ![桥边的细柳条、涂白树干和树后绿篱](docs/screenshots/tree-willow.jpg) | ![临溪常绿树、柳树与冬季草坡](docs/screenshots/tree-stream.jpg) |
| **九曲桥及西立面** | **月牙湾长池与石阶** |
| ![九曲桥折角、曲线铺装和玻璃栏板](docs/screenshots/jiuqu.jpg) | ![南岸石质步道、跨池石板和绿篱](docs/screenshots/causeway.jpg) |
| **东侧水道与浮床** | **图书馆周边全景** |
| ![东侧水道、垂柳和种植浮床](docs/screenshots/creek.jpg) | ![月牙湾与主湖之间的图书馆及两侧河岸](docs/screenshots/library-aerial.jpg) |
| **南岸放艇 · 跟随视角** | **按 V 切换艇载视角** |
| ![月牙湾驾驶跟随视角](docs/screenshots/hall-boat.jpg) | ![从艇上望向图书馆入口与弧形台阶](docs/screenshots/hall-eye.jpg) |

[同机位白沫对比](docs/evidence/m20-wash.json)中，直航亮迹由约 0.75 个艇长降至 0.46 个艇长。两组数据都取自模拟画面。[画面时间索引、建模依据和已知偏差](docs/M20.md)记录了两段步行视频与四段航行片各自能支持的判断。北侧和东侧水道宽度、岸高、桥下净空及部分建筑体量仍待实测。

### 2.1 月牙湾四旋翼起降与机艇同场操控

在左上角选「月牙湾 · 无人机」可近看四旋翼。停放时，先点「查看」，再点「看机顶」检查卡扣和线束，点「看机腹」翻转模型查看支架和散热槽。拖动环看，滚轮缩放。点「看全机」或按 `R` 复位。翻转只影响展示，起飞时自动恢复正常姿态。移动无人机后，左上角的机位会改为「无人机 · 当前位置」。

| 机顶近景 | 机腹近景 | 跟随飞行 |
| --- | --- | --- |
| ![机顶导轨、定位球与接插件](docs/screenshots/drone-deck.jpg) | ![机腹散热槽、支架和双孔模块](docs/screenshots/drone-under.jpg) | ![月牙湾广场悬停](docs/screenshots/drone-hover.jpg) |

在步行、飞行或俯视中点「放置无人机」再单击平坦空地，或从「常用地点」选月牙湾停机垫、大草坪、西岸草地。点「起飞」会升至起飞面上方 1.8 米并自动进入跟随视角。降落后可直接重新放置。「收回」移除场景中的无人机。可飞越水面，水面无法降落。选点无效时保留原位置。

[广场上的四旋翼](docs/screenshots/drone.jpg) · [俯视桨叶布局](docs/screenshots/drone-top.jpg) · [侧面起落架和机腹模块](docs/screenshots/drone-side.jpg) · [雪景](docs/screenshots/drone-snow.jpg) · [机艇同场](docs/screenshots/drone-boat.jpg) · [Blender 建模脚本](tools/drone/build.py) · [软件用 GLB](apps/desktop/src/models/seu-410.glb)

SEU-410 是项目内的模型编号，实机型号尚未确认。模型依据现场视频、近照和尺寸记录制作。对角轴距 410 毫米，机高 280 毫米。桨径和局部细节为影像估计。停机垫与飞行参数用于场景演示，未接入实机。详见[素材与精度说明](docs/ASSETS.md#2026-12-16-四旋翼无人机)。

### 2.2 五艇编队上位机监控与全程回看

点击主界面右上角 **上位机**，系统进入左右等宽布局的五艇编队监控界面：五艘无人艇从南湾 A 点出发，沿 194 m 参考航段向桥南 B 点航行，支持途中在 **楔形 / 横队 / 纵队** 之间平滑变队（13 s 三次多项式插值过渡），抵达终点后自动停船并开放全程时间轴回看与全航程 10 Hz CSV 导出。

![五艇变队中的上位机界面：左栏为航线与局部队位放大图，中栏为三维编队与短弧尾流，右栏为分艇遥测与近 30 秒动态曲线](docs/screenshots/station.jpg)

| 隐藏界面跟艇观察（按 `H` 键） | 仿真暂停与历史回看（点击「暂停」） |
| :---: | :---: |
| ![近距离跟随 03 号与 01 号艇，展示短弧扩散尾流与水面倒影](docs/screenshots/chase.jpg) | ![回看起航阶段的楔形队形、航迹与分艇遥测同步曲线](docs/screenshots/review.jpg) |

### 2.3 实景复原细节、全湖俯视与单艇操纵

系统基于同一套米制地理基准生成三维地形、步行路径、岸边障碍、船体碰撞包络与正交俯视图，确保视觉几何与物理碰撞严格一致。

| 西岸草坡与三拱桥（按 `8` 键） | 临湖平台与玻璃幕墙（按 `4` / `7` 键） |
| :---: | :---: |
| ![西岸坡面、白涂树干、落叶、岸石花带与三拱桥](docs/screenshots/grass.jpg) | ![临湖玻璃楼、金拱门餐厅、架空层与玻璃栏杆细节](docs/screenshots/hall.jpg) |

| 全湖正交俯视地图（按 `3` 键） | 单艇三自由度驾驶与推进尾流 |
| :---: | :---: |
| ![俯视模式下的北侧水域、主湖和月牙湾放艇点](docs/screenshots/basins.jpg) | ![月牙湾直航时的双桨白沫](docs/screenshots/m20-pool-192.jpg) |

按 `3` 进入俯视，选择北侧水域、主湖或图书馆月牙湾，也可双击开阔水面放艇。用方向键加速、转向，松开油门后可观察白沫消退，先前航迹上的波纹仍会向外扩散。

| 差速转向 · 10.38 秒 | 松油滑行 · 11.54 秒 |
| :---: | :---: |
| ![转弯时的单侧推流](docs/screenshots/m20-pool-249.jpg) | ![松油后的残余弧纹](docs/screenshots/m20-pool-277.jpg) |

### 2.4 独立环境时钟、四季外观与天气系统

系统内置基于南京经纬度与 UTC+8 时区的太阳高度角计算模块，环境时间倍率独立于船舶动力学积分时钟，支持春/夏/秋/冬植被外观与晴、多云、阴、雨、雾、雪六种天气实时切换。

打开 **环境 → 天气 → 雪** 可查看校园积雪和飘雪。积雪随天气即时切换，湖面保持可航行。

| 西岸与月牙湾雪景 | 月牙湾日间与夜间试航 |
| :---: | :---: |
| ![西岸积雪与湖面倒影](docs/screenshots/snow-west.jpg) | ![雪中跟随视角](docs/screenshots/snow-boat.jpg) |
| ![李文正图书馆雪景](docs/screenshots/snow-library.jpg) | ![雪夜灯光倒影](docs/screenshots/snow-night.jpg) |

| 春日晴空与水面镜面反射 | 夜间降雨与建筑灯光倒影 |
| :---: | :---: |
| ![春日晴朗光照下的湖面反射与葱绿岸带草木](docs/screenshots/spring.png) | ![夜间降雨粒子、低照度天空与水面微光反射](docs/screenshots/rain.png) |

---

## 3. 快速开始与交互指南

### 3.1 直接运行免安装版（推荐）

> 图书馆水系和双桨尾流已在本地 M20 构建中启用。已发布的 `v0.1.0` 与配套论文对应 M19。

1. 前往 [GitHub Releases](https://github.com/ZHT1235456/SEU-Lake/releases/latest) 下载 `SEU-Lake.exe`（Windows x64 单文件离线包，约 13.9 MiB）。
2. 系统需具备 **Windows 10/11 x64**、**Microsoft Edge WebView2** 及支持 **WebGL 2** 的显卡驱动。
3. 双击 `SEU-Lake.exe` 即可离线启动（默认全屏）；点击右上角 **退出** 或按 `Alt+F4` 关闭程序。

### 3.2 常用交互与快捷键

| 功能模块 | 操作与快捷键说明 |
| :--- | :--- |
| **图书馆水域** | 左上角下拉框选机位，`L` 和 `Shift+L` 前后切换，`1` 回西岸 |
| **固定观察镜位** | `1` 西岸 · `2` 贴水 · `3` 全湖俯视 · `4` 麦当劳 · `5` 桥楼 · `6` 三拱桥 · `7` 幕墙 · `8` 草坡 · `9` 栈道 · `0` 东岸砖径；`R` 重置当前镜位 |
| **跨湖放艇** | 在 **俯视** 中选择北侧水域、主湖或图书馆月牙湾，也可双击开阔水面。飞行或俯视时可点「放艇」再单击水面。放艇保留当前视角，清空旧速度与尾流。选点受阻时保留原艇位。 |
| **步行与虚拟放艇** | 顶栏点击 **步行**，`WASD` 移动、`Shift` 快走、拖动环视；靠近无栏杆/芦苇阻挡的岸段点击 **此处虚拟放艇** |
| **无人机控制** | 跟随无人机时用 `WASD` 相对机头平移、`Q/E` 左右转向、空格上升、`Ctrl` 下降、`Shift` 加速。拖动环看，`R` 回到机尾。`Esc` 退出跟随，平飞时无人机自动悬停。点击「跟随无人机」可继续操控。「降落」可以中途取消。方向键仍然控艇。 |
| **无人艇控制** | 步行、飞行、俯视时用方向键控艇，WASD 继续漫游。底部可收艇或原地重置。按 V 进入跟随或切换艇载，Esc 返回原视角，`I` 开关实时遥测数据 |
| **五艇编队上位机** | 点击右上角 **上位机**；支持 **楔形 / 横队 / 纵队** 切换、**全队 / 跟艇 / 俯瞰** 镜头、点击艇号高亮单艇、**暂停** 拖动时间轴回看及 **导出 CSV** |
| **漫游相机与俯视** | 退出无人机跟随后，在自由飞行模式下用 `WASD` 平移，`空格` 上升，左右 `Ctrl` 均可下降，`Shift` 加速。`E / Q` 也可升降，按 `I` 查看相对水面高度。正交俯视模式北向上，拖动平移、滚轮缩放、点击艇位跟随 |
| **环境、装配与编辑** | 顶栏可打开 **环境**（日期/季节/天气/风浪/水流/画质）、**装配**（开舱盖/换载荷/改艇号）与 **编辑**（局部树位修正与 JSON 导入导出） |
| **纯净无界面模式** | 点击 **隐藏** 或按 `H` 隐藏全部按钮与标牌（保留地图署名）；按 `H`、`Esc` 或双击画面恢复 |

---

## 4. 技术架构与核心原理

详细数学推导、误差评估与性能测试结果请参阅技术论文：[《基于实拍视频的东南大学湖面数字孪生系统(第二期)》](docs/%E5%9F%BA%E4%BA%8E%E5%AE%9E%E6%8B%8D%E8%A7%86%E9%A2%91%E7%9A%84%E4%B8%9C%E5%8D%97%E5%A4%A7%E5%AD%A6%E6%B9%96%E9%9D%A2%E6%95%B0%E5%AD%97%E5%AD%AA%E7%94%9F%E7%B3%BB%E7%BB%9F%28%E7%AC%AC%E4%BA%8C%E6%9C%9F%29.pdf)。

```mermaid
flowchart LR
    A[OSM 岸线轮廓] --> G[统一米制地理基准<br/>168 分区约束三角化]
    B[现场实拍视频<br/>相机位姿与特征重投影] --> G
    G --> W[岸线障碍与步行/放艇检查<br/>10 cm / 9 cm 步长]
    G --> R[Three.js / WebGL 2 实时渲染<br/>对数深度 · 镜像水面 · GPU 尾流]
    C[Blender 分级艇模<br/>部件表与五圆盘包络] --> R
    C --> D[船体多点碰撞约束]
    W --> D
    E[键盘操纵 / 五艇编队规划<br/>三次多项式变队插值] --> M[三自由度 Fossen 动力学<br/>60 Hz RK4 积分]
    D --> M
    M --> R
    M --> H[10 Hz 时间序列环形缓冲]
    H --> U[上位机双栏遥测 · 30s 曲线<br/>时间轴回看 · CSV 导出]
    R --> V[Tauri 2 + WebView2 桌面端<br/>SHA-256 分块缓存]
    U --> V
```

### 4.1 统一地理基准与实拍视频约束复原

- **局部切平面坐标系**：[地形生成器](tools/build-world/)以 WGS84 经纬度为输入，在 `(118.810°E, 31.894°N)` 处建立局部切平面米制坐标系（Three.js 中 `X` 向东、`Y` 向上、`Z` 向南，湖面 `Y = 0`；监控与 CSV 输出东、北坐标 `E = X, N = -Z`）。
- **无缝分区与局部重建**　对岸线执行约束三角化并保留毫米级整数拓扑，生成 **168 个分区、18,231 个地形三角形与 1,683 条完全配对的内部分界边**。局部岸线微调仅触发受影响分区的增量重建，且与全量生成逐字节一致。地形、俯视图、[步行路径](packages/geo/paths.ts)与[岸边障碍](packages/geo/shore.ts)共享同一数据源。
- **图书馆水系**　由 [生成器](tools/build-world/library.py)拼接 14 段已有排水线，形成约 444 米的估计河道。月牙湾的两段弧线分别用地图节点拟合。[同心石阶和步道](packages/geo/crescent.ts)在直岸接头处按实际交点闭合。[桥面与岸阶](packages/geo/library.ts)共享转角、宽度和高度计算，供渲染、步行、俯视和船体净空检查使用。
- **西岸实拍视频相机拟合**：提取 20 分钟环湖实拍视频的关键帧，利用三拱桥轴线、立面转角、台阶脚与树位约束相机位姿，在固定世界坐标中建模。86 个建模标记的中位重投影偏差为 4.56 像素；预留验证帧的平台中位偏差为 11.52 像素。

### 4.2 实时渲染、抗闪烁幕墙与短弧尾流场

- **大视距深度稳定与抗闪烁**：主视口启用**对数深度缓冲**消除远景共面深度冲突；[教学楼](apps/desktop/src/campus.ts)采用像素覆盖率解析积分绘制周期窗格，[临湖玻璃楼](apps/desktop/src/hall.ts)的立体细框随投影宽度在 `2.6 px -> 0.45 px` 区间平滑淡出，使临湖主楼中央样区相邻帧亮度跳变占比由 `1.9391%` 降至 `0.0004%`。
- **水面与双桨尾流**　[水面着色器](apps/desktop/src/fieldwork.ts)根据视线倾角混合镜像反射与水体颜色。[尾流模型](packages/geo/wake.ts)按 15 Hz 保存最近 4 秒的艇位、航向、对水航速和左右桨推力。船体及艉部留下两组重叠的弧纹，波心随水流平移。每侧白沫随推力分别衰减，停推后保留扩散波和扰动带。单艇和五艇共用 [GPU 叠加通道](apps/desktop/src/wake-gpu.ts)，在 30 米见方、960 × 960 像素的纹理中分别记录波高代理量、气泡和水面扰动。[三种队形数值对照](docs/evidence/m20-wake.json)的最大相对差为 1.490%。这个数值只衡量 CPU 与 GPU 实现的一致性，实际波高和流速尚未标定。

### 4.3 三自由度水动力模型与五艇编队控制

- **简化 Fossen 平面动力学**：[水动力求解器](packages/vessel/hydrodynamics.ts)在船体坐标系（前向 `u`、右舷 `v`、顺时针艏摇 `r`）中建立三自由度方程：
  $$M\dot{\nu} + C(\nu)\nu + D(\nu)\nu = \tau, \quad \tau = [T_L + T_R,\ 0,\ l(T_L - T_R)]^\top$$
  双侧差速推力采用一阶响应，位姿、速度与推力以 **60 Hz 固定步长四阶 Runge–Kutta（RK4）** 联合积分。
- **五艇编队与平滑变队**：[编队引擎](packages/vessel/formation.ts)规划南湾 `A(-54, 359)` 至桥南 `B(-34, 166)` 共 `194 m` 航段（5 s 加速、1.53 m/s 巡航、5 s 减速，138 s 到站自动停船）。变队采用平滑三次插值 $h(s) = 3s^2 - 2s^3$（过渡时长 13 s），各艇独立跟踪目标队位并闭环控制左右推力。连续六向变队仿真共 1,381 组采样中，最小艇心距为 `1.751 m`，距岸线最小净距 `22.418 m`。

### 4.4 四旋翼选点与飞行仿真

[飞行模块](packages/geo/drone-flight.ts)将透视和俯视画面中的选点投到同一地形，按地面、步道与桥面高程确定滑橇接地点。水面可飞越，不能降落。建筑和可编辑树木采用近似阻挡范围，部分小型陈设和细枝未参与检测。

仿真采用 60 Hz 固定时间步。[飞行回归测试](tests/drone-flight.test.mjs)以 30、60 和 144 Hz 更新同一组操控指令，核对最终位置和姿态。测试只验证软件行为，飞行参数未经实机标定。

### 4.5 桌面端架构与离线分块缓存

前端采用 **Vite + TypeScript + Three.js**，桌面壳层基于 **Tauri 2 (Rust) + WebView2**。应用内置离线基础场景，同时支持通过仅监听 `127.0.0.1` 的本地资源服务分块拉取高精度资源，经 **SHA-256 与结构校验** 后原子切换 IndexedDB 版本；用户个人的树位修正与艇体装配存档独立存储在 `localStorage` 中，与资源缓存解耦。

---

## 5. 本地开发与自动化验证

### 5.1 环境要求与启动

- **运行环境**：Windows x64、Node.js 24+、pnpm 10+、Rust (MSVC 工具链)、Python 3 + Shapely（地形重建）、Blender 5.1（艇模重建，可选）。

```powershell
# 安装依赖
pnpm.cmd install --frozen-lockfile

# 一键启动开发模式（自动拉起 127.0.0.1:47163 资源服务、127.0.0.1:1420 Vite 与 Tauri 桌面端）
pnpm.cmd dev
```

### 5.2 构建与常用测试命令

| 命令 | 说明 |
| :--- | :--- |
| `pnpm.cmd build` | TypeScript 类型检查、Vite 打包、Rust 发布编译，生成免安装 `out/SEU-Lake.exe` |
| `pnpm.cmd test` | 运行 54 项核心单元测试（几何、道路、水动力、太阳位置、合并与本地服务） |
| `python tools/build-world/check.py` | 校验 168 分区地形接缝配对、面积精度与局部增量重建一致性 |
| `node tools/m19/verify.mjs` | 验证五艇六向变队、到站减速停船与 10 Hz 全程 CSV 输出 |
| `node tests/m19-ui.mjs --m20` | 自动化验证上位机选艇、回看、CSV 导出与纯净模式切换 |
| `node tests/lawn.mjs` | 检查近景草叶、步行与航拍机位 |
| `node tests/snow.mjs` | 检查积雪切换、草坪恢复及雪夜试航 |
| `node tests/drone-flight.mjs` | 构建后检查无人机选点、起降、跟随与机艇同场操控 |
| `node tests/drone.mjs` | 检查机顶、机腹、复位与停机展示，截图输出至 `out/drone/` |
| `node tests/basins.mjs` | 检查三处水域放艇、视角保持、重置与收艇 |
| `node tests/m19-wake.mjs --m20` | 校验尾流场 CPU 与 GPU 三通道数值一致性 |
| `node tools/m16/camera.mjs --crescent` | 生成 11 张岸线检查图，核对南岸露出范围和铺装边线 |
| `node tests/m20-flight.mjs` | 检查漫游相机升降、同时按键、失焦和下降下限 |
| `node tools/m20/views.mjs` | 在本地完整构建后检查九处机位、南岸放艇和桥面步行 |
| `node tools/m16/camera.mjs --north` | 渲染北溪机位并复查桥侧石板、叠石和桥下阴影 |
| `node tools/m16/camera.mjs --trees` | 生成北溪树木对照图，检查涂白、四季枝叶与雪景 |
| `node tests/bench.mjs library --m20` | 月牙湾、九曲桥、东溪与北溪双桥的 1080p 实机测试 |
| `node tests/bench.mjs fleet --m20` | 桌面端 1080p 全屏五艇编队 60 秒性能基准测试 |

> **北溪树木精修后实测**　在 Intel Arc 140V 上使用内置地图离线运行，1920 × 1080，锁定 30 FPS。[月牙湾、九曲桥、东溪与北溪双桥](docs/evidence/m20-library.json)各测 10 秒，最终构建四段均约 30 FPS，最长帧 35.0 ms。开发期间出现过一次长停顿，见[复测记录](docs/STATUS.md#北溪树木与临溪行道树)。此前的[五艇 60 秒测试](docs/evidence/m20-fleet.json)均值约 30 FPS，最慢帧 35.0 ms。结果仅覆盖这台电脑和上述测试路线。
>
> **M19 实机性能参考**（Intel Arc 140V · 1920 × 1080 · 完整离线缓存）：常规锁帧路线稳定约 `30.0 FPS`（最慢帧 `34.8 ms`）；五艇编队 60 秒复测均值 `29.94 FPS`，贴水单艇不限帧均值约 `60.0 FPS`。

---

## 6. 目录结构

```text
SEU-Lake/
├── apps/desktop/          # Three.js 前端场景、上位机监控 UI 与 Tauri 2 Rust 桌面壳层
├── packages/
│   ├── geo/               # 局部米制坐标、步行路径、岸边障碍、太阳位置与短弧尾流模型
│   └── vessel/            # 三自由度 Fossen 水动力求解器、五艇编队控制与待标定参数表
├── tools/
│   ├── build-world/       # Python + Shapely 地形约束三角化生成器与 Blender 模型脚本
│   └── m9 ~ m19/          # 各里程碑实景配准、离线验证、录制与图标检查工具
├── tests/                 # 自动化 UI 回归、断点续传恢复与 WebView2 实机性能基准脚本
├── docs/                  # 技术论文 (LaTeX/PDF)、里程碑验收记录、证据清单与截图
│   └── screenshots/       # 系统渲染与上位机截图
└── scenes/                # 场景配置与静态清单
```

---

## 7. 许可与数据声明

- **底图数据**：湖区与校园基础轮廓来源 © OpenStreetMap contributors，遵循 [ODbL 1.0](https://www.openstreetmap.org/copyright)。
- **Blender 模型**　[四旋翼 SEU-410](assets/05-无人机模型/Blender/SEU-410.blend) 和 [通用艇 usv-m11.2](assets/04-艇体模型/Blender/通用艇_usv-m11.2.blend) 均可用 Blender 5.1 打开。来源和使用范围见[资源台账](docs/ASSETS.md)。
- **隐私与素材说明**　原始现场实拍照片、视频母带及未授权测试日志只保存在本机，不随公开仓库分发。
- **更多资料**：[工作流与回退指南](docs/WORKFLOW.md) · [内部验收记录](docs/ACCEPTANCE.md) · [图书馆水系与尾流 M20](docs/M20.md) · [当前开发交接](docs/STATUS.md)
