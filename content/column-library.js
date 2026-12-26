const columnSources = {
  roadValleys: ["阿坝州公路管理局 · 理县至小金段沿线沟谷","https://abazhou.gov.cn/abazhou/c109690/202309/2a6ef2940cbc46b9bacf5ec9868e07a9.shtml"],
  qionglaiTunnel: ["理县政府 · 邛崃山隧道工程长度","https://www.ablixian.gov.cn/lxrmzf/c100051/202310/7f4f719be6374298bc0003ace6acfe70.shtml"],
  woriValleys: ["李忠东、李馨宇 · 沃日河与结斯沟等支谷","https://zrzykpywh.magtechjournal.com/article/2026/2096-9791/2096-9791-47-2-32.shtml"],
  woriRiver: ["中电建 · 沃日河和小金川","https://sdkf.powerchina.cn/col4335/art/2023/art_4335_1780593.html"],
  abaRivers: ["阿坝州水务局 · 杂谷脑河与小金川的归属","https://abazhou.gov.cn/abazhou/c109623/202601/7fabc33d696749009750cc02275bf393.shtml"],
  leshanRivers: ["乐山三江岸线调研 · 岷江和大渡河的汇口","https://www.93sc.gov.cn/view/49279.html"],
  jieguRivers: ["新华社 · 穿过玉树城区的两条河","https://www.news.cn/local/2023-07/27/c_1129769968.htm"],
  yushuRoute: ["新华每日电讯 · 从结古到囊谦的国道 214","https://www.news.cn/politics/20240719/8d1d7b965b3d490fa7bfec39851d6d4a/c.html"],
  nangqenBraids: ["青海日报 · 香达镇的扎曲河道","https://www.qhnews.com/newscenter/system/2026/08/10/030595736.shtml"],
  nujiangRoad: ["云南省交通运输厅 · 泸水到丙中洛的沿江公路","https://jtyst.yn.gov.cn/xyxw/202601/t20260105_3431033.html"],
  wuliPath: ["怒江州融媒体中心 · 过桥进雾里的古道","https://www.ynxc.gov.cn/html/2025/dianyoumudedi_0103/3018677.html"],
  bingWalk: ["清风好月花影 · 秋那桶、雾里与石门关沿途记录","https://www.sohu.com/a/664954010_121637297"],
  west: ["《中国自驾地理》· 横断山西部三列山脉","https://m.bjnews.com.cn/detail/172649584619965.html"],
  siguniangView: ["川观新闻 · 在猫鼻梁看四峰与幺妹峰","https://cbgc.scol.com.cn/news/6778293"],
  qamdoBanks: ["新华社 · 昌都两河汇流处的鸟瞰和方位","https://www.news.cn/publish/20250725/881e97c4ed574ff4a1d4780088f1a390/c.html"],
  debris: ["《Remote Sensing》· 海螺沟冰川的流速和冰面碎石","https://www.mdpi.com/2072-4292/16/3/571"],
  karst: ["九寨沟管理局 · 长海怎样补给五彩池","https://www.jiuzhai.com/news/scenic-news/8902-2023-04-22-09-27-21"],
  napaInflow: ["《地学前缘》· 纳帕海的补给支流和落水洞","https://cjournal.hep.com.cn/1005-2321/CN/1190580970979676580"],
  mugeOutlet: ["《Frontiers in Earth Science》· 木格措的入湖河流和出水口（第 3 页）","https://www.frontiersin.org/articles/10.3389/feart.2022.859471/pdf#page=3"],
  forestSequence: ["《Functional Ecology》· 海螺沟冰川退缩地的六个植被阶段","https://besjournals.onlinelibrary.wiley.com/doi/10.1111/1365-2435.70509"],
  riverBends: ["《沉积学报》· 水槽实验里的河弯侵蚀与堆积","https://www.cjxb.ac.cn/cn/article/doi/10.14027/j.issn.1000-0550.2024.078"],
  yelaRoad: ["中国新闻图片网 · 从业拉山口到怒江峡谷","https://www.cicphoto.com/cn/view14410219"],
  yelaBends: ["河南日报 · 业拉山的回头弯与隧道工程","https://henandaily.cn/news/2026/1216/1277883.html"],
  saltPans: ["西藏商报 · 加达村的晒盐台与卤池","https://wlt.xizang.gov.cn/xwzx_69/wlyw/dsdt/202612/t20261216_573633.html"],
  seven: ["《中国国家地理》· 沙鲁里山与七脉六江","https://www.dili360.com/article/p6423f0fdacc2d91.htm"],
  ridgeQionglai: ["阿坝州地方志 · 岷山、邛崃山与岷江","https://dfzb.abazhou.gov.cn/abzdfsbgs/c104048/202305/6daf75178805403d9dc3a7ad09729a50.shtml"],
  jiuzhaigou: ["文化和旅游部 · 岷山的九寨沟与黄龙","https://zhuanti.mct.gov.cn/rxhmxjgn2022/sichuan/detail/2901.html"],
  relief: ["《Earth Surface Dynamics》· 横断山区河流与地貌演变","https://esurf.copernicus.org/articles/12/783/2024/index.html"],
  maobiliang: ["川观新闻 · 从猫鼻梁辨认四姑娘山四峰","https://cbgc.scol.com.cn/news/5686572"],
  siguniang: ["四姑娘山地质公园 · 三条沟与四座雪峰","https://www.sgnsgeopark.cn/trends/news/288-2024-02-06-11-39-09"],
  siguniangIce: ["四姑娘山地质公园 · 幺妹峰西侧的悬冰川","https://www.sgnsgeopark.cn/conservation/databases/589-2022-01-01-12-00-12511"],
  tiger: ["新华社 · 玉龙雪山与哈巴雪山之间的虎跳峡","https://www.ynxc.gov.cn/html/2024/dianyoumudedi_1029/3016522.html"],
  shigu: ["云报客户端 · 丽江石鼓与长江第一湾","https://www.ynxc.gov.cn/html/2024/focus_0118/2116.html"],
  drainage: ["《JGR: Earth Surface》· 用碎屑锆石追溯剑川古河道的局限","https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2023JF007347"],
  angsai: ["国家林草局 · 昂赛乡的扎曲河谷","https://www.forestry.gov.cn/c/www/lcdt/525237.jhtml"],
  qamdo: ["西藏自治区文化和旅游厅 · 昌都两河汇流与江名","https://wlt.xizang.gov.cn/xccx/lytg/202509/t20250916_500166.html"],
  zhuka: ["昌都市生态环境局 · 竹卡村与澜沧江","https://sthj.changdu.gov.cn/hjbhj/c101255/202201/e9d2a2f610ac4bd28004855efaad1b1a.shtml"],
  dryValley: ["中科院西双版纳热带植物园 · 金沙江干热河谷植物考察","https://xtbg.cas.cn/2022/kywzq/prg/amxnh/202409/t20240923_7379070.html"],
  climate: ["《中国科学：地球科学》· 横断山地区气候与植被区划","https://doi.org/10.1360/SSTe-2023-0110"],
  gongga: ["贡嘎山站 · 从海螺沟森林到冰川的野外观测","https://ggf.cern.ac.cn/content?id=49136"],
  iceLandsat: ["《冰川冻土》· 1974—2020 年海螺沟冰川变化遥感监测","https://www.geores.com.cn/bcdt/CN/abstract/article/1000-0240/66493"],
  iceSlope: ["《Earth Surface Dynamics》· 海螺沟冰川变化与冰缘边坡","https://esurf.copernicus.org/articles/10/23/2022/"],
  ice: ["中科院转载光明日报 · 贡嘎山冰川多尺度观测","https://www.cas.cn/cm/202505/t20250528_5070389.shtml"],
  jiuzhaigouWater: ["阿坝州政府 · 九寨沟湖水的颜色","https://www.abazhou.gov.cn/abazhou/c101955/202607/3c4cf90e75884590addcff79ddd22f22.shtml"],
  fiveFlower: ["《Remote Sensing》· 五花海浅水区和深水区的反射光","https://www.mdpi.com/2072-4292/18/15/2596"],
  huanglong: ["国家林草局 · 黄龙彩池与钙华沉积","https://www.forestry.gov.cn/lyj/1/dfdt/20260623/677455.html"],
  napa: ["上观新闻 · 纳帕海与伊拉草原","https://hzjl.sh.gov.cn/n1308/20240206/3a6a0d1b7cfa4f8282306e47edc13d8c.html"],
  napaDrain: ["香格里拉市政府 · 纳帕海落水洞清淤与排水","https://www.xianggelila.gov.cn/zfxxgk_xglls/fdzdgknr/jytabljggk/zxtabljggk/202406/20240620_211861.html"],
  muge: ["文化和旅游部 · 康定木格措与七色海","https://zhuanti.mct.gov.cn/rxhmxjgn2022/beijing/detail_g7yU_506/3477.html"],
  cuopu: ["《中国自驾地理》· 海子山与措普沟的两对姊妹湖","https://m.bjnews.com.cn/detail/172831165219996.html"],
  lige: ["新华社 · 长江第一湾与泸沽湖里格半岛","https://www.news.cn/20250320/56f557b7492f42b4b664e8d2f9972b8f/c.html"],
  caohai: ["四川人大网 · 走婚桥下的水草与水面","https://www.scspc.gov.cn/xfjj/202412/157821.html"],
  alpineFlora: ["中国科学院 · 星耀武团队对横断山高寒植物的演化研究","https://www.cas.cn/xzfc/202305/t20230504_4885868.shtml"],
  alpineScience: ["中科院昆明植物所 · 喜马拉雅与横断山地区马先蒿的分化","https://kib.cas.cn/xwzx/kyjz/202411/t20241119_7442500.html"],
  succession: ["《Plant and Soil》· 海螺沟冰川退缩后的草本、灌木与森林","https://link.springer.com/article/10.1007/s11104-024-07128-1"],
  luorong: ["新华社 · 洛绒牛场的草甸与溪流","https://www.news.cn/politics/20241118/71025bc37dde4fa68487aa5169ab67df/c.html"],
  chonggu: ["甘孜文旅 · 从冲古草甸到洛绒牛场","https://cbgc.scol.com.cn/home/6232313"],
  tunnel: ["中国长安网 · 剪子弯山旧公路与隧道通车记录","https://www.chinapeace.gov.cn/chinapeace/c100059/2026-05/14/content_12837890.shtml"],
  banda: ["ZJHCOFI 的骑行记录 · 从邦达翻过业拉山口","https://www.zjhcofi.com/2023/08/13/ST-Line-Cycling/"],
  salt: ["西藏自治区人民政府 · 芒康盐井两岸盐田与传统工艺","https://www.xizang.gov.cn/xwzx_406/bmkx/202505/t20250522_479748.html"],
  people: ["西藏自治区党委 · 芒康古盐田与茶马古道","https://www.xzdw.gov.cn/xwzx/qnyw/202308/t20230819_388561.html"],
  parallel: ["云南网 · 三江并流世界自然遗产的八个片区","https://yn.yunnan.cn/system/2023/07/02/032652200.shtml"],
  meilong: ["《Frontiers in Earth Science》· 梅龙沟溃坝洪水与阿娘寨滑坡","https://www.frontiersin.org/journals/earth-science/articles/10.3389/feart.2022.827438/full"],
  meilongMechanism: ["《中国地质灾害与防治学报》· 梅龙沟“6·17”泥石流成灾机理","https://www.zgdzzhyfzxb.com/cn/article/doi/10.16031/j.cnki.issn.1003-8035.2022.03-03"],
  flood: ["李怡帆等，《地理学报》· 横断山区研究范围（图 1）与暴雨型山洪","https://www.geog.com.cn/CN/abstract/article/0375-5444/56567"]
};

