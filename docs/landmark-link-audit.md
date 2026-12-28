# 地标与专题的链接核查

> 以下是增补前的基线。已接入的地标、专题和地图回看见[本次收录记录](landmark-lancang-cuopu.md)。

2026-12-21 · [双线增补拟案](landmark-proposals.md) · [候选及下一步](landmark-proposals.tsv) · [本机图集](http://127.0.0.1:8890/#story=overview)

**已有链接能到达。优先处理缺少去向的地方。** 石鼓和虎跳峡各自有专题，读完却没有文字推荐把两段金沙江连起来。盐源盆地和梅龙沟口则是文章已经写到、地图仍未收录的实例。前者只需补关系，后者先补地点。以下“拟接”均为编辑建议，表格只为已经存在的目标提供可点链接。

## 一、现有地标之间，先补这几步

[地点推荐](../src/connections.js)有 129 个出发点、118 个不同目标，186 条有向链接中，48 对互通，其余 90 条单向。177 个地点中有 48 个没有文字推荐，仍可能有组内标记、观景目标或文章。判断是否有缺口，先看读者能否提出下一个问题。下表选的是**现有地点间尚无直接文字推荐**的方向。

| 优先级 | 出发 → 拟接 | 地图上的下一步与依据 |
| --- | --- | --- |
| 先接 | [石鼓 · 长江第一湾](http://127.0.0.1:8890/#place=yangtze-first-bend) → [虎跳峡](http://127.0.0.1:8890/#place=tiger) | 顺金沙江向下游看，找宽河弯在哪里收进两山之间。[文旅部线路](https://zhuanti.mct.gov.cn/csxz2022/yunnan/detail_g7yU_728/4432.html)列出这一顺序。两处各自保留河流转弯与峡谷剖面的专题。 |
| 先接 | [卡瓦格博](http://127.0.0.1:8890/#place=kawagebo) → [明永冰川](http://127.0.0.1:8890/#place=mingyong) | 从主峰东坡沿冰体下看，辨认冰舌进入哪条山谷。[现有地理说明](../content/catalog.js)点明坡面。[飞来寺](http://127.0.0.1:8890/#place=feilai)和雾浓顶已有指向主峰的视线，沿用原入口。 |
| 再接 | [丙中洛 · 怒江第一湾](http://127.0.0.1:8890/#place=bing) → [贡山县城](http://127.0.0.1:8890/#place=ugong) | 从河弯内侧的平地，顺江看县城落在山脚与江岸之间的哪一侧。两处均有[怒江河谷定位](../content/landmark-geography.js)。 |
| 再接 | [贡山县城](http://127.0.0.1:8890/#place=ugong) → [普拉底](http://127.0.0.1:8890/#place=naba) → [福贡县城](http://127.0.0.1:8890/#place=fugong) | [对照谷底聚落](../content/extra-landmarks.js)，先找普拉底河谷里的屋舍，再比较福贡街区沿岸延伸的长度。中间一站若无法从近景辨认聚落与江岸的关系，省去这一停。 |

不把所有双向链接都视为重复。五花海与熊猫海之间，上行辨认山崖，下行看湖盆展开，两个方向各有问题。另有两处文字推荐与观景目标指向同一地点，分别为八郎生都 → 雅拉、诺日朗观景台 → 诺日朗瀑布。文字入口还能从阅读面板进入目标，暂保留，新增观景点先试[现有目标交互](../src/map/viewpoints.js)。

## 二、新点通过核验后，怎样接回已有地图

逐点表中的“建议去向”从**新点出发**。下表补齐从**已有地点进入**的方向。两端均可用、镜头能辨认目标时再开放。一个地点最多保留两个文字去向，地图标记、专题和返回各司其职。

| 已有出发点 | 拟进入 | 保留的原去向或限制 |
| --- | --- | --- |
| [芒康盐井](http://127.0.0.1:8890/#place=salt) | 竹卡村 → 昌都城区 → 昂赛乡 | 后两步第二轮才接。沿澜沧江与扎曲读图，跨长距离先回到流域尺度。盐井不接怒江七十二拐。 |
| [剪子弯山垭口](http://127.0.0.1:8890/#place=jianziwan-pass) | 换到业拉山口 → 怒江七十二拐 | 保留雅江县城。两段是翻岭方式的比较。连续路段从邦达镇开始，不暗示两座山口相邻。 |
| [措普湖](http://127.0.0.1:8890/#place=cuopu-lake) | 志玛拥措 → 康珠拉措 → 措普寺 | 仍可直达措普寺。若第二片水面被定位环盖住，在图注中指出。 |
| [雨崩村](http://127.0.0.1:8890/#place=yubeng) | 上村一侧看冰湖，下村一侧看神瀑 | 两条分支分别进入。没有证据表明湖水直接流向瀑布。 |
| [新路海](http://127.0.0.1:8890/#place=yulongcuo) | 雀儿山旧垭口 | 保留雀儿山主峰。马尼干戈从聚居地入口顺国道 317 到新路海。 |
| [明永冰川](http://127.0.0.1:8890/#place=mingyong) | 换到斯农冰川，比较冰体所在的山谷 | 先核编目。明永村从聚居地进入，再向上看明永冰川。斯农沿原路返回明永，使用返回键。 |
| [福贡县城](http://127.0.0.1:8890/#place=fugong) | 沿怒江向南到六库，看河两岸的桥头 | 沿江串接，不按与知子罗的直线距离跳转。 |
| [稻城县城](http://127.0.0.1:8890/#place=daocheng) | 沿理亚路往北，到桑堆看草滩与河谷 | 保留香格里拉镇。兴伊措 → 桑堆 → 稻城沿理亚路展开，秋景另核同处实拍。 |
| [泸沽湖](http://127.0.0.1:8890/#place=lugu) | 北岸里格半岛，东侧大草海 | 半岛再换机位，草海再看走婚桥。格姆女神山从山峰或组内进入，保留全湖视角。 |

[丹巴县城](http://127.0.0.1:8890/#place=danba)已接甲居与中路，梅龙沟口从文章进入，沿河到县城即可。[勒通古镇](http://127.0.0.1:8890/#place=letong)和措普湖也不加第三条文字推荐，草坝从高原草甸主题或景点分类进入。盐源盆地与泸沽湖虽是空间近邻，目前没有足够依据从一处跳到另一处。

## 三、专题与地图，先补旧文再写新篇

**两篇缺少地图落点的旧文。** 原文各有两节，只有下面的具体位置需要新增回图动作。新地标详情拟进入对应专题，各补一去一回。

| 拟关联的专题与段落 | 正文回到地图的动作 | 图幅通过条件 |
| --- | --- | --- |
| 盐源盆地 → [邻谷越切越深](http://127.0.0.1:8890/#topic=ranges&article=mountains-rise-rivers-cut&section=2) | 第 2 节 → 盐源盆地。沿盆缘找缓坡过渡到窄谷的地方。 | 盆地边缘和切入的谷地同框。不能只见镇中心或把水系演变当作目测事实。 |
| 梅龙沟口 → [支沟口筑起一道坝](http://127.0.0.1:8890/#topic=conservation&article=mountain-flood-chain&section=1) | 第 1 节 → 梅龙沟口。隔着小金川河找阿娘寨一侧的坡脚。 | 沟口、主河与对岸同时可见。第 2 节沿用这一画面，不重复加按钮，不据现在的图断言当时的坝仍在。 |

**四篇能回图、没有地标首推的文章。** 这是入口取舍，链接本身可用。保留一处一个首推专题，按下列问题串联阅读，避免把同类文章列表再抄一遍。

| 从哪里读起 | 继续追问 | 对应地图 |
| --- | --- | --- |
| 虎跳峡 → [峡谷剖面第 2 节](http://127.0.0.1:8890/#topic=rivers&article=tiger-leaping-gorge&section=2) | 山脊怎样影响山腰和谷底的水分？可引向[季风与坡面第 2 节](http://127.0.0.1:8890/#topic=climate&article=mountain-slope-climate&section=2)。 | 虎跳峡两岸 |
| 海螺沟 → [冰川退缩](http://127.0.0.1:8890/#topic=ice&article=hailuogou-monitoring) | 冰退后，谷坡露出多少？[谷坡变化第 1 节](http://127.0.0.1:8890/#topic=ice&article=glacial-landforms&section=1)已有同专题目录入口，保留。 | 海螺沟冰体边缘 |
| [冰川边缘露出的裸地](http://127.0.0.1:8890/#topic=ice&article=glacial-landforms&section=1) | 碎石坡何时长出树林？可引向[林缘第 1 节](http://127.0.0.1:8890/#topic=life&article=forest-line-observations&section=1)。 | 海螺沟下游林缘 |
| 幺妹峰 → [从猫鼻梁辨认四峰](http://127.0.0.1:8890/#topic=ranges&article=siguniang-ridge&section=1) | 山脊相连，深谷如何隔开植物？可引向[高山植物第 2 节](http://127.0.0.1:8890/#topic=life&article=mountain-biodiversity&section=2)。 | 幺妹峰一带山脊与沟谷 |

贡嘎主峰的雪线文章可回看海螺沟，海螺沟的退缩文章可回望贡嘎。两篇都已有地标入口，保留交叉阅读。

**待新点成形后再考虑两篇。** 暂用下列 ID 协调候选表，尚无文章页面。新文章各自回答一个可在两幅图之间核对的问题。

| 选题与拟入口 | 第 1 节回图 | 第 2 节回图 | 何时值得成篇 |
| --- | --- | --- | --- |
| 《翻过业拉山，公路为什么一弯接一弯？》 `banda-road`。邦达镇、业拉山口、七十二拐 | 从草原到山脊 → 业拉山口，找公路翻过的低处 | 从山脊下沟 → 嘎玛沟旧路，沿同一坡面找连续回头弯 | 先核[路线资料第 6 页](https://ee.xizang.gov.cn/xwzx/gsgg/202303/P020230309408116288599.pdf#page=6)与能辨认旧路的地形剖面，重在同一路段两侧坡形。若只能讲垭口和坡度，沿用剪子弯山旧文。 |
| 《同一座泸沽湖，为什么一边看半岛，一边找水道？》 `lugu-shores`。里格半岛、大草海 | 三面临水 → 里格半岛，找连着陆地的窄处 | 水草之间 → 大草海，沿草丛间断续的水道看向湖心 | 核准[两岸地名和范围](landmark-proposals.md)，两处可在同季影像中对照才成篇。未核实走婚桥时不拿桥作落点。 |

## 四、逐篇复查现有入口

下表使用标题简称，列出实际能从哪个地点打开文章、哪一节能回到地图。最后一列只在当前地点与目标不同、且正文尚无同目标时出现。数字为节号，破折号表示没有该入口。链接打开本地构建，对应[正文](../content/column-library.js)、[首推规则](../src/journal.js)、[地图观察](../src/connections.js)与[文末显示条件](../src/atlas.js)。

| 现有文章 | 地标直达 | 节号 → 地图 | 有条件的文末地图 |
| --- | --- | --- | --- |
| [横断范围](http://127.0.0.1:8890/#topic=ranges&article=what-is-hengduan) | [九寨沟](http://127.0.0.1:8890/#place=jiuzhai) | 2 → [九寨沟](http://127.0.0.1:8890/#place=jiuzhai) | [黄龙沟](http://127.0.0.1:8890/#place=huanglong) |
| [缓坡与河网](http://127.0.0.1:8890/#topic=ranges&article=mountains-rise-rivers-cut) | 无 | 无 | — |
| [辨认幺妹峰](http://127.0.0.1:8890/#topic=ranges&article=siguniang-ridge) | [四姑娘山 · 幺妹峰](http://127.0.0.1:8890/#place=siguniang)、[猫鼻梁观景台](http://127.0.0.1:8890/#place=maobiliang)、[大峰](http://127.0.0.1:8890/#group=siguniang&member=siguniang-da&detail=1)、[二峰](http://127.0.0.1:8890/#group=siguniang&member=siguniang-er&detail=1)、[三峰](http://127.0.0.1:8890/#group=siguniang&member=siguniang-san&detail=1)、[长坪沟](http://127.0.0.1:8890/#group=siguniang&member=siguniang-changping&detail=1) | 1 → [猫鼻梁观景台](http://127.0.0.1:8890/#place=maobiliang)，2 → [长坪沟](http://127.0.0.1:8890/#group=siguniang&member=siguniang-changping&detail=1) | [四姑娘山 · 幺妹峰](http://127.0.0.1:8890/#place=siguniang) |
| [虎跳峡剖面](http://127.0.0.1:8890/#topic=rivers&article=tiger-leaping-gorge) | [虎跳峡](http://127.0.0.1:8890/#place=tiger) | 2 → [虎跳峡](http://127.0.0.1:8890/#place=tiger) | — |
| [金沙江转弯](http://127.0.0.1:8890/#topic=rivers&article=river-capture-evidence) | [石鼓 · 长江第一湾](http://127.0.0.1:8890/#place=yangtze-first-bend) | 1 → [石鼓 · 长江第一湾](http://127.0.0.1:8890/#place=yangtze-first-bend) | — |
| [季风与干热谷底](http://127.0.0.1:8890/#topic=climate&article=mountain-slope-climate) | 无 | 2 → [虎跳峡](http://127.0.0.1:8890/#place=tiger) | — |
| [雪线与冰舌](http://127.0.0.1:8890/#topic=climate&article=how-to-read-snowline) | [贡嘎山](http://127.0.0.1:8890/#place=gongga)、[子梅垭口](http://127.0.0.1:8890/#place=zimei-pass)、[雅哈垭口](http://127.0.0.1:8890/#place=yaha-pass) | 2 → [海螺沟冰川](http://127.0.0.1:8890/#place=hailuo) | [贡嘎山](http://127.0.0.1:8890/#place=gongga) |
| [冰川退缩](http://127.0.0.1:8890/#topic=ice&article=hailuogou-monitoring) | [海螺沟冰川](http://127.0.0.1:8890/#place=hailuo) | 2 → [贡嘎山](http://127.0.0.1:8890/#place=gongga) | [海螺沟冰川](http://127.0.0.1:8890/#place=hailuo) |
| [退冰后的谷坡](http://127.0.0.1:8890/#topic=ice&article=glacial-landforms) | 无 | 1 → [海螺沟冰川](http://127.0.0.1:8890/#place=hailuo) | — |
| [五花海水色](http://127.0.0.1:8890/#topic=wetlands&article=five-flower-water) | [九寨沟 · 五花海](http://127.0.0.1:8890/#place=five-flower-lake)、[熊猫海](http://127.0.0.1:8890/#group=jiuzhai&member=jiuzhai-panda&detail=1) | 1 → [熊猫海](http://127.0.0.1:8890/#group=jiuzhai&member=jiuzhai-panda&detail=1)，2 → [九寨沟 · 五花海](http://127.0.0.1:8890/#place=five-flower-lake) | — |
| [黄龙与九寨沟](http://127.0.0.1:8890/#topic=wetlands&article=lakes-and-pools) | [黄龙沟](http://127.0.0.1:8890/#place=huanglong)、[黄龙 · 五彩池](http://127.0.0.1:8890/#place=huanglong-five-color)、[黄龙 · 争艳池](http://127.0.0.1:8890/#place=zhengyan-pools)、[树正群海](http://127.0.0.1:8890/#group=jiuzhai&member=jiuzhai-shuzheng&detail=1)、[五彩池](http://127.0.0.1:8890/#group=jiuzhai&member=jiuzhai-five-color&detail=1) | 1 → [黄龙 · 五彩池](http://127.0.0.1:8890/#place=huanglong-five-color)，2 → [树正群海](http://127.0.0.1:8890/#group=jiuzhai&member=jiuzhai-shuzheng&detail=1) | [黄龙沟](http://127.0.0.1:8890/#place=huanglong) |
| [纳帕海消长](http://127.0.0.1:8890/#topic=wetlands&article=seasonal-wetlands) | [纳帕海](http://127.0.0.1:8890/#place=napa) | 2 → [纳帕海](http://127.0.0.1:8890/#place=napa) | — |
| [木格措水深](http://127.0.0.1:8890/#topic=wetlands&article=muge-lakes) | [木格措](http://127.0.0.1:8890/#place=muge)、[木格措 · 七色海](http://127.0.0.1:8890/#place=qisehai) | 1 → [木格措 · 七色海](http://127.0.0.1:8890/#place=qisehai)，2 → [木格措](http://127.0.0.1:8890/#place=muge) | — |
| [高山植物](http://127.0.0.1:8890/#topic=life&article=mountain-biodiversity) | 无 | 2 → [四姑娘山 · 幺妹峰](http://127.0.0.1:8890/#place=siguniang) | — |
| [碎石坡与林地](http://127.0.0.1:8890/#topic=life&article=forest-line-observations) | 无 | 1 → [海螺沟冰川](http://127.0.0.1:8890/#place=hailuo) | — |
| [亚丁草甸](http://127.0.0.1:8890/#topic=life&article=yading-meadows) | [亚丁 · 冲古草甸](http://127.0.0.1:8890/#place=chonggu)、[洛绒牛场](http://127.0.0.1:8890/#group=yading&member=luorong&detail=1) | 1 → [洛绒牛场](http://127.0.0.1:8890/#group=yading&member=luorong&detail=1)，2 → [亚丁 · 冲古草甸](http://127.0.0.1:8890/#place=chonggu) | — |
| [剪子弯山](http://127.0.0.1:8890/#topic=people&article=anatomy-of-a-pass) | [剪子弯山垭口](http://127.0.0.1:8890/#place=jianziwan-pass)、[雅江县城](http://127.0.0.1:8890/#place=yajiang) | 1 → [剪子弯山垭口](http://127.0.0.1:8890/#place=jianziwan-pass) | — |
| [芒康盐田](http://127.0.0.1:8890/#topic=people&article=salt-and-caravan-valleys) | [芒康盐井](http://127.0.0.1:8890/#place=salt) | 2 → [芒康盐井](http://127.0.0.1:8890/#place=salt) | — |
| [三江并流保护区](http://127.0.0.1:8890/#topic=conservation&article=parallel-rivers-protection) | [丙中洛 · 怒江第一湾](http://127.0.0.1:8890/#place=bing) | 2 → [丙中洛 · 怒江第一湾](http://127.0.0.1:8890/#place=bing) | — |
| [梅龙沟泥石流](http://127.0.0.1:8890/#topic=conservation&article=mountain-flood-chain) | 无 | 无 | — |

## 五、核查范围

在 `bb395fa` 的本机离线构建上，用 390 像素触控和 1378 像素桌面窗口分别操作。下列四项按方向计 243 条，每端各测一次为 486 次，另在第二种地图模式复测 372 次地标间跳转。组内选点、单独的观景视线、同栏文章目录与外部资料链接不纳入这个数字。

| 方向 | 基线 | 双端核查 |
| --- | --- | --- |
| 地标 → 地标 | 186 条，其中 43 条到组内成员 | 二维与三维各 372 次均到达，按出发详情、按钮文案、目标标题、地址和历史记录比对。 |
| 地标 → 专题 | 29 个地标，14 篇不同文章 | 58 次进入、返回均匹配原地点或组员。 |
| 专题正文 → 地标 | 18 篇，23 个段落按钮 | 46 次检查目标、图幅、俯角、缩放与返回正文位置。 |
| 文末 → 地标 | 5 个条件入口 | 从其他地点进入文章，10 次到达预期对象并返回正文。 |

另走完五条代表路径，核对返回原镜头、探索分类、搜索词与选中项。包括雅江 → 剪子弯山 → 专题 → 地图，虎跳峡 → 专题 → 地图，措普湖 → 措普寺，新路海 → 雀儿山，五花海 → 熊猫海 → 专题第 2 节 → 五花海。木格措图片解码前和九寨沟图幅切换中曾有提前取样，等待目标图幅及图片就绪后复测通过。三维地点跳转首轮 368 / 372 次通过，海螺沟 → 燕子沟、长坪沟 → 幺妹峰、雅哈垭口 → 泽桑拉、双桥沟 → 长坪沟超过 4.8 秒的等待上限。单独放宽到 30 秒后四条均通过，未评定加载性能。自动化实走使用本机浏览器，未覆盖真机、远端、所有拍摄机位或每条推荐文字的地理事实。
