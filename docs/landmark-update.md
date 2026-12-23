# 双周地标更新

建议隔周三北京时间 10 点复核一次。每次沿一条沟谷或一段公路，找能连成一次探索的景物和城镇。有证据才收录，无需凑满数量。默认只更新本地调试版，发布另行安排。

首批已完成[川西摄影地标](west-sichuan-scenic.md)和[川西城镇与村落](west-sichuan-hubs.md)。第二批已复核道孚、炉霍与马尔康。下一批建议先核对叠溪古城遗址、现代镇区与海子的位置关系。先查是否可借用已有地标解释，再决定是否需要单独图钉。

## 资料时限

先在项目根目录运行 `python3 scripts/material_dates.py`。它列出未来 30 天内将失效的来源和首次失效日。按北京时间当天回推五个公历年，含边界日。闰日回推到平年按 2 月 28 日计。日期用 `YYYY-MM-DD`。只能确定年或月时，整段时间均在窗口内才可用。替换、删去或撤回资料后重跑。构建和校验均会拦截过期、未来、缺证和未登记的引用。

| 资料 | 复核和登记 |
| --- | --- |
| 文字、图表依据、公布海拔、选点依据 | 在 [文字来源表](../data/text-sources.json) 用完整网址去重，填写 `published`、`evidence`。核原文、文号、期刊刊期或报告封面，指出日期和证据位置。改版需有正文实质修订的证据。新转载、模板时间、抓取时间和链接中的数字不能单独证明时效。 |
| 内嵌实拍、组图和外部原帖 | 在 [地标](../data/imagery/landmark-photos.json)、[章节](../data/imagery/photographs.js)、[外链](../content/external-landmark-photos.js) 按图填 `takenOn` 与 `dateEvidence`。核原片 EXIF、作者作品日期或明确的拍摄图注。只有上传日期、新闻日期、论文刊期的照片留空。另查作者、许可、原始机位。组图必须有具体图号并无登录实开。 |
| 卫星图、拼接及图注 | 用产品采集时间 `acquired` 和原产品链接，跨景核对所有产品号与同轨批次。跨日合成登记区间以及逐日输入摘要。首尾及每次过境均须合格。复用地图图幅作配图时沿用图幅日期，明确标为卫星图。 |
| 探索分类 | 在 [路线](audit-west/routes.json)、[季节与湖泊](audit-west/seasons.json)、[雪山](audit-west/snow.json) 中逐点写明依据与来源。用 `node scripts/check-pinyin.cjs` 比对七个入口的实际成员。卫星图可支持地形方位，不能由此推断别名、现场机位或往年秋色。 |

历史事件、观测时段和图表数据年份按原文保留，所引文献须在窗口内。基础高程网格、矢量、定位用地图对象、版权与许可保留原始版本信息。不能以地图位置链接代替地名来历、统计和测量出处。旧版设计稿、验收记录和开发日志只用于追溯。重新采用其中的内容要逐条过当日检查。

先找可核实的近期版本。缺乏同口径出处就删掉对应表述，海拔可用现有图钉网格约值并注明采样点。找不到合格实拍时移除文件、图注及入口。仅对可从上空辨认的地形使用明确标注的卫星图。核查相邻段落、同地组内入口、署名、旧链接、返回位置和离线版。更新日期规则后另跑 `python3 scripts/test_material_dates.py`。脚本检查登记与范围，编辑仍须通读原文、确认图注和证据。

## 每次怎样选点

