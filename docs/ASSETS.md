# 资源台账

| 资源 | 来源和用途 | 精度与分发 |
| --- | --- | --- |
| scenes/seu-lake/preview.json | M0 手工设定的种子、示意半径与树木数 | 无地理参考，禁止用作测绘依据 |
| apps/desktop/src/scene.ts | 程序生成的岸线、建筑、植被、天空、法线贴图 | 仅作内部渲染试验 |
| Three.js Water | three 依赖自带的水面组件 | 按依赖许可保留声明，发布前复核 |
| apps/desktop/src-tauri/icons/icon.ico | tools/icon.mjs 生成的应用图标 | 工程原创图形 |

M0 没有纳入校方图片、地图瓦片、航迹或实测数据。M1 加入每项新资料时记录来源网址、采集日期、参考系、高程基准、定位证据、使用范围、衍生资产和发布条件。

## 全湖基底 · 2026-12-13

[© OpenStreetMap contributors，ODbL 1.0](https://www.openstreetmap.org/copyright) · [校内湖面 332131128](https://www.openstreetmap.org/way/332131128)。assets/source/osm.json 保留地图 API 请求网址、响应摘要、所需要素坐标与版本。原 XML 留在本机 out，使用 python tools/build-world/import_osm.py 提取。衍生地图数据库及地形须保留来源并按 ODbL 复核，暂不对外发布。仅用矢量，未使用影像。

WGS84 东经 118.810°、北纬 31.894° 为原点，局部椭球一阶近似，X 东 Y 上 Z 南，单位米，假定水位为零。湖岸 way 修改于 2022-05-03，节点可另有更新。道路、建筑占地来自地图，无法确认现状完整性。高程、植被、桥梁结构、路宽及缺省楼高为合成值。东侧 1056927538 为新大楼轮廓，餐厅具体位置和立面待核实。西岸 (−86,185) 为观察建议点，未核实下水点。没有独立检核点，水平和高程精度未知。

tools/build-world/models.py 使用 Blender 5.1 米制场景生成 east.glb 和 launch.glb，分别为沿 1056927538 西侧的推测外立面和原创双体演示艇。导出检查内嵌材质、无外链、场景原点，艇长 1.55 米宽 0.887 米。植被、天空、草叶、路灯与泥地纹理均为自编规则生成，树位未实测。
