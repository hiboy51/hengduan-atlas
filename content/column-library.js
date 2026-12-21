const columnSources = {
  casRange: ['中国科学院地理科学与资源研究所 · 横断山脉', 'https://igsnrr.cas.cn/cbkx/kpyd/zgdl/cndm/202009/t20200910_5692382.html'],
  atlasScope: ['《中国国家地理》· 关于横断山划界的讨论', 'https://www.dili360.com/article/p598c05e70b87559.htm'],
  flood: ['李怡帆等，《地理学报》· 横断山区暴雨型山洪', 'https://www.geog.com.cn/CN/abstract/article/0375-5444/56567'],
  relief: ['《Earth Surface Dynamics》· 横断山区河流与地貌演变', 'https://esurf.copernicus.org/articles/12/783/2024/index.html'],
  drainage: ['河流沉积物溯源的证据与局限，《JGR: Earth Surface》', 'https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2023JF007347'],
  parallel: ['联合国教科文组织 · 云南三江并流保护区', 'https://whc.unesco.org/en/list/1083'],
  climate: ['《中国科学：地球科学》· 横断山地区气候与植被区划', 'https://doi.org/10.1360/SSTe-2023-0110'],
  gongga: ['中科院 · 贡嘎山高山生态系统观测试验站', 'https://www.cdb.cas.cn/zdpt/ywtz/202109/t20210909_6199742.html'],
  ice: ['中科院转载光明日报 · 贡嘎山冰川多尺度观测', 'https://www.cas.cn/cm/202505/t20250528_5070389.shtml'],
  huanglong: ['联合国教科文组织 · 黄龙风景名胜区', 'https://whc.unesco.org/en/list/638'],
  jiuzhaigou: ['联合国教科文组织 · 九寨沟风景名胜区', 'https://whc.unesco.org/en/list/637'],
  alpineFlora: ['Xing 与 Ree，《PNAS》· 横断山植物多样性来源', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5410793/'],
  alpineScience: ['Ding 等，《Science》· 青藏高原及邻近山地的高山植物演化', 'https://doi.org/10.1126/science.abb4484'],
  mountainRoad: ['《中国国家地理》· 剪子弯山和卡子拉山垭口', 'https://www.dili360.com/cng/article/p5350c3d7e118734.htm'],
  mapzen: ['AWS Open Data · Mapzen Terrain Tiles', 'https://registry.opendata.aws/terrain-tiles/'],
  gold: ['《Lithosphere》· 金沙江大拐弯与河流下切', 'https://doi.org/10.2113/2023/lithosphere_2023_244'],
  tiger: ["中国科学院地理科学与资源研究所 · 虎跳峡", "https://igsnrr.cas.cn/cbkx/kpyd/zgdl/cndm/202009/t20200910_5692350.html"],
  deepGorge: ["《地理学报》· 虎跳峡的相对高差及量法（PDF 第 5 页）", "https://www.dlyj.ac.cn/CN/article/downloadArticleFile.do?attachType=PDF&id=20740#page=5"],
  iceLandsat: ["《冰川冻土》· 1974—2020 年海螺沟冰川变化遥感监测", "https://www.geores.com.cn/bcdt/CN/abstract/article/1000-0240/66493"],
  iceSlope: ["《Earth Surface Dynamics》· 海螺沟冰川变化与冰缘边坡", "https://esurf.copernicus.org/articles/10/23/2022/"],
  succession: ["《山地学报》· 海螺沟冰川退缩区植被演替过程的碳动态", "https://www.geores.com.cn/sdxb/CN/abstract/article/1008-2786/62947"],
  jiuzhaigouWater: ["联合国教科文组织 · 九寨沟生物圈保护区", "https://www.unesco.org/en/mab/jiuzhaigou-valley"],
  napa: ["云南省林业和草原局 · 纳帕海国际重要湿地", "https://lcj.yn.gov.cn/special/2025/0730/6921.html"],
  napaWater: ["《人口与发展》网站 · 纳帕海补给支流与排泄落水洞实地采样", "https://rkyfz.pku.edu.cn/Article/info?aid=388322291"],
  napaDrain: ["纳帕海自然保护区管护局 · 2018 年水患与落水洞清淤", "https://xianggelila.gov.cn/zfxxgk_xglls_nphghj/fdzdgknr/jytabljggk/zxtabljggk/202407/20240704_210420.html"],
  napa2010: ["迪庆州人民政府 · 2010年纳帕海入冬水位报道", "https://www.diqing.gov.cn/xwzx/dqyw/201011/20101116_58005.html"],
  tunnel: ["中国长安网 · 剪子弯山旧公路与隧道通车记录", "https://www.chinapeace.gov.cn/chinapeace/c100059/2026-05/14/content_12837890.shtml"],
  salt: ["西藏自治区人民政府 · 芒康盐井两岸盐田与传统工艺", "https://www.xizang.gov.cn/xwzx_406/bmkx/202505/t20250522_479748.html"],
  saltIntangible: ["国家级非遗 · 芒康井盐晒制技艺", "https://www.ihchina.cn/project_details/14631/"],
  saltProcess: ["芒康县人民政府 · 井盐晒制技艺", "https://mangkang.changdu.gov.cn/mkx/c105861/201612/46ed5584fdc943e99ed9890de6b08cc9.shtml"],
  gonggaDebris: ["《地理学报》· 贡嘎山典型冰川表碛覆盖变化及其空间分异", "https://www.geog.com.cn/EN/abstract/article/0375-5444/50800"],
  meilong: ["《山地学报》· 丹巴县梅龙沟“6·17”泥石流灾害链调查", "https://www.geores.com.cn/sdxb/CN/abstract/article/1008-2786/62620"],
  meilongMechanism: ["《中国地质灾害与防治学报》· 梅龙沟“6·17”泥石流成灾机理", "https://doi.org/10.16031/j.cnki.issn.1003-8035.2022.03-03"]
};

const columnLibrary = {
  ranges: {
    title: '构造与山系',
    articles: [{
      id: 'what-is-hengduan',
      title: "九寨沟算不算横断山区？",
      summary: "九寨沟和黄龙都在岷山。有的地图把这列山放在横断山区的最东边，有的却把它留在界外。",
      sections: [
        ["岷江两岸的两列山", "沿岷江上游往南看，岷山与邛崃山分列河谷两侧。中科院地理资源所把横断山脉的东缘放在邛崃山。《中国国家地理》介绍的“七脉六江”则向东多算了一列山，把岷山也纳入其中。"],
        ["九寨沟与黄龙同在岷山", "九寨沟的湖群和黄龙的钙华池都在岷山山地。按七脉六江来数，两处都在横断山区。若从邛崃山往西数，两处就都在界外。"]
      ],
      sources: [columnSources.casRange, columnSources.atlasScope, columnSources.flood, columnSources.jiuzhaigou],
      place: 'huanglong'
    },{
      id: 'mountains-rise-rivers-cut',
      title: "深峡谷之上，成片缓坡从何而来？",
      summary: "站在谷底看，两边是陡壁。视线越过谷肩，山顶却有大片起伏和缓的土地。那些高地曾经连成一片吗？",
      sections: [
        ["一条河怎样失去上游", "两条河之间的分水岭也会移动。一侧的支流不断向源头侵蚀，可能把原本流向另一侧的水引走。失去上游的河流来水减少，向下切割河床的力量也随之减弱。"],
        ["邻谷越切越深", "水少的一侧保留下较平缓的谷地，邻近的河流却仍在下切。久而久之，原先的谷地就高悬在深峡谷旁。盐源盆地一带的河网留下了可能失去部分来水的线索。即使几片缓坡今天高度相近，它们也可能各自形成。"]
      ],
      sources: [columnSources.relief, columnSources.casRange]
    },{
      id: 'siguniang-ridge',
      title: "从猫鼻梁望去，哪一座是幺妹峰？",
      summary: "这面布满雪槽的北壁，属于四姑娘山最高的幺妹峰。在山的另一边，站在猫鼻梁望过去，四个峰顶挤在一小段天际线上。",
      sections: [
        ["最高的那座离得最远", "面向四姑娘山，先找左边高耸的幺妹峰。往右数，依次是三峰、二峰和顶上宽圆的大峰。按猫鼻梁与各峰的位置估算，大峰离观景台约 9.6 公里，幺妹峰却在约 14.2 公里外。这列山峰大致南北排列，从西南侧斜望，视线从一端扫到另一端，水平只转了约 16°。"],
        ["转到西侧，冰川悬在半山腰", "长坪沟里的木骡子草甸，与幺妹峰顶的水平距离只剩约 3.5 公里。从这里向东偏南看，晴天能望见西壁上几片彼此分开的冰川。山壁陡峭，冰体悬在高处，末端远离谷底，因而得名悬冰川。"]
      ],
      fieldPhotos: {1:{key:'siguniang-ridge',caption:'四姑娘山西南侧 · 2019 年 3 月 29 日。拍摄地点在猫鼻梁东北约 4 公里，左起幺妹峰、三峰、二峰、大峰'}},
      sources: [
        ["川观新闻 · 从猫鼻梁远眺四姑娘山", "https://cbgc.scol.com.cn/news/5686572"],
        ["阿坝州登山户外运动协会 · 辨认四姑娘山", "https://www.amosa.com.cn/m/article?id=57972&mid=63882"],
        ["四姑娘山地质公园 · 幺妹峰冰川", "https://www.sgnsgeopark.cn/conservation/databases/589-2022-01-01-12-00-12511"]
      ],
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
      sources: [columnSources.tiger, columnSources.deepGorge, columnSources.gold, columnSources.mapzen],
      place: 'tiger'
    },{
      id: 'river-capture-evidence',
      title: "金沙江在石鼓转弯以前，曾经一路向南吗？",
      summary: "在石鼓，南下的金沙江突然折向东北。弯道以南的剑川盆地里，古老的河砂可能记下了江水过去的方向。",
      sections: [
        ["弯道以南的线索", "一种解释认为，金沙江上游的水曾经流经剑川，后来才转入今天的长江水系。若是如此，江水一路搬运的砂粒中，可能还留着从上游岩石里剥落的矿物。"],
        ["一粒锆石的几种来路", "锆石能记录它在岩石中形成的年代。剑川沉积物中一些矿物的年龄与金沙江上游的相近，但别处的岩层也能提供同龄矿物。要追出古河道，还得看这些沉积层一路分布到哪里、当年水流朝哪个方向。金沙江是否曾与古红河相连，仍有争议。"]
      ],
      sources: [columnSources.gold, columnSources.drainage, columnSources.relief],
      place: 'yangtze-first-bend'
    },{
      id: 'lancang-confluence',
      title: "扎曲流到哪里，才叫澜沧江？",
      summary: "青海杂多县的昂赛乡在澜沧江源区，穿过乡里的河却叫扎曲。从这里找江水的源头和江名的起点，得往两个方向看。",
      sections: [
        ["从昂赛往上游", "扎曲贴着山脚，在昂赛的两片房屋之间拐出一个大弯。沿河往上游追，遇到两水相汇，该沿哪一支继续？周长进和关志华在考察澜沧江源头时，主要比较河长，也参照集水面积和水量，把源头追到了杂多县扎青乡。"],
        ["昌都城下的两条河", "顺扎曲而下，到了西藏昌都，还能看见另一条河。1922 年出版的一本游记里，有张朝北拍的昌都全景。照片右边是扎曲，左边是从西面流来的昂曲。两河在城下汇合，从这里起叫澜沧江。再往下游，到芒康县竹卡村，公路跨过的就是这条江。"]
      ],
      sources: [
        ["青海人大 · 扎曲流经昂赛乡", "https://qhrd.gov.cn/zyfb/qhrd/lnqhrd/2017n/2017nqhrdd9q/tbch_1715/201711/t20171117_52944.html"],
        ["周长进、关志华 · 澜沧江源头考察（《地理研究》，2001 年）", "https://www.dlyj.ac.cn/CN/abstract/article/1000-0585/9274"],
        ["康奈尔大学图书馆藏本 · 向北看昌都两河交汇处（图版 V 上图）", "https://archive.org/details/cu31924089999209/page/n58/mode/1up"],
        ["昂曲流域概况 · 昂曲与扎曲的位置（PDF 第 45 页）", "https://www.mee.gov.cn/ywgz/hjyxpj/jsxmhjyxpj/xmslqk/201912/W020191206534805296564.pdf#page=45"],
        ["西藏自治区文化和旅游厅 · 昌都两河汇流与江名", "https://wlt.xizang.gov.cn/xccx/lytg/202509/t20250916_500166.html"],
        ["昌都市生态环境局 · 竹卡村与澜沧江", "https://sthj.changdu.gov.cn/hjbhj/c101255/202201/e9d2a2f610ac4bd28004855efaad1b1a.shtml"]
      ],
      place: 'qamdo-town'
    }]
  },
  climate: {
    title: '季风与雪线',
    articles: [{
      id: 'mountain-slope-climate',
      title: "季风带来雨水，为什么山腰长森林，谷底却干热？",
      summary: "在金沙江、澜沧江和怒江的部分河段，从江边上山，先穿过灌丛和草坡，才进入湿润的山林。",
      sections: [
        ["水汽翻过山脊", "潮湿空气沿迎风坡爬升，逐渐冷却，水汽凝结成云，部分水分随雨落在坡上。越过山脊后，空气向河谷下沉，温度又升了上来。"],
        ["江边的土壤更容易失水", "深谷底部海拔低，气温往往较高。雨水少、蒸发又强的河段，土壤很快失水。沿江转过一道山弯，谷口朝向一变，湿润气流进入谷地的难易也会改变。干热的谷段因此沿江断续分布。"]
      ],
      sources: [columnSources.climate, columnSources.flood],
      place: 'tiger'
    },{
      id: 'how-to-read-snowline',
      fieldPhotos:{2:{key:'hailuo',caption:'东坡 · 海螺沟，2010 年。灰色碎石铺在冰面上，沿谷底延伸到林地之间'}},

      title: "贡嘎山的冰舌为何能伸到雪线以下？",
      summary: "从西面看，贡嘎主峰下是一整面雪壁。翻到东坡，海螺沟的冰舌却伸进了森林。谷底留不住常年的积雪，冰从哪里来？",
      sections: [
        ["山脊两边的雨雪", "东坡海螺沟附近，海拔约 3,000 米的测站年均降水约 1,700 毫米。西坡贡巴附近，海拔约 3,700 米的测站约为 900 毫米。两站相差约 700 米，雨雪的差别里也有海拔的影响。"],
        ["谷底的冰，来自更高处", "高处的积雪逐年堆积、压实成冰。冰在重力作用下缓慢流向谷底。即使低处每年融掉的冰雪多于当地的积雪，上游的冰仍在源源不断地流到雪线以下。沿谷往下，碎石逐渐盖住冰面，远看冰舌几乎和石滩连在一起。"]
      ],
      sources: [columnSources.gonggaDebris, columnSources.iceLandsat, columnSources.gongga],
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
        ["跟着冰走，还是盯着冰舌尽头？", "从 1974 年到 2020 年的五期卫星影像里，可以逐次画出海螺沟冰川的轮廓。若要看冰本身怎样流动，则要跟踪冰面上同一处特征，看它沿山谷移动了多远。"],
        ["上游补来的冰赶不上消融", "冰沿谷往下流，越往低处，末端的冰越容易消融。一旦损失超过上游补给，最靠下游的一段就会消失，冰舌尽头便向上游退。海螺沟的变化还藏在冰面之下，多期高程测量显示，冰舌中上段也在加速变薄。"]
      ],
      sources: [columnSources.iceLandsat, columnSources.iceSlope, columnSources.ice],
      place: 'hailuo'
    },{
      id: 'glacial-landforms',
      areaChart:{section:1,source:columnSources.iceSlope,observations:[[1990,0.31,0.27],[2020,1.38,0.06]]},
      title: "冰川退去，海螺沟的谷坡还在变",
      summary: "海螺沟冰舌与两侧森林之间，夹着一带灰褐色的碎石坡。冰面降低后，坡上的石块和泥沙又去了哪里？",
      sections: [
        ["冰舌两侧露出了多少土地？", "1990 年到 2020 年间，海螺沟冰川边缘的裸地从不足半平方公里扩大到一平方公里以上。冰体变薄，原先贴着冰面的谷坡也逐渐露了出来。"],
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
      summary: "浅水里，倒木的枝杈清晰可见。目光移向湖心，湖底的纹理渐渐隐去，蓝绿色却还在。两处的颜色，从哪里来？",
      sections: [
        ["湖水里的蓝绿光", "阳光进入湖水后，不同颜色的光被吸收和散射的程度不同。九寨沟的湖水里悬浮着细小的碳酸钙颗粒，它们也参与散射。回到眼睛里的光，蓝绿部分格外突出。不过，岸边看到的颜色还有一部分来自水面反射的天空和山林。"],
        ["浅滩透出湖底的颜色", "五花海全长约 450 米，水深却从约 3.8 米到 12 米不等。浅水处，阳光能照到湖底，再反射回来。浅色钙华、藻类和暗色倒木，让相邻的水面也有了明暗和色调的差别。水越深，光往返的路越长，湖底对水色的影响就越弱。"]
      ],
      sources: [["九寨沟湖水的蓝绿色 · Water，2020","https://www.mdpi.com/2073-4441/12/3/771"],["五花海浅水与深水区的反射光 · Remote Sensing，图 11","https://www.mdpi.com/2072-4292/18/15/2596"],columnSources.jiuzhaigouWater,['五花海实拍 · Chensiyuan','https://commons.wikimedia.org/wiki/File:1_jiuzhaigou_valley_wu_hua_hai_2011b.jpg']]
    },{
      id: 'lakes-and-pools',
      title: "黄龙层层叠池，九寨沟湖瀑相连",
      summary: "黄龙的池水漫过一道道浅色池埂，九寨沟的水却时而铺成湖，时而跌成瀑布。两处都有钙华。黄龙的水能把池埂越垒越高，九寨沟的水还会潜入地下。",
      sections: [
        ["黄龙的池埂在水里长高", "含钙的水顺坡流过，碳酸钙沿池缘沉积，逐渐堆成钙华埂。池埂抬高，身后便能蓄起一池水。水漫过埂顶，接着流向下一级。"],
        ["九寨沟的水还有地下通道", "树正沟里，湖面沿谷底一段段铺开，到了陡坎，水跌下去又汇入下一片湖。这里的岩石还被水溶出了裂隙和通道。地表的湖泊、溪流和地下水相通，水也能从看不见的地方穿过沟谷。"]
      ],
      sources: [columnSources.huanglong, columnSources.jiuzhaigou, columnSources.jiuzhaigouWater],
      place: 'huanglong'
    },{
      id: 'seasonal-wetlands',
      title: "纳帕海入冬，有时是草滩，有时还是湖",
      summary: "2010 年入冬，纳帕海仍有大片积水。香格里拉的雨季已经过去，湖水为什么迟迟不退？",
      sections: [
        ["湖底有出水口", "雨季里，几条支流把水送进纳帕海。湖水又能从落水洞流入地下。雨停以后，支流还在送水，落水洞排水的快慢也会影响草滩何时露出来。2018 年水患后，当地曾为落水洞清淤。"],
        ["水位降一点，湖岸退很远", "纳帕海盆地底部很平，水位稍降，大片浅滩就露出水面，候鸟能觅食的地方也随之改变。到了陡岸，同样的水位变化只会露出一条窄边。"]
      ],
      sources: [columnSources.napa, columnSources.napa2010, columnSources.napaWater, columnSources.napaDrain],
      place: 'napa'
    },{
      id: 'muge-lakes',
      title: "九千年前，木格措为什么突然变深了？",
      summary: "从七色海沿谷往上，绕过一道道山坡，木格措的湖面在眼前铺开。藏在湖底的微小藻壳，记录了湖水大幅上涨的一段往事。",
      sections: [
        ["水从山间的缺口流走", "七色海贴着山脚弯成一钩月牙。往西南走到木格措，山坡向两边退开，水面宽了许多。木格措的湖水从东北角流出，汇入雅拉河。要是山石堵住出口，湖水就会越积越高，直到漫过新的低处。"],
        ["湖底少了阳光", [
          "研究者一层层检查木格措湖底的沉积物。早期留下的藻壳，大多来自栖息在水底的硅藻。到了约九千年前，浮游硅藻突然占了上风。水变深，照到湖底的光就少了，底栖硅藻能生长的地方也随之缩小。",
          "湖东岸还留着滑坡的痕迹。结合湖底的记录，研究者推测，当时可能有一场地震引发滑坡，坍落的山石堵住了出水口，抬高了湖面。"
        ]]
      ],
      fieldPhotos: {1:{key:'qisehai',caption:'七色海 · 2009 年 9 月 8 日。与开篇的木格措摄于同一天，两岸林木在水面尽头收拢'}},
      sources: [
        ["中国中央电视台 · 七色海", "https://www.cntv.cn/lm/159/62/24023.html"],
        ["Hu 等 · 木格措全新世的湖水深度变化", "https://doi.org/10.1177/0959683615618263"],
        ["《湖泊科学》· 木格措的硅藻记录（图 3）", "https://jlakes.alljournals.cn/hpkx/article/pdf/20200511#page=6"]
      ],
      place: 'muge'
    },{
      id: 'cuopu-sisters',
      title: "措普湖北岸，哪两片水面是姊妹湖？",
      summary: "从理塘沿 318 国道往巴塘走，能在海子山望见一对姊妹湖。离开国道进了措普沟，林间还藏着一对，叫志玛拥措和康珠拉措。",
      sections: [
        ["大湖的两头", "从措普湖流出的溪水，蜿蜒穿过南面的麦隆通草坝。湖的另一头，高山松和冷杉一直长到水边。看新华社的航拍全景，远处两山之间露出草地，近处的树林就在北岸。"],
        ["一道窄湾伸向措普湖", "姊妹湖中，较大的一片水面向南收成一道窄湾，湾尖与措普湖只隔着一带树林。较小的一片更靠近东北边的措普寺。在航拍全景里，它只在画面最右边露出一角。"]
      ],
      sources: [
        ["新华社 · 胥冰洁航拍措普湖（组图第 2 张）", "https://www.news.cn/photo/2021-10/29/c_1128009865_2.htm"],
        ["巴塘县人民政府 · 措普湖、姊妹湖与措普寺", "https://www.batang.gov.cn/lyjd/article/278902"],
        ["《中国自驾地理》· 海子山与措普沟的两对姊妹湖", "https://m.bjnews.com.cn/detail/172831165219996.html"]
      ],
      place: 'cuopu-sisters'
    },{
      id: 'lugu-shores',
      title: '泸沽湖的岸线，到了草海怎么就找不到了？',
      summary: '从北岸的里格观景台望下去，沿着屋前的水边就能描出半岛的轮廓。到了东边的走婚桥，脚下是水，前方也是水，岸在哪里？',
      sections: [
        ['小丘背后还有一条窄地', '从观景台看，里格半岛尽头的小丘几乎成了一座岛。顺着山脚的屋顶往回找，两道湖湾挨得最近的地方，仍有一条窄地连着北岸。越过小丘再往远处看，两边的水面就连在了一起。'],
        ['一条水边变成许多条', '走婚桥下的水道贴着草丛打弯。沿水道往前看，一片草丛的尽头又露出另一片水面。把视线拉远，大草海里这样的小水面有许多，水和草交错铺成了一整片湿地。']
      ],
      fieldPhotos: {
        1:{key:'lige-lookout-view',caption:'里格观景台向南偏东看。小丘两侧是湖湾，近处的窄地连着北岸'},
        2:{key:'lugu-walking-bridge',caption:'从走婚桥上望向对岸，木栏左侧露出一道水面'}
      },
      sources: [
        ['宁蒗县文化和旅游局 · 里格观景台', 'https://www.lijiang.cn/index.php?s=Home/TourismContest/index/formid/18/#accordionFlush-471'],
        ['四川省 · 泸沽湖风景名胜区总体规划（第 27 页）', 'https://www.sc.gov.cn/10462/10778/10876/2022/6/17/dfef2e0262824ec0a9c6e87179b41336/files/03470786cf904efaafdef18c2892bf74.pdf#page=27'],
        ['四川人大网 · 走婚桥下的水草与水面', 'https://www.scspc.gov.cn/cxjshjzybhwyh_gzdt_683/202412/162718.html']
      ],
      place: 'lugu'
    }]
  },
  life: {
    title: '生物地理',
    articles: [{
      id: 'mountain-biodiversity',
      title: "横断山的高山植物，是从哪里来的？",
      summary: "一座山头上的植物，可能从别处迁来，也可能和隔壁山头的近亲原本同属一种。沿着植物的亲缘关系往回追，哪条来路更常见？",
      sections: [
        ["约 800 万年前，物种分化加快", "研究者把多类植物的亲缘关系与分布地点对照，推算出约 800 万年前，横断山区本地形成新物种的速度开始明显加快。在这批植物的演化史中，估算出的本地分化次数超过了从外地迁入的次数。"],
        ["河谷隔开了山顶的植物", "沿河岸生长的植物能顺着河谷扩散。只适应高寒环境的植物若要到达邻近山头，却要穿过温暖的谷底。长期隔开的种群很少交流，可能逐渐分化。气候转冷时，适合它们生长的地带又可能向下延伸，重新连成一片。"]
      ],
      sources: [columnSources.alpineFlora, columnSources.alpineScience, columnSources.climate],
      place: 'siguniang'
    },{
      id: 'forest-line-observations',
      title: "海螺沟的冰退了多久，老树能记住多少？",
      summary: "冰退后，裸地上先后长出草木。即使找到了坡上最老的一棵树，从它的年轮往回数，也会漏掉最初的一段岁月。",
      sections: [
        ["从碎石坡到林地", "海螺沟的冰川先后退出了不同地段。在谷里七处植被生长阶段各异的样地，研究者测量了植物、土壤和枯木中的有机碳。较早露出的地面上，草木和土壤总体积存了更多的碳。"],
        ["第一棵树生根之前", "石缝里得先有种子落下，还要有足够的水分，幼苗才能扎根。草本和灌木可能更早到来，最先长出的树也未必留到今天。老树的年龄能告诉我们这块地至少露出了多久，冰舌究竟在哪一年离开，还得对照早年的照片和冰川边界。"]
      ],
      sources: [columnSources.succession, columnSources.iceLandsat, columnSources.gongga],
      place: 'hailuo'
    },{
      id: 'yading-meadows',
      title: "亚丁的雪峰下，溪水怎么拐出这么多弯？",
      summary: "洛绒牛场的栈道横过草地，脚下的溪水却一路绕弯。抬头就是陡峭的山壁，谷底怎么会有这么宽的平地？",
      sections: [
        ["冰川留下的宽谷底", "洛绒牛场所在的山谷，曾有冰川沿谷缓缓移动。冰底和两侧夹带的岩块磨蚀谷床和山壁，谷地随之加深、拓宽。冰川退去后，陡壁间留下了一条宽底的槽谷，今天的溪流只占了谷底窄窄的一线。"],
        ["一个弯怎样越拐越大", "顺着山谷往北，到冲古草甸看一道河弯。水流拐弯时，外侧的岸容易被冲刷，内侧的水流较缓，泥沙容易落下来。只要两边有足够的平地，外岸后退，内岸淤长，河弯就有了向草地深处扩展的余地。"]
      ],
      fieldPhotos: {2:{key:'chonggu',caption:'亚丁 · 冲古草甸。溪水绕过伸入河弯的草地，两侧的森林沿山坡向上延伸'}},
      sources: [
        ["稻城县人民政府 · 亚丁的贡嘎冲古冰川谷", "https://www.daocheng.gov.cn/dcxrmzf/c102548/201611/535e102ad1fc4747bbd84564b4b2978a.shtml"],
        ["稻城亚丁景区 · 洛绒牛场", "https://www.yading.cn/_20170925/0925499837.pdf#page=11"],
        ["美国国家公园管理局 · 冰川怎样拓宽山谷", "https://www.nps.gov/articles/ushapedvalleysfjordshangingvalleys.htm"],
        ["美国地质调查局 · 河曲的形成", "https://www.usgs.gov/educational-resources/find-feature-meander"]
      ],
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
        ["垭口低，去垭口的坡却陡", "沿山脊看，两侧高峰之间有一道低凹的鞍部。旧路从这里翻过去，能少爬一段高度。为了让车在陡坡上爬升，公路还得沿坡迂回，用多走的路程换取较缓的坡度。"],
        ["隧道从山脊下方穿过", "2014 年 12 月 24 日，剪子弯山隧道通车。公路在低于垭口的地方钻进山体，车辆从另一侧驶出，省去了翻越山脊前后的那段爬升和下坡。"]
      ],
      sources: [columnSources.mountainRoad, columnSources.tunnel],
      place: 'jianziwan-pass'
    },{
      id: 'banda-road',
      title: '从邦达到七十二拐，公路在哪儿翻过山脊？',
      summary: '邦达镇南面，公路从草地上伸向山脚。到了嘎玛沟一侧，路面却像一排排横线，叠在同一面山坡上。',
      sections: [
        ['先沿山脊找缺口', '从邦达镇顺旧路向南看，谷底的草地渐渐收窄，公路绕上山坡。到了业拉山口，把视线转到路的左右两边，山脊又升高了。旧路从这处低凹的鞍部越过山脊。'],
        ['横线在两头接起来', '从山口往西南看，先挑一段长直路，跟到尽头，路面拐了个急弯，又朝来处伸去。相邻的两段路一高一低。公路横着多绕一程，就能用较缓的坡度往沟底下降。']
      ],
      fieldPhotos: {
        1:{key:'yela-pass',caption:'业拉山口旁的岩脊上，透过石拱能看到另一侧的天空'},
        2:{key:'nujiang-bends',caption:'怒江七十二拐。沿一条浅色路面看到弯头，再找折回来的下一段'}
      },
      sources: [
        ['八宿县人民政府 · 业拉山与怒江七十二拐', 'https://basu.changdu.gov.cn/bsxrmzf/c100810/202005/b86ab231f4f549b9bd562f899cfb9d46.shtml'],
        ['OpenStreetMap 贡献者 · 邦达至业拉山口的旧路', 'https://www.openstreetmap.org/way/1574057188'],
        ['OpenStreetMap 贡献者 · 七十二拐的折返路', 'https://www.openstreetmap.org/way/1574057189']
      ],
      place: 'banda-town'
    },{
      id: 'salt-and-caravan-valleys',
      title: "芒康的盐田为何架在澜沧江边的陡坡上？",
      summary: "加达村附近，晒盐台沿江岸层层叠起。江水就在脚下，盐工取的卤水却来自岸边的井。",
      sections: [
        ["从盐井到晒台", "盐工从井里取出卤水，先让卤水浓缩，再引到晒盐田里摊成薄层。阳光和风带走水分，盐晶留在台面上。"],
        ["在陡坡上造出平地", "靠近盐井，卤水不用运得太远。可在澜沧江与陡坡之间，能铺开盐田的平地很少。盐工便顺着坡势架起一层层平台，每层台面都能平摊卤水。"]
      ],
      sources: [columnSources.saltIntangible, columnSources.saltProcess, columnSources.salt],
      place: 'salt'
    }]
  },
  conservation: {
    title: '保护与社区',
    articles: [{
      id: 'parallel-rivers-protection',
      title: "三江并流，哪些地方划进了世界遗产？",
      summary: "沿怒江穿过一道又一道峡谷，山坡连绵不断。翻开世界遗产分布图，保护地却分成了八组。",
      sections: [
        ["三条江，八个组团", "金沙江、澜沧江和怒江切出的深谷，是三江并流最醒目的地貌。世界遗产由 15 个保护区域组成，分成 8 个地理组团，大片干流河段位于遗产边界之外。"],
        ["从江湾抬头看山", "在丙中洛，怒江绕着山脚转弯。沿两岸的山坡往上看，林地一直铺向高处。三江并流保护区跨越多个海拔带，除了峡谷和森林，还有高山草甸、冰川和雪山。"]
      ],
      sources: [columnSources.parallel, columnSources.climate],
      place: 'bing'
    },{
      id: 'mountain-flood-chain',
      title: "梅龙沟的泥石流，为何让对岸的老滑坡再度滑动？",
      summary: "2020 年 6 月 17 日，四川丹巴梅龙沟暴发泥石流。泥石流堵住小金川河后，危险越过河道，传到了对岸的阿娘寨。",
      sections: [
        ["支沟口筑起一道坝", "梅龙沟口与阿娘寨古滑坡隔着小金川河相对。泥石流裹着石块和泥沙冲到沟口，在主河道里堆成一道堰塞坝。上游来水一时排不出去，水位随之上涨。"],
        ["缺口把水流推向对岸", "水从堰塞体泄出后，留在河床里的泥石仍占着一部分河道。河水被挤向对岸，冲刷阿娘寨古滑坡的坡脚。坡脚失去支撑，老滑坡的一部分又滑了下来。"]
      ],
      sources: [columnSources.meilong, columnSources.meilongMechanism, columnSources.flood]
    }]
  }
};
