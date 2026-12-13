# SEU Lake · 九龙湖实验水域

基于 Three.js、Vite、TypeScript、Tauri 2 和 Rust 的 Windows 桌面工程。当前为 **M0 技术预览**。水面、岸坡、植被、对岸建筑和天空全部由程序创建，供渲染与工程验证使用。它们没有对齐实地坐标，不用于实验定位、导航或测量。

## 运行

双击本机构建产物 [out/SEU-Lake.exe](out/SEU-Lake.exe)。需要 Windows WebView2 运行环境和 WebGL 2。默认全屏，右上角 × 或 Alt+F4 退出。单独运行 EXE 时使用内置示意参数。无需安装 Node.js 或手动启动资源服务。

- 点击左下角视角或按 1、2、3 切换西岸、贴水、俯瞰。三个镜位用于渲染测试。
- 按住鼠标拖动环视，滚轮调整视野，R 复位。Esc 释放鼠标并关闭信息面板。
- 按 I 或点击右上角波形按钮查看 GPU、分辨率和帧时间。首次采样完成后显示数据。

## 开发与验收

在仓库根目录用 PowerShell 执行。开发环境记录见 [交接页](docs/STATUS.md)。首次构建需要下载依赖并编译 Rust，耗时较长。锁文件随工程保存。

```powershell
pnpm.cmd install --frozen-lockfile
pnpm.cmd dev
```

启动器会开启 127.0.0.1:47163 的资源服务和 127.0.0.1:1420 的 Vite，然后启动桌面窗口。关闭窗口会退出开发服务。若端口已占用，按提示检查已有实例。

| 命令 | 用途 |
| --- | --- |
| `pnpm.cmd test` | 校验清单、访问限制、端口冲突与释放 |
| `pnpm.cmd build` | 类型检查、打包前端、Cargo 锁定构建并复制免安装 EXE 到 out |
| `pnpm.cmd test:preview` | 构建后使用本机 Edge 检查视角、鼠标与渲染，生成 out/west.png 和 out/above.png |
| `pnpm.cmd test:desktop` | 构建后在独立目录运行两次 EXE，测试有服务与无服务启动并更新 docs/evidence/m0.json |
| `pnpm.cmd dev --smoke` | 开发模式自动采样后通过退出按钮关闭 |
| `pnpm.cmd assets` | 单独提供清单，供已构建的 EXE 验证 |

诊断记录在 `%LOCALAPPDATA%\org.seulake.desktop\startup.jsonl`。WebView2 记录的是短时间浏览器帧间隔，不能代替持续性能验收。预览测试采用无头浏览器，不用于测量设备帧率。

## 项目资料

- [需求简报](https://chatgpt.com/space/page_f78b577663d08191b3c34f02c1d21106)
- [里程碑与验收清单](https://chatgpt.com/space/page_a93c99c21fb0819197fab33cb086d054)
- [技术选择](docs/decisions/0001-m0.md) · [素材与数据](docs/ASSETS.md)

开发期间仅在本地维护。完成全部开发后再评估公开范围、权利与合规条件。
