# SEU Lake · 九龙湖实验水域

**V0.1 内部试用版**　Three.js · TypeScript · Vite · Tauri 2 · Blender 5.1

双击 [SEU-Lake.exe](out/SEU-Lake.exe) 打开。Windows x64 需要 WebView2 和 WebGL 2。默认全屏，右上角 × 或 Alt+F4 退出。单个 EXE 包含离线场景，可独立放到空目录运行。构建产物只留在本机。

场景以东南大学九龙湖校区西北角校内湖为中心，用地图轮廓搭出整湖及岸外约 200 米范围。**西岸草坡和对岸餐厅为推测复原，所有放艇均为虚拟操作。** 地图来源 © OpenStreetMap contributors，[ODbL 1.0](https://www.openstreetmap.org/copyright)。2026 是更新目标年，地图和模型不能证明当年实景或测量精度。请勿用于导航、测量或实艇控制。

## 第一次体验

1. 在西岸拖动鼠标看向水面。点左上「步行」，靠近岸边后点「此处虚拟放艇」。也可直接点「驾驶」，第一次会在观察目标附近寻找可用水面。
2. W 加速、S 减速或倒车，A / D 转向，V 切换艇载和跟随视角。切到「飞行」后艇会减速直至停止。切回驾驶会返回原艇。「重新放艇」会重新寻找可用水面。
3. 按 3 看整湖，点击地标居中。按 4 看对岸建筑。点击「电影」可选西岸漫步、贴水巡游和高空绕湖。
4. 打开「环境」，选日期和时间、天气、风浪、画质或帧率。默认暂停在夏季清晨。点「此刻」切到南京时间。时间倍率只影响环境，暂停后仍可航行。
5. 按 1 返回西岸。打开「编辑」，点树或选西岸样树，修改东向、南向、高度或叶色，点「保存修正」。可重建附近 50 米、移除、从记录列表撤销、导出 JSON。导入按属性合并，冲突逐项选择。最后确认前可取消，确认后可恢复上一份导入备份。

| 操作 | 控制 |
| --- | --- |
| 固定镜位 | 1 西岸，2 贴水，3 全湖，4 对岸。R 回到最近的固定镜位 |
| 步行 | WASD，左 Shift 快走，拖动环视。岸边及建筑外墙止步 |
| 飞行 | WASD 平移，E 升 Q 降，左 Shift 加速，拖动环视、滚轮改视野 |
| 正交俯视 | 北向上，拖动或 WASD 平移，滚轮缩放。点击艇位返回驾驶 |
| 界面 | I 查看采样信息，H 隐藏或恢复界面，Esc 关闭面板并释放鼠标 |
| 画质 | 节能限制至 720p 并停用动态反射，精细限制至 1080p，超清最高 4K 并在重启后加大反射纹理。上限还取决于实际窗口分辨率 |

## 本地开发

在根目录用 PowerShell 执行。依赖见 [交接记录](docs/STATUS.md)。首次需要下载 Node 和 Rust 依赖。Rust 使用 MSVC 工具链。

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

开发启动器自动运行本机资源服务、Vite 与桌面应用。关闭桌面会退出两个服务。端口只监听 127.0.0.1，Vite 使用 1420，资源服务使用 47163。只用 EXE 时可单独执行 `pnpm.cmd assets`。开发版和正式版的 WebView 来源不同，跨环境移植个人修正请使用导入导出。

| 命令 | 作用 |
| --- | --- |
| `pnpm.cmd build` | 检查类型、构建 Vite、锁定 Cargo 依赖，复制 EXE 到 out。运行前退出旧进程 |
| `pnpm.cmd test` | 几何、道路、船体、太阳、合并和服务回归 |
| `python tools/build-world/check.py` | 检查地形接缝、面积及改岸后增量与全量一致性 |
| `node tests/preview.mjs --editor --tour --weather --effects` | 前端构建后使用 Edge 截图和交互回归，输出到 out |
| `node tests/recovery.mjs` 与加 `--dev` 的变体 | 中断恢复、旧包保护、热更新。依次执行，不能占用开发端口 |
| `pnpm.cmd test:desktop` | 独立启动，覆盖同名 EXE 后关闭服务再启动 |
| `node tests/tour.mjs` | 实机全屏自动走通模式、季节、天气、编辑。个人树位测试使用独立键 |
| `node tests/bench.mjs routes` | 接电后执行约 9 分钟实机路线。可将 routes 换成 locked、stress 或 effects 执行短测 |

测试单独执行，桌面性能以 WebView2 实机为准。日志位于 `%LOCALAPPDATA%\org.seulake.desktop\startup.jsonl`。硬件和画质相同也可能受其他负载影响。

## 本机报告

[打开离线交互报告](out/SEU-Lake-report.html) 可切换 11 个观察画面，并展开性能数据。测试全部完成后，以 `node tools/report.mjs` 生成报告和 [版本校验清单](docs/evidence/release.json)，再以 `node tests/report.mjs` 检查。画面由 Edge 预览采集，性能由桌面程序采集。报告是本地文件，未发布到网络。

## 工程资料

[制作、维护和回退](docs/WORKFLOW.md) · [内部验收](docs/ACCEPTANCE.md) · [素材台账](docs/ASSETS.md) · [交接](docs/STATUS.md) · [需求简报](https://chatgpt.com/space/page_f78b577663d08191b3c34f02c1d21106) · [开发路线图](https://chatgpt.com/space/page_a93c99c21fb0819197fab33cb086d054)

本版本没有公开发布，也未接入实艇。后续研究顺序为实验回放、物理校验、实艇只读同步，最后统一核对开源范围及发布条件。
