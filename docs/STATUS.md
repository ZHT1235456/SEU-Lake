# 开发交接 · 2026-12-13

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
