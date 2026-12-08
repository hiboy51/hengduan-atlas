# 横断山脉地理图集

可离线浏览的三维科普图集。山系、河流和剖面使用真实高程构成的模拟地形，景点、山峰、湖泊与冰川在卫星近景中探索。当前收录 39 处地标和 18 个近景地形区。

## 运行

需要 Python 3.9 或更新版本。构建过程无需联网。

```sh
python3 scripts/build.py
python3 scripts/check.py
```

用浏览器打开 `dist/index.html`。支持 WebGL 2 的浏览器可交互旋转、平移和缩放。浏览器无法使用 WebGL 时，页面使用二维坡影。安装 Node.js 后，检查脚本还会验证生成的 JavaScript 语法。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `src/index.html`、`src/atlas.js` | 页面结构、导航、地标探索与场景切换 |
| `src/styles/` | 基础样式、桌面和手机布局、地形图集的美术样式 |
| `src/map/` | Three.js 地形、相机、着色器与剖面 |
| `content/` | 章节、地标、山系、海拔和资料来源 |
| `data/` | 高程、卫星影像、河流、冰川、实拍和地标近景映射 |
| `vendor/` | 用于离线运行的 Three.js 与 OrbitControls |
| `scripts/` | 单文件构建及数据一致性检查 |

页面和运行时代码通过 `/* @include 路径 */` 在构建时内联。内嵌数据声明使用 `/* @include-line 路径 */`，保留调用位置自身的换行。改动后重新生成 `dist/index.html`。生成文件由 Git 忽略。

## 数据来源

- 地形使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)。近景网格约 48–67 米，区域模型会夸张垂直比例，当前场景在页面内显示比例。
- 近景使用 [EOxCloudless](https://s2maps.eu/) 的 Sentinel-2 合成影像，区域影像使用 [NASA Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/)。页面的「地图数据与署名」展示各图层的详细来源。
- 河网和地物使用 [Natural Earth](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) 与 [OpenStreetMap](https://www.openstreetmap.org/copyright)。山脉高亮表示代表岭带。
- 实拍来源和许可随图片显示。Three.js 的 MIT 许可保留在 `vendor/three-runtime.js` 的文件头。
