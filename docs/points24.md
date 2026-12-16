# 川西环线补点与图景核对

2026-12-16 复查[环线摸底](audit-west/routes.md)提出的四个缺口。[前一批暂缓清单](west-sichuan-hubs.md)中的色达县城已单独收录。目录 129 → 133 处，独立近景区 59 → 63 处。四处各用一套卫星近景与核心图。位置相隔较远，继续使用地图上的地点关联，不将几处压进同一聚落。两座县城属于大环线样本，旧垭口、红石滩属于小环线延伸，均不作通行或补给建议。

## 落点、实景和下一步

| 地点与图钉 | 可辨地物及下一步 | 取舍与出处 |
|---|---|---|
| [新龙县城 · 如龙镇](https://www.openstreetmap.org/node/298347596) 100.3094871°E，30.9436899°N | 河弯内侧的街区、向西延伸的支沟。溯雅砻江去甘孜县城看宽滩，顺江到雅江县城对比两岸街道。 | [新龙县情概况](https://www.gzxl.gov.cn/xlgk/article/465724)核县治和干流。收录「茹龙镇」异写，保留如龙镇为现名。 |
| [色达县城 · 色柯镇](https://www.openstreetmap.org/node/1644082638) 100.3343515°E，32.2700548°N | 河谷北侧的街区向东南收窄。转向东南的喇荣沟，对比沟底与坡上聚落。 | 据[县城规划](https://www.gzzsdxrmzf.gov.cn/kjgh/article/283338)及[喇荣沟位置](https://www.openstreetmap.org/way/410417343)，两地直线相距约 18 公里。保留两个结果和原有佛学院深链接。 |
| [巴朗山垭口](https://www.openstreetmap.org/node/3830622400) 102.8944984°E，30.9107111°N | 东南坡公路的折返和山肩之间的低处。换到猫鼻梁望四姑娘山，或去四姑娘山镇看谷底。 | [阿坝州交通史料](https://abazhou.gov.cn/abazhou/c102049/202103/a8d6f232d9ec4b61b387fab8fd6c0724.shtml)与[公路隧道](https://www.openstreetmap.org/way/478460260)分开核对。索引收录「巴郎山」，不把隧道口、八郎生都当作垭口。鞍部剖面中心距图钉约 60 米，剖面用于辨认地形。 |
| [雅家埂红石滩](https://www.openstreetmap.org/way/877739469) 102.0406401°E，29.8414698°N | [山溪汇合处](https://www.openstreetmap.org/node/8166543678)的石滩向东南转折。去磨西看河谷间的台地。 | [康定市资料](https://www.kangding.gov.cn/kdsrmzf/c100547/201907/62b3d9f8f29e4c5a93363e6618f7e0bf.shtml)兼用「雅家埂」「雅家梗」。卫星图用于读河道，近照用于看红色。[当地藻类研究](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0037725)证实橘色藻细胞中的类胡萝卜素，不指定单一色素。 |

## 图幅与海拔

| 图钉 | Sentinel-2 L2A 采集日 | 原景与定位处网格约值 |
|---|---|---|
| 新龙县城 | 2025-05-11 | [S2C_47RPQ_20250511_1_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPQ_20250511_1_L2A) · 约 3090 米 |
| 色达县城 | 2025-05-11 | [S2C_47SPR_20250511_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SPR_20250511_0_L2A) · 约 3880 米 |
| 巴朗山垭口 | 2025-09-25 | [S2C_48RTV_20250925_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RTV_20250925_0_L2A) · 约 4480 米 |
| 雅家埂红石滩 | 2026-05-05 | [S2A_48RTU_20260505_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTU_20260505_0_L2A) · 约 3050 米 |

四处均用项目原有 [Sentinel-2 处理脚本](../scripts/sentinel_scene.py)取同日影像。中心约 6 公里范围使用约 10 米影像和 Copernicus GLO-30 约 30 米高程，外围用约 25 米影像、约 90 米高程。新龙、色达、雅家埂外围约 12 × 13 公里，巴朗山约 13 × 14 公里。高程由[标记点取样脚本](../scripts/build_landmark_elevations.py)计算并取整到十米，不沿用景区海拔区间、旧路牌或照片机位的高度。

逐一目视四处核心图，并核[场景分类与文件校验值](../data/imagery/scene-review.json)。新增八幅影像中心云占比均为零，巴朗山核心图仍有约 13.6% 的地形阴影，雅家埂核心图边缘有山地积雪。山影和积雪均保留，未靠调色将河床染红。

## 照片与方位校正

- [巴朗山垭口实拍](https://commons.wikimedia.org/wiki/File:巴郎山垭口_-_panoramio.jpg)由 Leeshan Chung 拍摄，[雅家埂红石滩实拍](https://commons.wikimedia.org/wiki/File:雅家梗红石滩_2016_刘祖赛_稻城亚丁_-_panoramio.jpg)由 liuzusai刘祖赛拍摄，两张均按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 收录网页缩图。红石滩拍摄位置在图钉东北约 400 米。垭口实拍记录 2013 年的公路情景，不据此判断道路开放情况。
- [新龙县城临江旧照](https://club2.autoimg.cn/album/g13/M05/61/40/userphotos/2016/04/23/13/970_wKgH1FcbCP2ABFFvAAJ7iQhysEA483.jpg)与[色达县城夜景](https://q7.itc.cn/q_70/images01/20240808/2208d1cb3794463194c06a6a9900627a.jpeg)仅保留点击后打开的原图链接。没有核到可离线再分发的县城照片，不借用喇荣沟或同县其他地点的实拍。
- [新都桥照片](https://commons.wikimedia.org/wiki/File:新都桥美景_-_Scenary_of_Xinduqiao_Town_-_2012.10_-_panoramio.jpg)摄于 2012 年 10 月 26 日，原始位置在镇中心以东约 15 公里。正文对照邻树的黄叶与裸枝，不把当时的叶色推及整个镇区。
- 按图钉复算球面方位。雀儿山主峰至新路海约 29°，黄龙沟在雪宝顶北侧，洛绒牛场至夏诺多吉约 100°。相应说明改为东北方、北侧、东偏南，保留地图定位的空间尺度。

## 本地验收

- 离线单文件和按需版均在 Chromium 确认，视口为 390 × 844 触屏模拟、页面根字号 135%，以及 1378 × 900 桌面。按需版在浏览器内将资源请求指向本地构建，未访问远端站点。
- 在「探索」里输入新龙、如龙镇拼音、色达、色柯拼音、巴朗山、雅家梗及对应拼音。色达县城在佛学院之前，八郎生都未混入「巴朗山」结果。点击结果一次直达地图，手机再点一次「了解更多」阅读。未加地图按钮。
- 分别走雅家埂到磨西、巴朗山到猫鼻梁、色达县城到喇荣沟、新龙到雅江。逐一返回后对照镜头数值和画布，重开探索保留搜索词。另从雅江打开垭口专题，点回剪子弯山垭口再退回正文，原段落滚动误差小于 2 像素。
- 已通过拼音、地理数据、离线构建、按需资源校验。未在 OPPO 真机复测，未把本地按需测试用作首屏速度依据。
