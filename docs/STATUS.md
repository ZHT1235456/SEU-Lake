# 开发交接 · 2026-12-21

## v0.3.1 发布构建

重新运行 `pnpm.cmd build` 后，`out/SEU-Lake.exe` 的 SHA-256 为 `84B2887D7548D7A95FF6C1E6594846682A86A1A83670E0A113286C3A0D9E7700`。离线启动检查通过。ZIP 内只含同一份 EXE。第二期报告第 3.4 节补入北溪树木及四幅渲染图，第 7 节记录复测条件与限制。可在 `docs` 下对第二期 TeX 文件执行两次 `xelatex` 生成 PDF。

## 北溪树木与临溪行道树

[本机程序](../out/SEU-Lake.exe) · [五张实拍及同机位前后对照](../out/trees/树木实拍与精修.html) · [建模与机位](M20.md#北溪树木的冬季参考) · [来源说明](ASSETS.md#2026-12-21-图书馆北溪树木)

- 选「北溪 · 石桥」，把时间设为 12 月 21 日 14:42、晴天。向红色步道一侧看[垂柳](screenshots/tree-willow.jpg)，转身沿溪向东看[对岸常绿树与草坡](screenshots/tree-stream.jpg)。在临溪道路旁看[行道树树池](screenshots/tree-bed.jpg)。
- 参考 `assets/07-树木` 的五张照片重建树冠、涂白树干、柳条、桥间冬枝、行道树和低篱。与 `22ac968` 的基准树表逐项比较，原有 2,277 棵的编号、坐标、树高和色号保留。新增 72 棵，含 36 棵行道树、6 棵垂柳、8 棵落叶树和 22 棵其他常绿树。旧存档仍以树木编号应用个人修改。旧东溪部分装饰树已改为可编辑的树列，表中数量不代表实地清点结果。
- 在本机既有纹理与艇体资源下，`pnpm.cmd test` 通过 85 项。`pnpm.cmd build` 覆盖 `out/SEU-Lake.exe`，SHA-256 为 `3455288848C3B38F3914459BBFB26D18A1F2DC6AEDBFF2489101990CC0776361`。`& .\out\SEU-Lake.exe --smoke` 检查离线启动。`node tools/m20/views.mjs` 验证[十处图书馆机位、步行和放艇](evidence/m20-views.json)，`node tests/snow.mjs` 检查降雪与晴天往返。
- `node tools/m16/camera.mjs --trees` 生成[18 组树木画面](evidence/m20-trees.json)并检查四季与雪景，`node tools/m16/camera.mjs --north` 复查[16 组桥梁画面](evidence/m20-north.json)。两批 WebGL 错误均为零。本机对照页的前后两版相机矩阵、视场角、日期、时间和天气一致。原片与页面保留在本机，截图仅使用模型渲染。
- 在独立 Edge 测试会话中选中 `north:willow:bridge:east`，将叶色改为墨绿、东移 0.35 米、树高改为 8.75 米。执行「重建 50 m」后检查三项修改，再移除并还原，确认恢复原坐标、色号和 10.36 米的模型高度。
- 在本机 Intel Arc 140V 上用 `node tests/bench.mjs library --m20` 测量内置地图离线模式，1920 × 1080 锁定 30 FPS。[开发版首轮与复测](evidence/m20-trees-dev.json)中，首轮月牙湾有一帧耗时 3,983.4 ms，复测未再出现，原因未定。[本次构建](evidence/m20-library.json)每段约 10 秒，四段均约 30 FPS，最长一帧 35.0 ms，四段都没有超过 50 ms 的帧。短程结果不代表长时间运行表现。
- 模型按照片可见特征和既有地理基准估算。树干具体位置、树种、树高和非冬季树貌尚未逐株核实。下一步用双桥两端和路缘作参照，对照更多方向的影像校正树位、冠幅及背光下的枝叶密度。

## 2026-12-16

## 无人机与无人艇控制栏、四旋翼机顶与机腹

- [无人机控制栏](screenshots/drone-controls.jpg)和[无人艇控制栏](screenshots/drone-boat.jpg)与顶部漫游工具栏共用半透明浅底、阴影和深色文字。「起飞」「降落」「放艇」使用校徽绿，次要按钮透明。窄窗口允许换行。
- 在步行、飞行或俯视中点「放置无人机」再单击空地，也可选月牙湾停机垫、大草坪或西岸草地。落地后可直接换位置，或用「收回」移除。选点失败会保留原位置。点「查看」再点「看机顶」，可斜看[四个开口卡扣、标记球斜座和接插件](screenshots/drone-deck.jpg)。
- 「看机腹」可检查[三组散热槽、X 形托架和内凹双孔](screenshots/drone-under.jpg)。仅翻转展示模型，保留仿真姿态和接地点。点「看全机」或按 `R` 复位，起飞时自动恢复。跟随飞行中也可拖到机身下方仰看。[外观依据](ASSETS.md#2026-12-16-四旋翼无人机)包括实拍 00:41、00:55–00:56 和近照。机身碳纤维、金属与反光球表面使用模型局部坐标生成的纹理。
- 「起飞」自动升至相对起飞面 1.8 m 并进入[跟随操控](screenshots/drone-hover.jpg)。`WASD` 相对机头移动，`Q/E` 左转、右转，空格上升，Ctrl 下降，Shift 加速，拖动环看，`R` 回到机尾。「降落」可中途取消。`Esc` 或「退出跟随」释放键盘给原漫游相机，平飞时无人机减速悬停。切换镜头后可点「跟随无人机」继续。方向键始终可独立控艇。
- [公开母版](../assets/05-无人机模型/Blender/SEU-410.blend)与下方构建输出分开保存。Blender 5.1.2 核对发布副本的网格、材质、层级和桨轴与构建输出一致。用 `Get-FileHash -Algorithm SHA256 "assets/05-无人机模型/Blender/SEU-410.blend"` 对照[素材目录](../assets/README.md#无人机模型)。后续更新需复核模型和本机路径后单独同步。
- 运行下方 Blender 命令生成 `out/drone/SEU-410.blend`（776 个网格、4 个独立桨轴）与 [GLB](../apps/desktop/src/models/seu-410.glb)（17 个组件、69,048 个三角形、3,064,080 字节）。生成脚本会覆盖这两个输出，个人修改请另存副本。

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.1\blender.exe' --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/drone/build.py
```

- `pnpm.cmd test` 通过 83 项。[模型检查](../tests/drone.test.mjs)覆盖导轨缺口、三组通风槽、支架长孔、端口凹深、机壳标记球、桨轴和滑橇。Blender 5.1.2 检查未发现非流形边或零面积面。[飞行测试](../tests/drone-flight.test.mjs)验证了斜视和正交选点、30/60/144 Hz 回放一致性、跨水面返航后降落、树木编辑和建筑限制。`pnpm.cmd build` 生成 `out/SEU-Lake.exe`，SHA-256 为 `15385F6274AC8EE9686AA5F517446D77AFD08740165BF172808072B821762AB9`。`& .\out\SEU-Lake.exe --smoke` 离线启动正常，着色器检查通过，WebGL 错误为零。
- 构建后依次运行 `node tests/drone-flight.mjs`、`node tests/drone.mjs`。Edge 1440 × 900 检查工具栏背景与按钮颜色一致性、机顶与机腹切换、复位、机腹预览后起飞、三个视角点选、无效选点、升降、前飞、取消降落、收回、换位和[机艇同场操作](screenshots/drone-boat.jpg)，截图存入 `out/drone/`。运行 `node tools/m16/camera.mjs --details` 检查[19 个视角](evidence/m20-detail.json)，含五个无人机视角。漫游、选湖和天气可用 `node tests/basins.mjs`、`node tests/m20-flight.mjs`、`node tools/m20/views.mjs`、`node tests/snow.mjs` 回归检查。
- [仿真模型](../packages/geo/drone-flight.ts)使用 60 Hz 固定时间步，取校园地面、铺装、桥面及水面高程，建筑轮廓和可编辑树木使用近似阻挡范围。未覆盖全部小型陈设、细枝和动态物体。速度、加速度和姿态响应为手动漫游参数，未按实机标定，无实机接口。局部尺寸、线束走向和槽后结构由影像估计。下一步用带尺度的正投影照片复核导轨间距、散热孔径和支架离地间隙。

## 图书馆停车区

- 左上角选[图书馆 · 停车区](screenshots/parking.jpg)，切换[步行视角](screenshots/parking-walk.jpg)近看。八组停车点使用按 12 月 16 日实拍重建的[校园单车](screenshots/pedal-side.jpg)和[蓝鲸号助力车](screenshots/assist-side.jpg)。单车有方格篮，助力车有贴合前挡板的低弧形托槽。雪天分别处理挡泥板、脚踏区和受遮挡的轮组。
- `pnpm.cmd test` 通过 71 项，覆盖接地、车篮、托槽、踏板、侧板和后轮通透性。`node tools/m16/camera.mjs --details` 通过[十四个视角](evidence/m20-detail.json)，WebGL 错误为零，分别检测单车浅蓝车漆与助力车天蓝、深蓝外壳。
- `pnpm.cmd build` 成功，`out/SEU-Lake.exe` SHA-256 为 `E471CEA05FFBF6CD2A98DAC5A39F0CF2A81710ECE41A91D3786617F20DD07491`。构建后运行 `node tests/snow.mjs` 查看停车区[雪景](screenshots/parking-snow.jpg)与恢复阴天的画面。已在 Edge 1440 × 900 复查。
- 限制与[实拍依据](ASSETS.md)见资源台账。车列沿用原广场坐标。两款车均为静态模型，无骑行或车辆碰撞。镜头没有尺寸标尺，托槽内物件被雪部分遮挡。下一步用正侧面标尺照核对轮距、座高和外壳尺寸。

## 大草坪近景草叶

- 选择「大草坪 · 望图书馆」查看[低机位](screenshots/lawn-view.jpg)，切换步行后向下看[草叶](screenshots/lawn-blades.jpg)。近景每簇九叶，四米分格，五乘五邻域重复利用，随风弯曲并按距离淡出。密度、高度及风动为模拟值。雪景隐藏短草，切回阴天恢复。
- pnpm.cmd test 通过 68 项，pnpm.cmd build 成功，out/SEU-Lake.exe SHA-256 为 9518291DFDCE6602C0313FBBB1A3C40DAA2D55357EBB6400D70B34E2DC95C8BE。node tests/lawn.mjs 在 Edge 检查低机位、雪景与恢复、步行、低头、航拍。下一步测量高速穿越分格时的帧耗时。

## 校园雪景

- 环境 → 天气 → 雪。保留默认天气。按材质和表面朝向即时覆雪，雪花随风飘落，距水面 100 米以上省略近景粒子。湖水不结冰，碰撞和水动力未改。仅模拟外观，未采用现场雪深数据。
- pnpm.cmd test 通过 68 项，pnpm.cmd build 成功。out/SEU-Lake.exe SHA-256 为 8AE2DE49572C4F425CE6F649C1DFAF48B579ED6FEA8CDDD8F9DE9EFFAD0B55C8。
- node tests/snow.mjs 检查 [西岸](screenshots/snow-west.jpg)、[图书馆](screenshots/snow-library.jpg)、[大草坪](screenshots/snow-lawn.jpg)、[放艇](screenshots/snow-boat.jpg)和[雪夜](screenshots/snow-night.jpg)。Edge 草地采样区蓝通道均值在雪、阴、雪依次为 209、33、209。未模拟累积和消融，下一步复测雪天帧率。

## 图书馆大草坪与艇模

- 左上角选择「大草坪 · 望图书馆」，H 隐藏界面。[草地近景](screenshots/lawn-view.jpg)和[高空视角](screenshots/lawn-aerial.jpg)经 Edge 复查。短草按相机附近九格加载，沿道路留空。铺装变化仅影响外观，未改地形或碰撞。
- pnpm.cmd test 通过 68 项。pnpm.cmd build、node tests/basins.mjs 与 node tests/m20-flight.mjs 通过。out/SEU-Lake.exe SHA-256 为 20E666BB7A06A15083D9BF7AFA68FDD1C2B36F4EB26F56E9424E5341AC2A6CB7。
- 草色、修剪和接缝为估计。未测新增草叶对帧率的影响。下一步复测草地移动时的帧耗时，并核对[通用艇公开条件](ASSETS.md)。usv-m11.2 可编辑母版直接纳入 Git。

## 图书馆南立面精修

- 依照 ASSETS.md 已登记的 2026-12-15 影像 04:08、04:11，在原局部米制坐标中补窗带、檐托、门框与灯列。窗帘、灯位与构件尺寸为外观推测，未改岸线与碰撞。原片仅本地校对，未嵌入网络图片。
- pnpm.cmd test 通过 68 项，pnpm.cmd build 成功，out/SEU-Lake.exe SHA-256 为 396F3445248B8BFEC257223CADF1410A2EADC9F42395EDB787BBEB2F90CD4EC0。
- 按 L 到[月牙湾](screenshots/hall-new.jpg)，步行放艇后点[跟随](screenshots/hall-boat.jpg)，按 V 到[艇载](screenshots/hall-eye.jpg)。三处 Edge 渲染已复查，H 隐藏界面。未复测帧率。下一步用近景校对雨棚与门厅深度。

## 单艇跨湖放艇与碰撞

- 移除电影入口、路线菜单和播放逻辑。页面回归确认只显示步行、飞行、俯视。跟随和艇载仍由艇控条提供。固定运镜路线仅供性能回归使用。

- 单艇工具独立于步行、飞行、俯视。岸边放艇沿用步行检查，飞行和俯视可点放艇后单击水面。方向键控艇，WASD 漫游。原地重置保留姿态，收艇清空尾流。跟随与艇载可返回原视角。

- 俯视模式选择北侧水域、主湖、月牙湾，或在正交视图稳定后双击水面。三个快捷点是内置地图局部米制坐标上的仿真起点。复用现有地形与水面数据，未引入新测量。北侧水域仅开放地形覆盖部分。
- 各水面共用岸线查询。按船体多圆包络检查岸线、桥墩、岸石、已有低桥障碍与地形边界。三自由度模式以 60 Hz 积分，发生穿入时二分逼近接触位置，消除向内速度，按假设摩擦系数 0.18 衰减切向速度。简易驾驶沿用原有响应。五艇编队未改。
- 本机 68 项测试通过，Windows 构建成功。out/SEU-Lake.exe 的 SHA-256 为 `A3C241A2274ACCCF222593F72AD607F892F83AC33CBFCD605F31A88E5A16C30F`。
- 复现用 `pnpm.cmd test`、`pnpm.cmd build`、`node tests/basins.mjs`。新增 tests/m20.test.mjs 用例检查跨湖状态清空、无效选点、正撞倒车、斜撞滑移及三水域全速接触。Edge 页面回归验证三个快捷点、地图单击、方向键推进、重置、跟随及艇载收艇返回、步行放艇与飞行收艇。
- 限制与下一步：固定步长的平面接触近似，未建模破损、搁浅与艇间接触。下一步结合授权测量复核北侧岸线、桥下净空和碰撞参数。

## M20 图书馆周边水系与双桨尾流

[本机程序](../out/SEU-Lake.exe) · [北溪同机位对照](../out/m20/北溪桥与树林对照.html) · [北溪实拍对照](../out/m23/北溪视频与模型.html) · [实拍与模型](../out/m22/视频与模型对照.html) · [岸线精修前后](../out/m20/月牙湾岸线对照.html) · [上轮三处对照](../out/m20/三处精修对照.html) · [19 秒月牙湾试航](../out/m20/图书馆月牙湾试航.mp4) · [操作、视频时间索引、算法与复现步骤](M20.md) · [素材台账](ASSETS.md)

- **图书馆北溪**　选「北溪 · 石桥」查看[双桥](screenshots/north.jpg)，切到「电影」自动选择北溪双桥。参照长片 12:12、13:32、14:18、16:56、20:45 和回程画面重做 4 座宽桥及 3 座窄桥，补齐桥台、挡板、石岸、木花箱、常绿树冠、冬枝和垂柳。模型使用原来的地图轴线，桥面高度和树木布置仍为推测。见[北溪校对与限制](M20.md#北溪石桥与林带)。
- **北溪复核**　`node tools/m16/camera.mjs --north` 生成 [16 个机位](evidence/m20-north.json)，复核桥间开口、青灰侧板、石岸和桥下阴影。`node tools/m20/views.mjs` 核对北溪机位与电影入口。两份本机网页已验证 8 组同机位渲染和 6 组实拍参照，原片和抽帧留在本机。实拍方向和焦距仅为近似。
- **月牙湾**　12 月 15 日长片 02:52 至 03:07.33 的五个机位共同约束底座比例、相机位置和岸线，03:18 用于推算[南岸铺装](screenshots/crescent-paving.jpg)。旧机位距水边太远，重新拟合后 [03:04.54 的前景](screenshots/crescent-red.jpg)与视频一样都是水。两段拟合圆弧供步行、地形和渲染使用。按七级重做[石阶](screenshots/crescent-steps.jpg)，在六座桥处断开压顶，补齐坡地、矮篱、涂白树干和树冠分枝。池沿断面、台阶高度、树位和背景建筑仍为估计。
- **岸线检查**　`python tools/m20/fit_crescent.py` 用 NumPy、SciPy 复现拟合。`node tools/m16/camera.mjs --crescent` 输出 11 幅检查图。五个机位各在底边取 129 点，[前两帧左侧露岸，后三帧均为水面](evidence/m20-crescent.json)。03:18 的 24 个手选点在拟合断面上最大径向残差约 0.15 米。标点也参与拟合，实地精度未验收。原片及实拍对照仅供本机使用。
- **飞行**　空格上升，左右 `Ctrl` 均可下降，保留 `E / Q`，按 `I` 查看相对水面的高度。`node tests/m20-flight.mjs` 检查按钮焦点、升降、反向键抵消、失焦停动和南岸步道上方 0.45 米的最低高度。
- **上轮精修**　按 12 月 15 日长片 03:01 至 03:08 手绘[月牙湾题字](screenshots/inscription.jpg)并挤出实体，调整圆牌和支脚。按 04:08 的车列和用户反馈改为[蓝色单车](screenshots/bicycles.jpg)。依据 12 月 14 日环湖视频 01:38 校正[餐厅一楼](screenshots/entrance.jpg)贴图，四扇门单独分格。原始影像仅供本机开发。[对照方法和限制](M20.md#题字单车与餐厅入口)记录了拍摄时间、拟合与推测项。
- **细节检查**　`node tools/m16/camera.mjs --details` 生成 7 张近景和[检查结果](evidence/m20-detail.json)。两道门缝及中柱在七个采样高度分别保持竖直。03:04.54 拟合帧中十个字的左、右及顶部边界误差最大 2 像素。在上轮 `5a848bb` 与 `444449f` 的比较中，该帧的红色区域交并比在阈值 28 时从 22.31% 提升到 66.14%。该值同时反映排布和字形。笔锋、圆牌、单车款式及绝对尺寸仍待核。19 秒试航录像沿用精修前的尾流测试。
- **水系与场景**　按 `L` 进入图书馆月牙湾，`Shift+L` 反向切换，`1` 回西岸。两段 12 月 15 日的步行影像用于前广场、长池、石阶、馆门、九曲桥、河岸和绿化的外观比对。利用同一份 OSM 快照补提 14 段水道，约 444 米。主湖和月牙湾分别计算下水位置。新增 7 个机位、4 条电影镜头，联通 14 处可步行桥面。个人校正与缓存继续分开。
- **地理复核**　`python tools/build-world/build.py` 与 `python tools/build-world/check.py` 核对 168 个分区和 1,683 条内部接缝，地图及地形文件可逐字节再现。本次生成 18,231 个地形三角形，与 `5a848bb` 相比有 10 区的地形字节改变，西岸移动单点试验重建 4 区。楼高、背面、屋面、植被和水道宽度为估计。保守阻止艇穿过低桥的规则只用于模拟。未获得真实净空、水深或可航性数据。
- **尾流**　单艇、编队和回看共用 960 × 960 局部 GPU 纹理。左右桨独立，弧纹随历史艇位和水流扩散。`node tests/m19-wake.mjs --m20` 检查三队形，最大[通道相对差](evidence/m20-wake.json)为 1.490%。`node tools/m20/wash.mjs` 的[同机位仿真对比](evidence/m20-wash.json)显示，第 8 秒白沫亮迹从 0.746 缩短到 0.456 个艇长。数值只用于渲染回归。波高、波速和流场尚未实测。
- **验证**　`pnpm.cmd test` 通过 63 项。新增桥面和接坡的网格取高、局部树木重建和电影越桥高度三项。`node tools/m20/views.mjs` 与 `node tests/m19-ui.mjs --m20` 已重跑。已有测试覆盖桥头双向接坡、月牙湾下水、石堰与栏板、独立推流、漂移和衰减。Playwright 验证[七机位与放艇后的艇身可见性](evidence/m20-views.json)、[离线装配和驾驶](evidence/m20-fitting.json)、[上位机对称布局、回看及 CSV 导出](evidence/m20-ui.json)。`node tests/tour.mjs --m20` 的[全屏漫游](evidence/m20-tour.json)通过。试航 456 帧已编码并全片解码检查。
- **构建**　`pnpm.cmd build` 写入 `out/SEU-Lake.exe`，SHA-256 为 `19566b0897f9179b473e8c1d07eae31908635064a6a8ffb23260c7646f46ae6e`。当前岸线包版本为 `library-m20.2`，旧版缓存缺少拟合圆数据时使用内置包。此次只在本机开发，保留 M19 的已发布版本和论文。
- **性能**　在 Intel Arc 140V、1920 × 1080、内置地图离线模式运行 `node tests/bench.mjs library --m20`。[月牙湾、九曲桥、东溪与北溪双桥](evidence/m20-library-before-trees.json)各测 10 秒，四段均约 30 FPS，最长帧 33.9 ms。首测北溪为 28.55 FPS，有 9 帧超过 50 ms。将远处西岸枝干和芦苇改为简化网格，并省略远处的细枝、落叶与花瓣。复测北溪平均 30.00 FPS，超过 50 ms 的帧数为 0。以下两项沿用本轮精修前的数据。`node tests/bench.mjs fleet --m20` 的[五艇 60 秒](evidence/m20-fleet.json)均值约 30 FPS，最慢帧 35.0 ms。`node tests/bench.mjs locked --m20` 在[原有三条路线](evidence/m20-locked.json)均约 30 FPS，最慢帧 33.9 ms。这些结果覆盖指定机位和时长。
- **下一步**　用回程画面交叉核对北溪双桥间的石缝、树距和三座园桥各自的引道。从长片的重复路段提取同一桥墩和石阶的多视角对应点，先校正桥头、岸坡落差和水道宽度。待有已授权的同步航速、桨推力及标定镜头后，再比较不同航速下的波峰距离和消散曲线。

## GitHub 公开仓库、Release 发布与中文技术论文 · 2026-12-14

- **公开仓库与 Release**　按用户最新决定，通过本地 GitHub 凭证与代理证书配置创建公开仓库 `https://github.com/ZHT1235456/SEU-Lake`，将仓库源码、渲染截图与文档推送至 `main` 分支，并将 `out/SEU-Lake.exe`（SHA-256 `417453a54efe7284cb99e2f185a2697d6be7fe70ea5a00e2d73ca113dbe87e62`）作为 `v0.1.0` Release 资产上传。原始现场照片、视频母带及本地日志继续由 `.gitignore` 严格隔离，未提交至仓库。
- **规范化 README 与中文 LaTeX 论文**　补充整理 `above.png`、`boat.png`、`spring.png`、`rain.png` 至 `docs/screenshots/`（共 10 张程序渲染截图），重写 [README.md](../README.md)；并在 `docs/` 下撰写并编译了 [《基于实拍视频的东南大学湖面数字孪生系统》](基于实拍视频的东南大学湖面数字孪生系统.tex)（[PDF](基于实拍视频的东南大学湖面数字孪生系统.pdf)，XeLaTeX 编译 5 页 A4，含 TikZ 彩色系统流程图、数学公式、10 张截图与实机基准汇总表）。

## M19 水域首屏、五艇点到点航行与短弧尾流

[当前程序](../out/SEU-Lake.exe) · [50 秒全航段录像](../out/m19/五艇编队.mp4) · [仿真 CSV](../out/m19/formation.csv) · [六张截图和技术原理](../README.md) · [复现步骤、影像时间点与限制](M19.md)

- **界面和图标**　默认从西岸看湖面与对岸餐厅，顶栏保留半透明文字按钮。点「上位机」进入左右等宽的航行监控，左栏看航线与队位，右栏看各艇数据和近 30 秒曲线。按 H 隐藏。用 `node tests/m19-ui.mjs` 验证[选艇、回看、导出与恢复界面](evidence/m19-ui.json)。[应用图标](ICON.md)已去掉底板，保留绿色艇身和两道水纹。`node tools/m19/icon.mjs` 核对了 [EXE 中六档图标及网页图标透明度](evidence/m19-icon.json)。
- **航段**　南湾 A 至桥南 B 约 194 米，138 秒到站暂停，支持重航。`node tools/m19/verify.mjs` 在[六种变队方向的连续仿真](evidence/m19-formation.json)中记录 1381 组五艇样本，最小艇心距 1.751 米，艇心距模型岸线最近 22.418 米。点位为演示假设，模型待标定，未接入实艇。用 `node tools/m19/record.mjs` 录制全程，航行部分以三倍速播放，已检查到站、重航和 1500 帧视频解码。
- **实景**　重看四段航行片，用逐簇扩散的短弧代替固定 V 线，推力白沫、波纹和暗带各自衰减。`node tests/m19-wake.mjs` 的 [CPU 和 GPU 通道对照](evidence/m19-wake.json)中最大相对差为 1.134%。这是视觉近似，未模拟波浪对艇体的载荷。根据环湖片补充幕墙、架空层、教学楼、湿土、草叶和垂柳。未实测的屋面、隐蔽立面、草木分布仍为推测。
- **画面检查**　`node tools/m16/camera.mjs --m19 --facade` 对比 [M18](evidence/m18-facades-after.json) 与 [M19](evidence/m19-facades.json) 的五个机位。幕墙样区相邻帧亮度跳变占比从 0.0728% 降至 0.0172%，塔楼从 0.0086% 升至 0.0107%。该指标含正常视差，仍需检查其他角度。`node tools/m19/terrain.mjs` 对照[高度查询](evidence/m19-height.json)，11585 个位置与原算法完全一致。
- **构建与验证**　`pnpm.cmd test` 通过 48 项，`pnpm.cmd build` 更新同一 EXE，SHA-256 为 `417453a54efe7284cb99e2f185a2697d6be7fe70ea5a00e2d73ca113dbe87e62`。[全屏漫游](evidence/m19-tour.json)及[离线装配与驾驶](evidence/m19-fitting.json)通过。原片、EXE、录像与仿真 CSV 留在本机。
- **性能**　Intel Arc 140V、1920 × 1080、完整缓存离线运行。`node tests/bench.mjs locked --m19` 的[常规三段](evidence/m19-locked.json)均约 30 FPS，最慢 34.8 ms，另见[首次](evidence/m19-locked-first.json)。`node tests/bench.mjs fleet --m19` 的 60 秒均值从[首次 29.46 FPS](evidence/m19-fleet-first.json)到[复测 29.94 FPS](evidence/m19-fleet.json)，超过 50 ms 的帧从 22 降至 3，复测最慢 83.1 ms。仍存在短时卡顿。
- **下一步**　优先定位编队长帧，复查塔楼斜视角。用相同机位对照实拍与程序的波纹间距、消散时间及岸边遮挡。后续为只读遥测定义时间、坐标系、单位与数据质量字段，用授权样本标定。

## M18 建筑稳定性、隐藏界面和编队上位机原型

[当前程序](../out/SEU-Lake.exe) · [34 秒五艇演示](../out/m18/五艇编队.mp4) · [仿真 CSV](../out/m18/formation.csv) · [技术原理](../README.md#项目技术原理) · [复现步骤和限制](M18.md) · [图标生成记录](ICON.md)

- **画面与交互**　普通建筑使用窗格覆盖率积分，临湖幕墙细框按投影宽度淡化，主场景采用对数深度。运行 `node tools/m16/camera.mjs --facade`，五个微移机位的亮度跳变占比均下降。临湖主楼中央样区由 [1.9391%](evidence/m18-facades-before.json) 降至 [0.0004%](evidence/m18-facades-after.json)。该指标含正常移动。按 H 或点划线眼睛隐藏所有按钮，包括退出和艇号。H、Esc 或双击画面恢复。保留地图署名。
- **编队**　右上「编队」进入静水五艇仿真。支持楔形、横队、纵队，按艇号查看航迹、监控曲线、状态和推力。暂停后回看，CSV 保留最近 120 秒。`node tools/m18/verify.mjs` 完成[七段共 175 秒](evidence/m18-formation.json)仿真，最小艇心距 1.764 m。当前是预设航线和未标定参数，尚无实艇通信、任意航线避碰和艇间水动力。
- **验证**　`pnpm.cmd test` 通过 46 项，地形接缝匹配 1645 条。`pnpm.cmd review` 通过实拍对照页 35 项检查。另见[全屏漫游](evidence/m18-tour.json)、[单艇装配驾驶](evidence/m18-fitting.json)、[回看、隐藏与 CSV](evidence/m18-ui.json)、[GPU 与 CPU 尾流对照](evidence/m18-wake.json)。同一队形三个纹理通道中相对绝对差最大值为 0.664%。
- **性能**　Intel Arc 140V、1920 × 1080、完整缓存，`node tests/bench.mjs fleet --m18` 在[首次](evidence/m18-fleet-first.json)为 25.48 FPS，改用 GPU 批量叠加尾流后[复测](evidence/m18-fleet.json) 60 秒均值 30.00 FPS，最慢 37.0 ms。[常规路线首次](evidence/m18-locked-first.json)有一次 483.3 ms 停顿，[复测](evidence/m18-locked.json)三段均约 30 FPS，最慢 34.2 ms。不能据此保证长期帧率。
- **构建与后续**　`pnpm.cmd build` 更新同一 EXE，SHA-256 为 `3628963788f236250646ed1fa5c518f57866eb3f98082710d7e64034337ae472`。图标已用于 EXE 和界面。原片与运行产物留在本机。下一步先定义只读遥测输入的坐标、单位、时间戳和质量标记，验证离线回放、乱序和丢帧，再用获准使用的实测数据标定模型。继续检查侧向幕墙和夜间楼窗。

## M17 岸边通行、飞行水面与操纵试验

[当前程序](../out/SEU-Lake.exe) · [离线操纵试验和岸线检查](../out/SEU-Lake-Physics.html) · [14 秒试航](../out/m17/三自由度试航.mp4) · [模型、判读时间和复现步骤](M17.md)

- **岸边**　依据环湖录像估计栏杆、密苇带、南岸挺水植物和花箱的位置。步行与放艇检查共用障碍几何，近地切换步行避免落到对岸。按 `1` 到西岸试放艇。[桌面漫游](evidence/m17-tour.json)实测起航点 X −72.22、Z 176.67 m。在距岸 4 m 的陆侧法线位置[抽查 2906 条下水路线](evidence/m17-shore.json)，有 464 条受阻或条件不符。沿岸区间和开口尚未实测，检查不覆盖从道路到采样点的步行连通性。
- **画面**　界面移除黄色高亮，保留东大绿色与浅底。修正高空俯视的远景平面遮挡，对反射和波纹进行分级过滤。8 m 高横飞时，中央区域相邻帧亮度差至少 32 的像素占比从 [24.29%](evidence/m17-flight-before.json) 降至 [5.89%](evidence/m17-flight-after.json)。该指标含相机运动与自然波动。720 m 俯视以遮挡和条纹的图像对比为准。
- **操纵**　实景版默认水平面三自由度、双侧差速推力假设、固定 60 Hz 积分。「环境」可设均匀流、切回简易驾驶，`I` 查看实时数据。[六组模拟与 CSV 摘要](evidence/m17-trials.json)只检验数值行为。参数未经实艇标定，风浪尚未施加载荷，未求解自由表面流场。
- **验证**　`pnpm.cmd test` 通过 42 项，`python tools/build-world/check.py` 匹配 1645 条地形接缝。`pnpm.cmd trials` 和 `node tests/m17-report.mjs` 验证六组 CSV 导出、试航播放和岸线地图。`pnpm.cmd review` 复核实拍对照页。桌面五种漫游模式、浏览器环境与编辑器、[离线装配和驾驶](evidence/m17-fitting.json)通过。
- **性能与构建**　`pnpm.cmd build` 只更新同一个 EXE，SHA-256 为 `345044df2c99003c350c9d1e15b2699fbb3cf47ef621fa4b2da88e0065fa2a60`。Intel Arc 140V、1920 × 1080、完整离线缓存。[三段各 10 秒锁帧](evidence/m17-locked.json)均约 30.0 FPS，最慢 33.8 ms。[单独贴水 60 秒](evidence/m17-water.json)不限帧约 60.0 FPS，最慢 21.9 ms。两项均无超过 50 ms 的帧，尚无长时间驾驶结论。原片和运行产物仅留本机。
- **下一步**　用更多侧视画面校正障碍端点，核实真实推进方式、载重、惯量和推力。以时间同步且获准使用的直航、滑停与左右回转数据辨识系数，另留航次评估误差。仍需复核台阶脚、对岸树根和坡脚。

## M16 楼前平台、近岸植被和航行涟漪

[打开当前程序](../out/SEU-Lake.exe) · [20 组离线对照](../out/SEU-Lake-Compare.html) · [12 秒试航](../out/m16/航行涟漪.mp4) · [素材索引](../assets/README.md) · [详情及复现步骤](M16.md)

- **界面与漫游**　左下角的场景标签、标题、注释、机位栏及手势提示已移除。保留数字键、无障碍状态和右下角地图署名。按 `4` 看对岸麦当劳，`7` 看临湖平台，`8` 看西岸草坡，`0` 看东岸砖径。界面采用东大标准色浅底方案。日夜、天气和现场材质独立控制。
- **场景**　实拍拟合分层店面、玻璃内侧金拱门、平台和楼梯，细分岸坡、树干、树冠、花带与泥岸。原有 15 张局部样本上增加 16 张。参照四段本机航拍，在水面上分别模拟反射波纹、短白浪和暗色扰动带。转向与停航后残波留在原处。仅作视觉演示。
- **资料**　[24 份本机原件](../assets/catalog.json)按湖区、艇体实拍、尾流和模型分组，改名前后 SHA-256 全部一致。已复核历史 M9 索引与 M11.2 母版摘要。Git 保留来源编号和路径映射，原片、模型、衍生图像和程序留在本机。详见[台账](ASSETS.md)。
- **误差**　[最终复核](evidence/m16-final.json)共 35 个标记。新增预留画面中，平台 14 个点的中位偏差 11.52 像素，标志 3 个点为 4.74 像素。17:44.75 北阶脚偏差 33.42 像素。自由机位下平台中位偏差略有回退。未确认米级、亚米级或 3A 外观。下一轮优先找侧向视差校正北阶脚、南缘、树根和坡脚，保持几何和碰撞一致。
- **验证**　`pnpm.cmd test` 通过 35 项，`python tools/build-world/check.py` 匹配 1645 条地形接缝。`pnpm.cmd test:m15` 校验历史版本，`node tests/m16-report.mjs` 检查 35 个标记与 23 个图像版本，无外部请求。另见[离线装配和驾驶](evidence/m16-fitting.json)、[全屏漫游](evidence/m16-tour.json)和[断点续传及机位保持](evidence/m16-hot.json)。
- **性能**　Intel Arc 140V、1920 × 1080、完整缓存。三段各 10 秒的锁帧路线[首次](evidence/m16-locked-first.json)为 28.4、30.0、30.0 FPS，第一段出现 1 次 566.3 毫秒长帧。[同一程序复测](evidence/m16-locked.json)三段均约 30.0 FPS，最慢 34.3 毫秒。[单独贴水镜头](evidence/m16-water.json)不限帧运行 60 秒，均值 60.0 FPS，最慢 22.1 毫秒。长帧原因未确定，仍需长时间带尾流的驾驶专项测试。
- **构建**　有本机素材时执行 `pnpm.cmd build`，更新未带版本号的 EXE，源代码用 Git 管理。此次程序 SHA-256 为 `91c0f4663fc6c9aec1e5576923b1fa100e94b0f5f3a3ba127550260036870385`。未公开发布。下文是历史记录。

## M15.2 冬季现场视频拟合

先打开[离线实拍对照页](../out/SEU-Lake-M15.html)，再运行[新版免安装程序](../out/SEU-Lake-M15.2.exe)。按 `8` 看西岸草坡，`6` 看桥，`7` 看临湖幕墙，`9` 看下行石阶，`0` 看东岸砖径。按 `H` 隐藏面板。详见 [M15 复核记录、证据与命令](M15.md)及[资源台账](ASSETS.md)。

- **场景**　从[新录的 19 分 59.62 秒视频](evidence/m15-video.json)提取 60 幅概览，西岸另取 232 幅做局部稀疏重建。视频确认主桥有三处拱孔、两座中墩，已同步修正模型和碰撞。新增临湖幕墙、两侧步道、楼前平台、入口石阶、花带和独立网栏。15 份局部表面样本只随本机版本使用。原片和归档未发布。
- **精度**　[86 个建模标记](evidence/m15-alignment.json)的中位偏差 4.56 像素。查看预留画面前[冻结 M15.1](evidence/m15-freeze.json)。11 个时刻中 3 个可计分，[16 个检查标记](evidence/m15-review.json)中位偏差 5.54 像素，最大 57.36 像素，位于 17:50 的平台南端。M15.2 根据复核作了修正，并用建模帧[调整水面、草地及树干](evidence/m15.2-tones.json)。新版本需换独立视角复测。无连续定位轨迹，实地精度及 3A 视觉目标尚未验收。
- **验证**　`pnpm.cmd test` 29 / 29 通过。9 段步道、转角内外栏杆、三孔试航、两中墩停车和 5 处放艇均检查。离线页 13 组画面、38 个版本视图和 16 个检查点可打开，无外部请求。M14 归档、M15.1、[M15.2 交付文件](evidence/m15.2-build.json)摘要均通过校验。
- **性能**　本机 Intel Arc 140V，离线精细艇，1920 × 1080。[桌面巡游](evidence/m15.2-tour.json)完成。[锁帧三段各 10 秒](evidence/m15.2-locked.json)均约 30 FPS，最慢 34.2 毫秒。[贴水 60 秒不限帧](evidence/m15.2-water.json)约 60 FPS，最慢 17.9 毫秒。主脚本仍有体积提示。
- **复现**　`node tools/m15/receipt.mjs` 核验原交付，`pnpm.cmd test:m15` 与 `pnpm.cmd test:m14` 检查当前页和历史页，`python tools/build-world/check.py` 检查地形。素材齐备后可在副本中运行 `pnpm.cmd build:m15`、`pnpm.cmd review:m15`，独立 WebView2 测量方式见 [M15](M15.md)。保留本机 `out/m14/verified` 和 `out/m15/verified`，历史再生成命令仅适用于对应源码。
- **下一项**　优先用多角度约束平台南端和台阶脚，再校正近景扶手、岸石和树位。对未核实的建筑背面、东岸设施纵向位置和相对水位保留推测标记。后续另选未参与修正的镜头验证。

## 上一轮 · M9 至 M14

**M9 至 M14 三线首轮复核已完成。** 先看[离线实景复核页](../out/SEU-Lake-M14.html)，再打开 [M13 试航程序](../out/SEU-Lake-M13.exe)。[回退到 M12](../out/SEU-Lake-M12.exe) · [本机资源清单](../out/m14/manifest.json) · [M13 全湖实施](M13.md) · [M14 复核及修正顺序](M14.md)。M14 使用同一份 M13 EXE。仍属内部试验，原版、现场影像和本机母版保留。尚未达到 3A 写实或米级验收目标。

- **A 线**　[分区检查](evidence/m13-coverage.json)覆盖 168 个分区、1,645 条接缝、17 段桥面和 280 条外墙边中点。移岸 2 米仅更新 4 区，增量与全量一致。可连续通过的分区边界抽样有 891 条步行短段和 112 条航迹。另保留南侧步行区边界靠水和 6 个道路样点碰墙的记录。没有独立平面或高程检查点。
- **B 线**　[隔离目录安装及回退](evidence/m13-install.json)记录五次启动。首次离线中等艇，运行 `pnpm.cmd assets` 经本机服务校验后下一次启用精细艇。用 17 号、绑前盖的圆盘、55° 和树高 12 米检查重开与换版，默认盖上无设备。[断网与坏块](evidence/m13-cache.json)、[开发热刷新](evidence/m13-hot.json)、[正式版本恢复](evidence/m13-recovery.json)、[装配](evidence/m13-fitting.json)、[桌面巡游](evidence/m13-tour.json)通过。实艇设备尺寸与开盖限位仍待核实。
- **C 线**　全湖树群、岸边草石与次桥加入距离裁剪和分季节外观。[冻结清单](evidence/m14-freeze.json)锁定 57 项输入，再抽取[第 37 秒](evidence/m14-holdout.json)。有效固定参照 0 / 7，仅作草坡、栅栏、树列与芦苇的定性记录。[实拍对照与试航](evidence/m14-gallery.json)复用原位置，19 个检查观测投影中位偏差 2.10%，最大 17.92%，视觉需返工。页面含 41 张图、37 个视图和 31 个一分钟测量段，[离线验收](evidence/m14-review.json)记录移动与桌面布局。
- **性能需复查**　接电 Intel Arc 140V，WebView2 / D3D11，精细档 1920 × 1080。M13 四次换版试验中页面就绪约 2.37 至 2.57 秒。[不限帧](evidence/m13-routes.json)和[天气压力](evidence/m13-stress.json)共 12 段 P95 最高 16.9 毫秒。[锁帧首测](evidence/m13-locked.json)8 / 9 通过，第二轮贴水 26.17 FPS，最慢 1,811.4 毫秒。[另存复测](evidence/m13-locked-repeat.json)9 / 9 通过，均约 30 FPS，最慢 34.5 毫秒。原始长帧原因未明。[汇总](evidence/m13-performance.json)保留 78,983 个帧间隔对应的统计。
- **复现**　`pnpm.cmd build:m13`、`pnpm.cmd test`（25 项）、`python tools/build-world/check.py`、`pnpm.cmd test:m13` 所列检查、`node tests/m13-install.mjs`、`node tests/tour.mjs --m13`、`node tests/bench.mjs locked --m13 --repeat`。桌面隔离目录及其余测量命令见 [M13](M13.md)。冻结后在原本机文件上用 `pnpm.cmd m14` 重生成或 `pnpm.cmd test:m14` 只检查。M9 至 M11 离线页、TypeScript 及 Rust 格式复核通过。Vite 仍提示主文件超过 500 kB。
- **可重复性**　复核浏览器固定雨滴初始随机序列，桌面版维持正常变化。[连续运行两次](evidence/m14-repeat.json)后 41 张图与完整页面摘要一致。未发现原始照片、视频、艇模、母版或 EXE 进入版本跟踪。
- **下一项**　优先处理四帧均偏离的翼楼角和台阶脚，调整贴水返岸两石、桥接坡、冬季树列和雾中深色碎点。若把第 37 秒用于调图，下轮验收换留出视角。今后保留本轮冻结数据和可回退程序，另用新版本号。

## 历史记录

**M12 已接入精修艇和装配工作台。** [试航程序](../out/SEU-Lake-M12.exe) · [离线图册](../out/SEU-Lake-M12.html) · [操作与复现](M12.md)。`west-m12.1` 内置 `usv-m11.2` 精细模型，首次离线可驾驶。原版及 M10、M11 保留。项目未公开。

- A 线[回放](evidence/m12-trace.json)记录 18 段轨迹。飞行转俯视的观察点初测出画 9 帧。修正后六段连续切换均为 0 帧，未检出穿地、入墙或穿墩。独立过桥测试切入时仍有约 7.65° 的单帧最大转角。
- B 线[运动](evidence/m12-motion.json)通过四处试放、三处拒绝和 30、60、144 FPS 同序列回归。[装配](evidence/m12-fitting.json)验证移动、旋转、开盖、贴合绑定、解绑、编号、换件、导入导出和断网重开。个人方案与场景缓存分开保存。船体采用五圆盘近似，吃水暂取约 0.14 米，姿态与干涉结果不代表实艇。
- C 线[镜像纹理](evidence/m12-trace.json)在隐藏树群、艇身及桥拱时均有变化，物体复原后四组像素均一致。未核实桥跨、岸线、翼楼、冬夏石心，独立地理检查点仍为 0，35 至 39 秒留出段未参与。
- 已逐项运行 `node tools/m12/motion.mjs`、`node tools/m12/trace.mjs`、`pnpm.cmd build:m12`、`pnpm.cmd test:m12`、`pnpm.cmd test`（22 项）、`python tools/build-world/check.py`、`node tests/preview.mjs --m12 --editor --tour --weather` 和 [`node tests/tour.mjs --m12`](evidence/m12-tour.json)。离线图册 24 张切图通过，Vite 仍提示主文件超过 500 kB。
- Arc 140V、1920 × 1080、完整缓存离线。[贴水 60 秒](evidence/m12-water.json)平均 60 FPS，P95 16.8 毫秒，最慢 25.1 毫秒。[锁帧三段各 10 秒](evidence/m12-locked.json)均约 30 FPS，P95 33.4 至 33.5 毫秒，最慢 35.8 毫秒。命令为 `node tests/bench.mjs water --m12` 与 `node tests/bench.mjs locked --m12`。短测不覆盖装配面板或长时驾驶。

**下一项 M13。** 分区接缝和全湖通行复核，扩展岸景、缓存与个人数据回归，延长精细画质性能检查。

## M11 历史基线 · 2026-12-14

**M11 同机位材质、通用艇静态检查和桌面回归已完成。** [桌面试验](../out/SEU-Lake-M11.exe) · [实景对照](../out/SEU-Lake-M11.html) · [通用艇检查](../out/SEU-Lake-M11-Boat.html) · [复现说明](M11.md)。场景 `west-m11.2`，艇模 `usv-m11.2`。独立桌面版仍驾驶演示艇。

- A 线[五组灰模和材质图](evidence/m11-frames.json)共用 M10 相机与地面断面。三张实拍对应的 14 个区域平均亮度绝对差由 [32.9](evidence/m11-initial-tones.json) 降到 [9.4](evidence/m11-tones.json)，按 0 至 255 计。用于调色，不能独立评分。图像配准仍未过初筛，没有独立地理检查点。留出段未用。
- B 线补齐石面、坡地、泥路、草叶与浅水过渡。[艇模](evidence/m11-boat.json)有 10 个具名部件，三档尺寸一致到约 1 毫米。艇壳标称 1.10 米，含突出件模型约长 1.16 米、宽 0.55 米，实艇宽度量取位置待核。默认设备均不随盖。精细档按 1° 步长扫查，前盖约 94°、后盖约 62° 首次可能触及设备。预览警告保留自由调整，实艇开角未知。
- C 线增加拱底阴影、栏杆、灯、玻璃分格和推测远楼。围栏在同一坐标阻挡步行。夏季水口和远楼偏暗，冬季楼体倒影偏亮。台阶脚、翼楼、树列、石心和岸水接触仍需复核。详见[来源台账](ASSETS.md)。
- 已运行 `pnpm.cmd m11 --repeat`，重复导出后母版和三档 GLB 摘要一致，断网页面、手机布局及独立设备检查通过。`pnpm.cmd test` 18 项通过。`pnpm.cmd test:m10`、`pnpm.cmd build:m11`、`node tests/preview.mjs --m11 --editor --tour --weather` 和 [`node tests/tour.mjs --m11`](evidence/m11-tour.json) 通过。Vite 仍提示主文件超过 500 kB。
- Arc 140V、1920 × 1080、完整缓存离线。[最终版贴水 60 秒](evidence/m11-water.json)平均 60 FPS，P95 16.8 毫秒，最慢 21.8 毫秒。[锁帧三段各 10 秒](evidence/m11-locked.json)均为 30 FPS，P95 33.5 毫秒，最慢 36.2 毫秒。命令分别为 `node tests/bench.mjs water --m11` 和 `node tests/bench.mjs locked --m11`。早期 11.1 [首次测试](evidence/m11-water-first.json)记录 2 帧超过 50 毫秒，最慢 150 毫秒，[复跑](evidence/m11-water-repeat.json)最慢 18.3 毫秒，原因未确定。短测不能证明所有路线和时长稳定。

**下一项 M12。** 新艇外廓驱动放艇和碰撞，装配与开盖接入应用，检查四处放艇、不同帧率下的轨迹和过桥回望。

## M10 历史基线 · 2026-12-14

**M10 已完成三线简模联调，实景偏差仍需修正。** [运行西岸试验版](../out/SEU-Lake-M10.exe) · [13 个视角离线对照](../out/SEU-Lake-M10.html) · [复现与验收记录](M10.md) · [结构层决策](decisions/0003-west-reconstruction.md)。版本 `west-m10.1`，原 V0.1 和场景包 2026.12.2 保留。实拍仅限本机查看。

- A 线用冬季 4 帧共同估计相机与桥楼结构。[配准记录](evidence/m10-fit.json)中，28 次拟合观测的偏差中位数占画宽 0.18%，19 次复核观测为 2.10%，最大 17.92% 集中在侧翼候选楼角。复核未达初筛要求，独立地理检查点为 0。保留三跨、四跨和原楼廓假设。室外视频第 35 至 39 秒仍留出。
- B 线接通步道、三条坡面断面、两石、水线、放艇与碰撞。西岸三处均可步行止步、放艇后驶离。临时移岸 2 米时，渲染、地图、站立、放艇与碰撞同步改变。4 个分块的增量重建、全量重建与恢复检查通过，见[空间记录](evidence/m10-spatial.json)。夏冬两石的对应关系未确定，驾驶艇仍沿用演示模型。
- C 线用同一套桥轴和墩位生成桥面、拱券、坡道及碰撞。4 个候选孔中心可驶通，正对 3 个内墩会停船。玻璃立面和台阶为推测层，仅标出餐厅方向。按 `5` 恢复冬季桥楼机位，不改变环境时钟。
- 已运行 `pnpm.cmd m10`、`pnpm.cmd test`（15 项通过）、`pnpm.cmd build:m10`、`node tests/preview.mjs --m10 --editor --tour` 和 `node tests/tour.mjs --m10`。47 个桥楼观测和 8 个石心观测的相机重投影一致。编辑器在实例重排后仍可选回原树。Vite 仍提示主文件超过 500 kB。
- [实机漫游](evidence/m10-tour.json)和性能测量使用 Arc 140V、1920 × 1080、完整离线缓存。最终 EXE 的 `node tests/bench.mjs water --m10` [贴水 60 秒](evidence/m10-water.json)平均 60.0 FPS，P95 16.9 毫秒，最慢 17.7 毫秒。`node tests/bench.mjs locked --m10` [锁 30 FPS](evidence/m10-locked.json)三条路线各 10 秒，平均均约 30 FPS，P95 33.5 至 33.6 毫秒，最慢 34.4 毫秒。未观察到超过 50 毫秒的帧。

**下一项 M11。** 固定相机、画幅和光照做轮廓与材质双重对照。复核侧翼、台阶脚和冬夏石心。按真实艇照打磨通用艇并保留母版、部件表和分级模型。静态朝向、尺寸、舱盖和设备核对后再接入驾驶。

## M9 历史基线 · 2026-12-14

**M9 三线基线与样件已通过本机检查。** [打开离线对照页](../out/SEU-Lake-M9.html) · [复现说明](M9.md) · [复拍与试载证据](evidence/m9-capture.json) · [实机基线](evidence/m9-routes.json)。当前版本 `west-m9.3`，V0.1 EXE 和正式场景包保持原样。按用户新决定，实景还原优先于日志回放。

- A 线已建立 5 个候选机位和 24 组图像标注。重载后相机矩阵与 PNG 一致。13 个位置重复取点的中位差占画面宽度 0.224%。室外视频 35 至 39 秒留出。独立地理检查点仍为 0。
- B 线已用 Blender 建出西岸水口和通用艇静态样件，设备离开舱盖独立建模。按 1.10 米等比取原艇截面，0.48 米含义及开盖角度未核实。基础艇和优化原型均完成隔离缓存复读。带贴图原型仅使用实验解码器，尚未替换驾驶艇。
- C 线已核对夏冬远景线索，生成拱桥与退台立面的局部样件，支持岸上和艇上模拟视高。桥跨数、楼桥间距、餐厅范围及坡岸位置均属推测。样件没有进入正式碰撞。
- 本机执行 `pnpm.cmd m9` 可重建对照页并断网检查。再次生成后 3 份母版 SHA-256 不变。`pnpm.cmd test`、`pnpm.cmd frontend`、`python tools/build-world/check.py`、`node tests/recovery.mjs` 及其 `--dev` 变体通过。Vite 仍提示主文件超过 500 kB。
- `node tests/bench.mjs routes --m9` 对原版 1080p 跑完九段长测，P95 为 16.8 至 16.9 毫秒，最慢 30.2 毫秒，无超过 50 毫秒的帧。独立样件并入全湖后需重新测量。

资料与分发条件见[素材台账](ASSETS.md)。

## V0.1 历史基线 · 2026-12-13

**M8 内部交付。** 程序 0.1.0，资源包 2026.12.2。当前提交用 `git log -1 --oneline -- docs/STATUS.md` 定位。下方依次保留早期记录。M3 与 M4 共同提交，其余按节点提交。双击 out/SEU-Lake.exe，或按 [README](../README.md) 重建。完整结果见 [分项验收](ACCEPTANCE.md)、[版本清单](evidence/release.json) 与 [恢复流程](WORKFLOW.md)。

## 历史记录

**M0 已完成。** 当前里程碑提交可用 `git log -1 --oneline -- docs/STATUS.md` 定位。Windows x64，程序版本 0.1.0-m0，场景 m0.1。内部开发，未发布。可直接启动 out/SEU-Lake.exe。

## 已验证

- 当前中文路径下锁定 pnpm 和 Cargo 依赖，构建目录与 Git 隔离。Node.js 24.14.0、pnpm 10.34.9、Rust 1.96.0、VS Build Tools 2022、WebView2 158。Blender 5.1 已检测，未参与预览制作。
- `pnpm.cmd test` 验证本机服务只监听回环地址、清单哈希、路径和来源限制、端口冲突及关闭后重新绑定。
- `pnpm.cmd dev --smoke` 验证一键开发模式和自动退出。结束后检查 1420 和 47163 无监听。
- `pnpm.cmd build` 通过 TypeScript、Vite 和 Rust 发布构建。Vite 提示主 JS 超过 500 kB，包含 Three.js，后续按功能拆分，当前不阻塞构建。
- `pnpm.cmd test:preview` 验证已构建的网页入口、鼠标释放和视角切换。截图位于 out/west.png、out/above.png。
- `pnpm.cmd test:desktop` 在独立中文目录执行同一 EXE，自动调用退出按钮。开启服务后读取并校验清单，关闭服务后使用内置示意参数。两种模式均全屏运行，实际 WebView2 使用 Arc 140V D3D11，1920 × 1080，着色器及 GL 检查通过。[启动帧样本](evidence/m0.json) 均约 60 FPS，P95 约 16.8 ms。跳过前 12 帧后仅采 60 个帧间隔，未测试持续负载。

## 边界与下一步

M0 仅有三个观察镜位和静态示意地理布局。没有实测坐标、真实岸线、步行驾驶、完整天气、编辑器或正式离线资源缓存。独立程序的内置预览不能证明后续资源下载与断点续传已实现。

下一项 M1 从固定米制测试岸段、地理数据来源台账、局部坐标和往返测试开始。地理证据待补，西岸草坡、对岸湖滨餐厅仅是候选线索。真实位置未确认前不设置已核实下水点。随后以同一数据生成整湖粗地形、俯视图及碰撞边界，验证局部重建。

## M1 · 2026.12-m1

本地工程以每个里程碑的 docs/STATUS.md 提交定位。运行 python tools/build-world/build.py 更新地形，再运行 python tools/build-world/check.py 和 pnpm.cmd test。开发环境 Python + Shapely 2.2.0。pnpm.cmd frontend 后 pnpm.cmd test:preview 输出 out/west.png、out/above.png。M0 技术样例保留在 e55485b。

168 区共 12552 个地形三角形，1645 条内部分界边完全配对。相对源多边形的面积舍入差 −0.05582 平方米。临时将西岸一点向东移 2 米，重建 4 区，结果与全量生成逐字节相同。3-4-5 米验证、全图 11 米网格、水岸及桥面抽检通过。首版俯视能看到地形外边界，路段局部被地形遮挡。动态绕湖检查纳入 M2 路线。下一步先做西岸细节与性能试验。

## M2 · 基于 c061cfc 的西岸试验

pnpm.cmd build 后 node tests/bench.mjs effects，实机 WebView2 Arc 140V 1080p，四组每次预热两秒取五秒，依次全开、停反射更新、隐藏植被、关闭阴影。均约 60 FPS、P95 16.8 ms、零帧超过 50 ms。见 evidence/effects.json 的几何体、纹理、三角形计数，仅代表短测，显示刷新上限下无法排列成本。node tests/preview.mjs --effects 另存 out/effect-0 至 3，独立软件渲染。pnpm.cmd test 验证位置修正、删除冲突、失配保留和恢复。场景仍显程序化，拟真度未验收。保留全效果，下一步 M3 接入室外探索、桥面、建筑精修和绕湖路线。持续性能留给 M8。

## M3 / M4 · 室外与演示艇联合集成

Blender 5.1 用 --background --factory-startup --python tools/build-world/models.py 重建模型。pnpm.cmd test 逐段检查湖岸、两江北路桥、九曲桥，修复投影超出桥段导致的高度突跳。测试方池触岸、倒车、斜向滑动、桥墩、离艇减速，30/60/144 Hz 输入重放终点及航向完全一致。pnpm.cmd frontend 后 node tests/preview.mjs --tour 保存 out 中的漫游和艇载视图。依赖同一镜头与输入循环，两节点合并提交。西岸放艇仍为虚拟，碰撞为圆形包络，未模拟水动力，未逐处确认台阶与桥梁实景。下一步 M5 昼夜季节天气。

## M5 · 独立环境时钟

按 [NOAA 太阳位置近似公式](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) 计算 UTC+8 南京太阳方向，未校正折射。pnpm.cmd test 通过春分方向与冬夏至高度检查。pnpm.cmd frontend 后 node tests/preview.mjs --weather 生成 out/spring.png、autumn.png、winter.png、rain.png、fog.png。昼夜使用独立时钟，风浪仅影响渲染。季节为程序化色彩和枝叶密度，天气为人工选择。下一步 M6 本地编辑。

## M6 · 本地植被修正

pnpm.cmd frontend 后 node tests/preview.mjs --editor 验证样树改高、半径 50 米重建、下载 JSON、冲突取消、确认覆盖、恢复备份、刷新保留和还原。pnpm.cmd test 验证不同属性合并和失配。个人修改存于当前 WebView 来源的 localStorage，独立于场景缓存。仅树木开放编辑，地形与建筑源修改使用离线管线。正式数据不会自动接收个人修改。下一步 M7 分块场景缓存。

## M7 · 内部场景包 2026.12.1

pnpm.cmd build、pnpm.cmd test:desktop 通过独立目录在线校验及离线缓存启动。node tests/recovery.mjs 与 node tests/recovery.mjs --dev 覆盖首次离线、下载中断、续传、校验失败、版本不兼容、旧版保留、清缓存保留树位修改、视觉刷新与空间重载提示。见 evidence/desktop.json、recovery.json、hot.json。首次 terrain.bin 第 2 块中断，重新加载后从该块开始。node tests/bench.mjs stress 三段短测见 evidence/stress.json。服务仅回环，校验用于传输完整性。离线内置基底比等待网络多占用约 1.6 MB 原始资源。下一步 M8 正式构建长测与交付。

## M8 · 联调验收

最终的 pnpm.cmd test、pnpm.cmd build、pnpm.cmd test:desktop、node tests/tour.mjs 和 node tests/bench.mjs 的 routes、water、locked、stress、effects 五种测试见 evidence。重新运行 node tests/preview.mjs --editor --tour --weather --effects，生成 out 画面对照。node tools/report.mjs 将实机数据和截图汇入 out/SEU-Lake-report.html，node tests/report.mjs 验证。out/blender 有可编辑工程，生成方式见 WORKFLOW.md。

初版长测在高系统负载下失败，详见 routes-initial.json。简化植被后完整复跑九段通过 P95 初筛，第一轮贴水有 25 帧超过 50 ms。锁定 30 FPS 短测未见超过 50 ms 的帧。保留 Vite 大包提示和 Blender 5.1 材质 API 弃用提示。还需提高植被、坡岸与立面的实景可信度，补地理检核点与西岸实证。内部软件节点结束，未授权对外发布。下一阶段研究从获准的样例日志和只读实验回放着手，实测资料与视觉提升独立推进。
