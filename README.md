# 横断山脉地理图集

一张可以沿山谷、河流和游线探索的三维地理图集。山系、河流和剖面使用真实高程构成的模拟地形，景点、山峰、湖泊、冰川、垭口、观景台与聚居地在卫星近景中探索。当前有 352 处独立地标、44 处仅在群景内定义的地点和 76 组群景，共 472 个搜索入口。396 处地点中有 161 处聚居地。地标分布在 124 个卫星近景区。[旅行专栏](docs/reading-index.md)按 7 个主题收录 53 篇，有 96 处段落可直接回地图观察。

打开「探索」，从[游线和主题](docs/trails.md)选一段路。搜「理小路 村庄」，可以从庄房村沿岔谷去凉台沟，也能从专栏追踪隧道两端的溪水。沿国道 214 从囊谦去昌都，在甲桑卡离开的那条河，过了两座山又出现在公路旁。沿滇西北的怒江峡谷，去米俄洛村看一袋草果怎样下山。

## 运行

需要 Python 3.9 或更新版本。构建过程无需联网。运行以下命令后，打开[本机图集](http://127.0.0.1:8890/)。

```sh
python3 scripts/debug.py
```

支持 WebGL 2 的浏览器可交互旋转、平移和缩放。浏览器无法使用 WebGL 时，页面使用二维坡影。安装 Node.js 后，检查脚本还会验证生成的 JavaScript 语法。

单独构建和检查时，依次运行 `python3 scripts/build.py` 和 `python3 scripts/check.py`。静态网站托管 `dist/web/` 内的 `index.html` 和 `tiles/`，通过 HTTP 或 HTTPS 打开。扉页使用真实高程和三江河道，主程序与总览地形并行下载。进入地标后才请求对应的近景、高清核心区和实拍。地标直达链接会优先加载对应的近景。

## Android 离线版

「穿行横断」[Android 0.1.3（7）](https://github.com/hiboy51/hengduan-atlas/releases/tag/android-v0.1.3)支持 Android 10 及以上，地图和文章随 APK 安装。手机横放后全屏显示，点「资料」可边读边看图。音乐和操作音效首次默认开启，记住手动选择。手机处于振动模式时按媒体音量播放。若系统暂停了播放，点顶栏的扬声器可查看原因。点总览左上角的「穿行横断」可查看版本和检查更新。构建 6 及以前的用户请先下载一次正式 APK，覆盖安装后即可在图集内更新。花生壳为首选下载地址，GitHub 为备用。见[安装与验收](docs/android-acceptance.md)、[开发计划](docs/android-development-plan.md)和[多端版本管理](docs/multi-platform-workflow.md)。

## 本机 Debug 预览

快速迭代默认在本机提交和验证。运行 `python3 scripts/debug.py`，在[侧边栏或本机浏览器](http://127.0.0.1:8890/)查看。脚本构建和检查一次网页版，仅在回环地址提供 `dist/web/`。服务运行时用 `python3 scripts/debug.py --build-only` 更新，然后刷新原页。Ctrl+C 停止。Debug 流程不执行推送或部署。

只做本机回归时，运行 `python3 scripts/debug.py --check terrain-blocks satellite-seams`。它在空闲端口启动一次临时预览，按顺序运行指定检查，完成、失败或中断后自动关闭。

- 触屏与画布回归用 `python3 scripts/debug.py --check mobile-viewport`。它模拟大字号、地址栏高度变化、横竖屏、手势和页面暂离。真实系统字号、锁屏和来电仍需在手机上核验。
- 总览默认采用 C 纸签。用 `python3 scripts/debug.py --check map-labels basin-framing` 复查纸签命中、河流选中、静态地名、连续缩放、群景中的两处湖泊和沿沟取景。下方的地名试样单独保留原版、A、B 和 C 的对照。
- 本机性能复测用 `python3 scripts/debug.py --check returns startup group-render`。分别记录进入雅拉主峰和返回贡嘎、梅里群景的耗时，模拟慢网下的首屏加载，测量法螺观景台的镜头切换。卫星近景分开记录图层选中时间与画面完成切换的时间。
- 运行 `node design/v019/compare.cjs` 可将当前本机预览与保存在 `dist/v019/` 的 0.18 截图制作成[双端对照页](dist/compare019/index.html)。如需准备历史截图，参见[美术专项](docs/art-direction-019.md)。对照页独立于地图，读者打开地图时无需下载对照图。
- 启动本机预览后，运行 `python3 design/v019/labels.py` 生成[地名交互试样](http://127.0.0.1:8890/labels/)，用 `node design/v019/labels-check.cjs` 复查。若要复看 0.12 版界面试稿，执行 `cp -R design/v012 dist/web/` 后打开[界面试稿](http://127.0.0.1:8890/v012/)。这些试样仅供本地比较，不进入候选。

[0.20 取景记录](docs/framing-020.md) · [首次飞入与影像复核](docs/render-020.md)

## 0.26 本地评测

总览、地势、三江并流已采用[雪岭晨光](docs/morning-relief-026.md)。运行 `python3 scripts/debug.py --check morning-relief chapters paper-labels`，可在本机验证精细山影加载、山系与卫星近景往返、章节实拍和纸签触达。测试结束自动关闭服务。

## 0.25 本地评测

[返回与慢网测量](docs/return-025.md) · [实拍来源](data/imagery/landmark-photos.json) · [叠溪地理关系](docs/diexi-025.md) · [首页地图美术专项](docs/relief-art-025.md)

保留 0.25.0-rc1 封存原件时，可用 `python3 design/v025/build.py` 复原当时的独立[山影试印](dist/relief-025/index.html)。正式图集不加载试印数据。当前预览用 `node scripts/smoke-chapter-touch.cjs` 检查手机大字号、视口变化和连续触摸。

## Git 开发与测试版

按[开发计划](docs/exploration-roadmap.md)从本地 `main` 开短分支。常规修复用 `codex/fix/问题`，数据导入更新用 `codex/data/批次`，新功能用 `codex/feature/主题`。单项可以独立交付，多项合版才建 `codex/release/版本号`。详见 [Git 开发、验收与发布](docs/release-workflow.md)。

任务分支运行 `python3 scripts/candidate.py 0.25.0-rc1 --plan` 预览检查范围，去掉 `--plan` 后生成本地候选和带注释的 Git 标签。合版时显式列出所含类型，例如 `python3 scripts/candidate.py 0.25.0-rc1 fix data feature`。用 `verify` 复核候选，用 `python3 scripts/test_candidate.py` 在临时仓库回归流程。编号仅作示例。

每个 RC 都检查桌面总览和手机高清直达，再按任务类型选测。用 `--also` 加跑受影响的场景，`--full` 在本机运行原有 47 组回归。详见[检查范围与五分钟发布目标](docs/release-workflow.md#浏览器检查与耗时复核)。

## 正式发布

验收后仍等明确发布指令。获授权后只快进 `main` 至验收提交，运行 `python3 scripts/candidate.py 0.25.0-rc1 preflight`，确认本地候选匹配后再同步。新工作流同步后，推送到 `main`、拉取请求或手动留空运行 [GitHub Actions](https://github.com/hiboy51/hengduan-atlas/actions/workflows/publish.yml) 都只做验证。正式发布需手动选择 main 并同时填写候选编号和 40 位提交号。正式发布不重复跑浏览器。重建后核对候选的检查记录和全量网页清单，校验包内文件，通过后才并行部署到 [GitHub Pages](https://hiboy51.github.io/hengduan-atlas/) 和已配置的镜像。发布后核对线上首页、地图程序和高清瓦片。

花生壳 Drop 使用同一次构建的 ZIP。构建时对照首页引用的地图程序和图片逐一检查包内文件。首次上传并认领后，在仓库 Actions 变量中设置 `DROP_RESOURCE_ID`，在 `drop` 环境的 Secrets 中配置 `DROP_API_KEY`。密钥来自认领账号，需有花生壳文件托管权限。后续发布按资源 ID 原址更新。未设置资源 ID 时跳过镜像任务。已设置资源 ID 但缺少密钥时，工作流会注明镜像未同步，GitHub Pages 仍独立发布。见[花生壳静态托管文档](https://service.oray.com/question/57314.html)。

发布后可用 `python3 scripts/check-release.py --web dist/web --archive <同一次构建的站点 ZIP> <Pages 地址> <花生壳地址>` 检查压缩包和两站。先逐文件校验站点包，再从两个公开入口并发比对首页、地图程序、压缩和兼容两种总览地形包、雅拉高清核心区、九寨沟卫星图和五花海实拍。若自动同步因缺少凭据跳过，须在有权管理原站的本机用该 ZIP 更新花生壳后复核。

## 首屏与加载反馈

网站在下载首屏地形时按实际收到的字节显示进度，进入绘图阶段后只显示阶段名。进入卫星近景时，超过 350 毫秒仍未到齐的目标图层使用地图左上角的图例位置显示进度。重试失败图层时保留当前视角。切换目标、看全局或返回后不显示无关请求的提示。

网站须保留 `tiles/` 中散列文件名对应的两份 `.bin` 数据，并按二进制原样托管。支持 `DecompressionStream` 的浏览器只请求压缩版，其余请求原始版。总览区域与外围重合的高程只传一次，构建时核对完整重合，原始高程发生变化时可独立保存两份。运行 `python3 scripts/check.py` 可比对两种传输文件和原始网格、光照、色彩、河网及样式。用 `python3 scripts/debug.py --check loading` 复查半途停传、重试、旧请求返回、深链和兼容路径。

## 首屏测量

启用 Playwright 和 Chromium 后，运行 `node scripts/measure-startup.cjs <网页版地址> 3`。脚本以无缓存移动视口重复测量地形扉页首次可见、总览可拖动、雅拉卫星近景和高清核心区分别到位的时间，并验证触摸拖动能旋转。默认模拟 8 Mb/s、80 ms，适合在同一台主机上做前后对照，不代表真实手机或运营商测速。

运行 `python3 scripts/debug.py --check group-render` 可单独测量若尔盖群景与法螺观景台之间的往返。脚本在两种宽度下各重复三次，记录每帧提交的三角形数量、绘制调用数和帧间隔。耗时从首帧开始绘制算到最后一帧提交，未等待显卡输出。测量时请避免同时运行其他渲染检查。

桌面端保留左键旋转、右键平移。从地图画布发起的右键按下和鼠标事件不会冒泡到页面外层，以减少与手势扩展的冲突。使用捕获阶段或浏览器级监听的扩展仍可能收到手势；如扩展支持站点排除规则，可把图集站点加入排除列表。

## 项目结构

| 路径 | 内容 |
| --- | --- |
| `src/index.html`、`src/atlas.js` | 页面结构、导航、地标探索与场景切换 |
| `src/styles/` | 基础样式、桌面和手机布局、地形图集的美术样式 |
| `src/map/` | Three.js 地形、相机、着色器与剖面 |
| `content/` | 章节、地标、山系、海拔和资料来源 |
| `data/` | 高程、卫星影像、河流、冰川、实拍和地标近景映射 |
| `vendor/` | 随网站提供的 Three.js 与 OrbitControls |
| `scripts/` | 网页构建及数据一致性检查 |

页面和运行时代码通过 `/* @include 路径 */` 在构建时内联。内嵌数据声明使用 `/* @include-line 路径 */`，保留调用位置自身的换行。改动后重新生成 `dist/web/`。生成文件由 Git 忽略。

## 数据来源

读者看到的文字出处、实拍和外链照片、卫星影像以及探索选点依据采用[滚动五年规则](docs/landmark-update.md#资料时限)。`python3 scripts/material_dates.py` 核对台账并列出 30 天内到期项。首次导入须核原文与原图，日常构建无需联网。

- 地形使用 [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)。近景网格约 48–106 米，区域模型标注展示倍率，详细剖面提供等比视图。
- 近景和过渡影像采用 [Sentinel-2 L2A](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html)，区域和外围底图使用 [NASA GIBS · Terra / MODIS](https://worldview.earthdata.nasa.gov/)。各层来源和日期见「地图数据与署名」。
- 河网和地物使用 [Natural Earth](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-rivers-lake-centerlines/) 与 [OpenStreetMap](https://www.openstreetmap.org/copyright)。山脉高亮表示代表岭带。
- 实拍来源和许可随图片显示。Three.js 的 MIT 许可保留在 `vendor/three-runtime.js` 的文件头。

## 格聂南线图层

群景的 20 米卫星中景与 5 处 10 米局部影像均取自 2025-06-12 的 Sentinel-2 影像；边缘可见少量云，已核对各地标针位未被云遮。格聂峰与老冷古寺沿用已有近景。新增高程以 30 米 Copernicus DEM 量级标注约值；格聂之眼的地标是水体，针位不是观景台。图集不是行车导航。

如需重建群景图层，使用安装了 NumPy、Pillow 和 Rasterio 的 Python 运行：

```sh
python3 scripts/build_genie_south_tiles.py --cache /tmp/genie-south --scene S2A_47RNP_20250612_0_L2A
python3 scripts/build_landmark_elevations.py
```

## 新都桥、若尔盖、三江源与党岭、色达

- 新都桥用真实卫星中景串起六处村镇与观景高地，甲根坝、瓦泽村、居里寺垭口观景平台另有局部高清影像。其余三个地点复用现有近景。
- 若尔盖中景使用同日 Sentinel-2 图幅，六处地标可下探至 10 米影像。
- 三江源专题只显示东部源区，按黄河、长江、澜沧江水系分组，不画臆测路线，也不把河段代表点标成江源。源区总图为 2025 年 11 月 NASA Terra / MODIS 合成影像，约 464 米像元、900 米地形网格。[七处中景](docs/sanjiang-imagery.md)采用与各自近景同次过境的 Sentinel-2，约 30 米影像、90 米网格。单点核心使用约 10 米影像、30 米网格。
- 党岭村和色达喇荣五明佛学院各有 Sentinel-2 10 米核心影像。党岭不是葫芦海，喇荣沟点位不等于色达县城。
- 对应图层的生成脚本位于 `scripts/build_xindu_group.py`、`scripts/build_zoige_group_tiles.py`、`scripts/build_sanjiangyuan_group.py` 和 `scripts/build_dangling_seda_tiles.py`。更新图层或坐标后，运行 `python3 scripts/build_landmark_elevations.py` 重新采样。

## 地标实拍

检视栏优先展示已核实主体、机位与再分发许可的实拍。缩图随站托管。图注和大图均列出作者、转载来源、许可、拍摄日和缩图或裁切情况。点来源名可查原作，点许可名可读条款。优先公有领域和 CC0，其余使用 CC BY 或 CC BY-SA。论文配图须逐张确认开放许可适用于照片本身，标明论文、图号和处理方式。图片仍适用各自许可，与代码许可分开。

点照片就能放大本地缩图。核过许可与具体原片的照片还可点「查看在线原片」，在同一弹窗内加载。原片打不开或文件与记录不符时保留可用的缩图。实拍区的「看原文照片」按作者、拍摄日和图号打开原站整页，长游记可沿图号往下看。「在原站打开」可另开标签页。普通外链列在来源里。未获转载许可的照片不复制、不热链、不预取。「实拍筛选」的「页内可看」包含图集照片和原文弹窗，「仅外链」列出需要另开原帖的地点。

地点照拍地点，观景照拍从该处望见的景物。兼属两类的地标分别核对，同图确实能说明两者时合并。从观景台附近拍的照片须写清实际站位。单峰主图要能辨认目标峰。表现整片山体的补图放在地理说明之后，机位或主体无法确定时留空。

维护时以 `data/imagery/landmark-photos.json` 为授权台账，先核对 Wikimedia Commons 文件页主体、作者、版本及再分发许可，再用 `python3 scripts/import_landmark_photos.py reviewed.json` 制作 WebP 缩图。日常网页构建不访问 Wikimedia。

## 地标海拔

优先采用能与地标本身对应的公布海拔。没有公布值时，取图钉坐标所在的高程网格，标为约值，并显示资料来源。冰川显示图钉处的海拔，不把一个值当作整条冰川的高度；网格采样也不替代峰顶测量。坐标或地形数据变化后，运行 `python3 scripts/build_landmark_elevations.py` 重新生成约值。

## 群景

「探索 → 群景」收录 76 组景观。点「丽江」「香格里拉」「泸沽湖」可直接看三座古镇与拉市海、小中甸坝到纳帕海、环湖 21 处景物。先看按山脊、谷地或观景侧构图的卫星中景，点一次地图标签即可进入单点。普通地点沿用当前朝向，返回时恢复群景镜头。城镇、村落可以从「聚居地」单独查找。搜“补给”或“交通枢纽”可找到有相应资料的镇区，图钉只标注聚居地。观景点默认从观景点所在一侧看向所观景物；可切换回观景点近景或周边地形。跨图幅的远景标为「区域观景示意」；这些构图不是地面实景，也不表示可见度或通行情况。从泸沽湖群景点湖面，往东看大草海，读岸线专题后可以直接回地图找女神湾。

19 处垭口均可选「鞍部读图」。绿实线沿山脊，金虚线横切山脊。图钉和鞍部离得较远时，图上分开标出。海子山垭口的国道 318 公路牌标示 4685 米，西南约 610 米处的鞍部按 30 米高程网格取样，约 4680 米。

[景观公路](http://127.0.0.1:8890/#trail=scenic-roads)收录省道 434、川藏北线炉霍至德格段、熊猫大道、国道 318 和 248 的川西段、滇藏公路迪庆段、怒江美丽公路和理小路。搜“省道 434 观景台”看青绕神山一带的岩脊，搜“G317 卡萨湖”分别看湖面和上面的公路弯道。点新都桥，可在当地谷地、通往塔公的公路和川藏南线间切换。三组共用同一份地点、影像和海拔资料。参见[首批路段](docs/material-review/scenic-roads-20261228.md)及[沿线增补](docs/material-review/scenic-stops-20261228.md)。本机运行 `node scripts/smoke-scenic-roads.cjs` 检查七段公路的站序、跨组切换及专题返回，加 `--2d` 复查二维地图。

在整组画面点「全局」，可在区域地形上查看群景的位置。推近后，相隔足够远的成员会在各自的位置显示圆点。点带山形和箭头的地名进入另一组，点「返回」恢复先前的全局镜头。再点「全局」重置取景，点「群景」或当前群景名回到原来的卫星画面。双端复测可用 `python3 scripts/debug.py --check locator-groups locator-neighbors`。

## 沿聚落游览

[沿村镇找路 · 游线和主题直达](docs/trails.md)列出各条支路。试搜“理小路 村庄”或“滇西北 群景”，复制出现 `#trail=` 的完整网页地址，同行的人可从同一个列表出发。在本机预览中可以打开[理小路四村](http://127.0.0.1:8890/#trail=lixiao&filter=village)与[滇西北群景](http://127.0.0.1:8890/#trail=dianxibei&category=cluster)。用 `node scripts/smoke-trail-links.cjs` 复查直达、连续阅读和返回，加 `--2d` 复查二维模式。

图集有 32 条游线和主题。搜「川西」合并查看 10 条路，搜「青藏高原东缘」或「滇西北」各有 8 条。共用站按第一次路过的顺序显示。组合搜索可以试「叠溪与松坪沟 湖泊」「青藏高原东缘 聚落」「滇西北 群景」。点「实拍筛选」可分别找地点照与观景照。在地点介绍里选「加入清单」，回到探索后可调整顺序，或把清单导出给另一台设备。

[理小路群景](http://127.0.0.1:8890/#group=lixiao)从理县二道桥到小金陈麻子桥。金色实线沿地表公路，虚线连接理小隧道两端。沿途缩放可分开相邻地名，也可在阅读栏按顺序选择 13 站。道路 © [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，ODbL 1.0。另见[游线、实拍与卫星资料](docs/material-review/settlements.md)。

启动本机预览后运行 `node scripts/smoke-settlement-routes.cjs --lixiao` 检查 24 条聚落游线、59 组群景、理小路主路 13 站和青藏高原边缘的近景图钉。其他服务器的地址写在选项前。

## 地图切换

地图之间的跳转和浏览器前进、后退会衔接镜头，模拟地形和卫星图以渐变交接；启用系统“减少动态效果”时直接切换。模拟地形上的标签在缩放过程中跟随地形，显示和隐藏使用不同的阈值，避免在边界附近来回闪烁。模拟地形中的浅虚线为 Natural Earth 省级区界局部示意，不显示在卫星近景中。

## 观景关系

云绕雅拉和八郎生都默认打开「观景视角」，在同一片雅拉地形中标出观景站位和主峰。选「查看观景点」可回到单点高清近景。虚线表示观景方向，距离是两点间的直线距离。关系文字与来源放在 `content/viewpoint-relations.js`。

## 高清核心区

目录地标和群景内的地点共用 333 幅卫星核心图。接近目标时，约 10 米的 Sentinel-2 可见光影像和约 30 米的高程网格逐渐接入。外围延续中景，缩放时可能遇到不同的拍摄日期。数据署名区给出拍摄日和来源。

[0.21 逐图复核](docs/imagery-review-021.md)记录海螺沟参照、雪坡高光、山谷暗部和云影。第二批道孚、炉霍、马尔康的[选点与来源](docs/west-sichuan-hubs.md)单列。[地标更新办法](docs/landmark-update.md)列出选片、实拍许可、路线和桌面手机验收步骤。普通构建直接使用仓库中的素材，无需联网。影像筛选与重制另需 Pillow、NumPy 和 Rasterio。

## 复核记录

- [地形比例与数据精度](docs/terrain-audit.md)
- [探索数据新增标准 · 地标与群景](docs/exploration-data-workflow.md)：新增与扩充点位、群景的必读流程、验收清单与维护原则。
- [地图、地标与专题的导航](docs/ui-navigation.md)
- [动态地名定位的实现路径](docs/dynamic-place-review.md)
