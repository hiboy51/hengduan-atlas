# 横断山脉地理图集

可离线浏览的三维科普图集。山系、河流和剖面使用真实高程构成的模拟地形，景点、山峰、湖泊、冰川、垭口与观景台在卫星近景中探索。当前收录 95 处地标，分布在 46 个近景地形区。专题专栏收录 8 个主题、16 篇文章。

## 运行

需要 Python 3.9 或更新版本。构建过程无需联网。

```sh
python3 scripts/build.py
python3 scripts/check.py
```

用浏览器打开 `dist/index.html`。支持 WebGL 2 的浏览器可交互旋转、平移和缩放。浏览器无法使用 WebGL 时，页面使用二维坡影。安装 Node.js 后，检查脚本还会验证生成的 JavaScript 语法。离线页面约 67 MiB，比三处高清样板版本增加约 20 MiB。页面内嵌全部地形和影像，打开后按当前地标解码近景。

部署静态网站时，运行 `python3 scripts/build.py --streaming` 并托管 `dist/web/` 整个目录。网页版先显示来自真实高程数据的轻量总览预览，地图运行时单独下载。非首屏地形和光照、卫星底图、地标近景和高清核心区按需加载；直接打开地标链接会优先请求对应近景。单文件离线版不需要额外的瓦片目录。

## 自动发布

推送到 `main` 后，[GitHub Actions](https://github.com/hiboy51/hengduan-atlas/actions/workflows/publish.yml) 检查地标数据、离线与网页版 JavaScript、按需加载的瓦片，并在桌面和手机视口验证卫星近景。检查通过后，工作流将网页版发布到 [GitHub Pages](https://hiboy51.github.io/hengduan-atlas/)。发布后核对线上首页、地图运行时和一块高清瓦片的校验值。拉取请求只运行构建和检查。工作流也可手动运行。

花生壳 Drop 使用同一次构建的 ZIP。首次上传并认领后，在仓库 Actions 变量中设置 `DROP_RESOURCE_ID`，在 `drop` 环境的 Secrets 中配置 `DROP_API_KEY`。密钥来自认领账号，需有花生壳文件托管权限。后续发布按资源 ID 原址更新。未设置资源 ID 时跳过镜像任务。已设置资源 ID 但缺少密钥时，工作流会注明镜像未同步，GitHub Pages 仍独立发布。见[花生壳静态托管文档](https://service.oray.com/question/57314.html)。

## 首屏测量

启用 Playwright 和 Chromium 后，运行 `node scripts/measure-startup.cjs <网页版地址> 3`。脚本以无缓存移动视口重复测量地图首次可见、可拖动以及雅拉卫星近景到位时间，并验证触摸拖动能旋转。默认模拟 8 Mb/s、80 ms，适合在同一台主机上做前后对照，不代表真实手机或运营商测速。

桌面端保留左键旋转、右键平移。从地图画布发起的右键按下和鼠标事件不会冒泡到页面外层，以减少与手势扩展的冲突。使用捕获阶段或浏览器级监听的扩展仍可能收到手势；如扩展支持站点排除规则，可把图集站点加入排除列表。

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

- 地形使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)。近景网格约 48–106 米，区域模型标注展示倍率，详细剖面提供等比视图。
- 近景使用 [EOxCloudless](https://s2maps.eu/) 的 Sentinel-2 合成影像，区域影像使用 [NASA Blue Marble](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/)。页面的「地图数据与署名」展示各图层的详细来源。
- 河网和地物使用 [Natural Earth](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) 与 [OpenStreetMap](https://www.openstreetmap.org/copyright)。山脉高亮表示代表岭带。
- 实拍来源和许可随图片显示。Three.js 的 MIT 许可保留在 `vendor/three-runtime.js` 的文件头。

## 地标聚落

在「探索」里搜索雅拉、贡嘎、四姑娘山或亚丁，可先打开一组地标的卫星中景。选中主峰、邻峰或观景台仍留在同一场景；已有独立高清资料的地标可以继续下探，返回时恢复原聚落和视角。未配独立图层的峰只做中景局部放大。云绕雅拉、八郎生都、子梅和雅哈的观景方向是模拟斜视，不是地面实景或通行线路。

## 观景关系

云绕雅拉和八郎生都默认打开「同框看雪山」，在同一片雅拉地形中标出观景站位和主峰；选「观景点细节」可回到单点高清近景。站位到主峰的图线只说明方位，不是通行路线，也不预测现场能见度。关系文字与来源放在 `content/viewpoint-relations.js`。

## 高清核心区

95 处地标均可在左下角定位小图上查看全局位置并飞回卫星近景。新增核心区通常宽约 6 公里，最初三处样板宽约 7–8 公里。接近地标时约 10 米卫星影像和约 30 米高程网格逐渐接入，外围延续标准近景。页面数据署名记录 Copernicus DEM GLO-30、Mapzen Terrain Tiles 与 EOxCloudless 的用途。高清影像使用 Sentinel-2 L2A 单次拍摄影像或 EOxCloudless 合成图，页面按来源显示拍摄日期及署名。

如需重制三处核心区，安装 Pillow、NumPy 和 Rasterio，再运行 `python3 scripts/build_detail_tiles.py --cache /path/to/tile-cache`。其余地标用 `python3 scripts/extend_detail_tiles.py --cache /path/to/tile-cache` 生成。两个命令下载公开源数据，离线 HTML 构建直接使用仓库内素材。

## 复核记录

- [地形比例与数据精度](docs/terrain-audit.md)
- [地图、地标与专题的导航](docs/ui-navigation.md)
- [动态地名定位的实现路径](docs/dynamic-place-review.md)