const columnLibrary = {
  ranges: {
    title: '构造与山系',
    articles: [{
      id: 'what-is-hengduan',
      title: "九寨沟算不算横断山区？",
      summary: "从九寨沟往西南看，翻过几道山脊就是黄龙。两条沟都在岷山，算不算横断山区，取决于东界画在哪里。",
      sections: [
        ["从岷江认出东边两列山","沿岷江上游往南看，河谷以西是邛崃山，四姑娘山就在这列山上。河谷以东是岷山，主峰雪宝顶在松潘。"],
        ["九寨沟和黄龙在同一列山上","按「七脉六江」的划分，岷山是横断山脉最东边的一列。九寨沟的湖群和雪宝顶北面的黄龙彩池，都落在这条界线以内。"]
      ],
      sources: [columnSources.seven, columnSources.west, columnSources.ridgeQionglai, columnSources.jiuzhaigou],
      place: 'huanglong'
    },{
      id: 'mountains-rise-rivers-cut',
      title: "深峡谷之上，成片缓坡从何而来？",
      summary: "站在谷底看，两边是陡壁。视线越过谷肩，山顶却有大片起伏和缓的土地。那些高地曾经连成一片吗？",
      sections: [
        ["一条河怎样失去上游", "两条河之间的分水岭也会移动。一侧的支流不断向源头侵蚀，可能把原本流向另一侧的水引走。失去上游的河流来水减少，向下切割河床的力量也随之减弱。"],
        ["邻谷越切越深", "水少的一侧保留下较平缓的谷地，邻近的河流却仍在下切。久而久之，原先的谷地就高悬在深峡谷旁。从盐源盆地一带的河网看，这里的河流可能就曾失去过一部分上游来水。几片缓坡今天高度相近，也可能是各自形成的。"]
      ],
      sources: [columnSources.relief]
    },{
      id: 'siguniang-ridge',
      fieldReferences: {1:['maobiliang','observation']},
      title: "从猫鼻梁望去，哪一座是幺妹峰？",
      summary: "从猫鼻梁向北偏东望，四个峰顶挤在一小段天际线上。把地图转到俯视，才看得出它们离观景台有远有近。",
      sections: [
        ["最高的那座离得最远", "左边高耸的是幺妹峰。往右数，依次是三峰、二峰和峰顶宽圆的大峰。按猫鼻梁与各峰的位置估算，大峰离观景台约 9.6 公里，幺妹峰却在约 14.2 公里外。四座山峰大致沿南北方向排列，从西南侧斜望，两端的峰顶在水平方向上只相隔约 16°。"],
        ["转到西侧，冰川悬在半山腰", "长坪沟里的木骡子草甸，与幺妹峰顶的水平距离只剩约 3.5 公里。从这里向东偏南看，晴天能望见西壁上几片彼此分开的冰川。山壁陡峭，冰体悬在高处，末端远离谷底，因而得名悬冰川。"]
      ],
      sources: [columnSources.maobiliang, columnSources.siguniangView, columnSources.siguniang, columnSources.siguniangIce],
      place: 'siguniang'
    }]
  },
  rivers: {
    title: '河流与峡谷',
    articles: [{
      id: 'tiger-leaping-gorge',
      title: "同一段虎跳峡，近景里的谷底为何低了四百多米？",
      summary: "金沙江从玉龙雪山与哈巴雪山之间穿过。沿同一条线横切峡谷，放大地图换到近景，连谷底的海拔都变了。",
      sections: [
        ["同一条剖面，谷底相差约 449 米", "沿北纬 27.1922° 横切峡谷，从东经 100.075° 到 100.160°，区域地形图上最低处约为海拔 2,261 米。换到卫星近景的地形网格，最低处降到约 1,812 米。"],
        ["狭窄的河床藏在陡坡之间", "区域网格间距约 2.2 公里，狭窄的谷底容易和两侧高坡混在一起。近景网格间距约 58 米，能更细地描出谷形。这条线上最高点与最低点的高差随之从约 2,075 米变为 2,466 米。剖线没有穿过所有峰顶，最低点也未必正落在江面上。"]
      ],
      sources: [columnSources.tiger],
      place: 'tiger'
    },{
      id: 'river-capture-evidence',
      title: "金沙江在石鼓转弯以前，曾经一路向南吗？",
      summary: "在石鼓，南下的金沙江突然折向东北。弯道以南的剑川盆地里，古老的河砂可能记下了江水过去的方向。",
      sections: [
        ["弯道以南的线索", "一种解释认为，金沙江上游的水曾经流经剑川，后来才转入今天的长江水系。若是如此，江水一路搬运的砂粒中，可能还留着从上游岩石里剥落的矿物。"],
        ["一粒锆石的几种来路", "锆石能记录它在岩石中形成的年代。剑川沉积物中一些矿物的年龄与金沙江上游的相近，但别处的岩层也能提供同龄矿物。要追出古河道，还得看这些沉积层一路分布到哪里、当年水流朝哪个方向。金沙江是否曾与古红河相连，仍有争议。"]
      ],
      sources: [columnSources.shigu, columnSources.drainage, columnSources.relief],
      place: 'yangtze-first-bend'
    },{
      id: 'lancang-confluence',
      title: "扎曲流到哪里，才叫澜沧江？",
      summary: "青海杂多县的昂赛乡在澜沧江源区，穿过乡里的河却叫扎曲。沿河往下游走，江名在两条河交汇的地方变了。",
      sections: [
        ["昂赛乡的河弯","扎曲贴着山脚，在昂赛的两片房屋之间拐出一个大弯。弯道外侧的山坡直抵水边，内侧留出一片平地，房屋就建在这里。"],
        ["昌都城下的两条河","在西藏昌都，把地图转到北朝上。扎曲在东，昂曲在西。两条河夹着一片街区，在街区南端汇成澜沧江。再往南，芒康县竹卡村的竹卡大桥横跨江面。"]
      ],
      sources: [columnSources.angsai, columnSources.qamdoBanks, columnSources.qamdo, columnSources.zhuka],
      place: 'qamdo-town'
    },{
      id: 'jiegu-valleys',
      title: '从结古到囊谦，路上有两条扎曲',
      summary: '在玉树市区的河边散步，河名叫扎曲。沿国道 214 往南，翻过山，到囊谦县城又遇见一条扎曲。从河名看像是重逢，摊开地图才发现，公路已经越过一道分水岭。',
      sections: [
        ['结古，寺院下面的河湾', '从结古寺下到街上，一带绿树在灰白色的楼房间拐了个弯。扎曲河和巴塘河在这里相会，向东流入长江上游的通天河。从 2016 年起，调查人员在两条河的流域布设红外相机。相机拍到了欧亚水獭，连城里的河段也有它们的踪迹。'],
        ['香达镇，街区东边的沙洲', '越过分水岭，国道进入澜沧江上游。囊谦县城香达镇东边，另一条扎曲铺开一片宽阔的河床。挑一座桥，把桥下的水道往两头追。水流在浅滩间分开，绕过一条条沙洲又合到一起。'],
        ['再往南，到昌都认河名', '沿这条扎曲往下游，到西藏昌都，昂曲从城西来。两河夹着一片越往南越窄的街区。过了街区的尖端，两条河有了同一个名字，澜沧江。']
      ],
      fieldPhotos: {
        1:{key:'jiegu-valleys',caption:'结古北山，右边的红墙高出街边的屋顶，左侧的房屋依山叠起'},
        2:{satellite:'nangqen'}
      },
      fieldReferences: {3:['qamdo-town','place']},
      sources: [columnSources.jieguRivers, columnSources.yushuRoute, columnSources.nangqenBraids, columnSources.qamdoBanks],
      place: 'yushu'
    }]
  },
  climate: {
    title: '季风与雪线',
    articles: [{
      id: 'mountain-slope-climate',
      title: "季风带来雨水，为什么山腰长森林，谷底却干热？",
      summary: "金沙江流过虎跳峡，江边的石坡上长着低矮的灌木。沿山坡往高处看，有些地方却是成片的林子。",
      sections: [
        ["水汽翻过山脊","西南方向的暖湿空气遇到高山，沿迎风坡爬升、冷却，一部分水汽凝结成雨。空气越过山脊，向背风一侧的河谷下沉，温度又升了上来。"],
        ["下虎跳附近的灌丛","金沙江流到下虎跳一带，谷底海拔降低，气温升高。背风的谷底雨水少，能在这里扎根的多是耐旱的灌木。沿江采集植物的研究者看到，谷底的灌丛低矮多刺，坡上树木稀疏，树下长着一丛丛高草。"]
      ],
      sources: [columnSources.dryValley, columnSources.climate],
      place: 'tiger'
    },{
      id: 'how-to-read-snowline',
      fieldPhotos: {2:{key:'hailuo',caption:'一月的海螺沟，谷底的冰川覆着雪，两侧山坡上是深色的林带'}},
      title: "贡嘎山的冰舌为何能伸到雪线以下？",
      summary: "在贡嘎山东坡，海螺沟的冰舌伸进了森林。谷底的积雪到了暖季就会融化，这里的冰从哪里来？",
      sections: [
        ["山脊截住了水汽","大雪山南北延伸，季风带来的湿润空气在山前抬升。贡嘎山东坡多雨，西坡相对干燥。主峰周围有大片山地高出雪线，夏天过后，冬春积下的雪还能留下一部分。"],
        ["谷底的冰，来自更高处", "高处的积雪逐年堆积，压实成冰。冰在重力作用下缓缓流向谷底。即使低处一年融掉的冰雪多过新积下的雪，上游流下来的冰仍能补给雪线以下的冰舌。顺着冰舌往下看，冰面上的碎石越来越厚。靠近冰舌末端，有些地方的碎石层厚度超过 1 米。"]
      ],
      sources: [columnSources.gongga, columnSources.iceLandsat, columnSources.debris],
      place: 'gongga'
    }]
  },
  ice: {
    title: '冰川变化',
    articles: [{
      id: 'hailuogou-monitoring',
      title: "冰在往下游走，海螺沟冰川为何还在后退？",
      summary: "在冰面上做一个记号。过一段时间，记号可能已经沿山谷向下游移动，冰舌的尽头却向上游退去。",
      sections: [
        ["跟着冰走，还是盯着冰舌尽头？", "把 1974 年到 2020 年的五期卫星影像放在一起，逐张勾出海螺沟冰川的轮廓，就能比较冰舌尽头的位置。要看冰本身流了多远，得在不同影像里认出冰面上的同一处特征。"],
        ["上游补来的冰赶不上消融", "冰沿谷往下流，到了低处更容易消融。一旦末端消融量超过上游补给，最靠下游的一段就会消失，冰舌尽头随之向上游退。研究者还用无人机测量冰面高程。2018 年至 2021 年，海螺沟冰川的冰舌段平均减薄约 14 米。"]
      ],
      sources: [columnSources.iceLandsat, columnSources.gongga, columnSources.ice],
      place: 'hailuo'
    },{
      id: 'glacial-landforms',
      areaChart:{section:1,source:columnSources.iceSlope,observations:[[1990,0.31,0.27],[2020,1.38,0.06]]},
      title: "冰川退去，海螺沟的谷坡还在变",
      summary: "海螺沟冰舌与两侧森林之间，夹着一带灰褐色的碎石坡。冰面降低后，坡上的石块和泥沙又去了哪里？",
      sections: [
        ["冰舌两侧露出了多少土地？", "研究者估算，1990 年到 2020 年间，海螺沟冰川边缘的裸地从约 0.3 平方公里扩大到约 1.4 平方公里。冰体变薄，原先贴着冰面的谷坡也逐渐露了出来。"],
        ["落石向下，冲沟向上", "松散的碎屑会沿坡滑落。流水冲走沟头的泥沙，沟头便一步步向坡上退。两侧谷坡的岩层和堆积物不同，变化也不一样。2018 年，海螺沟一侧的谷坡上就发生过一次较大的落石。"]
      ],
      sources: [columnSources.iceSlope, columnSources.iceLandsat],
      place: 'hailuo'
    }]
  },
  wetlands: {
    title: '湖泊与湿地',
    articles: [{
      id:'five-flower-water',place:'five-flower-lake',image:'five-flower-lake',
      fieldPhotos:{1:{key:'jiuzhai-panda',caption:'日则沟上游 · 熊猫海。左岸石滩旁的水面映着天空，紧邻的深色水面映着对岸山林'}},
      title: "五花海的蓝和绿，藏在水里还是湖底？",
      summary: "浅水里，倒木的枝杈清晰可见。目光移向湖心，湖底的纹理渐渐隐去，蓝绿色却还在。",
      sections: [
        ["湖水里的蓝绿光", "阳光进入湖水后，各色光被吸收和散射的程度不同。九寨沟湖水中悬浮的细小碳酸钙颗粒也会散射阳光。从水里返回的光中，蓝光和绿光格外突出。从岸边看，水面上还叠着天空和山林的倒影。"],
        ["浅滩透出湖底的颜色", "五花海长约 450 米，水深约 3.8 至 12 米。浅水处，阳光能照到湖底，再反射回来。湖底有浅色钙华、藻类和暗色倒木，水面看上去便有了深浅不同的色块。水越深，光往返的路越长，湖底对水色的影响就越弱。"]
      ],
      sources: [columnSources.jiuzhaigouWater, columnSources.fiveFlower]
    },{
      id: 'lakes-and-pools',
      title: "黄龙层层叠池，九寨沟湖瀑相连",
      summary: "在黄龙，水漫过一道道浅色的池埂。向东北翻过几道山脊，到九寨沟树正沟，沿谷底铺开的湖面之间夹着瀑布。",
      sections: [
        ["黄龙的池埂在水里长高", "含钙的水顺坡流过，碳酸钙沿池缘沉积，逐渐堆成钙华埂。埂后蓄起一池水，水满了就漫过埂顶，流向下一级。"],
        ["树正沟的湖与瀑","沿树正沟顺流看，水到了平缓的地段，铺展开来，形成一片片湖。遇到陡坎，水越过滩上的树丛，跌进下一级湖里。到了则查洼沟，长海没有地表出水口，湖水却能顺着地下的岩溶通道流到下方的五彩池。"]
      ],
      sources: [columnSources.huanglong, columnSources.jiuzhaigou, columnSources.karst],
      place: 'huanglong'
    },{
      id: 'seasonal-wetlands',
      title: "纳帕海与伊拉草原，为何在同一处？",
      summary: "在香格里拉，雨水充足时，湖水漫过纳帕海边的草滩。水位降下来，成片的草地又露了出来，当地人叫它伊拉草原。",
      sections: [
        ["湖底有出水口","几条支流把水送进纳帕海。湖水又从湖底岩石的裂隙流入地下，这些出水口叫落水洞。2018 年纳帕海发生水患，第二年起，当地陆续清走堵在落水洞附近的淤泥和塌落的土石。"],
        ["水位降一点，湖岸退很远", "纳帕海盆地底部很平，水位稍降，大片浅滩就露出水面，候鸟能觅食的地方也随之改变。到了陡岸，同样的水位变化只会露出一条窄边。"]
      ],
      sources: [columnSources.napa, columnSources.napaInflow, columnSources.napaDrain],
      place: 'napa'
    },{
      id: 'muge-lakes',
      fieldReferences: {1:['qisehai','place']},
      title: "从七色海到木格措，湖岸为什么变了形？",
      summary: "在四川康定，七色海像一弯月牙。沿山谷往西南走，越过几道弯，同一条谷地里出现了一片开阔的湖面。",
      sections: [
        ["七色海内弯的山脚","俯看七色海，先沿湖岸从月牙的一头看到另一头。外侧的岸线绕出一道长弧，内侧有一片山脚伸进水里，湖面跟着它弯了过去。"],
        ["木格措东北角的缺口","木格措的两岸相距更远，主要的入湖河流从西北面流来。从湖心往东北看，湖面越收越窄。两侧山坡间的缺口就是出水口，湖水从这里流入雅拉河。"]
      ],
      sources: [columnSources.muge, columnSources.mugeOutlet],
      place: 'muge'
    },{
      id: 'cuopu-sisters',
      title: "措普湖北岸，哪两片水面是姊妹湖？",
      summary: "从理塘沿 318 国道往巴塘走，能在海子山望见一对姊妹湖。离开国道进了措普沟，林间还藏着一对，叫志玛拥措和康珠拉措。",
      sections: [
        ["大湖的两头","把地图转到北朝上，先沿措普湖的长轴看。湖的南面是一片开阔的草坝，溪水在草地上拐了好几个弯。北岸的树林一直长到水边，两片小湖就藏在林间。"],
        ["一道窄湾伸向措普湖","姊妹湖中，较大的一片水面向南收成一道窄湾，湾尖与措普湖只隔着一带树林。沿树林往东北看，在措普寺附近还能找到一片更小的水面。"]
      ],
      sources: [columnSources.cuopu],
      place: 'cuopu-sisters'
    },{
      id: 'lugu-shores',
      title: '泸沽湖的岸线，到了草海怎么就找不到了？',
      summary: '从北岸的里格观景台俯看，沿着屋前的水边就能描出半岛的轮廓。到了东岸的草海，水道一直伸进草丛。',
      sections: [
        ['小丘背后还有一条窄地', '从观景台看，里格半岛尽头的小丘几乎成了一座岛。顺着山脚的屋顶往回找，两道湖湾挨得最近的地方，仍有一条窄地连着北岸。越过小丘再往远处看，两边的水面就连在了一起。'],
        ['走婚桥下的水道', '从走婚桥上看，水道绕着草丛打弯。眼前像是到了岸边，草丛后面却又露出一片水。这样的浅水和草丛交错在一起，就是大草海湿地。']
      ],
      fieldPhotos: {
        1:{key:'lige-lookout-view',caption:'里格观景台向南偏东看。小丘两侧是湖湾，近处的窄地连着北岸'},
        2:{key:'lugu-walking-bridge',caption:'从走婚桥上望向对岸，木栏左侧露出一道水面'}
      },
      sources: [columnSources.lige, columnSources.caohai],
      place: 'lugu'
    }]
  },
  life: {
    title: '生物地理',
    articles: [{
      id: 'mountain-biodiversity',
      title: "横断山的高山植物，怎样分出了这么多种？",
      summary: "两座山头上的花长得很像，中间却隔着一道深谷。研究者把亲缘关系近的植物标在地图上，发现有些种类的分布区很少重叠。",
      sections: [
        ["从亲缘关系往回追","星耀武团队比较了横断山及邻近高寒地区 18 个类群、3,798 种被子植物的亲缘和分布。按他们的推算，大约七八百万年前，横断山植物分化出新物种的速度加快了。"],
        ["马先蒿分布在哪些山上","在喜马拉雅和横断山地区，研究者追踪了马先蒿属的一个分支。这个分支里，亲缘很近的物种往往各占一片山地。高处的生境被深谷隔开，山头之间的种群很少接触，可能逐渐分化。"]
      ],
      sources: [columnSources.alpineFlora, columnSources.alpineScience],
      place: 'siguniang'
    },{
      id: 'forest-line-observations',
      title: "冰舌退去，海螺沟的碎石滩怎样长成森林？",
      summary: "沿冰舌往下游看，碎石滩边缘有零星的草木，再往下游，树林渐渐连成一片。哪种植物最先在石缝里扎根？",
      sections: [
        ["先有草和灌木","海螺沟冰舌后退，谷底的碎石滩有的很早就露出来了，有的还刚刚露头。研究者沿谷底比较各处的草木，在冰退不久的地段，已经能见到豆科草本和沙棘一类的灌木。它们的根部有能固定空气中氮的微生物。"],
        ["杨树之后是针叶树","研究者根据树木年轮和铯-137 测年结果，估算各处冰退的年代。约在 20 世纪 70 年代露出的地面上，杨树和桦树已经成林。冰退得更早的地方，还长着成片的冷杉。"]
      ],
      sources: [columnSources.succession, columnSources.forestSequence, columnSources.iceLandsat],
      place: 'hailuo'
    },{
      id: 'yading-meadows',
      fieldReferences: {2:['chonggu','place']},
      title: "洛绒牛场和冲古草甸，溪水在哪里拐弯？",
      summary: "亚丁的雪峰下，洛绒牛场两侧是陡峭的山壁，谷底却铺着一大片草地。栈道横穿草地，脚下的溪水一路绕弯。",
      sections: [
        ["从山脚找到溪岸","从洛绒牛场上方俯看，先沿草甸两边的山脚描出谷底的轮廓。两侧陡坡离得远，溪流只占谷底窄窄的一线。草地一直伸到河弯里，水流绕过草地又折了回来。"],
        ["沿谷往北到冲古草甸","沿着冲古草甸的溪岸看，前一个弯里伸进水中的草地，到了下一个弯就换到了对岸。溪水转弯时，外侧的河岸容易受冲刷，内侧却容易积下泥沙。外岸后退，内岸向河心伸，弯道就可能越绕越远。"]
      ],
      sources: [columnSources.luorong, columnSources.chonggu, columnSources.riverBends],
      place: 'luorong'
    }]
  },
  people: {
    title: '垭口与古道',
    articles: [{
      id: 'anatomy-of-a-pass',
      title: "剪子弯山，旧路翻岭，新路穿山",
      summary: "从雅江往理塘，旧公路在剪子弯山的山坡上接连折返。明明挑了山脊上较低的垭口，为什么还要绕出这么多弯？",
      sections: [
        ["垭口低，去垭口的坡却陡", "两座山峰之间，山脊凹下去的地方叫鞍部。旧路从这里翻山，能少爬一段。可山腰依旧陡，公路沿坡来回折返，拉长了上坡的路，坡度才缓下来。"],
        ["隧道从山脊下方穿过", "2014 年 12 月 24 日，剪子弯山隧道通车。隧道口比垭口低，车从山腹穿到另一侧，少走了一段盘山路。"]
      ],
      sources: [columnSources.tunnel],
      place: 'jianziwan-pass'
    },{
      id: 'banda-road',
      fieldReferences: {1:['yela-pass','place'], 2:['nujiang-bends','place']},
      title: '从邦达到七十二拐，公路在哪儿翻过山脊？',
      summary: '邦达镇南面，公路从草地上伸向山脚。到了嘎玛沟一侧，路面却像一排排横线，叠在同一面山坡上。',
      sections: [
        ['先沿山脊找缺口', '从邦达镇顺旧路向南看，谷底的草地渐渐收窄，公路绕上山坡。到了业拉山口，路两边的山脊都比路面高。旧路从这处鞍部翻过了山。'],
        ['横线在两头接起来', '从山口往西南看，先挑一段长直路，跟到尽头，路面拐了个急弯，又朝来处伸去。相邻的两段路一高一低。公路横着多绕一程，就能用较缓的坡度往沟底下降。']
      ],
      fieldPhotos: {
        1:{satellite:'yela-pass'},
        2:{satellite:'nujiang-bends'}
      },
      sources: [columnSources.banda, columnSources.yelaRoad, columnSources.yelaBends],
      place: 'banda-town'
    },{
      id: 'salt-and-caravan-valleys',
      title: "芒康的盐田为何架在澜沧江边的陡坡上？",
      summary: "加达村附近，晒盐台沿江岸层层叠起。江水就在脚下，盐工取的卤水却来自岸边的井。",
      sections: [
        ["从盐井到晒台", "盐工从井里取出卤水，先在卤池里浓缩，再倒进晒盐田里摊成薄层。阳光和风带走水分，盐晶留在台面上。"],
        ["在陡坡上造出平地", "靠近盐井，卤水不用运得太远。可在澜沧江与陡坡之间，能铺开盐田的平地很少。加达村的盐工顺坡架起一层层柏木架，铺上红土，踩实抹平。台面中央略低，正好盛住卤水。"]
      ],
      sources: [columnSources.saltPans, columnSources.salt, columnSources.people],
      place: 'salt'
    },{
      id: 'lixiao-road',
      title: '理小路，穿过隧道，溪水换了方向',
      summary: '从理县去小金，进隧道前一路迎着水走，出隧道后却能顺着水下山。车从山腹里穿过，很容易错过头顶的分水岭。',
      sections: [
        ['毕棚沟口的岔路', '从二道桥拐进山，路边的溪水向身后流。过四南达村，南边忽然敞开一道宽口，那是毕棚沟。去龙王海要在这里向南转。理小路还要向西，经过庄房村，直到凉台沟口才拐进另一条朝南伸去的山谷。'],
        ['公路穿山，溪流留在两侧', '凉台沟上游，公路在山坡上回折，进了长 7.03 公里的理小隧道。理县一侧的水沿沟流回二道桥一带，汇入杂谷脑河，再入岷江。出洞到了小金县，眼前是大二普沟。这里的溪水向西南流，车和水开始同向。'],
        ['两边的水在乐山会合', '过了两河口，公路顺着结斯沟经过向花村、结斯乡和大坝村，到陈麻子桥接上国道 350。沟里的水汇入沃日河，经小金川流到丹巴，进了大渡河。沿这条水路再往下走，到乐山才与岷江相会。']
      ],
      fieldReferences: {1:['bipeng-gate','place'], 2:['lixiao-east','place'], 3:['jiesi','place']},
      fieldPhotos: {1:{satellite:'liangtaigou'}, 2:{satellite:'daerpu'}, 3:{satellite:'chenmazi'}},
      sources: [columnSources.roadValleys, columnSources.qionglaiTunnel, columnSources.woriValleys,
        columnSources.woriRiver, columnSources.abaRivers, columnSources.leshanRivers],
      place: 'erdaoqiao'
    },{
      id: 'nujiang-villages',
      title: '隔江看得见雾里村，进村的路藏在崖壁里',
      summary: '从丙中洛向北，怒江对岸有一片田地，房屋就散在田里。隔江能看清村子，沿着岸边找路，却先碰到一堵直落水边的岩壁。',
      sections: [
        ['在石门关看路占了多宽', '丙中洛镇的街道和田地铺在一片坝子上。到石门关，两岸的山脚挤到江边。照片里，公路贴着岩壁转弯，旁边还有一条露出水面的石滩。再往前，视线就让突出的山脚挡住了。'],
        ['过了桥，还要绕过山脚', '雾里村在江对岸。怒江州融媒体中心记者过桥后，走上了从崖壁里凿出的茶马古道。记者记下的这段路宽不足一米，远看只像山腰上的一道缝。绕过这段崖壁，才走到村里的田地。'],
        ['秋那桶的路朝山里拐', '沿江再向北，秋那桶和雾里虽同属丙中洛镇，找村子的方法却变了。先在江岸找一条从北边汇进来的小溪，再沿溪往山里看。两边的坡脚渐渐分开，屋舍和田块出现在支谷里。']
      ],
      fieldPhotos: {1:{satellite:'bing-town'}, 2:{satellite:'wuli'}},
      fieldReferences: {2:['wuli','place'], 3:['qiunatong','place']},
      sources: [columnSources.nujiangRoad, columnSources.wuliPath, columnSources.bingWalk],
      place: 'nu-shimen'
    }]
  },
  conservation: {
    title: '保护与社区',
    articles: [{
      id: 'parallel-rivers-protection',
      title: "三江并流，哪些地方划进了世界遗产？",
      summary: "沿怒江穿过一道又一道峡谷，山坡连绵不断。三江并流世界自然遗产的八个片区，却要到几列不同的山岭上去找。",
      sections: [
        ["从高黎贡山到哈巴雪山","怒江西侧有高黎贡山片区。往东翻过峡谷，澜沧江两侧的梅里雪山和白马雪山同属一个片区。再往东南，金沙江的虎跳峡旁还有哈巴雪山片区。"],
        ["从江湾抬头看山", "在丙中洛，怒江绕着山脚转弯。沿两岸的山坡往上看，林地一直铺向高处。三江并流保护区跨越多个海拔带，除了峡谷和森林，还有高山草甸、冰川和雪山。"]
      ],
      sources: [columnSources.parallel, columnSources.climate],
      place: 'bing'
    },{
      id: 'mountain-flood-chain',
      title: "梅龙沟的泥石流，为何让对岸的老滑坡再度滑动？",
      summary: "2020 年 6 月 17 日，四川丹巴梅龙沟暴发泥石流，堵住了小金川河。河水改了方向，直冲对岸阿娘寨的坡脚。",
      sections: [
        ["支沟口筑起一道坝", "梅龙沟口与阿娘寨古滑坡隔着小金川河相对。泥石流裹着石块和泥沙冲到沟口，在主河道里堆成一道堰塞坝。上游来水一时排不出去，水位随之上涨。"],
        ["缺口把水流推向对岸", "水从堰塞体泄出后，留在河床里的泥石仍占着一部分河道。河水被挤向对岸，冲刷阿娘寨古滑坡的坡脚。坡脚失去支撑，老滑坡的一部分又滑了下来。"]
      ],
      sources: [columnSources.meilong, columnSources.meilongMechanism, columnSources.flood]
    }]
  }
};
