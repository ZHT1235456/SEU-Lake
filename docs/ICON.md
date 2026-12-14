# SEU Lake 应用图标

2026-12-14，使用 ImageGen 技能的内置图像生成工具。无输入素材。绿色背景、白色俯视艇与双道尾迹为本项目生成的图形。原始透明 PNG 随项目留存。Tauri CLI 输出多分辨率 Windows ICO 和 128 像素的界面图标。图标仅作应用标识，未经校方认证。公开许可待发布时评估。

- [透明原图](../apps/desktop/src-tauri/icons/seu-lake.png)
- [Windows 资源](../apps/desktop/src-tauri/icons/seu-lake.ico)
- [界面与网页图标](../apps/desktop/src/seu-lake.png)

```powershell
pnpm.cmd exec tauri icon apps/desktop/src-tauri/icons/seu-lake.png -o out/m18/icons
Copy-Item -LiteralPath out/m18/icons/icon.ico -Destination apps/desktop/src-tauri/icons/seu-lake.ico
Copy-Item -LiteralPath out/m18/icons/128x128.png -Destination apps/desktop/src/seu-lake.png
```

## 最终提示词

```text
Use case: logo-brand
Asset type: One original 1024x1024 Windows application icon for SEU Lake, a university digital twin for experimental autonomous surface boats on a campus lake. Transparent outside the tile.
Primary request: Design an iconic, exceptionally clean and dynamic modern mark. Bold white silhouette of a compact pointed unmanned survey boat seen from directly above, heading diagonally up-right. Its two curving white wakes trail down-left and sweep around in an elegant geometric double wave, suggesting the letter S and a lake. A single simple green inset in the bow indicates a deck hatch. Turn the boat and wave into one clever, striking, instantly readable negative space symbol with graceful tapering arcs. Substantial strokes, strong contrast, distinctive even at 24 pixels.
Composition: one centered saturated campus leaf-green rounded square app tile with smoothly rounded corners, nearly filling the canvas with just 4 percent clear alpha margin around the outside. White symbol large, well balanced, purposeful negative space. Straight-on flat icon, crisp professional vector-like edges. Restrained polished gradient from fresh apple leaf green to rich university green #4c7d2c with a delicate top edge glint, simple white symbol. No yellow, no teal, no black, no text, no lettering, no border, no photography, no scenery, no tiny lines, no decorations or surrounding objects, no drop shadow, no mockup, no extra icons. Truly transparent outside the rounded tile.
```
