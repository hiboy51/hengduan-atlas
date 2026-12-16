# 双周地标更新

建议隔周三北京时间 10 点复核一次。每次沿一条沟谷或一段公路，找能连成一次探索的景物和城镇。有证据才收录，无需凑满数量。默认只更新本地调试版，发布另行安排。

首批已完成[川西摄影地标](west-sichuan-scenic.md)和[川西城镇与村落](west-sichuan-hubs.md)。第二批已复核道孚、炉霍与马尔康。下一批建议先核对叠溪古城遗址、现代镇区与海子的位置关系。先查是否可借用已有地标解释，再决定是否需要单独图钉。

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
