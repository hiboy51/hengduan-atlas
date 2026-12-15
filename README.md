# 横断山脉地理图集

可离线浏览的三维科普图集。山系、河流和剖面使用真实高程构成的模拟地形，景点、山峰、湖泊、冰川、垭口与观景台在卫星近景中探索。当前收录 98 处地标，分布在 49 个近景地形区。专题专栏收录 8 个主题、17 篇文章。

## 运行

需要 Python 3.9 或更新版本。构建过程无需联网。

```sh
python3 scripts/build.py
python3 scripts/check.py
```

用浏览器打开 `dist/index.html`。支持 WebGL 2 的浏览器可交互旋转、平移和缩放。浏览器无法使用 WebGL 时，页面使用二维坡影。安装 Node.js 后，检查脚本还会验证生成的 JavaScript 语法。离线页面内嵌地形、影像与实拍缩图，打开后按当前地标解码；文件大小会随素材增加。

部署静态网站时，运行 `python3 scripts/build.py --streaming` 并托管 `dist/web/` 整个目录。网页版先显示来自真实高程数据的轻量总览预览，地图运行时单独下载。非首屏地形和光照、卫星底图、地标近景、高清核心区和实拍图片均按需加载；直接打开地标链接会优先请求对应近景。单文件离线版不需要额外的瓦片目录。

## 本机 Debug 预览

