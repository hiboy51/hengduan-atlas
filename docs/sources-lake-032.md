# 泸沽湖两岸与盐源盆地 · 0.32.0 候选资料

## 六处图钉和取样位置

坐标按 WGS84 经度、纬度排列。取自 © [OpenStreetMap 贡献者，ODbL](https://www.openstreetmap.org/copyright) 的节点、线和面直接与卫星影像对齐。里格还有照片 GPS 交叉核对。未把国内地图的 GCJ-02 兴趣点当作 WGS84，也未从规划图量取坐标。表中海拔均为图钉所在位置的 [Copernicus GLO-30](https://registry.opendata.aws/copernicus-dem/) 网格估值，网格间距约 30 米，按[图集取样方法](../scripts/build_landmark_elevations.py)取整至 10 米。

| 地点与分类 | 图钉和网格估值 | 如何区分对象 |
| --- | --- | --- |
| 里格半岛 · 景点 | [100.7503752，27.7300373](https://www.openstreetmap.org/node/265568821)，约 2700 米 | 取半岛尽头的小丘一带。西北侧另有[里格村节点](https://www.openstreetmap.org/node/265568803)。[云南规划文本第 29 页](https://lcj.yn.gov.cn/gsgg/202610/P020261021376719915649.pdf#page=29)分别写半岛和村落，[图 21](https://lcj.yn.gov.cn/gsgg/202610/P020261021376719915649.pdf#page=97)可对照邻近岛屿。半岛不另列聚居地。 |
| 里格观景台 · 观景台、景点 | [100.7488932，27.7339173](https://www.openstreetmap.org/node/4582408488)，约 2750 米 | [宁蒗县文旅局申报资料](https://www.lijiang.cn/index.php?s=Home/TourismContest/index/formid/18/#accordionFlush-471)分列里格、南门。取[环湖公路](https://www.openstreetmap.org/way/507701411)弯道旁的观景点。此节点本身未具名，与下表署明里格观景台的照片机位相差约 7 米。[东南侧另一节点](https://www.openstreetmap.org/node/265568822)靠近湖边，未采用。 |
| 格姆女神山 · 山峰、景点 | [100.7465037，27.7547484](https://www.openstreetmap.org/node/6678218895)，约 3750 米 | 取具名峰点，别名狮子山。对照[游览区资料](https://lcj.yn.gov.cn/gsgg/202610/P020261021376719915649.pdf#page=31)，分开[索道上站](https://www.openstreetmap.org/node/265568825)、[女神洞](https://www.openstreetmap.org/node/501557974)和[洞旁观景台](https://www.openstreetmap.org/node/11539291953)。峰点附近有局部高点，西侧山脊还有略高的网格。没有据此认定最高点或采用地图的海拔标签。 |
| 大草海 · 景点 | [100.85717，27.70568](https://www.openstreetmap.org/relation/4489746)，约 2690 米 | [四川规划附表 1-1](https://www.sc.gov.cn/10462/10778/10876/2022/6/17/dfef2e0262824ec0a9c6e87179b41336/files/03470786cf904efaafdef18c2892bf74.pdf#page=27)区分大、小草海，归为植物生态类群。将地图上「草海」的两段外环 322317585、322317589 首尾拼合，取其平面形心并保留五位小数。复算在湿地内、[小草海](https://www.openstreetmap.org/way/24427799)外。位置代表湿地内部，水草范围随季节变动，不增列一座湖。 |
| 走婚桥 · 景点 | [100.8757831，27.7129179](https://www.openstreetmap.org/way/322317610)，约 2690 米 | 取具名桥线九个节点中的[第五个](https://www.openstreetmap.org/node/3290900102)，与[草海栈道](https://www.openstreetmap.org/way/710390405)分开。[四川人大实地报道](https://www.scspc.gov.cn/cxjshjzybhwyh_gzdt_683/202412/162718.html)和桥上实拍互证木桥旁的草丛与水面。网格只能描述桥址附近地形，不能测出桥面高度。 |
| 盐源盆地 · 景点 | [101.360，27.435](https://www.openstreetmap.org/way/163721217)，约 2300 米 | 取盆地西南部田地间的一处河弯，到[河道节点](https://www.openstreetmap.org/node/1753996982)约 2 米。[《沉积学报》图 1 和第 2 节](https://html.rhhz.net/cjxb/20190405.htm)的梅雨镇钻孔位于同纬度以东约 820 米。[《四川文物》第 2 页](https://www.sckg.com/uploads/soft/20230515/2-2305151030455D.pdf#page=2)记载盆地内的梅雨河和两岸台地，地图标「卧落河」，正文用河弯指示位置。图钉仅代表这段谷底，不代替盆地中心或全盆地海拔。 |

## 从实景回到卫星图

- [2026 年 10 月 25 日，泸沽湖北岸](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261025_0_L2A)。半岛从北岸向湖中伸出，西北方是环湖路弯，向北可见格姆女神山的山脊。由观景台指向半岛的球面直线距离约 455 米，初始方位角约 161°。山峰在观景台北偏西，两者方向相反，不能把峰顶当成这条视线里半岛背后的山。
- [2026 年 10 月 25 日，泸沽湖东侧](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261025_0_L2A)。大草海内部深色水面断续分布，向东偏北约 2 公里到走婚桥。10 米像元可辨桥址周围的水草交界，桥面和栏杆看实拍。木桥有具名线和两端的定位照支持，未凭影像中的一条细线认定桥身。
- [2023 年 4 月 4 日，盐源盆地](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQL_20230404_0_L2A)。图钉一带能看到沿河的规则田块，向西南进入窄谷。对照高程横剖面，在 27.435°N 从 101.358°E 向东约 1.2 公里仍为缓地，往西约 1 公里已到陡坡。下游 27.414°N 的谷底靠近 101.339°E，两侧山坡相距更近。[河网研究图 2d 和图 7 的 4 号区域](https://esurf.copernicus.org/articles/12/783/2024/index.html)讨论了可能失去部分汇水区的过程。局部河弯只能用来辨认地形，不能单独证明发生过河流袭夺。

## 照片与许可

五张实拍均在无登录会话核对了维基共享资源文件页、照片、署名及 [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) 许可。用[项目导入脚本](../scripts/import_landmark_photos.py)缩放、转为 WebP，未裁切。照片日期与上面的卫星日期各自独立。

| 用途 | 摄影与原作 | 机位或可辨景物 |
| --- | --- | --- |
| 里格半岛地点照 | [Ngguls，2026-02-26](https://commons.wikimedia.org/wiki/File:20260226_Lugu_Lake_Lige_Peninsula_06.jpg) | 北岸机位，半岛尽头的小丘、屋舍和连岸窄地都入画。 |
| 里格观景台观景照 | [N509FZ，2023-09-30](https://commons.wikimedia.org/wiki/File:Lugu_Lake_from_Lige_Observation_Deck_%2820230930180236%29.jpg) | 机位 100.748833°E，27.733886°N。原题注明里格观景台，半岛在画面中央，近处两道湖湾和远处连成一片的湖面清晰。观景台本体未入画。检查平台百米内的 22 张定位照及县文旅局申报的 6 张照片，未见能辨认整座平台的地点照，缺项保留。 |
| 格姆女神山地点照 | [Ngguls，2026-02-26](https://commons.wikimedia.org/wiki/File:20260226_Gemu_Goddess_Mountain_06.jpg) | 从东侧拍摄，山脊、灰白岩壁和下方林坡清楚。排除云雾遮顶和前景遮住山体的照片。 |
| 大草海地点照 | [祝鱼贵，2026-02-26](https://commons.wikimedia.org/wiki/File:20260226_Caohai,_Lugu_Lake_03.jpg) | 桥南端附近，曲折的水道从枯草间穿过。拍摄位置与湿地形心分开。 |
| 走婚桥地点照 | [祝鱼贵，2026-02-26](https://commons.wikimedia.org/wiki/File:20260226_Walking_Marriage_Bridge,_Lugu_Lake_04.jpg) | 机位 100.876044°E，27.712519°N，在桥身南段，木栏、桥面和左侧水道清楚。另核同组[南端桥名牌](https://commons.wikimedia.org/wiki/File:20260226_Walking_Marriage_Bridge,_Lugu_Lake_02.jpg)与[北段栏杆](https://commons.wikimedia.org/wiki/File:20260226_Walking_Marriage_Bridge,_Lugu_Lake_05.jpg)。 |

盐源盆地另有[谢佼摄的卫城镇钟鼓楼村全景，新华社「古笮王国」村中村一节首图](https://www.news.cn/20260928/d396b572e73c418eb7c2e16c253a1495/c.html#D1l7BJrk5j7T6PMphsch)。已匿名核对原文图签和照片，果树后方能看到田野与远山。[卫城镇所在的盆地东部](https://www.mee.gov.cn/ywdt/gsgg/gongshi/wqgs_1/201903/W020190312291928327542.pdf#page=107)与图钉所在的西南部须明确区分。仅作原文文字链接，未复制或嵌入。尚缺西南部河弯机位的实拍，未用空间站夜景、孤立的稻田特写替代。

## 关联依据

全湖入口可分别向西北读半岛、向东读草海。半岛向上换到观景台，也可向北看格姆女神山。观景台用视线直接指向半岛，不再重复一条同目标的推荐。山峰与走婚桥都可拉远与泸沽湖面比较。大草海向东偏北看桥边水道。盐源盆地接「深峡谷之上，成片缓坡从何而来？」第 2 节，不因和泸沽湖同在盐源县就互推。
