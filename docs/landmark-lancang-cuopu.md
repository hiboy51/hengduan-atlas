# 措普沟与澜沧江上游 · 0.31.0 候选

[原拟案](landmark-proposals.md)列了 26 个地点。竹卡村和昌都城区分别补藏东两处空白。北岸两个小湖以一个姊妹湖入口收录。其余 22 处仍是候选，不提前生成地图链接。按[增补前清单](landmark-link-audit.md)对照，地标之间的文字推荐从 186 增至 201 条，地标直达文章从 29 增至 35 处，正文地图观察从 23 增至 27 处。原有 17 个组不变。

## 位置和近景

| 地标与 WGS84 图钉 | 图钉处网格估值 | 卫星影像与核对依据 |
| --- | --- | --- |
| [如美镇 · 竹卡村](http://127.0.0.1:8890/#place=zhuka-village) · [98.3511903，29.6183018](https://www.openstreetmap.org/node/332544153) | 约 2630 米 | [2026-02-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RMN_20260218_0_L2A)。选聚落内的具名节点，较初筛位置东南移约 190 米。河谷内能辨桥和道路。[昌都市资料](https://sthj.changdu.gov.cn/hjbhj/c101255/202201/e9d2a2f610ac4bd28004855efaad1b1a.shtml)明确写到竹卡大桥，影像中有多处跨江道路，不指定其中哪一座是老桥。 |
| [昌都城区](http://127.0.0.1:8890/#place=qamdo-town) · [97.181，31.1409](https://www.openstreetmap.org/node/288151892) | 约 3250 米 | [2026-10-26](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RLQ_20261026_0_L2A)。用城关镇节点，沿两河间的街区向南看[扎曲与昂曲汇合](https://wlt.xizang.gov.cn/xccx/lytg/202509/t20250916_500166.html)。图钉不代替河口。 |
| [措普沟 · 姊妹湖](http://127.0.0.1:8890/#place=cuopu-sisters) · [99.552412，30.501639](https://www.openstreetmap.org/way/659513898) | 约 4130 米 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20261025_0_L2A)。用较大水面上的参考点，与措普湖共用核心图幅，独立构图。向东北越过林地可见[另一处湖面](https://www.openstreetmap.org/way/659513899)。 |

定位资料 © [OpenStreetMap 贡献者，ODbL](https://www.openstreetmap.org/copyright)。昌都的地图节点仅用来定位，不采用节点的海拔标签。三处海拔均取自图钉附近的 Copernicus GLO-30 高程网格，按 10 米取整。竹卡与昌都各有同日 Sentinel-2 中景及核心区，影像像元约 20 米和 10 米，高程网格约 60 米和 30 米。核心区用[仓库脚本](../scripts/build_lancang_tiles.py)生成，外围沿用 Mapzen 地形与 EOX 2016 合成影像。竹卡村西侧外围局部偏亮，不能据合成图推断当前积雪。

[巴塘县政府](https://www.batang.gov.cn/lyjd/article/278902)确认两湖的合称和名字。[实地记录](https://sichuan.scol.com.cn/ggxw/202011/57949450.html)和地图对两个名字的东西顺序不一致，未逐片命名。志玛拥措、康珠拉措和“错”字异写都能检索到这一入口。图钉海拔只指较大的水面，不能代表两片湖的共同水位。

## 继续探索与专题

- 从芒康盐井向上游到竹卡村、昌都城区，再看昂赛乡的扎曲。逆向比较两河间的街区、村边桥梁和盐田。沿河读图不表示有一条贴江公路。昌都、竹卡、昂赛均可读[扎曲流到哪里，才叫澜沧江？](http://127.0.0.1:8890/#topic=rivers&article=lancang-confluence)。第一节看昂赛，第二节看昌都，区分源头与江名的起点。
- 从措普湖沿北岸到姊妹湖，再找东北面的措普寺，保留湖寺直达。三处均可读[措普湖北岸，哪两片水面是姊妹湖？](http://127.0.0.1:8890/#topic=wetlands&article=cuopu-sisters)。第一节比较大湖两端，第二节放大窄湾与相邻水面。
- 石鼓沿金沙江到虎跳峡，卡瓦格博向东看明永冰川，丙中洛顺怒江看贡山、普拉底和福贡。不将澜沧江盐井接到怒江弯道。盐源盆地和梅龙沟口仍待图幅，不借邻近地点给原文加按钮。

昌都用[1922 年出版的实景图版 V 上图](https://archive.org/details/cu31924089999209/page/n58/mode/1up)，姊妹湖用[四川画报社图 602448](https://sj.scpo.cn/detail/602448)。两者均为原页文字链接，未复制外部照片。竹卡村未核到可匿名打开、主体明确的村落实拍，地点照留空。三处均不新增独立观景台。