1. 从上轮缺口开始。读者在哪里、眼前能辨认什么、哪一处变化值得追下去？热门游记和摄影作品可提供线索，实际入选依据是有代表性的取景、可辨认的地貌和可核实的位置。没有同口径客流数据时不作热度排名。
2. 内容核对名称、别称、WGS84 经纬度、目标边界、海拔、地点照和观景照。用景区、地方政府、地籍或地图对象相互核对。镇区、车站、景区入口各有位置。补给和转车需注明依据，排除会过期的营业、库存、班次和通行承诺。
3. 对照原图和地貌核机位，查作者、原帖及实际许可。可分发的图片与出处登记到 `data/imagery/landmark-photos.json`，否则仅在已确认的具体照片可匿名打开时把原帖文字链接登记到 `content/external-landmark-photos.js`。无法核对就记录缺口。地点与远望目标分别验收。
4. 用卫星中景判断同框关系。沿同一条沟或同片草场的目标可合组，已有单点仍能直达。优先给一两个能预判去向的关系，必要时接一段专题。回看地图后须能回原段。没有合适关系可留空。
5. 对新增和既有地点交叉复审。请另一名审核者用地标名和拼音找到目标，对照影像、实拍、原始出处和显示的海拔，再沿文案走到下一站。核不实的点进入候选表，保留待求证的问题和已查资料。

## 从找图到入库

普通离线和按需构建不下载影像。筛选卫星图另需 Pillow、NumPy 和 Rasterio，查询公开图源需要网络。先保存原状，再为目标找备选时相。以下示例会输出候选和复核文件，不会自动覆盖图集。

```sh
python3 scripts/audit_imagery.py --output dist/quality-before
python3 scripts/sentinel_scene.py --existing gongga --list
python3 scripts/sentinel_scene.py --existing gongga --scene S2C_47RQN_20260123_0_L2A --max-cloud .4 --output dist/review-gongga.json
python3 scripts/sentinel_scene.py --point 101.8833 30.87931 --list
python3 scripts/sentinel_mosaic.py close-bing S2A_47RMM_20261025_0_L2A S2A_47RML_20261025_0_L2A --output dist/review-bing.json
```

- 新点按经度、纬度传入 `--point`，选定单景后用 `--scene` 替换 `--list`，可用 `--size` 设置裁幅宽度（公里）。既有点沿用原边界。先剔除缺测、坏像元和遮住目标的云影，再比较雪坡、林地、谷底。跨图幅中景使用同一次过境的相邻图幅。判断口径见[海螺沟参照与逐图复核](imagery-review-021.md)。
- 将选定的地形与影像登记在 `data/terrain/`、`data/imagery/` 对应图层和 `data/terrain/closeup-index.js`。保留产品号、日期、图源和署名。把分类统计和压缩图 SHA-256 一并登记到 `data/imagery/scene-review.json`。图钉附近默认不得有云影，确有分类歧义须附人工核查说明。不可用插值冒充更高分辨率。
- 同步核对 `content/extra-landmarks.js`、`content/landmark-geography.js`、`content/landmark-categories.js`、`content/pinyin.js` 及 `content/travel-groups.js`。公开海拔单列，采样约值注明取样位置。修改 `src/connections.js` 前先找旧点能自然引入新点的位置。有专题时同步检查 `src/journal.js` 的观察落点。

## 交付检查

```sh
python3 scripts/build_landmark_elevations.py
python3 scripts/audit_imagery.py --output dist/quality-after --previous dist/quality-before
node scripts/check-pinyin.cjs
python3 scripts/build.py
python3 scripts/check.py
ATLAS_CHECK_ALL_WEST=1 python3 scripts/debug.py --check exploration west-sichuan satellite-seams
```

检查本机 `dist/quality-after/index.html` 的原图、改后图和实际渲染。离线文件与按需版各走手机、桌面两种宽度。用汉字和拼音进入，沿关系探索，阅读，回看地图，再返回并重开探索。核对地标、镜头、阅读位置、分类与关键词。加查小屏大字号、慢载、首帧与回退。川西以外的新地点按批次补对应检查。

在 `docs/exploration-roadmap.md` 记录本轮原计划、追加、后续计划。列出入选和暂缓原因、来源缺口、实际复验范围、离线体积与首屏变化。保留原始复核数据以备比较。仅提交本轮相关改动，报告短哈希和完整说明。
