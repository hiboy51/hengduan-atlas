# 从常用地名进群景，从聚落找景物 · 2026-12-29

本轮修复从 `ac027bf` 和 RC5 开始。按北京时间 2021-12-29 至 2026-12-29 核查。旧址、坐标和旧画面用于对照。文字、实拍、卫星与选点分别核日期。现有 352 处独立地标和 44 处仅在群景内的地点均保留。没有复制出一批同名图钉。

## 三个目的地

| 搜索与直达 | 原始依据、检索和采用结果 |
| --- | --- |
| [丽江](http://127.0.0.1:8890/#group=lijiang-basin) | 搜“丽江 古城 大研 束河 白沙 假期 客流 2026 丽江融媒”。[丽江网廖浚宏 2026-10-09 现场报道](https://www.lijiang.cn/news/travel/article/182089.html)核古城客流和三地住宿需求，[2026-06-13 丽江融媒](https://www.lijiang.cn/news/travel/article/174837.html)交叉查古镇；[拉市海周边](https://www.lijiang.cn/article/131428.html)另核湖滨聚落。原“丽江坝的三座古镇”沿用 ID，6 点从大研、黑龙潭往北至束河、白沙，隔山另看拉市镇和拉市海。[首发日存疑的转载已换](destination-sources-20261229.json)。 |
| [香格里拉](http://127.0.0.1:8890/#group=jiantang) | 搜“香格里拉市 2026 暑期 热门 县域 独克宗”“高山植物园 纳帕海 东岸”。[云南网彭锡 2026-08-27](https://society.yunnan.cn/system/2026/08/27/034138510.shtml)引同程暑期盘点，只作选择依据。[春城晚报 2026-10-23](https://www.ccwb.cn/content/202610/23/c930465.html)核高山植物园。原“小中甸到建塘坝”的 4 站接入既有植物园，5 点串起小中甸坝、独克宗、松赞林寺和纳帕海一带。和国道 214 的 10 站共有独克宗、纳帕海、植物园，分别占 3/5 与 3/10。当地两片坝子和越过白马雪山的公路各有用途。保留四川稻城香格里拉镇的独立命中。 |
| [泸沽湖](http://127.0.0.1:8890/#group=lugu-lake) | 搜“泸沽湖 环湖 客流 景区 2025 2026”“里格半岛 格姆女神山 西北岸”“后龙山 女神湾 草海 走婚桥 东岸”。[丽江网 2025-12-22](https://www.lijiang.cn/article/164840.html)核景区范围与游客活动，[云南省林草局规划 2026-09，第 28 至 31、99 页](https://lcj.yn.gov.cn/gsgg/202610/P020261021376719915649.pdf)查大落水、蒗放、普洛，[盐源县林草局委托编制的四川泸沽湖规划 2022-03，第 12 页起](https://www.sc.gov.cn/10462/10778/10876/2022/6/17/dfef2e0262824ec0a9c6e87179b41336/files/03470786cf904efaafdef18c2892bf74.pdf)与原实走资料查草海南岸。原湖岸五组共用同一片湖水和环湖路线，合为一个群景，保留五个岸段和 21 处成员。读者仍能单独进入湖面 `#place=lugu`。 |

这三处均进“经典目的地”。直接点地名从探索进入群景只需一次。全库精确输入地名优先显示该群景，旧组题和原地名仍可找。原来的区域名保留作别名。核对[常用入口](../audit-west/guide.json)、[路线与范围](../audit-west/routes.json)以及雪山、季节两张分类表，后两表未涉及。新增字符串沿用现有 713 字拼音表，按汉字、旧名、全拼及首字母核对 472 个入口。

### 泸沽湖迁移

| 原组 | 数量 | 重点核对 |
| --- | ---: | --- |
| `lugu-south` | 6 | 南岸观景点望湖面，大洛水、蒗放、普洛、舍垮 |
| `lugu-grass` | 4 | 密洼、走婚桥、大草海、泸沽湖镇共用走婚桥的高清图，按站保留名称和针位 |
| `lugu-houlong` | 3 | 五支洛、洛洼北、女神湾，山脊两侧的湖水分开看 |
| `lugu-north` | 5 | 达祖、泸源崖、小洛水、尼赛、格姆女神山。泸源崖面向格姆女神山 |
| `lige-bay` | 3 | 里格观景台望半岛，里格村从原来路返回 |

[完整环湖游线](http://127.0.0.1:8890/#trail=lugu-ring)仍有 8 个主要站点。全程由 5 个群景入口和 21 处成员变为 1 个群景入口和原 21 处成员。旧组和旧成员组合按原表迁移。无效旧组合回到群景，不拼成新组中的其他成员。旧收藏 26 项归并为 22 项，保留第一次出现的顺序，未知键另行保留。旧地址打开后，地址栏显示合并后的群景。

### 卫星与高程取证

原中景东界约 100.87145°E，走婚桥图钉在 100.8757831°E，超出约 427 米。扩区继续用 [Sentinel-2 L2A 同一次过境](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261025_0_L2A)，采集日 2026-10-25。没有挪动图钉或拉伸旧像素。中景范围 100.679167 至 100.942778°E，27.608056 至 27.805833°N。影像 1299 × 1101、约 20 米，高程 950 × 713、约 30 米。舍垮村的 10 米核心此前受父图东边界限制，本次相应补足东侧。两处 SCL 都无无效值、缺陷、云和云影。保留山体阴影、未分类像元和原始产品信息，见[逐图统计及摘要](../../data/imagery/scene-review.json)。

复算使用项目已有的 NumPy、Pillow、Rasterio 制图环境。中景先按以下输入生成，再对照 `data/terrain/elevation.js` 和 `data/imagery/satellite.js` 的同名项。舍垮用父图新边界重新求窗。不要在旧的 `close-lugu` 边界上重跑舍垮。

```python
# 从项目根目录启动带 PYTHONPATH=scripts 的制图解释器
from pathlib import Path
from build_landmark_elevations import literal
from build_settlement_tiles import overview_bounds, windows
from sentinel_scene import build

cache = Path("dist/feedback/geo")
scene = "S2B_47RPL_20261025_0_L2A"
point = [100.811, 27.707]
grid, photo, quality = build("close-lugu", point, scene, label="泸沽湖",
    bounds=overview_bounds(point, (26, 22), 1), res=20, cache=cache)
assert grid == literal("data/terrain/elevation.js")["close-lugu"]
assert photo == literal("data/imagery/satellite.js")["close-lugu"]
entries = windows(literal("content/extra-landmarks.js"), literal("data/terrain/closeup-index.js"))
key, name, point, bounds, step, _, parent = next(x for x in entries if x[0] == "core-shekua")
grid, photo, quality = build(key, point, scene, label=name, bounds=bounds,
    res=step, parent=parent, cache=cache)
assert grid == literal("data/terrain/settlements.js")[key]
assert photo == literal("data/imagery/settlements.js")[key]
```

- [外围高程与影像](../satellite-rims.md)的复算范围采用同一组新边界。泸沽湖外围高程网格 184 × 171、影像 645 × 600，影像间距约 88 米。两幅外围的 SCL、可见光波段均从同一产品窗口读取，按 `build_rim_imagery.py --check --check-tile close-lugu --check-tile close-lugu-walking-bridge` 比对。全库外围影像按逐图摘要核验，未重新下载其余原片。
- `audit_imagery.py --previous` 比较 343 幅高清核心，唯一图像字节变化是舍垮。调整结斯沟、小中甸坝、中谷村温泉的角标不改变像素。重算 396 处图钉的高程口径未变。
- 同次合并未把 21 个点捏成一个不可选择的标签。桌面可读全组；390 和 320 像素的手机避免文字重叠，部分地点先显示为点。放大或展开成员栏可选到每一个地点。手势区域留在原地图上。

## 聚落与代表景物

按[改前 192 处筛查及完整逐点表](settlement-screen-20261229.md)复核 164 处聚居地和 28 处相关对象。该表保留当时的 80 组。以下为最终采用，3 个地点从聚居地移至景点，聚居地剩 161 处。均保留 ID、乡镇旧名与原针位。

- **结斯沟**。搜“小金 沿结斯沟 理小路 向花村 陈麻子桥 结斯沟口”。[阿坝州政府 2023-09-25](https://abazhou.gov.cn/abazhou/c109690/202309/2a6ef2940cbc46b9bacf5ec9868e07a9.shtml)和[中国交通报 2022-11-15](https://www.zgjtb.com/sichuan/2022-11/15/content_332180.html)核沟谷和沿线位置。[2026 年州政府材料](https://www.abazhou.gov.cn/abazhou/c101960/202610/347495d319294ffda567207d1067d878.shtml)交叉查结斯乡。取乡驻地旁谷底约 2770 米，东坡田路与谷底公路可辨。由向花村沿沟往南，到结斯沟后可顺沟看大坝村，再找陈麻子桥附近的汇流处。[海阔天空原帖](https://www.meipian.cn/54meqshn)“继续下山，车行结斯沟”段第 11、12 图实见招呼站与坡脚房屋。保留乡名作方位和服饰专题的行政归属。
- **小中甸坝**。搜“小中甸坝区 小中甸草原 国道 214 杜鹃 镇街 2026”。[香格里拉网 2026-04-30](https://www.xgll.com.cn/cityMini/site/content/1566620260430102820.html)及[香格里拉发布 2023-12-06](https://m.thepaper.cn/baijiahao_25559487)核坝区范围。图钉处为东侧镇街，30 米高程网格约 3230 米。向西看草地里的河弯。瑞丽江的河水 2025-05-08 的实拍留作阳塘路街景，草甸范围看地图。
- **中谷村温泉**。搜“康定 雅拉乡 中谷村 温泉池 中谷温泉 2025 2026”。[康定市政府 2024-10-12](https://www.kangding.gov.cn/xzdt/article/610557)及四川在线 2025-01-10《冬游四川丨泡温泉，看雪山！最新指南来了，周末可冲》核通用景名和所在村。沿雅拉河上行看村旁河弯，村内图钉处约 3090 米。原帖“小鱼滋味 · 八月的川西”正文第 2 图实见护栏外的温泉池，未确认具体泉眼。报道原网址与日期见文字台账，按印刷署名规则引用。
- **组内短名与同名误召回**。昂赛乡条目已有“扎曲河谷”，组内短名也显示该河谷。八美镇与墨石公园分处两地，景区搜索用“八美镇墨石公园”，保留八美镇本身。
- **暂缓 8 处**。巴塘草原、尼农峡谷、石月亮穿洞、曲孜卡具体温泉、来古冰川、上盐井天主教堂、郭吾古堡、先锋沙溪白族书局均不能用原乡镇图钉直接替代。缺口分别按草场代表段、峡谷口、洞址、温泉池、冰川分支或建筑位置继续核。保留有独立观察价值的聚落及原专题落点。未以搜索条数断言热度，也未把相邻景物机械互链。

## 生成页实走

本地 v5 首页 SHA-256 为 `0e72e1ad12def34f49d779a07a704bfe183a9699093b33fc8800b924ee471b00`。在本机 HTTP 页面使用 Chromium 桌面 1378×900 和触屏模拟 390×844，WebGL 与二维各走一次。手机大字、矮横屏另在探索和实拍套件查。原有游线测试首次仍等待 6 个聚落，按新分类改为逐个核 5 处，双端复测通过。

- `smoke-destinations.cjs` 冻结原五组，实际输入 5 条组、21 条成员、21 条局部及 3 条地形视角地址。每端每种模式 50 条，合计 200 次。另查三条目标关系、图层、标题、清单导出和首末项往返。验收记录在 `dist/destinations/{webgl,2d}`。
- 三处旧乡镇名搜索 → 读当前景物与图幅名 → 返回。同样进入丽江、香格里拉、泸沽湖，点湖面 → 大草海 → 岸线专题 → 第三节回看女神湾。连续返回，分别比对文章位置、两处地标和群景镜头、搜索位置。关探索再打开，原搜索词仍在。
- `smoke-road-imagery.cjs` 双端各核 229 个不同的冷启动入口。景观公路、聚落与游线另查地图点按、跨组、原来处恢复。图幅形状和清晰度见[融合复验](feather-20261229.md)。真实设备尚未验收。

独立终审另核 360×740 的香格里拉 → 高山植物园 → 纳帕海 → 连续返回。原先照片下边缘的“查看大图”在半屏时被固定栏部分遮住。只在半屏把提示移到图内右上角，保留照片大小和地图手势区。修后 v6 首页 `b4594876281e5578b3a8a97b4a3d3c185713de74e7b14268705b78907b06004b`。双端两模式重跑全套迁移及往返，另在该手机尺寸实点照片提示、打开同图、关闭，核两处共用 `core-napa` 时分别返回的镜头和阅读位置。见本地 `dist/feedback/dest6.log` 与 `dist/destinations/`。
