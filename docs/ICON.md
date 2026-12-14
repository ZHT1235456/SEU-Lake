# SEU Lake 透明应用图标

2026-12-14 使用 ImageGen 技能的内置工具编辑 M18 的本项目图标。保留斜向艇体和两道弯曲水纹，去掉圆角方底，艇体和水纹改成绿色。舱口及图形外部使用真实透明通道。仅用于 Windows 程序图标和浏览器标签页。三维界面采用文字按钮。该图标未经校方认证，公开许可待发布时评估。

- [ImageGen 原始透明 PNG](../apps/desktop/src-tauri/icons/seu-lake.png)
- [Windows 多尺寸 ICO](../apps/desktop/src-tauri/icons/seu-lake.ico)
- [网页标签图标](../apps/desktop/src/seu-lake.png)
- [透明度和尺寸检查](evidence/m19-icon.json) · [深浅背景预览](../out/m19/icon-check.png)

```powershell
pnpm.cmd exec tauri icon apps/desktop/src-tauri/icons/seu-lake.png -o out/m19/icons
Copy-Item -LiteralPath out/m19/icons/icon.ico -Destination apps/desktop/src-tauri/icons/seu-lake.ico
Copy-Item -LiteralPath out/m19/icons/128x128.png -Destination apps/desktop/src/seu-lake.png
pnpm.cmd build
node tools/m19/icon.mjs
```

## 最终提示词

编辑输入为 Git 提交 `a1f9560` 中的 `apps/desktop/src-tauri/icons/seu-lake.png`。未使用现场素材。

```text
Edit this existing SEU Lake application icon for a Windows executable. Keep the same simple bold, clean graphic of a survey boat pointing diagonally up-right with an open hatch and two elegant S-shaped curving wakes. Remove the green square tile entirely, including all backing, square corners, shadows and glow. Only the boat silhouette and those two flowing wave strokes should remain. Recolor the three previously white shapes in a rich university leaf green #4c7d2c with a restrained fresh spring-green highlight on the upper portions, an extremely slim clean ivory keyline for contrast on dark wallpaper. The little window is an empty transparent cutout. Flat, crisp, vector-like. The background and spaces between elements have genuine zero-alpha transparency. No solid background of any color, no badge, no container, no letters, no text, no drop shadow, no outline around the canvas. Square image, center the mark, let it fill about 89% of the width and height with clear alpha margins.
```