快速迭代默认在本机提交和验证。运行 `python3 scripts/debug.py`，在[侧边栏或本机浏览器](http://127.0.0.1:8890/)查看。脚本构建并检查离线与按需加载两版，仅在回环地址提供 `dist/debug/`。服务运行时用 `python3 scripts/debug.py --build-only` 更新，然后刷新原页。Ctrl+C 停止。Debug 流程不执行推送或部署。

只做本机回归时，运行 `python3 scripts/debug.py --check terrain-blocks satellite-seams`。它在空闲端口启动一次临时预览，按顺序运行指定检查，完成、失败或中断后自动关闭。直接打开 `dist/index.html` 也可以浏览离线版，无需启动服务。

- 触屏与画布回归用 `python3 scripts/debug.py --check mobile-viewport`。它模拟大字号、地址栏高度变化、横竖屏、手势和页面暂离。真实系统字号、锁屏和来电仍需在手机上核验。
- 总览默认采用 C 纸签。用 `python3 scripts/debug.py --check map-labels basin-framing` 复查按需版的纸签命中、河流选中、静态地名、连续缩放、聚落双湖和沿沟取景。用 `node scripts/smoke-paper-labels.cjs` 检查已生成的离线版。下方的地名试样单独保留原版、A、B 和 C 的对照。
- 本机性能复测用 `python3 scripts/debug.py --check returns startup group-render`。分别记录雅拉与聚落往返、模拟慢网首屏和法螺观景台镜头。卫星近景分开记录图层选中时间与画面完成切换的时间。
- 运行 `node design/v019/compare.cjs` 可将本轮离线图集与保存在 `dist/v019/` 的 0.18 截图制作成[双端对照页](dist/compare019/index.html)。如需准备历史截图，参见[美术专项](docs/art-direction-019.md)。对照页独立于地图，读者打开地图时无需下载对照图。
- 构建后运行 `python3 design/v019/labels.py` 生成[地名交互试样](dist/labels/index.html)。同目录的 `atlas.html` 随页面一起保留。用 `node design/v019/labels-check.cjs` 检查离线试样。按需版先运行 `python3 scripts/build.py --streaming`，再运行 `python3 design/v019/labels.py --web dist/web`。用同一个检查脚本附上本机服务的 `/labels/` 完整地址即可复测。

[0.20 取景记录](docs/framing-020.md) · [首次飞入与影像复核](docs/render-020.md)

## 正式发布

推送到 `main` 后，[GitHub Actions](https://github.com/hiboy51/hengduan-atlas/actions/workflows/publish.yml) 检查地标数据、离线与网页版 JavaScript、按需加载的瓦片，并在桌面和手机视口验证卫星近景、地图过渡和持续缩放时的标签。检查通过后，工作流将网页版发布到 [GitHub Pages](https://hiboy51.github.io/hengduan-atlas/)。发布后核对线上首页、地图运行时和一块高清瓦片的校验值。拉取请求只运行构建和检查。工作流也可手动运行。

浏览器检查当前分成 26 组。导航按手机、桌面、辅助检查与探索拆分，聚落动效按成员切分为桌面 5 份、手机 3 份，范围与鞍部的短检查分别合并。桌面聚落分开验证地图直达和详情返回，湖泊与谷地取景独立检查。每组摘要列出各检查耗时和中断点。各组测试同一次构建，全部通过后才部署。某一组失败时，其余组照常跑完，失败的组会保留浏览器、HTTP 服务和运行机资源日志。启动本地预览并装好 Playwright 与 Chromium 后，可用 `bash scripts/run-browser-checks.sh groups-mobile <网页版地址>` 单独复验一组。

花生壳 Drop 使用同一次构建的 ZIP。构建时对照首页引用的地图程序和图片逐一检查包内文件。首次上传并认领后，在仓库 Actions 变量中设置 `DROP_RESOURCE_ID`，在 `drop` 环境的 Secrets 中配置 `DROP_API_KEY`。密钥来自认领账号，需有花生壳文件托管权限。后续发布按资源 ID 原址更新。未设置资源 ID 时跳过镜像任务。已设置资源 ID 但缺少密钥时，工作流会注明镜像未同步，GitHub Pages 仍独立发布。见[花生壳静态托管文档](https://service.oray.com/question/57314.html)。

发布后可用 `python3 scripts/check-release.py --web dist/web --archive <同一次构建的站点 ZIP> <Pages 地址> <花生壳地址>` 检查压缩包和两站。先逐文件校验站点包，再从两个公开入口分别比对首页、地图程序、雅拉高清核心区、九寨沟卫星图和五花海实拍。若自动同步因缺少凭据跳过，须在有权管理原站的本机用该 ZIP 更新花生壳后复核。

## 首屏测量

启用 Playwright 和 Chromium 后，运行 `node scripts/measure-startup.cjs <网页版地址> 3`。脚本以无缓存移动视口重复测量地图首次可见、可拖动以及雅拉卫星近景到位时间，并验证触摸拖动能旋转。默认模拟 8 Mb/s、80 ms，适合在同一台主机上做前后对照，不代表真实手机或运营商测速。

运行 `python3 scripts/debug.py --check group-render` 可单独测量若尔盖聚落与法螺观景台之间的往返。脚本在两种宽度下各重复三次，记录每帧提交的三角形数量、绘制调用数和帧间隔。耗时从首帧开始绘制算到最后一帧提交，未等待显卡输出。测量时请避免同时运行其他渲染检查。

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

## 格聂南线图层

聚落的 20 米卫星中景与 5 处 10 米局部影像均取自 2025-06-12 的 Sentinel-2 影像；边缘可见少量云，已核对各地标针位未被云遮。格聂峰与老冷古寺沿用已有近景。新增高程以 30 米 Copernicus DEM 量级标注约值；格聂之眼的地标是水体，针位不是观景台。图集不是行车导航。

如需重建聚落图层，使用安装了 NumPy、Pillow 和 Rasterio 的 Python 运行：

```sh
python3 scripts/build_genie_south_tiles.py --cache /tmp/genie-south --scene S2A_47RNP_20250612_0_L2A
python3 scripts/build_landmark_elevations.py
```

## 新都桥、若尔盖、三江源与党岭、色达

- 新都桥用真实卫星中景串起六处村镇与观景高地，甲根坝、瓦泽村、居里寺垭口观景平台另有局部高清影像。其余三个地点复用现有近景。
- 若尔盖中景使用同日 Sentinel-2 图幅，五处地标可下探至 10 米影像。
- 三江源专题只显示东部源区，按黄河、长江、澜沧江水系分组，不画臆测路线，也不把河段代表点标成江源。它使用区域级卫星影像与约 900 米采样的真实 DEM，不称为高清近景。
- 党岭村和色达喇荣五明佛学院各有 Sentinel-2 10 米核心影像。党岭不是葫芦海，喇荣沟点位不等于色达县城。
- 对应图层的生成脚本位于 `scripts/build_xindu_group.py`、`scripts/build_zoige_group_tiles.py`、`scripts/build_sanjiangyuan_group.py` 和 `scripts/build_dangling_seda_tiles.py`。更新图层或坐标后，运行 `python3 scripts/build_landmark_elevations.py` 重新采样。

## 地标实拍

检视栏直接展示可核对主体与再分发权利的照片。优先公有领域和 CC0，其余使用 CC BY 或 CC BY-SA；论文配图需逐个确认照片本身适用开放许可，再注明论文、图号和处理方式。缩图随站托管，离线版内嵌，点击图注可找作者、原图文件页与具体许可；缩小和转码后的图片仍适用各自许可，不属于站点代码许可。没有可靠照片的地标不使用其他地点的照片填空。没有可嵌入实拍但能核对地点或机位时，检视栏可提供打开新标签页的原帖文字链接，不复制图片、不发出第三方图片请求。不用从别处拍的同一山峰补位。景点实拍拍地点，观景实拍拍从那里看到的景。兼属两类的地标展示两种照片；同一照片同时满足两种用途时不重复。单峰主图只用能辨认目标峰的照片；高分辨率原片如有必要可裁切，并标注「裁切缩图」。观景照片只标明可核对的站位；在观景台附近而非台上拍摄时，图注注明。

维护时以 `data/imagery/landmark-photos.json` 为授权台账，先核对 Wikimedia Commons 文件页主体、作者、版本及再分发许可，再用 `python3 scripts/import_landmark_photos.py reviewed.json` 制作 WebP 缩图。日常离线版与网页版构建不访问 Wikimedia。

## 地标海拔

优先采用能与地标本身对应的公布海拔。没有公布值时，取图钉坐标所在的高程网格，标为约值，并显示资料来源。冰川显示图钉处的海拔，不把一个值当作整条冰川的高度；网格采样也不替代峰顶测量。坐标或地形数据变化后，运行 `python3 scripts/build_landmark_elevations.py` 重新生成约值。

## 地标聚落

在「探索 → 景点」里打开雅拉、贡嘎、四姑娘山、亚丁、玉龙雪山与虎跳峡、梅里雪山或九寨沟等地标组，先看按山脊、谷地或观景侧构图的卫星斜视中景。点地图上的地标，镜头保持当前朝向靠近；到位后再点同一地标进入细节；已经在聚焦视角则点一次即可。地图不重复列出地标按钮；「看整组」和观景方向在聚落详情里。返回时镜头拉回原聚落视角；未配独立图层的地点只做中景局部放大。观景点默认从观景点所在一侧看向所观景物；可切换回观景点近景或周边地形。跨图幅的远景标为「区域观景示意」；这些构图不是地面实景，也不表示可见度或通行情况。丽江、香格里拉等行程节点单独链接，不混入梅里的同画幅观山点。

## 地图切换

地图之间的跳转和浏览器前进、后退会衔接镜头，模拟地形和卫星图以渐变交接；启用系统“减少动态效果”时直接切换。模拟地形上的标签在缩放过程中跟随地形，显示和隐藏使用不同的阈值，避免在边界附近来回闪烁。模拟地形中的浅虚线为 Natural Earth 省级区界局部示意，不显示在卫星近景中。

## 观景关系

云绕雅拉和八郎生都默认打开「同框看雪山」，在同一片雅拉地形中标出观景站位和主峰；选「观景点细节」可回到单点高清近景。站位到主峰的图线只说明方位，不是通行路线，也不预测现场能见度。关系文字与来源放在 `content/viewpoint-relations.js`。

## 高清核心区

98 处地标均可定位到全图，再飞回卫星近景。新增核心区通常宽约 6 公里，最初三处样板宽约 7–8 公里。接近地标时约 10 米卫星影像和约 30 米高程网格逐渐接入，外围延续标准近景。页面数据署名记录 Copernicus DEM GLO-30、Mapzen Terrain Tiles 与 EOxCloudless 的用途。高清影像使用 Sentinel-2 L2A 单次拍摄影像或 EOxCloudless 合成图，页面按来源显示拍摄日期及署名。

如需重制三处核心区，安装 Pillow、NumPy 和 Rasterio，再运行 `python3 scripts/build_detail_tiles.py --cache /path/to/tile-cache`。其余地标用 `python3 scripts/extend_detail_tiles.py --cache /path/to/tile-cache` 生成。两个命令下载公开源数据，离线 HTML 构建直接使用仓库内素材。

## 复核记录

- [地形比例与数据精度](docs/terrain-audit.md)
- [地图、地标与专题的导航](docs/ui-navigation.md)
- [动态地名定位的实现路径](docs/dynamic-place-review.md)
