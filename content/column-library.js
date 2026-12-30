const columnSources = {
  daguFieldwork: ["澎湃新闻胥辉、朱轩、吴琪 · 列干多从观景台望见的冰面","https://www.thepaper.cn/newsDetail_forward_34320772"],
  daguFabric: ["谢宜达等 · 达古 17 号冰川的土工布试验，图 1、图 5","https://www.mdpi.com/2072-4292/15/7/1755"],
  daguUncover: ["《华西都市报》、封面新闻刘彦君等 · 庄立超和当地人怎样铺膜、收膜","https://www.wccdaily.com.cn/wapepaper/html/20251014/237046.html#:~:text=今年5月，南京大学科研团队在给冰川"],
  daguShore: ["澎湃新闻胥辉 · 在泪湖边试造雪机","https://www.thepaper.cn/newsDetail_forward_28640885"],
  daguSnow: ["中国探险协会《牛人》 · 王飞腾谈冬奥会储雪和泪湖的融水","https://caa1993.org.cn/content/20/3057.shtml"],
  daguSnowModel: ["谢宜达等 · 假如给整条 17 号冰川造雪，表 1、图 6","https://pmc.ncbi.nlm.nih.gov/articles/PMC11842560/"],
  diexiWalk: ["霍小鹏 · 从叠溪镇到碉楼旁的观景台，图 9 至 11","https://wap.sciencenet.cn/blog-58626-1545146.html?mobile=1"],
  diexiLakes: ["Ma 等 · 1933 年地震后的两座湖，图 1 和第 2 节","https://www.frontiersin.org/journals/earth-science/articles/10.3389/feart.2024.1414763/full"],
  diexiTerraces: ["Li 等 · 团结村的七级阶地与砾石，图 2、5、9","https://esurf.copernicus.org/articles/12/953/2024/"],
  diexiCore: ["夏亭亭等 · 岩芯里的植物根系和年代推算，表 1、图 4","https://kwys.cdut.edu.cn/cn/article/pdf/preview/10.19719/j.cnki.1001-6872.2026.01.13.pdf"],
  diexiLayers: ["Li 等 · 钻孔与弯曲的纹层，第 4468 页、第 4472 页图 4","https://jms.imde.ac.cn/en/article/pdf/preview/10.1007/s11629-025-9874-y.pdf"],
  xianghuaStreet: ["川观新闻李慧、王鑫、王攀 · 向花村街边的藏房上装饰着什么","https://cbgc.scol.com.cn/news/5574473"],
  jiesiDress: ["小金县文化体育和旅游局 · 结斯乡的别斯满服饰","https://www.zhiyouaba.cn/aba/article/595"],
  xiaojinStitches: ["小金县文旅局 · 衣裳上的绣边，挑花时怎样数布上的线","https://www.zhiyouaba.cn/aba/article/11"],
  xiaojinApprentices: ["川观新闻王攀、刘文佳 · 李琼坪把家传的手艺教给了谁","https://cbgc.scol.com.cn/news/7176471"],
  xiaojinSchool: ["乐山师范学院甲央卓玛 · 8 月 26 日下午学的是哪种针法","https://mkszyxy.lsnu.edu.cn/info/1124/1762.htm"],
  riwocheRivers: ["类乌齐县自然资源局 · 县域地形图中的三条河，公示稿第 18 页","https://leiwuqi.changdu.gov.cn/lwqxrmzf/c102126/202305/25530cf3f7724075a990cdbb627094e5/files/a638074620024377ad58ae163da2578c.pdf"],
  riwocheWater: ["类乌齐县政府 · 县城的紫曲和格曲，公开版第 22、23 页","https://leiwuqi.changdu.gov.cn/lwqxrmzf/c102127/202411/46468d96264945c0a5492c6d2a7c970b/files/271ae184ba0347ca9ab4fc8274894e19.pdf"],
  jiasangkaRoad: ["西藏日报 · 边巴和甲桑卡的养护工区","https://e.xzxw.com/xzrb/202608/03/content_367240.html"],
  riwocheTour: ["昌都市文旅局 · 扎西贡村到类乌齐镇的沿途见闻","https://lyfz.changdu.gov.cn/cdslyj4/c101252/202503/c2ce12a6ee6d4188ab3be9119b38c6e2.shtml"],
  jiduoSnow: ["西藏类乌齐 · 吉多乡的吉拉山路段","https://tougao.12371.cn/gaojian.php?tid=6588237"],
  jialinChilli: ["光明日报 · 加林村的辣椒面和烧烤摊","https://nynct.xizang.gov.cn/xwzx/xzsn/202608/t20260810_553300.html"],
  angquDistricts: ["昌都市水利局 · 昂曲的两个区县河段","https://slj.changdu.gov.cn/cdsslj/c102606/202512/09d64ba3af484139ba8a861669d3efb8.shtml"],
  mieluoShade: ["《新华每日电讯》吉哲鹏、胡了然、易嘉欣 · 益马底河两侧的阴坡和余占忠运果的小车","https://www.news.cn/20251215/51537aa74ba44036bec42fbabcc771e9/c.html"],
  mieluoHarvest: ["怒江大峡谷网武泽宇 · 米俄洛村的采摘比赛和临河木桥","https://www.nujiang.cn/2024/1112/173807.html"],
  mieluoRoad: ["怒江大峡谷网鄢婕、杨健强、李子荣 · 十月普说骑摩托车上山要多久","https://www.nujiang.cn/2025/0811/186732.html"],
  mieluoCable: ["《农民日报》第 4 版 · 米俄洛村的钢索，十月普说一袋草果怎么到公路边","https://szb.farmer.com.cn/2022/20221124/20221124_004/news-nmrb-12274-20221124-m-004-300.pdf"],
  mieluoFlight: ["怒江大峡谷网程玉莲、和彩云、马双宝 · 迪四友和社员用无人机运草果","https://www.nujiang.cn/2025/1218/192031.html"],
  mieluoLoads: ["《经济日报》管培利、曹松 · 迪四友比较人背和无人机吊运的用时","https://www.ce.cn/xwzx/gnsz/gdxw/202605/t20260513_2961407.shtml"],
  engansiluoWorkshop: ["怒江大峡谷网蒋伯权、余波华 · 南花妞和褚四华在恩感思落社区缝棒球","https://www.nujiang.cn/2025/1126/191087.html"],
  engansiluoHomes: ["怒江大峡谷网和雄勇、李娟、和建庭 · 恩感思落社区相邻的幼儿园和敬老院","https://www.nujiang.cn/2026/1212/210862.html"],
  taopingWell: ["中国网「记录中国」· 阿尔及利亚留学生 Bouchra 在桃坪羌寨的井口","http://jilu.china.com.cn/2026-08/26/content_43482183.htm"],
  taopingFlow: ["新华社王曦 · 讲解员王利说山泉的来处，出水处曾有五座磨坊","https://www.news.cn/20241125/b2b9b4ba9d2c4718bb519c194ee538d5/c.html"],
  taopingChannels: ["清华大学张夕 · 暗沟怎样分水，寨里人怎样取水","https://qxcm.tsjc.tsinghua.edu.cn/pc/gjxw/2024-10-11/3dasrh2zmAdcppjF.html"],
  taopingSlope: ["阿坝州住房城乡建设局 · 杂谷脑河边的桃坪老寨和新寨","https://abazhou.gov.cn/abazhou/c109718/202608/2a3e3030922c492a862c460444427a08.shtml"],
  tongleSlope: ["《云南日报》黄立康 · 德钦县同乐村朝南的山坡和木楞房","https://www.yndaily.com/html/2025/yunxinwen_0703/136056.html"],
  tongleSteps: ["《人民日报》肖勤 · 同乐村的石阶巷和屋顶的压石","https://paper.people.com.cn/rmrb/html/2024-08/31/nw.D110000renmrb_20240831_1-08.htm"],
  tongleHarvest: ["《浙江日报》陈黎明、黄立康、张帆 · 汉英家收玉米，粮草架迁到寨外","https://zjnews.zjol.com.cn/zjnews/202410/t20241023_30597418.shtml"],
  zhubalongShop: ["四川在线王眉灵等 · 两乡隔江相望，普布和拉姆在四川岸开店","https://sichuan.scol.com.cn/ggxw/202409/82607944.html"],
  zhubalongEast: ["巴塘县人民政府 · 竹巴龙乡西面隔江是芒康县","https://www.batang.gov.cn/xzhen/article/278487"],
  zhubalongWest: ["芒康县人民政府 · 乡镇名录里的朱巴龙乡","https://mangkang.changdu.gov.cn/mkx/c101895/202506/e4c56eed7cac48e5871d4d2168d6f37f.shtml"],
  heqingChisels: ["《人民日报》叶传增 · 李耀华刻手镯用的錾刀和银壶上的牡丹","https://paper.people.com.cn/rmrb/pc/content/202506/05/content_30077281.html"],
  heqingPeony: ["云南网段苏航等 · 李耀华的工坊、錾刀和黄金花蕊","https://society.yunnan.cn/system/2024/04/27/033030814.shtml"],
  heqingPatrol: ["人民网刘怡 · 寸玉周在东草海养鱼，后来进了草海湿地巡护队","http://yn.people.com.cn/n2/2024/1116/c378439-41044278.html"],
  heqingWater: ["人民网雷霁 · 东草海的鱼塘和重新连通的河道","http://yn.people.com.cn/n2/2026/0610/c378439-41606061.html"],
  cholaComparison: ["新华社 · 沈伯韩镜头里的两条国道 317","https://www.news.cn/photo/20241110/b162f3f7f1f443f094af775c013cb585/c.html"],
  cholaKeeper: ["四川在线 · 养路工罗启勇的雀儿山岁月","https://sichuan.scol.com.cn/ggxw/202409/82610524.html"],
  zheduotangStop: ["四川在线 · 泽汪拉姆的疑问和隧道设计团队的回应","https://sichuan.scol.com.cn/ggxw/202610/83340045.html"],
  gonggaLongshan: ["四川在线 · 海螺沟一带的贡嘎主峰、龙山与中山峰","https://sichuan.scol.com.cn/ggxw/202409/82618049.html"],
  gonggaSides: ["在成都遥望雪山 · 子梅和雅哈两处垭口的贡嘎群峰","https://cbgc.scol.com.cn/news/5431645"],
  yalaSides: ["四川在线 · 八郎生都和云绕雅拉的远近两望","https://sichuan.scol.com.cn/ggxw/202507/83086779.html"],
  jikayiVisit: ["四川在线张立峰、吴聃 · 拥初示范爬独木梯，李宥进了古碉（第 2、3 图）","https://sichuan.scol.com.cn/ggxw/202612/83372455.html"],
  jikayiTools: ["《人民日报》游仪 · 其米巴丹的铁锤和撮泥板","https://paper.people.com.cn/rmrb/pc/content/202602/19/content_30141290.html"],
  jikayiCorner: ["《四川日报》吴忧等 · 碉楼转角处的「过江石」","https://epaper.scdaily.cn/shtml/scrb/20251019/1055075.html"],
  jikayiMason: ["《四川经济日报》杜静等 · 其米巴丹补碉楼、建碉房","https://www.ganzitv.com/cms/a/149971509/content"],
  jikayiHammer: ["《四川日报》邵明亮、张立峰等 · 民居改造，石匠敲了敲新墙","https://epaper.scdaily.cn/shtml/scrb/20261016/1092105.html"],
  banyouDawn: ["四川在线李强、黄潇、熊晓雨 · 日出时的班佑河与国道 213（视频下第 2 图）","https://sichuan.scol.com.cn/ggxw/202610/83344499.html"],
  zoigeBanks: ["Shuo Wang 等 · 若尔盖盆地黄河旧河道怎样变成湖和草地","https://www.frontiersin.org/journals/earth-science/articles/10.3389/feart.2023.1144283/full"],
  zoigeLayers: ["《地理学报》赵嘉雯等 · 从蚯蚓洞到古河床，若尔盖的一处河岸剖面","https://www.geog.com.cn/CN/abstract/article/0375-5444/70269"],
  baizhaLens: ["新华社 Tang Rufeng · 白扎村的房屋、盐畦和木栈道，第 4、5 图","https://english.news.cn/20240821/cdf645dbc28440b7b521347ba266319a/c.html"],
  baizhaFields: ["《青海日报》余晖 · 盐畦里的三种颜色与猴子喝泉水的传说","https://www.qhnews.com/newscenter/system/2024/07/08/030236922.shtml"],
  baizhaHands: ["中国西藏网毕然、龙真多吉 · 江羊巴桑手里的白盐","https://wlt.xizang.gov.cn/ztzl_69/wenlv/202508/t20250828_497524.html"],
  baizhaSalt: ["青海新闻网孔令磊 · 猴子舔红土的传说与盐泉取卤","https://www.qhnews.com/newscenter/system/2024/08/23/030262571.shtml"],
  baizhaForest: ["《青海日报》 · 跟随巴麦村的久安到白扎林场看藏猕猴","https://www.qhnews.com/newscenter/system/2024/08/12/030256158.shtml"],
  baizhaMacaques: ["《青海日报》张多钧、程宦宁、刘程锦 · 白扎林场的藏猕猴","https://www.qhnews.com/newscenter/system/2023/06/05/030029899.shtml"],
  gangtuoBank: ["四川在线吴聃、何海洋 · 从德格隔江看岗托村的红屋顶","https://sichuan.scol.com.cn/spsc/202409/82601150.html"],
  gangtuoSpans: ["《农民日报》李鹏 · 岗托的吊桥和两座公路桥","https://szb.farmer.com.cn/nmrb/html/2026/20260715/20260715_4/nmrb_20260715_13351_4_2077106758006968366.html"],
  gangtuoShop: ["新华社边巴次仁、党黎、格桑朗杰 · 纪念馆里的牛皮筏木架，魏泽潘店里的编织袋","https://www.news.cn/20260329/c82a0c1c039b496e99f99ca96f1cc7ff/c.html"],
  miduiJourney: ["计毅彪 · 第三次到米堆，过村子看见冰川前的湖","https://k.sina.cn/article_2478804404_93bf8db400101iwne.html"],
  miduiName: ["西藏自治区科技厅 · 米堆冰川与光谢错冰湖的名称","https://sti.xizang.gov.cn/xwdt/gzdt/202309/t20230918_377107.html"],
  miduiSounding: ["Yanjun Che 等 · 光谢错湖底剖面见图 4b、4d，蓄水量估算见图 5 旁的正文","https://www.sciencedirect.com/science/article/pii/S2214581826010025"],
  jinshaBay: ["新华网 · 得荣与德钦交界的金沙江大湾","https://www.news.cn/foto/20240529/ad82d00f94184588944db882173060e0/c.html"],
  baigeMud: ["赵磊、史正涛、叶蕾、喜文飞、苏怀 · 白格洪水过后，奔子栏水文站剖面和沿江采样表","https://www.cjxb.ac.cn/cn/article/doi/10.14027/j.issn.1000-0550.2022.145?viewType=HTML"],
  duTrail: ["光明日报斯雄 · 从贡山翻过高黎贡山到巴坡","https://news.gmw.cn/2025-04/11/content_37958647.htm"],
  duRoad: ["中国交通报 · 独龙江公路和高黎贡山隧道","https://jtj.xuancheng.gov.cn/News/show/1581735.html"],
  duValley: ["《人民日报》杨文明 · 五次进独龙江，迪政当村到乡里的路","https://paper.people.com.cn/rmrb/html/2024-01/06/nw.D110000renmrb_20240106_6-04.htm"],
  duPost: ["云南网李寿华 · 子光荣在孔当集市分拣快件，往南北两头送","https://yn.yunnan.cn/system/2026/11/25/034202244.shtml"],
  duPackages: ["《人民日报》李茂颖 · 送进独龙江的牙刷、冰箱和寄出去的蜂蜜","https://paper.people.com.cn/rmrb/pc/attachement/202412/19/0155dd14-2fd8-46ad-a7a5-66a2b5bf6344.pdf#page=1"],
  duPortrait: ["《新华每日电讯》陶冶 · 去迪政当村拍证件照和合影","https://www.news.cn/20260313/2e1e43a696c04f0480f0df6e40348243/c.html"],
  shaxiPaving: ["《农民日报》陈艺娇 · 黄印武讲四方街的旧石板，北龙村的水泥路改铺石板","https://m.thepaper.cn/newsDetail_forward_22461981"],
  shaxiMarket: ["《人民日报》张帆、李茂颖 · 四方街到东寨门的小巷、玉津桥与黑潓江","https://paper.people.com.cn/rmrb/images/2022-09/12/07/rmrb2022091207.pdf#page=1"],
  shaxiGate: ["云南网 · 过玉津桥进寨门，四方街两侧的戏台与兴教寺","https://m.yunnan.cn/system/2022/11/18/032357941.shtml"],
  shaxiAlbum: ["新华社胡超 · 寺登村的古戏台与北龙村的粮仓书局","https://www.news.cn/photo/20250427/d3c9cfa9abb84731bb1024c2600108a2/c.html"],
  zhouWorkshop: ["新华社胡超 · 周城璞真染坊的扎花、浸染和拆花","https://www.xinhuanet.com/photo/20251122/60577af78eeb4681a387f395f0cbd934/c.html"],
  zhouStitches: ["中国劳动关系学院文化传播学院 · 扎染的线结怎样挡住染液","https://news.culr.edu.cn/whcbxy/xsgz/xsmj/xzxjxsbz/7b50413521db49129d0ae4c32937b4c7.htm"],
  zhouHands: ["《中国旅游报》曹燕 · 段银开谈手上的裂口与扎花针法","https://www.ctnews.com.cn/chanye/content/2026-01/29/content_183512.html"],
  zhouFoothills: ["北京大学流域人居系统研究中心 · 苍山脚下的周城村与洱海","https://rbhrc.pku.edu.cn/info/1218/2937.htm"],
  ranwuField: ["罗伦、谢威等 · 然乌湖丰水期的盐度、岩屑和泥沙","https://zrzykpywh.magtechjournal.com/article/2025/2096-9791/2096-9791-44-3-42.shtml"],
  ranwuWater: ["Meizhuang Zhu 等 · 来古冰前湖与然乌湖沿途取水、过滤","https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029/2023JG007774"],
  baishuitaiLayers: ["徐洪阳等 · 白水台的明暗纹层、植物根和太阳活动","https://agupubs.onlinelibrary.wiley.com/doi/full/10.1029%2F2023GL107434"],
  baishuitaiSeries: ["徐洪阳等 · 白水台 192 个白层的厚度原表，第二版","https://doi.org/10.6084/m9.figshare.25249030.v2"],
  bipengStudy: ["Jianfeng Hou 等 · 毕棚沟 15 条林溪的泥样和上、下段有机碳储量比","https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2023.1093448/full"],
  karuoWalk: ["《西藏商报》旦增玉珍 · 昌都市博物馆里的仿制品与卡若遗址的火塘","https://e.xzxw.com/xzsb/202504/14/content_303051.html"],
  karuoPot: ["《光明日报》傅强、尕玛多吉 · 西藏博物馆藏双体罐上的刻纹、烟痕和修补印记","https://epaper.gmw.cn/gmrb/html/2025-12/21/nw.D110000gmrb_20251221_5-01.htm"],
  baishuitaiTeam: ["华东师范大学地理科学学院 · 白水台钙华样品、铍十和太阳活动周期","https://geo.ecnu.edu.cn/f1/bd/c42636a782781/page.htm"],
  degeHands: ["《南方人物周刊》大食、孟依依 · 窗边的印工与楼下的洗版工","https://www.nfpeople.com/article/13125"],
  degeRepair: ["《四川日报》吴晓铃、宁蕖 · 旧版的养护与彭措泽仁修版","https://epaper.scdaily.cn/shtml/scrb/20240524/1013325.html"],
  degeValley: ["德格县政府 · 色曲河谷里的县城","https://www.dege.gov.cn/dgmj/article/157456"],
  zhimendaLead: ["新华社杜笑微等 · 直门达水文站的铅鱼和测流设备","https://www.xinhuanet.com/20260417/3334fbcd4a194375b4eb3e01c00d1903/c.html"],
  flowRig: ["《人民日报海外版》王浩 · 铅鱼如何带着仪器测流，以都江堰灌区为例","https://paper.people.com.cn/rmrbhwb/pc/content/202604/27/content_30153241.html"],
  zhimendaSurvey: ["新华社张阳、邱婧熠 · 直门达浅水里的幼鱼","https://www.news.cn/20250727/72d54389117c443c9dff5973dacb33f4/c.html"],
  zhimendaNet: ["中国水利网郑浩伟、李博远 · 科考队的渔网与裂腹鱼","https://www.chinawater.com.cn/ly/zj/202507/t20250728_1066679.html"],
  dayanPlayers: ["丽江融媒和丽菊 · 半月泉边的生活展演","https://www.lijiang.cn/article/182534.html"],
  dayanPools: ["开屏新闻邓建华 · 大研三眼井的用水次序","https://www.ccwb.cn/content/202304/05/c620331.html"],
  dayanRivers: ["丽江融媒张小秋 · 玉河分水与和乃清的清晨","https://www.lijiang.cn/article/139284.html"],
  nuNames: ["红星新闻胡伊文 · 江晓春回忆用国际音标读家谱","https://static.cdsb.com/micropub/Articles/202503/fa5419000fb361e42b1d42d8d3b219d3.html"],
  nuMusic: ["《人民日报海外版》黄敬惟 · 江家小院里的父子联名","https://paper.people.com.cn/rmrbhwb/pc/content/202504/17/content_30068442.html"],
  nuStage: ["人民网刘怡、尹馨 · 老姆登传习馆二楼的火塘和口弦","http://yn.people.com.cn/n2/2026/0220/c378439-41505713.html"],
  nuLibrary: ["云南网李旭瑛 · 知子罗八角楼的老照片与口弦","https://m.yunnan.cn/system/2026/02/26/033890321.shtml"],
  nuHills: ["《中国交通报》熊晓伟等 · 从匹河上山到老姆登、知子罗","https://www.zgjtb.com/zhitong/2024-10/31/content_437607.html"],
  sectionFlow: ["益阳市水利水电勘测设计研究院 · 断面分段与流量计算（正文第 146 页）","https://jyzx.yiyang.gov.cn/TPFrame/AttachStorage2/202403/J1081/53d9c360-ac4a-4d45-bb0c-9857c535194f/f98c760c-786b-4ba0-bdb7-36e18f8d9067.pdf#page=153"],
  roadValleys: ["阿坝州公路管理局 · 理县至小金段沿线沟谷","https://abazhou.gov.cn/abazhou/c109690/202309/2a6ef2940cbc46b9bacf5ec9868e07a9.shtml"],
  qionglaiTunnel: ["理县政府 · 邛崃山隧道工程长度","https://www.ablixian.gov.cn/lxrmzf/c100051/202310/7f4f719be6374298bc0003ace6acfe70.shtml"],
  woriValleys: ["李忠东、李馨宇 · 沃日河与结斯沟等支谷","https://zrzykpywh.magtechjournal.com/article/2026/2096-9791/2096-9791-47-2-32.shtml"],
  woriRiver: ["中电建 · 沃日河和小金川","https://sdkf.powerchina.cn/col4335/art/2023/art_4335_1780593.html"],
  abaRivers: ["阿坝州水务局 · 杂谷脑河与小金川的归属","https://abazhou.gov.cn/abazhou/c109623/202601/7fabc33d696749009750cc02275bf393.shtml"],
  leshanRivers: ["乐山三江岸线调研 · 岷江和大渡河的汇口","https://www.93sc.gov.cn/view/49279.html"],
  tigerVillage: ["香格里拉网 · 本地湾与虎跳峡高路","https://www.xgll.com.cn/cityMini/site/content/1305420250723175543.html"],
  tigerInn: ["云南网 · 冯德芳回忆本地湾早年的客栈","https://society.yunnan.cn/system/2026/09/18/034154458.shtml"],
  tigerInk: ["新华社高萌等 · 虎跳峡留信","https://www.news.cn/20241028/c8c9f6ff3a144b7b9eec14af32b9531e/c.html"],
  nujiangRoad: ["云南省交通运输厅 · 泸水到丙中洛的沿江公路","https://jtyst.yn.gov.cn/xyxw/202601/t20260105_3431033.html"],
  wuliPath: ["怒江州融媒体中心 · 过桥进雾里的古道","https://www.ynxc.gov.cn/html/2025/dianyoumudedi_0103/3018677.html"],
  bingWalk: ["清风好月花影 · 秋那桶、雾里与石门关沿途记录","https://www.sohu.com/a/664954010_121637297"],
  banda: ["ZJHCOFI 的骑行记录 · 从邦达翻过业拉山口","https://www.zjhcofi.com/2023/08/13/ST-Line-Cycling/"],
  yelaRoad: ["中国新闻图片网 · 从业拉山口到怒江峡谷","https://www.cicphoto.com/cn/view14410219"],
  bridgeworks: ["《西藏日报》温凯等 · 田妥至根要的新线","https://www.xizang.gov.cn/xwzx_406/bmkx/202602/t20260227_525924.html"],
  yelaBends: ["河南日报 · 业拉山的回头弯与隧道工程","https://henandaily.cn/news/2026/1216/1277883.html"],
  tunnel: ["中国长安网 · 剪子弯山旧公路与隧道通车记录","https://www.chinapeace.gov.cn/chinapeace/c100059/2026-05/14/content_12837890.shtml"],
  maobiliang: ["川观新闻 · 从猫鼻梁辨认四姑娘山四峰","https://cbgc.scol.com.cn/news/5686572"],
  sg526_2: ["四姑娘山地质公园 · 大峰、二峰和三峰高程","https://www.sgnsgeopark.cn/trends/news/655-2024-09-13-08-44-38"],
  yaomeiHeight: ["自然资源部、国家林草局 · 幺妹峰高程公告","https://dkj.xizang.gov.cn/zwgk/tzgg/202311/t20231116_389128.html"],
  sg533_1: ["四川在线 · 长坪沟木骡子草甸与幺妹峰","https://sichuan.scol.com.cn/ggxw/202509/83126402.html"],
  mlPlatform: ["迪庆发布 · 飞来寺观景台的清晨","https://www.ynxc.gov.cn/html/2025/dianyoumudedi_0304/3020692.html"],
  mlDeqin: ["德钦县 · 卡瓦格博与明永冰川","https://deqin.gov.cn/lyzj.html"],
  mlWeatherAlt: ["《云南日报》陈云芬等 · 从雾浓顶看晨光","https://www.ynxc.gov.cn/html/2026/whxdfocus_0930/3037912.html"],
  mlRay: ["NASA · 日出时大气怎样散射阳光","https://science.nasa.gov/solar-system/moon/what-you-need-to-know-about-the-march-2025-total-lunar-eclipse/"],
  starIce: ["崔海涛等 · 稻城古冰帽的冰川地貌图","https://www.geores.com.cn/bcdt/CN/abstract/article/1000-0240/66462"],
  prStar: ["《人民日报》游仪 · 跟李凯进水池","https://paper.people.com.cn/rmrb/pad/content/202412/08/content_30033514.html"],
  redStar: ["红星新闻 · 高博讲解水下探测器","https://ihep.cas.cn/kxcb/cmsm/2023/202305/t20230511_6751699.html"],
  xinhuaStar: ["新华社 · 海子山和傍河边的两座观测设施","https://www.news.cn/tech/20251118/133b695d78e748af9070d261c8958f42/c.html"],
  starRing: ["中国科学院 · 圆环阵太阳射电成像望远镜","https://lssf.cas.cn/sszs/gykj/zwgc/sbzs/202504/t20250425_5066112.html"],
  ringCal: ["央视新闻 · 阎敬业讲定标塔为什么立在圆心","https://news.cctv.com/2023/05/02/ARTIFa3HazdePWE8bne0BaFn230502.shtml"],
  jieguCity: ["青海新闻网陈郁 · 从当代山看结古的丁字形河谷","https://www.qhnews.com/newscenter/system/2024/10/08/030285635.shtml"],
  jieguHead: ["《青海日报》程宦宁 · 扎曲河源头的甘达村","https://www.qhnews.com/newscenter/system/2024/06/06/030220904.shtml"],
  jieguRivers: ["新华社 · 巴塘河步道与穿过玉树的两条河","https://www.news.cn/local/2023-07/27/c_1129769968.htm"],
  yushuRoute: ["新华每日电讯 · 从结古到囊谦的国道 214","https://www.news.cn/politics/20240719/8d1d7b965b3d490fa7bfec39851d6d4a/c.html"],
  nangqenBraids: ["青海日报 · 香达镇的扎曲河道","https://www.qhnews.com/newscenter/system/2026/08/10/030595736.shtml"],
  angPaper: ["《青海日报》祁国彪、石成砚 · 扎曲流过的昂赛峡谷","https://epaper.tibet3.com/qhrb/html/202509/19/content_242222.html"],
  qamdoBanks: ["新华社 · 昌都两河汇流处的鸟瞰和方位","https://www.news.cn/politics/20250723/56dbf645fd2a44a2be1f9184c53ce8e4/c.html"],
  zhuka: ["《西藏日报》· 澜沧江河谷里的竹卡村","https://wlt.xizang.gov.cn/xwzx_69/jdxw/202308/t20230816_371114.html"],
  zhukaRoad: ["温凯、平措朗加 · 从江边的如美到觉巴山（第 1 版）","https://e.xzxw.com/xzrb/202603/22/a6de03bd-0905-4a5c-bcaa-43bf87917aee.pdf#page=1"],
  shiguPlace: ["周津 · 石鼓湾与金沙江的走向","https://www.lijiang.cn/news/depth/article/154628.html"],
  daliUs: ["Xudong Zhao 等 · 大理盆地沉积物的来处","https://pubs.usgs.gov/publication/70275367"],
  daliTect: ["樊春等 · 丽江断裂面上的擦痕与金沙江两道大弯","https://www.cugb.edu.cn/bdkx/51329.jhtml"],
  relief: ["《Earth Surface Dynamics》· 横断山区河流与地貌演变","https://esurf.copernicus.org/articles/12/783/2024/index.html"],
  meilong: ["《Frontiers in Earth Science》· 梅龙沟溃坝洪水与阿娘寨滑坡","https://www.frontiersin.org/journals/earth-science/articles/10.3389/feart.2022.827438/full"],
  meilongMechanism: ["《中国地质灾害与防治学报》· 梅龙沟“6·17”泥石流成灾机理","https://www.zgdzzhyfzxb.com/cn/article/doi/10.16031/j.cnki.issn.1003-8035.2022.03-03"],
  oldLake: ["谢佐彬等 · 阿娘寨古堰塞湖的发现","https://cjournal.hep.com.cn/1671-9727/CN/1159905847053837091"],
  jiuzhaigouWater: ["阿坝州政府 · 九寨沟湖水的颜色","https://www.abazhou.gov.cn/abazhou/c101955/202607/3c4cf90e75884590addcff79ddd22f22.shtml"],
  fiveFlower: ["Minyuan Zhang 等 · 从空中比较九寨沟三处水面的色差","https://www.mdpi.com/2072-4292/18/15/2596"],
  huangMineral: ["封面新闻卢荡 · 工程师刘馨泽谈黄龙彩池的渗漏","https://sichuan.scol.com.cn/ggxw/202606/83270572.html"],
  karst: ["九寨沟管理局 · 长海怎样补给五彩池","https://www.jiuzhai.com/news/scenic-news/8902-2023-04-22-09-27-21"],
  seven: ["《中国国家地理》· 沙鲁里山与七脉六江","https://www.dili360.com/article/p6423f0fdacc2d91.htm"],
  jiuzhaigou: ["文化和旅游部 · 岷山的九寨沟与黄龙","https://zhuanti.mct.gov.cn/rxhmxjgn2022/sichuan/detail/2901.html"],
  cuopuMud: ["刘梦佳等 · 措普湖湖底近两百年的沉积记录","https://cjournal.hep.com.cn/1000-2383/CN/10.3799/dqkx.2022.107"],
  cuopuPair: ["甘孜旅游 · 措普湖边的志玛拥措和康珠拉措","https://www.sohu.com/a/1045471267_121106884"],
  cuopu: ["《中国自驾地理》· 海子山与措普沟的两对姊妹湖","https://m.bjnews.com.cn/detail/172831165219996.html"],
  luguSamples: ["中国科学院成都生物研究所熊勤犁 · 在女神湾取泉水","https://cib.cas.cn/dangjian/quntuan/202607/t20260724_8255086.html"],
  luguDiver: ["四川在线文露敏、韦维 · 女神湾取水，走婚桥听鸟（第 2 图）","https://sichuan.scol.com.cn/ggxw/202407/82577011.html"],
  lige: ["新华社 · 长江第一湾与泸沽湖里格半岛","https://www.news.cn/20250320/56f557b7492f42b4b664e8d2f9972b8f/c.html"],
  caohai: ["四川人大网 · 走婚桥下的水草与水面","https://www.scspc.gov.cn/xfjj/202412/157821.html"],
  luguWinter: ["四川在线石小宏 · 在走婚桥边采访湿地保护人员","https://sichuan.scol.com.cn/ggxw/202412/82861490.html"],
  luguFlower: ["四川在线华小峰、张蒙 · 水面上的白花和水下的根","https://sichuan.scol.com.cn/ggxw/202406/82552758.html"],
  luguPlant: ["云南学习平台 · 盛夏的波叶海菜花","https://www.ynxc.gov.cn/html/2025/dianbanjingpin_0708/3026116.html"],
  iceFirst: ["四川在线徐莉莎 · 跟随调查员走到冰舌末端","https://sichuan.scol.com.cn/ggxw/202207/58576015.html"],
  iceWalls: ["《Journal of Maps》· 海螺沟冰崖和水道，图 5 与第 4 节","https://eprints.whiterose.ac.uk/id/eprint/218985/1/Recent%20%202018%202021%20%20glaciological%20%20hydrological%20and%20geomorphological%20landscape%20changes%20of%20Hailuogou%20Glacier%20tongue%20%20southeastern%20Tibetan%20Plateau.pdf"],
  debris: ["《Remote Sensing》· 海螺沟冰面碎石的厚度","https://www.mdpi.com/2072-4292/16/3/571"],
  iceWind: ["《The Cryosphere》· 海螺沟的季风与夜间融冰，图 7f","https://tc.copernicus.org/articles/16/1631/2022/tc-16-1631-2022.html"],
  icePioneer: ["Deng 等 · 退冰地上的七处样地，表 1","https://pmc.ncbi.nlm.nih.gov/articles/PMC12246726/"],
  iceSoil: ["《PeerJ》· 树种和林下有机层厚度，表 1","https://pmc.ncbi.nlm.nih.gov/articles/PMC11789653/"],
  gooseTracks: ["孟子文等 · 纳帕海斑头雁的两年行踪（图 3、图 4）","https://dwxzz.alljournals.cn/dwxben/article/pdf/21285#page=6"],
  gooseDay: ["西南林业大学、纳帕海管护局 · 六只斑头雁白天在哪里活动","https://www.mdpi.com/2076-2615/15/19/2826"],
  gooseHead: ["密云区园林绿化局 · 斑头雁的头纹与嘴色","https://www.bjmy.gov.cn/zwgk/ztbd/myqswdyx/ysnl/202502/t20250221_480941.html"],
  gooseGrass: ["新华社 · 入秋后纳帕海的水面与草甸","https://www.news.cn/photo/20240928/21deaaa8503d4e1eacea571e0c977330/c.html"],
  beeYulong: ["徐鑫、梁欢等 · 玉龙雪山三片草甸里的访花记录","https://nsojournals.onlinelibrary.wiley.com/doi/full/10.1002/ecog.07956"],
  beeForce: ["徐苑卿等 · 熊蜂咬住花喙的瞬间（图 2）","https://files.sciengine.com/pdfs/1674-7305/2A8918B085254455A6F46F00C411E918.pdf#page=4"],
  beeLab: ["徐苑卿、王红 · 马先蒿花里的花药藏在哪儿","https://kmb.cas.cn/kyjz/202503/t20250313_7553146.html"],
  otterBox: ["韩雪松 · 玉树河岸调查与隐蔽所里的红外相机","https://www.yixi.tv/h5/speech/1219/"],
  otterTalk: ["邓星羽 · 水獭隐蔽所与新巢箱的两段记录","https://www.shanshui.org/information/3976/"],
  otterSpring: ["山水自然保护中心 · 2023 年春天的巢箱试用记录","https://www.shanshui.org/information/4155/"],
  nixiTeapot: ["云南网 · 汤堆作坊的酥油茶壶与当珍批初的制坯演示","https://m.yunnan.cn/system/2025/09/29/033668572.shtml"],
  nixiClay: ["开屏新闻 · 汤堆村茶碗的修整与山里的陶土","https://www.ccwb.cn/content/202612/10/c944209.html"],
  blackTea: ["云南网黄兴能 · 鲁茸恩主在汤堆做茶罐","https://m.yunnan.cn/system/2024/08/01/033168607.shtml"],
  nixiShards: ["昆明信息港 · 格茸汪堆讲镶瓷、阴干和焐熏的次序","https://www.kunming.cn/news/c/2023-11-16/13779626.shtml"],
  nixiKiln: ["融设计图书馆 · 红胶土和松柴堆烧（第 142 页）","https://prohelvetia.ch/app/uploads/2024/11/Rong-Library_Chinese-Traditional-Crafts.pdf#page=142"],
  salt: ["《西藏日报》· 加达村收盐的白弧、两道刮盐和春季旺产","https://www.xizang.gov.cn/xwzx_406/bmkx/202505/t20250522_479748.html"],
  saltPans: ["《西藏商报》孙芮茸 · 盐井两岸的盐色与晒盐台","https://e.xzxw.com/xzsb/202612/16/content_380977.html"],
  people: ["《西藏日报》· 调研队从加达晒盐台下到江边的井","https://www.xzdw.gov.cn/xwzx/qnyw/202308/t20230819_388561.html"],
  saltStalactite: ["新华社 · 加达村的红土、盐柱和盐笋","https://www.news.cn/politics/20240922/3902a2b3089642fc83f3bbb78428ce1b/c.html"],
  wineInterview: ["《Mosaic of China》· 在茨中谈一户一小片的葡萄园","https://www.citynewsservice.cn/articles/cns/lifestyle/mosaic-of-china-season-03-episode-19-the-wine-devotee-bertrand-cristau-xiaoling-estate-bmeqzxvm"],
  wineHarvest: ["Grape Wall of China · 霄岭酒庄负责人谈十个村子的采收","https://www.grapewallofchina.com/2024/01/28/q8-bertrand-cristau-of-xiaoling-estate/"],
  wineLabels: ["Ian D’Agata · 霄岭的酒标与 2019 年茨古、日米两款酒","https://terroirsense.com/en/p/10232.html"],
  wineChinese: ["伊恩·达加塔 · 茨古与日米的两个村名","https://terroirsense.com/zh/p/10232.html"],
  winePku: ["北京大学流域人居系统研究中心 · 茨中西岸的阶地","https://rbhrc.pku.edu.cn/info/1218/2912.htm"]
};

// Each entry point leads to a single story. Further reading is selected across the library.
const columnLibrary = {
  people: {title: "翻山进村", articles: [{
    id: "lixiao-road",
    title: "从理县到小金",
    summary: "从理县坐车去小金，汽车沿着一条小溪往山上开，溪水迎面流来。穿过理小隧道，山的另一边也有一条小溪。这一回，汽车和溪水一道下山了。",
    place: "erdaoqiao",
    entry: ["erdaoqiao","sinanda","bipeng-gate","zhuangfang","liangtaigou","leishenwang","lixiao-east","lixiao-west","daerpu","xianghua","jiesi","daba","chenmazi"],
    sections: [
      ["毕棚沟口的岔路", [
        "在理县二道桥，理小路离开杂谷脑河，沿着一条支谷进山。到了毕棚沟口，路分了岔。一条往南，进毕棚沟，通向龙王海。另一条往西，通往小金。",
        "站在岔路口往山里看，两条路旁各有一条溪。一条从南边流来，一条从西边流来，在沟口汇成一条，流向二道桥。"
      ]],
      ["穿过邛崃山", [
        "去小金的车沿着西边那条溪，经过庄房村，到凉台沟口转向南。过了雷神王瀑布，汽车开进理小隧道。隧道长 7.03 公里，从邛崃山的分水岭下穿过。",
        "出了隧道，眼前是小金县的大二普沟。谷底的溪水在石滩上分成几股，绕过草地，又汇在一起。公路贴着石滩边，往西南下山。"
      ]],
      ["两边的溪水", [
        "理县那一边，溪水在二道桥附近汇入杂谷脑河，再随杂谷脑河流进岷江。",
        "小金这一边，溪水顺着大二普沟流进结斯沟，绕过向花村，在陈麻子桥附近汇入沃日河。沃日河的水经小金川流到丹巴。小金川和大金川在这里汇成大渡河。",
        "大渡河一路奔流，到了乐山，汇入岷江。邛崃山两边的水，终于流到了一起。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"liangtaigou"},
      2: {satellite:"daerpu"},
      3: {satellite:"chenmazi"}
    },
    fieldReferences: {
      1: ["bipeng-gate","place"],
      2: ["lixiao-east","place"],
      3: ["jiesi","place"]
    },
    sources: [columnSources.roadValleys, columnSources.qionglaiTunnel, columnSources.woriValleys, columnSources.woriRiver, columnSources.abaRivers, columnSources.leshanRivers],
    related: ["xiaojin-stitches","siguniang-ridge"]
  }, {
    id: "tiger-leaping-gorge",
    title: "虎跳峡的客人",
    summary: "1988 年，两个美国人在虎跳峡徒步时迷了路，在半山腰的本地湾借宿。两人回国后，给收留他们的冯德芳寄来一张合影。",
    place: "tiger",
    entry: ["tiger","bendiwan","hetaoyuan"],
    image: "tiger",
    sections: [
      ["半山腰的本地湾", [
        "金沙江从哈巴雪山和玉龙雪山之间穿过。沿着哈巴雪山一侧的高路走到本地湾，隔江望去，迎面是玉龙雪山的岩壁。脚下这面山坡上，几条小路通往一户户人家，屋旁还有一小块一小块的田。",
        "本地湾中途客栈的主人冯德芳一直珍藏着那张合影。他向云南网记者讲起自己接待的头一批客人。那天，他出门去买盖房的材料，半路上遇见了这两个美国人。",
        "三个人语言不通，靠手势比划着，冯德芳才明白两人迷了路。他把人领回家，翻出退伍时带回来的军被给他们盖。"
      ]],
      ["树枝上的手机", [
        "2006 年，冯德芳买了第一部手机。可在这半山腰上，很难找到有信号的地方。",
        "有一回，他在阳台一角举起手机，电话通了。手才挪开二三十厘米，信号又没了。",
        "他找来一个大塑料瓶，挂在那个位置的树枝上，把手机放了进去。乡亲们管它叫「手机蝈蝈笼」。"
      ]],
      ["虎跳石旁的明信片", [
        "从本地湾沿金沙江往上游去，到了上虎跳，江心横着一块巨石，叫作虎跳石。江水在这里分成两股，从巨石两边奔涌而过。",
        "江边有一家咖啡店。2024 年 10 月，新华社记者来这里时，店才开了不到三个月，客人写的明信片就贴满了一面墙。店长王晖和同事只好收起一部分，给新来的客人腾地方。",
        "墙后面就是虎跳石。记者写道，江上腾起的水雾落在人们脸上，浪声盖过了游客的惊叹。"
      ]]
    ],
    sources: [columnSources.tigerVillage, columnSources.tigerInn, columnSources.tigerInk],
    related: ["river-capture-evidence","nujiang-villages"]
  }, {
    id: "nujiang-villages",
    title: "从丙中洛到雾里和秋那桶",
    summary: "从丙中洛沿怒江往北走，站在公路上，隔江就能看清雾里村的屋顶和田地。过了桥，村子倒看不见了。还得贴着石壁走完一段古道，才能再见到村里的人家。",
    place: "nu-shimen",
    entry: ["bing-town","nu-shimen","wuli","qiunatong"],
    image: "nu-shimen",
    sections: [
      ["石门关的公路", [
        "丙中洛镇的街道和田地铺在一片宽阔的坝子上。往东看，山脚伸到坝子边，怒江绕着山脚拐了一个大弯。",
        "公路往北出了坝子，路边的田地越来越窄。到了石门关，两岸的岩壁直逼江面。看石门关的照片，右边的公路从崖壁和江水之间穿过，绕到山脚背后就看不见了。"
      ]],
      ["崖壁上的古道", [
        "过了石门关，再往北走，就到了雾里村对岸。怒江州融媒体中心的记者从这里步行过桥，踏上了凿在峭壁上的茶马古道。",
        "远远望去，古道像岩壁上横着的一道缝。记者走过的这一段，路面宽不到一米，头顶的岩壁离路面约两米。",
        "一边是石壁，另一边就是悬崖。记者紧盯着脚下的路，耳边是崖下的江水声。走到古道尽头，抬头一看，屋顶上已经升起了炊烟。"
      ]],
      ["通往秋那桶的山沟", [
        "从雾里过桥，回到沿江公路，继续往北。到了怒江拐弯的地方，有一条小溪从北边的山沟里流出来。",
        "去秋那桶的路在这里离开怒江，沿着小溪往山里去。两边的山脚渐渐分开，溪流两旁的缓坡上，散布着秋那桶村的房屋和田地。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"bing-town"},
      2: {satellite:"wuli"}
    },
    fieldReferences: {
      2: ["wuli","place"],
      3: ["qiunatong","place"]
    },
    sources: [columnSources.nujiangRoad, columnSources.wuliPath, columnSources.bingWalk],
    related: ["tiger-leaping-gorge"]
  }, {
    id: "banda-road",
    title: "怒江七十二拐",
    summary: "从邦达镇翻过业拉山，通往怒江峡谷的公路便开始下坡。远远望去，褐色的山坡上，几条浅色的路几乎平行。顺着弯道一段段看过去，原来都是同一条公路。",
    place: "banda-town",
    entry: ["banda-town","yela-pass","nujiang-bends","tiantuo","jianziwan-pass","jianziwan-bends-view","yajiang"],
    sections: [
      ["山脊上的缺口", [
        "从邦达镇往南，国道 318 旧线穿过一片草地。两边的山脚渐渐靠拢，公路离开谷底，绕上山坡。",
        "沿山脊看过去，两座山峰之间有一处低凹的地方，叫作鞍部。公路就从这里翻过业拉山。山口的另一边，一面长长的陡坡伸向怒江峡谷。"
      ]],
      ["一道发夹弯", [
        "卫星图上，浅色的公路横过一面山坡。到了沟边，路几乎掉了个头，顺着刚才那面山坡往回折。这一回，路面已经低了一截。",
        "这样一道急弯，形状像一枚发夹。同样是从山口下到谷底，公路在山坡上多绕几个来回，路程长了，坡度就小了。",
        "这一段下山路，人们叫它怒江七十二拐。站在观景台上，能望见好几层弯道。还有些弯，绕到了山背后。"
      ]],
      ["通往隧道口的便道", [
        "2026 年 12 月，《河南日报》记者在工程项目部见到一张施工图。图上的蓝线就是这条盘山公路。另一条红线短得多，穿过山体，标的是田妥村至根要村在建的新路。",
        "从列希隧道出口到冷龙一号隧道进口，中间要架桥。桥址在陡崖上，重型机械进不了场。施工人员先在崖壁上修了一条便道，通往隧道口。这条路也得在山坡上来回拐弯。",
        "沿国道 318 往东，川西雅江县的剪子弯山也有一条穿山的路。隧道在 2014 年就已通车。俯瞰旧垭口，翻山的老路还在坡上，一弯接着一弯。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"yela-pass"},
      2: {satellite:"nujiang-bends"}
    },
    fieldReferences: {
      1: ["yela-pass","place"],
      2: ["nujiang-bends","place"]
    },
    sources: [columnSources.banda, columnSources.yelaRoad, columnSources.bridgeworks, columnSources.yelaBends, columnSources.tunnel],
    related: ["lixiao-road","chola-roadmen"]
  }, {
    id: "shaxi-paving",
    title: "沙溪的石板路",
    summary: "云南沙溪，寺登村和北龙村隔着一条黑潓江。寺登村四方街上的石板，比埋在地下的管线老。到了北龙村，倒是先有了水泥路，才有脚下的石板路。",
    place: "sideng-square",
    entry: ["sideng-square","yujin-bridge","beilong"],
    image: "yujin-bridge",
    sections: [
      ["古戏台前的旧石板", [
        "在寺登村，从玉津桥西头往北走，穿过东寨门，进了一条小巷。到了巷子尽头，眼前豁然开朗，这就是老集市四方街。广场东边是古戏台，西边是兴教寺。站在大树下朝戏台看，脚边的石板一直铺到台前。",
        "当年修复四方街，要在地下埋管线，得先把石板揭起来。石头风化得厉害，有的已经碎了。有人提议，索性换一批新石板，铺起来省事，看着也齐整。",
        "为这件事，建筑师黄印武争了半年。他对《农民日报》记者陈艺娇说，照着旧样子铺路，工匠做得到。他舍不得的是石头上留下的印记。说不定哪一块石板上的一道痕迹，就跟村里某个人的经历有关。最后，四方街留下了旧石板。"
      ]],
      ["黑潓江东岸的北龙村", [
        "在地图上，从四方街往东北看，隔着黑潓江，田地中间还有一片屋顶。那是北龙村。村里原先存粮食的一座仓房，如今开了书店。走进门，尽头的书架一直高到屋梁底下。",
        "出了书店，脚下又是石板路。陈艺娇在报道中写道，北龙村原先铺的是水泥，后来换成石板，部分原因是游客更喜欢走这样的路。"
      ]]
    ],
    fieldReferences: {
      1: ["sideng-square","place"]
    },
    sources: [columnSources.shaxiPaving, columnSources.shaxiMarket, columnSources.shaxiGate, columnSources.shaxiAlbum],
    related: ["jikayi-stones","dege-printing-blocks"]
  }, {
    id: "dulong-portrait",
    title: "独龙江畔的一张合影",
    summary: "过去，独龙江乡的村民拍张证件照，要翻过高黎贡山去怒江边的贡山县城，来回得花一整天。后来，民警带着照相器材进了村。",
    place: "dugong",
    entry: ["ugong","dugong","bapo","dizhengdang"],
    sections: [
      ["从怒江到独龙江", [
        "从贡山县城沿着怒江往北走，去的是丙中洛。要到独龙江，得往西。两条江各自流过一条深谷，中间隔着高黎贡山。",
        "还没有公路的时候，从县城走到独龙江畔的巴坡，通常要走三天。1999 年，山里通了简易公路。到了冬春，大雪封山，路还是会断。2014 年，独龙江公路隧道贯通。",
        "《人民日报》记者杨文明十年里五次进独龙江。他记得，隧道打通以后，山路上两辆车迎面相遇，还得找一块特意留出来的空地错车。后来路拓宽了，有些急弯也裁直了。"
      ]],
      ["孔当集市的快递店", [
        "穿过高黎贡山，来到独龙江东岸的孔当。独龙江乡政府就在这里。天刚亮，集市上的快递店里，巴坡村人子光荣就忙着分拣前一天进山的包裹。",
        "子光荣有一辆皮卡、一辆摩托车。送到江两岸村子里的东西，小到牙刷，大到冰箱。村民也托他把山里的蜂蜜寄出去。",
        "2026 年 11 月，云报全媒体记者李寿华写到了子光荣的两家分店。一家在孔当以南的巴坡，另一家在上游的迪政当，那是独龙江乡最北边的村子。"
      ]],
      ["迪政当村的两位老人", [
        "到迪政当村去的，还有民警余润强。新华社记者陶冶在 2026 年 3 月的报道里，记下了随他进村的一天。那天，余润强带着照相器材，包里还揣着糖。每回进村遇见孩子，他都要分几颗。",
        "这回要拍证件照的是李文仕老人。到了她家，余润强布好景，帮她调好坐姿，又请她把头稍稍往左偏一点。证件照拍好了，老伴悄悄问，能不能给他们俩也拍一张？",
        "陶冶拍下的合影里，两位老人并排坐着，老伴的双手拢在膝头。陶冶还记下了照片里看不见的一幕。两人刚坐定，老伴忽然握住了李文仕的手。",
        "结婚几十年，这是他们的第一张正式合影。"
      ]]
    ],
    fieldReferences: {
      2: ["dugong","place"]
    },
    sources: [columnSources.duTrail, columnSources.duRoad, columnSources.duValley, columnSources.duPost, columnSources.duPackages, columnSources.duPortrait],
    related: ["laomudeng-names"]
  }, {
    id: "gangtuo-bags",
    title: "金沙江边的岗托村",
    summary: "从四川德格隔江望去，对岸就是西藏的岗托村。红屋顶沿着江湾排开，村外的金沙江上，两座公路桥一前一后。",
    place: "gangtuo-village",
    entry: ["gangtuo-village","gangtuo-old-bridge","gangtuo-bridge"],
    sections: [
      ["从牛皮筏到公路桥", [
        "早先，船夫用牛皮筏把货物渡过金沙江。岗托村的十八军渡江战役纪念馆里，还留着一副牛皮筏的木架。当年，村里的船夫曾用这样的筏子帮十八军运送物资。",
        "1956 年，岗托的江面上架起过一座吊桥。今天在村边能看见的两座公路桥，都是后来建的。",
        "新华社记者党黎从空中拍下了这两座桥。金沙江绕过村子，转向东南。离村子近的那座桥，桥面下有两道拱，是 1974 年建成的老桥。再往下游，江心的桥墩托着平直的桥面，那是 2008 年通车的新桥。"
      ]],
      ["超市门前的摩托车", [
        "2026 年 2 月 8 日，党黎在岗托村一家超市门口拍下一辆装满了货的摩托车。尾灯两边各挂着一个黄袋子，上面还横着一大包。车子两侧各站着一个人，正俯下身去捆货。",
        "左边是店主魏泽潘。他从河南来，到记者采访时，已经在岗托村住了七年。货架上摆着草莓、蛋糕、面包。记者看他把顾客买的东西往编织袋里装，问他怎么不用塑料袋。",
        "魏泽潘说，乡亲们常骑摩托车来买东西，塑料袋不好拿，路上又容易破。他索性在店里备下编织袋，免费给顾客用。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"gangtuo-village"}
    },
    fieldReferences: {
      1: ["gangtuo-bridge","place"]
    },
    sources: [columnSources.gangtuoBank, columnSources.gangtuoSpans, columnSources.gangtuoShop],
    related: ["zhubalong-banks"]
  }, {
    id: "chola-roadmen",
    title: "雀儿山上的养路工",
    summary: "罗启勇在雀儿山上养了 24 年公路。山上缺水，过路的司机有时会捎上道班的空桶，下山去打水。后来，山下通了隧道，罗启勇也离开了这段盘山路。",
    place: "chola-east",
    entry: ["chola-east","chola-old-pass","chola-west","zheduotang","zheduo-pass"],
    sections: [
      ["新路海以西的两条路", [
        "从马尼干戈往德格走，过了新路海，就到了雀儿山东麓。新华社记者沈伯韩从空中拍下了山脚的两条路。",
        "从照片下沿往上看，左边的公路过了桥，便钻进雀儿山隧道。右边那条浅色的路，是国道 317 翻越雀儿山的老路。顺着老路在地图上往山里找，过了一道又一道弯，才到山脊上的垭口。"
      ]],
      ["山上的六道班", [
        "从前，翻越雀儿山有四十公里土路，分给四个道班养护。罗启勇所在的六道班是其中之一，管着约十公里的路。",
        "山上掉下来的石块太大，搬不动，就先敲碎了再往路边挪。车轮在土路上轧出坑，得一处处填平。遇上半道抛锚的车，他们也去帮忙。养路工要下山买菜，有时就搭过路司机的车。",
        "2017 年，盼了多年的雀儿山隧道通车了。真要下山，罗启勇却有些舍不得。他调到了二十多公里外的马尼干戈养护站。",
        "2024 年，他陪着四川在线的记者回到老路上。车才开了几百米，前面几块大石头挡住了去路。罗启勇和记者下了车，沿着老路往山上走。"
      ]],
      ["折多山脚下的民宿", [
        "从雀儿山往东南，到了康定一带，国道 318 也要翻过一座雪山。汽车从城里出来，经过折多塘村，再沿山坡绕上折多山。村里一排民宿，就开在翻山的路边。",
        "2026 年 10 月，四川在线记者来到这里时，折多山隧道还在掘进。村党支部书记泽汪拉姆有些担心，往后车能直接穿山过去，还有多少人会在村里歇脚呢？",
        "据隧道设计团队介绍，隧道通车后，山上这条盘山公路也会保留下来。"
      ]]
    ],
    fieldPhotos: {
      3: {satellite:"zheduo-pass"}
    },
    sources: [columnSources.cholaComparison, columnSources.cholaKeeper, columnSources.zheduotangStop],
    related: ["banda-road"]
  }, {
    id: "zhubalong-banks",
    title: "竹巴龙和朱巴龙",
    summary: "普布家在四川竹巴龙，拉姆家在西藏朱巴龙。两人的家乡只隔着一条金沙江，他们却是在拉萨认识的。结婚后，两人回到江边，在四川这一岸开了家小店。",
    place: "zhubalong-east",
    entry: ["zhubalong-east","zhubalong-west","zhubalong-bridge","zhubalong-south"],
    sections: [
      ["从桥上往北看", [
        "从四川巴塘县城沿国道 318 往西藏芒康走，到了两地交界处，两座公路桥横跨金沙江。站在江岸上，还能看见一截旧桥的桥面，伸到江上就断了。",
        "从桥上往北看，两岸各有一片房屋。东岸是巴塘县竹巴龙乡，西岸是芒康县朱巴龙乡。2024 年 8 月，竹巴龙乡乡长土登曲批告诉四川在线记者，两边的乡政府隔江就能望见。"
      ]],
      ["从小店回娘家", [
        "离四川这边的桥头不远，便是普布和拉姆的「兄弟情小商店」。记者王眉灵等人到店里时，两口子正忙着理货、卖货。除了这家店，拉姆还开了家小餐馆，普布开着小货车帮人运货。",
        "从店里过江就到了朱巴龙乡。拉姆要回娘家，还得往山上走。按记者当时记下的时间，从小店到娘家，一趟要一个多小时。",
        "那时，两人的女儿在西藏上学。每到周末，她从西岸过桥回四川，还帮父母照看小店。"
      ]]
    ],
    sources: [columnSources.zhubalongShop, columnSources.zhubalongEast, columnSources.zhubalongWest],
    related: ["gangtuo-bags"],
    fieldPhotos: {
      1: {satellite:"zhubalong-east"}
    }
  }, {
    id: "mieluo-caoguo",
    title: "米俄洛村的收果季",
    summary: "米俄洛村的草果长在怒江西岸的山林里。采下来的果子，从前靠人背、马驮。如今，一袋草果能顺着钢索滑到山脚，也能吊在无人机下面，飞到山下。",
    place: "mieluo",
    entry: ["mieluo"],
    sections: [
      ["绿叶底下的红果子", [
        "从石月亮乡驻地沿怒江往南走，就到了米俄洛村。村里种草果最多的地方在益马底河一带。河两边背阴的山坡上，一丛丛绿叶底下，藏着成串的红果子。",
        "2024 年 10 月，村里过丰收节。余四林带来的一串草果，净重 1.2 公斤，得了「草果王」。另一场比赛，看谁摘得快。头名是村民十月普，十分钟摘了 21 公斤。"
      ]],
      ["沿益马底河上山", [
        "十月普记得，从前上山去采果，光走路就得两三个小时。益马底河边有一段木桥，紧贴着山壁，桥面还不到一米宽。下山时，草果多得背不动，还得花钱雇马帮。",
        "村里人为运果想了不少办法，商量过铺管道、架滑索，连小火车也想到了。后来大家决定沿河修路。丰收节那年，路通了。",
        "十月普指着路上驶过的摩托车告诉记者，骑车上山，二三十分钟就能到地头。村民余占忠从前背着草果下山，在泥路上摔过一跤。如今到了收果时节，他开着小车，一天能跑四五个来回。"
      ]],
      ["钢索和无人机", [
        "怒江峡谷里，早就有人靠溜索过江。农艺师杨毅从中想出了运草果的办法。把索的一头架在山林里，另一头牵到谷底，就能把草果从山上送下来。",
        "早在 2022 年，益马底河边的路还没修通，《农民日报》记者就在米俄洛村看到了运草果的钢索。十月普说，谁家要用都能用。一袋 100 公斤的草果，最多五分钟就能送到公路边。",
        "2025 年收果时，村里的迪四友和合作社的乡亲们用上了无人机。迪四友跟运输公司算过，一袋一百多斤的草果，人背着下山要走两三个小时，换成无人机吊运，只用几分钟。"
      ]]
    ],
    sources: [columnSources.mieluoShade, columnSources.mieluoHarvest, columnSources.mieluoRoad, columnSources.mieluoCable, columnSources.mieluoFlight, columnSources.mieluoLoads],
    related: ["nujiang-villages"],
    fieldPhotos: {
      1: {satellite:"mieluo"}
    }
  }]},
  ranges: {title: "看山与看天", articles: [{
    id: "siguniang-ridge",
    title: "从猫鼻梁到幺妹峰脚下",
    summary: "从猫鼻梁望去，四姑娘山的四座雪峰一字排开。排在中间的是三峰和二峰。二峰比三峰低 79 米，却离观景台近一些，看上去反倒可能略高。",
    place: "siguniang",
    entry: ["siguniang","siguniang-da","siguniang-er","siguniang-san","maobiliang","siguniang-changping"],
    sections: [
      ["山脊上的四座雪峰", [
        "猫鼻梁观景台在四姑娘山镇南面。隔着河谷朝北偏东望去，最左边那座高高的尖峰是幺妹峰，海拔 6247.8 米。从幺妹峰往右，依次是三峰、二峰和大峰。",
        "四座雪峰沿着同一道山脊，从南到北一座比一座高。站在猫鼻梁，南边的山峰离得近，北边的离得远。按图上的位置量，观景台到二峰的水平距离约 10.9 公里，到三峰还要远约 1 公里。"
      ]],
      ["看峰顶时的仰角", [
        "要把一座山的峰顶拍在画面正中，可以先把镜头放平，对着这座山，再慢慢往上抬。从水平方向往上抬起的角度，就是看峰顶时的仰角。",
        "按地形网格估算，猫鼻梁观景台图钉处的海拔约为 3470 米。二峰海拔 5276 米，三峰海拔 5355 米。根据两座山各自高出观景台多少、离观景台多远，就能估算出仰角。看二峰约为 9.4°，看三峰约为 9.0°。",
        "把镜头从三峰转向海拔稍低的二峰，反倒要往上抬一点。换个地方看，两座山的仰角也会变。"
      ]],
      ["长坪沟里的幺妹峰", [
        "从四姑娘山镇进长坪沟，沿着四座雪峰的西侧往北走。到了木骡子草甸，朝东偏南一望，幺妹峰的西壁就在眼前。从草甸到峰顶，水平距离只有约 3.5 公里。",
        "再找三峰，得沿着山脊往南看。在猫鼻梁看上去紧挨着的两座山，峰顶之间的水平距离还有近 3 公里。"
      ]]
    ],
    fieldReferences: {
      3: ["siguniang-changping","place"]
    },
    sources: [columnSources.maobiliang, columnSources.sg526_2, columnSources.yaomeiHeight, columnSources.woriValleys, columnSources.sg533_1],
    related: ["feilai-morning","lixiao-road"]
  }, {
    id: "feilai-morning",
    title: "飞来寺的清晨",
    summary: "清晨，从飞来寺向西望去，澜沧江对岸的雪峰和近处的白塔都泛着淡淡的蓝色。等到峰顶染上了金色，白塔还在阴影里。",
    place: "feilai",
    entry: ["feilai","wunongding","kawagebo","mingyong"],
    image: "feilai-morning-cover",
    sections: [
      ["白塔上方的卡瓦格博", [
        "2025 年 5 月 10 日，摄影者「瑞丽江的河水」在飞来寺观景台拍下这组照片。在第一张照片里，找到右数第二座白塔。顺着塔尖往上看，稍稍偏右，最高的那座雪峰就是卡瓦格博。",
        "18 分 29 秒后，摄影者又拍下了这五座白塔。太阳从观景台背后升起，阳光越过东边的山岭，先照到了江对面的峰顶。",
        "第二张照片上，白塔看起来反倒比先前暗了。两张照片的焦距都是 29 毫米，光圈都是 f/4，快门都是 1/60 秒，相机的感光度却从 ISO 1600 降到了 ISO 100。要分辨阳光照到了哪里，在同一张照片里看得更清楚。7 时的全景里，雪坡上有一道斜斜的暗边，下面的山脊还连成黑色的一片。"
      ]],
      ["雪峰从金黄转白", [
        "太阳刚升起时，阳光斜穿大气，要走很长一段路。蓝光容易沿途散向四面八方，直射到雪面上的阳光里，红光和黄光就显得多了。",
        "太阳渐渐升高，阳光穿过大气的路程短了。到 7 时 47 分，镜头里卡瓦格博的雪面已是一片白。峰顶下方，两道黑色岩脊之间，明永冰川向画面右下方弯去。"
      ]],
      ["观景台上", [
        "8 时 13 分，阳光已经照到飞来寺的观景台上。银色的圆顶亮了一大片，顶上有一只金色的鸟，双翅高高扬起。木地板上，几道细长的影子从画面右边斜伸进来。"
      ]]
    ],
    fieldPhotos: {
      1: {earlier:"feilai-morning", key:"feilai-view", caption:"7:00，卡瓦格博在画面偏右处，近处的山脊仍在阴影里"},
      2: {key:"kawagebo", caption:"7:47，卡瓦格博东坡，峰顶下方的雪面上露出一条条深色的岩脊"},
      3: {key:"feilai", caption:"8:13，飞来寺观景台，红色栏杆外，卡瓦格博在画面中央偏左处"}
    },
    sources: [columnSources.mlPlatform, columnSources.mlDeqin, columnSources.mlWeatherAlt, columnSources.mlRay],
    related: ["mountain-stations","hailuogou-monitoring"]
  }, {
    id: "daocheng-sky",
    title: "在稻城观测宇宙线和太阳",
    summary: "海子山上，兴伊措东南有一片白色的屋顶。屋顶下，工程师李凯划着小船，打着手电，去检修一套探测宇宙线的仪器。",
    place: "xingyicuo",
    entry: ["xingyicuo","daocheng"],
    sections: [
      ["兴伊措东南的白屋顶", [
        "从理塘往稻城走，翻上海子山，眼前是一片开阔的乱石地。大大小小的湖泊散在石头之间。稻城古冰帽曾经覆盖约 3600 平方公里的山地。崔海涛等人绘制这片山地的地貌图时，初步数出了约 1096 个冰川湖。",
        "兴伊措是其中一个。在卫星图上，越过兴伊措曲折的湖岸往东南看。隔着一条公路，乱石地上出现了几道笔直的白边。那是高海拔宇宙线观测站的屋顶。观测站海拔 4410 米，大家叫它「拉索」。"
      ]],
      ["池水里的微光", [
        "金属屋顶下有三座水池，池水深 4.5 米。李凯每年要上山检修两次。《人民日报》记者游仪跟着他划船进了水池。四周一片漆黑，手电筒的光只照亮了眼前一小块地方。",
        "观测时，屋顶把外面的光挡得严严实实。宇宙线进入大气，与空气中的粒子碰撞，产生大量次级粒子。其中一些带电粒子高速穿过池水时，会发出极微弱的光，叫作切伦科夫光。",
        "水里挂着隔光帘，把池子隔成边长 5 米的方格。每一格的水底都装有光电倍增管，能把这一闪而过的微光变成电信号。把各格的记录合起来分析，就能推算出宇宙线是从天空的哪个方向来的。"
      ]],
      ["傍河边的圆环", [
        "离开海子山，到了稻城县城，再顺着傍河往西南看。卫星图上，草地里有一个细细的圆环，直径约 1 公里。",
        "到地面上看，这个圆环是由 313 台白色的碟形天线排成的。一面面大碟朝向太阳，合在一起，就是观测太阳活动的圆环阵太阳射电成像望远镜。",
        "圆心立着一座 100 米高的定标塔。校准时，塔向四周发出同一个信号。排在圆周上的天线离塔差不多远，朝向塔时，前面也没有别的天线遮挡。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"xingyicuo"},
      3: {satellite:"daocheng"}
    },
    sources: [columnSources.starIce, columnSources.prStar, columnSources.redStar, columnSources.xinhuaStar, columnSources.starRing, columnSources.ringCal]
  }, {
    id: "mountain-stations",
    title: "换个地方看雪山",
    summary: "在子梅垭口，朝东北望去，贡嘎主峰在群山之上。雅哈垭口在子梅以北，两地直线相隔约 25 公里。到了雅哈，再看同一座山，得转向东南。",
    place: "zimei-pass",
    entry: ["zimei-pass","yaha-pass","longshan","balang-shengdu","yunrao-yala","yala"],
    sections: [
      ["从两个垭口看贡嘎和龙山", [
        "在地图上，从贡嘎主峰向西南画一条直线，约 17.6 公里就到子梅垭口。再从主峰向西北画一条，约 22.2 公里到雅哈垭口。这两条线在峰顶张开的角约有 77°。",
        "龙山在贡嘎主峰南偏东。从子梅朝着贡嘎主峰看，视线要往右转约 11° 才对准龙山。换到雅哈，只需往右转约 3°。从雅哈望向龙山，中间还隔着贡嘎主峰西南侧的一道山脊。",
        "两幅地形剖面图，一幅从子梅垭口画到龙山，一幅从雅哈垭口画到龙山。图中的虚线表示从垭口望向龙山图钉的视线。子梅前方，山脊低于虚线。雅哈前方，山脊却越过虚线，挡住了视线。站在垭口能不能看见峰尖，还得看脚下的山坡和峰顶附近的起伏。"
      ]],
      ["澜沧江东岸的两座观景台", [
        "在云南德钦，飞来寺和雾浓顶都在澜沧江东岸。从飞来寺向西望，隔着江谷，约 19 公里外就是梅里雪山的主峰卡瓦格博。往东偏北到雾浓顶，离主峰远了些，直线距离约 22 公里。",
        "从两座观景台分别连到峰顶，两条线的夹角还不到 3°。从两处看过去，正对着的都是卡瓦格博的东坡。",
        "近处的景物倒换了样。飞来寺观景台上，红色的栏杆横在雪山下方。在雾浓顶，沿着白塔旁的步道走上几步，塔尖就和远处的山脊错开了。"
      ]],
      ["从远近两处看雅拉雪山", [
        "在川西的八郎生都，草地铺过一重重山梁，远处露出雅拉雪山。到了云绕雅拉，近处两道山脊一左一右，把雪峰夹在中间。钟锐恒在这里拍下的夜景里，一道道山肋从峰顶向下散开。",
        "按地图上的标记量，八郎生都离雅拉主峰约 24 公里，云绕雅拉离主峰只有约 4 公里。可要是用长焦镜头，从远处也能拍到一座占满画面的雪峰。",
        "要把远近的差别拍下来，可以在两处都用同一部手机，选同一档焦距，横过来拍，各留一张不裁边的照片。"
      ]]
    ],
    fieldReferences: {
      1: ["yaha-pass","observation"],
      2: ["wunongding","place"],
      3: ["yunrao-yala","observation"]
    },
    fieldProfile: {section:1,key:'longshan',caption:'从子梅、雅哈两处垭口望向龙山',
      legend:'左端是垭口，右端是龙山。实线表示地面，虚线从垭口地面上方 1.6 米处连到龙山图钉处的地面。除去两端各 1 公里，圆点标出仰角最大的山脊。两图比例相同，垂直方向放大 2.5 倍。'},
    sources: [columnSources.gonggaSides, columnSources.gonggaLongshan, columnSources.mlPlatform, columnSources.mlWeatherAlt, columnSources.yalaSides],
    related: ["feilai-morning","siguniang-ridge"]
  }]},
  rivers: {title: "江河去向", articles: [{
    id: "jiegu-valleys",
    title: "结古和囊谦的两条扎曲",
    summary: "青海玉树，扎曲河穿过结古城区，流向长江上游的通天河。沿国道 214 往南，翻过山，到了囊谦县城，又见到一条扎曲。这条河的水流向澜沧江。",
    place: "yushu",
    entry: ["jiegu-temple","nangqen","sanjiang-angsai","qamdo-town","zhuka-village"],
    image: "yushu",
    sections: [
      ["结古城里的两条河", [
        "从山坡上俯瞰结古，结古寺的红墙在城北的山头上。山脚下，楼房挨着楼房，沿着河谷向东西两头铺开。城南还有一片街区，顺着另一条河谷一直伸进山里。",
        "沿着街区找河道，能看出一个丁字来。巴塘河和扎曲河就在城里汇合了。两股水合在一起向东流，经过新寨，汇入通天河。"
      ]],
      ["香达镇东的沙洲", [
        "囊谦县城香达镇的东边，另一条扎曲从长桥下流过。河床宽阔，河水分成了好几股。一股水绕过沙洲，刚和旁边的一股汇在一起，碰上前面的浅滩，又分开了。",
        "沿着这条扎曲往上游找，可以一直找到青海杂多县的昂赛峡谷。河水从两岸红色的砂砾岩之间穿过，流到香达，再往下游，就进了西藏。"
      ]],
      ["昌都的汇流处", [
        "两条河从北面流进昌都。东边是从香达来的扎曲，西边是昂曲。两河之间的街区越往南越窄，到了尽头，只剩下一个尖角。两股水绕过尖角，汇成了澜沧江。",
        "沿澜沧江再往下游，到了芒康县，江边有个竹卡村，属如美镇。从芒康去左贡，公路下到江边，正好经过村旁的河弯。这里的江水，有一部分就来自香达的扎曲。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"jiegu-valleys",caption:"从街上仰望结古北山，右边是寺院的红墙，左边的白房子沿山坡层层叠起"},
      2: {satellite:"nangqen"}
    },
    fieldReferences: {
      3: ["qamdo-town","place"]
    },
    sources: [columnSources.jieguRivers, columnSources.jieguCity, columnSources.jieguHead, columnSources.yushuRoute, columnSources.nangqenBraids, columnSources.angPaper, columnSources.qamdoBanks, columnSources.zhuka, columnSources.zhukaRoad],
    related: ["angqu-detour","salt-and-caravan-valleys"]
  }, {
    id: "river-capture-evidence",
    title: "石鼓的江湾与大理的泥沙",
    summary: "金沙江从北面流来，到了云南石鼓，急转向东北。几百万年前，江水很可能曾向南流，把泥沙带到了大理盆地。",
    place: "yangtze-first-bend",
    entry: ["yangtze-first-bend","longpan","yanyuan-basin"],
    sections: [
      ["金沙江在石鼓转弯", [
        "石鼓镇旁的江心，露出几片浅色的沙洲，有的细长，有的短而宽。江水从沙洲两边绕过，在弯道里又汇到一起。顺流而下，过了龙蟠，江水便奔进玉龙雪山和哈巴雪山之间的虎跳峡。",
        "沙洲上的沙粒，许多是江水从上游带来的。沙粒里含有哪些矿物，和上游出露的岩石有关。即便河流改了道，地质学家还可以凭沉积下来的沙粒，追查泥沙的来处。"
      ]],
      ["向南流的金沙江", [
        "在石鼓以南的大理盆地，地质学家就找到了一批这样的泥沙。根据 2026 年发表的一项研究，约在 740 万至 640 万年前，向南流的金沙江曾把泥沙送到这里。",
        "以往的研究表明，在这批泥沙沉积以前，金沙江水系一度和今天的格局相近。研究人员据此推断，石鼓一带的河流至少两次改变了流向或汇合的方式，一次在这批泥沙沉积之前，一次在这以后。"
      ]],
      ["断层面上的擦痕", [
        "另一些地质学家从岩石上寻找金沙江转弯的原因。两块岩石贴着滑过，接触面上会留下擦痕和小台阶。樊春等人由这些痕迹判断，站在丽江断裂的一侧往对面看，对面的岩块曾向右移动。",
        "在构造图上，丽江断裂和中甸断裂交成一个 X。樊春等人提出，两条断裂交会处的岩层受挤压，弯成了一道道褶皱。把金沙江的河道叠在图上，南北两道大弯正好落在褶皱的轴部。"
      ]],
      ["盐源盆地边的分水岭", [
        "山岭两边的坡地上，也能找到河流改道的线索。川西南的盐源盆地里，河流在田野间转着缓弯。到了盆地边缘，山谷陡然收窄。研究人员对照分水岭两边的地形，发现有好几段山脊，两侧山坡的陡缓、起伏相差很大。",
        "他们推测，邻近山谷里的溪流不断向源头侵蚀，可能越过了原来的分水岭，截走了一部分流向盐源盆地的水。这样一来，盆地里的河流水量减少，向下冲刷河床的力量也就弱了。邻谷还在加深，盆地里却可能因此保留了大片平缓的谷地。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"yangtze-first-bend"},
      4: {satellite:"yanyuan-basin"}
    },
    fieldReferences: {
      1: ["yangtze-first-bend","observation"],
      4: ["yanyuan-basin","place"]
    },
    sources: [columnSources.shiguPlace, columnSources.daliUs, columnSources.daliTect, columnSources.relief],
    related: ["tiger-leaping-gorge","cuopu-sisters"]
  }, {
    id: "mountain-flood-chain",
    title: "梅龙沟与对岸的阿娘寨",
    summary: "四川丹巴，梅龙沟口和阿娘寨隔着一条小金川河。2020 年 6 月 17 日，泥石流从梅龙沟冲进河里，堵住了河道。河水改了方向，直冲对岸阿娘寨的坡脚。",
    place: "meilong-mouth",
    entry: ["meilong-mouth"],
    sections: [
      ["河道向对岸挪了约 20 米", [
        "从梅龙沟冲出来的泥沙和石块，在河床上堆成了一道坝。上游的水越积越多，很快就在河谷里积成了一个湖。",
        "大约两小时后，坝溃了。洪水冲开了缺口，河床上还堆着大片泥石。调查人员发现，这一段河道向阿娘寨一侧偏移了约 20 米。急流冲走了坡脚的一部分泥石。早年，这里就发生过滑坡。这一回，坡上的一些土石又滑动起来。"
      ]],
      ["河岸上的湖泥", [
        "在阿娘寨上游，小金川河两岸还留着另一座湖的痕迹。那座湖早已消失，河水切开了当年沉在湖底的泥沙，岸边露出一层层的黏土、砂和砾石。",
        "谢佐彬等人沿河调查了 13 处这样的断面。靠下游，细泥一层叠着一层，当年这里水深，水流缓慢。沿河往上游走，先后能辨认出浅水区和湖岸的沉积，再往上，便是当年河水带着砂石流进湖的地方。"
      ]],
      ["古湖的坝址", [
        "这些断面中，最靠下游的一处在团结村。当年拦河的坝还得在村子下游。坝也得足够高，蓄起的水才能淹到上游那些留有湖泥的地方。",
        "研究人员对照卫星影像和沿河的岩层，在团结村下游找到了这样一处地方，正是阿娘寨的古滑坡。",
        "他们推断，一万多年前，阿娘寨一侧的山体滑进河谷，堵住了小金川河。到了 2020 年，堵河的泥石来自对岸的梅龙沟，河水冲刷的，恰是这片古滑坡的坡脚。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"meilong-mouth"}
    },
    sources: [columnSources.meilong, columnSources.meilongMechanism, columnSources.oldLake],
    related: ["cuopu-sisters","lixiao-road"]
  }, {
    id: "zhimenda-fish",
    title: "直门达的铅鱼和小鱼",
    summary: "通天河上，直门达水文站用来测流的「铅鱼」吊在缆索上。岸边的浅水里，江源科考队还找到了刚孵化不久的小鱼。",
    place: "zhimenda",
    entry: ["zhimenda-village","zhimenda","zhimenda-bridge"],
    sections: [
      ["横跨河面的缆索", [
        "水文站测的流量，是每秒钟流过河道横断面的水量。",
        "从通天河的一岸到另一岸，水有深有浅，流得也有快有慢。可以把这道横断面分成许多竖条。每一条的面积乘上这部分水的平均流速，就能算出这一小段的流量。各段的流量加在一起，才是整条河的流量。",
        "要量河心的流速，就用得上铅鱼了。在四川都江堰灌区的柏条河上，水文测验员熊伟曾给《人民日报海外版》记者演示过铅鱼怎样过河。缆索横跨两岸，铅鱼的尾部装着流速仪。操作员按下按钮，铅鱼降进水里，带着仪器横穿河面。"
      ]],
      ["浅水里的小鱼", [
        "2025 年 7 月 27 日下午，江源科考队来到直门达。河边，有人拿铲子采砂，有人装水样。中国水利网的两位记者注意到，一名队员拿着一张特制的渔网，一次又一次往水里捞。",
        "队员伸手一指，记者这才看见，网里有一条小鱼。按记者的记录，它属于裂腹鱼类。",
        "科考队员告诉新华社记者，当天下午，他们在岸边的浅水里还发现了细尾高原鳅。那天找到的小鱼，有些刚孵化不久，身长只有几毫米。"
      ]]
    ],
    fieldReferences: {
      1: ["zhimenda","place"]
    },
    sources: [columnSources.zhimendaLead, columnSources.sectionFlow, columnSources.flowRig, columnSources.zhimendaSurvey, columnSources.zhimendaNet],
    related: ["yushu-otters"]
  }, {
    id: "lijiang-water",
    title: "大研古城的三眼井和三条河",
    summary: "在丽江大研古城，半月泉的泉水从高到低，依次流过三个水池。城北还有一股水，从黑龙潭流来，到了古城边，分成三条河。",
    place: "old-lijiang",
    entry: ["old-lijiang","lijiang-black-dragon"],
    sections: [
      ["半月泉边", [
        "半月泉三眼井旁，有人打水，有人洗菜，有人洗衣裳。旁边还有人下棋。2026 年 10 月 14 日，光义社区的居民和工作人员来到井边，把小时候的生活演给游人看。",
        "按老规矩，人们在最靠近泉眼的头一个池子里打水喝。水流进第二个池子，用来洗菜。再往下，到了第三个池子，才是洗衣裳的地方。"
      ]],
      ["玉龙桥下游", [
        "在大研古城，沿着西河、中河、东河，任选一条往上游走，最后都能找到玉河。",
        "黑龙潭的水沿玉河向南流，过了玉龙桥，才分成这三股。河水进了古城，又分出许多细流，有的还穿过院墙，流进了人家。"
      ]],
      ["清晨下河的保洁员", [
        "2024 年 10 月 3 日早上九点，丽江融媒记者张小秋见到和乃清的时候，她正站在河里，拿着垃圾桶和火钳，清理水上的漂浮物。她和同事清晨五点半就下了河。",
        "除了清理水面，她们还要捞起沉到水底的杂物，刷掉黏在河道里的污物。和乃清从小在古城长大。她记得，小时候口渴了，就从河里捧水喝。"
      ]]
    ],
    sources: [columnSources.dayanPlayers, columnSources.dayanPools, columnSources.dayanRivers],
    related: ["taoping-channels"],
    fieldPhotos: {
      2: {key:"lijiang-water", caption:"大研古城的两架木水车，左边的一架高过屋檐，右边的一架立在浅水边"}
    }
  }, {
    id: "benzilan-flood-silt",
    title: "洪水退去后的奔子栏",
    summary: "奔子栏水文站的观测楼建在金沙江边，楼址比平常的江面高出 13 米。2018 年 11 月，一场洪水过后，楼旁积了近一米厚的泥沙。",
    place: "benzilan",
    entry: ["jinsha-bend","benzilan"],
    image: "benzilan",
    sections: [
      ["白格滑坡堵住了金沙江", [
        "沿金沙江大湾往下游看，江水绕过山脚，到了奔子栏，河谷里铺开一片房屋。",
        "2018 年 11 月 3 日，奔子栏上游的白格村再次发生滑坡。岩土滑进金沙江，堵住了河道。上游的水越积越多，形成一座堰塞湖。人们在这道土石坝上挖出引流槽。12 日傍晚，堰塞湖决口。14 日上午，洪水到了奔子栏水文站。站上记录的水位累计上涨了 20 多米。",
        "第二年 1 月和 2 月，赵磊等人沿江调查。塔城上游的峡谷里，洪水留下的泥沙大多只有 10 到 20 厘米厚。奔子栏观测楼旁那层近一米厚的泥沙，就是他们在这次调查中量到的。"
      ]],
      ["从奔子栏到石鼓", [
        "从茂顶村到石鼓镇，研究人员一共采了 148 份泥沙样品。在峡谷里，洪水带来的泥沙东一处，西一处。过了塔城，河谷宽了，江边低矮的台地上，泥沙也连成了片。",
        "研究人员用激光粒度仪量泥沙的粗细。把颗粒从细到粗分档，各档的含量依次相加，加到一半时，对应的直径就叫中值粒径。",
        "在奔子栏，泥沙的中值粒径是 54.21 微米，到了石鼓镇，只有 27.05 微米，约为前者的一半。赵磊等人认为，水流渐缓，粗颗粒先沉了下来，细颗粒还能随水漂得更远。",
        "沿途也有例外。从奔子栏往下游，到夺通村，中值粒径已经降到了 41 微米。再往下游到江东村，却又升到了 52.47 微米，和奔子栏的数值相近。"
      ]]
    ],
    fieldReferences: {
      1: ["jinsha-bend","place"]
    },
    fieldChart: {
      section: 2,
      source: columnSources.baigeMud,
      caption: "金沙江沿岸五处洪水沉积物的中值粒径 · 微米",
      decimals: 2,
      limit: 60,
      step: 10,
      note: "采样点按从上游到下游的次序排列，间距不等。洪水发生于 2018 年 11 月，采样在 2019 年 1 月和 2 月。",
      sourceLabel: "赵磊、史正涛、叶蕾、喜文飞、苏怀 · 《沉积学报》表 2 选点重绘",
      observations: [["奔子栏",54.21],["夺通村",41.0],["江东村",52.47],["塔城",35.51],["石鼓镇",27.05]],
      licenseUrl: "https://creativecommons.org/licenses/by/3.0/"
    },
    sources: [columnSources.jinshaBay, columnSources.baigeMud, columnSources.shiguPlace],
    related: ["zoige-oxbow","river-capture-evidence"]
  }, {
    id: "zoige-oxbow",
    title: "若尔盖草地下的黄河故道",
    summary: "在若尔盖盆地，一条小河切开了草地，岸边露出一层层的泥沙。今天，黄河从约一公里外流过。几千年前，脚下的草地还是黄河的一道河弯。",
    place: "banyou",
    entry: ["banyou","zoige-yellow-river-bend","ese"],
    sections: [
      ["班佑村旁的河弯", [
        "若尔盖草原上，今天还能看到许多弯弯曲曲的河道。2026 年 10 月 14 日清晨，四川在线的三位记者在班佑河畔等日出。他们从空中拍下了晨光里的草地。照片正中是国道 213，左边是一条在建的高速公路，右边是蜿蜒的班佑河。",
        "两个月前拍下的这幅卫星图，取景方向和航拍照片不同。班佑河在左边，国道在右边。村子南边，有两段水面只隔着窄窄的一条草地。顺河道从这一段走到另一段，却得绕上好大一个弯。",
        "要是水流冲开中间的窄地，河水就有了近路。原来的大弯一旦和主河道断开，弯里还留着水，便成了一座牛轭湖。"
      ]],
      ["小河切开的黄河故道", [
        "从班佑往西，到了若尔盖盆地的黄河干流附近，另一条小河切开了草地。岸边露出一面土壁。土壁顶上的草地比黄河今天的平水位高约五米。往下两米多，便是黄河的旧河床。",
        "旧河床里，一层层砂斜叠在一起。从这里往上看，到了离地表 2.15 米的地方，砂层上突然出现了一层棕黑色的细泥，厚 15 厘米。水流很慢，甚至几乎不动的时候，这样细的泥才容易沉下来。",
        "研究人员推算，大约 3240 年前，黄河在这里冲开河弯两头的窄地，留下了一座浅浅的牛轭湖。测年的误差约为 260 年。"
      ]],
      ["湖泥里夹着洪水带来的砂", [
        "黄河涨水的时候，河水又漫过河岸，把砂带进了湖里。棕黑色的湖泥上面，压着 30 厘米厚的黄橙色砂。再往上，又是一层层湖泥。后来，洪水又带来了三层细砂，中间一层灰白，上下两层黄橙。",
        "细砂上面是 35 厘米厚的灰土，土里满是细根和蚯蚓洞。研究人员推算，这里的草甸土大约从 1310 年前开始形成，测年的误差约为 50 年。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"banyou"}
    },
    sources: [columnSources.banyouDawn, columnSources.zoigeBanks, columnSources.zoigeLayers],
    related: ["benzilan-flood-silt"]
  }, {
    id: "taoping-channels",
    title: "桃坪羌寨石屋下的暗沟",
    summary: "杂谷脑河从桃坪羌寨前流过。寨子里也能听见水声。掀开脚下的石板，暗沟里流着从寨后山上引来的泉水。",
    place: "taoping",
    entry: ["taoping"],
    sections: [
      ["巷子里的井口", [
        "阿尔及利亚留学生 Bouchra 在游记里写到桃坪羌寨的一条窄巷。两边的石墙高高的，抬头只能看见一线天光。",
        "在一处井口，Bouchra 蹲下来看水里的倒影。这才发现，脚下的泉水还在往前流。"
      ]],
      ["石板下的水网", [
        "桃坪羌寨的讲解员王利告诉游客，石屋下面四通八达的水网，源头只是一股山泉。",
        "泉水进了寨子，沿着石板砌成的暗沟分成几股。每一股再分岔，一直流到一户户人家的屋底。暗沟上有些石板可以活动，寨里人一掀开，就能舀到水。",
        "新华社记者王曦写道，这些暗沟的出水处，过去还有五座磨坊。"
      ]]
    ],
    sources: [columnSources.taopingWell, columnSources.taopingFlow, columnSources.taopingChannels, columnSources.taopingSlope],
    related: ["lijiang-water"],
    fieldReferences: {
      1: ["taoping","place"]
    }
  }, {
    id: "angqu-detour",
    title: "从甲桑卡到俄洛的公路和河流",
    summary: "沿国道 214 从青海囊谦去西藏昌都，过了甲桑卡，公路离开河岸，翻过吉拉山，进了另一条河谷。到了俄洛一带，路旁又是甲桑卡桥下的那条河。",
    place: "jiasangka",
    entry: ["jiasangka","jiduo","riwoche","sangduo","jialin","eluozhen"],
    sections: [
      ["甲桑卡的桥", [
        "甲桑卡乡的房屋挨着公路，村子西南有座桥。桥下的大河，在开放街图上标作吉曲。类乌齐县规划公示稿里的地形图，在同一段河道旁写的是昂曲河。",
        "大河旁边，国道两侧还有窄窄的排水沟。2026 年夏天，《西藏日报》记者在甲桑卡看见，边巴带着工友在沟里清碎石。七个人一天最多能清出 500 米。碰上堵得厉害的地方，光一处就得干上一整天。",
        "离开村子，公路和河道并排往南走了一段。到了山谷分岔处，河水拐向东南，公路却折向西南，进了吉多乡。"
      ]],
      ["山的两边", [
        "从吉多翻过吉拉山，公路下到紫曲河谷。顺着紫曲往下游走，先到类乌齐镇。再往下，格曲从西边的山谷流来，在桑多镇一带和紫曲会合。类乌齐县城就在桑多镇。",
        "从县城往昌都走，穿过珠角拉山隧道，公路又回到了昂曲河谷。",
        "从图上看，公路绕着群山的西南侧走，昂曲则绕过群山的东北侧。到了俄洛一带，公路和河道又靠在了一起。再往下游，昂曲在昌都和扎曲汇成澜沧江。"
      ]],
      ["河湾里的加林村", [
        "在俄洛，烧烤和辣椒面都用上了「俄洛桥」这个名字。从镇上沿昂曲往上游走，南岸有个加林村。加林、郭穷和约达三个村子合建了一座辣椒加工厂，厂里用的商标就叫「俄洛桥」。",
        "过去，农户在家里捶辣椒，烧烤摊也自己磨辣椒面。厂里负责人王泽给《光明日报》记者算过一笔账。当时，烧烤摊自己磨，一斤成本二十元。从厂里买，一斤十六元。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"jiasangka"},
      3: {satellite:"jialin"}
    },
    angquFigure: {"section":2,"caption":"甲桑卡到俄洛的公路与河道","description":"从甲桑卡往南，国道 214 离开河岸，沿群山西南侧经过吉多乡、类乌齐镇和桑多镇。河水从东北侧绕过群山。到了俄洛一带，国道和河道又靠到了一起。","stations":[["jiasangka",53,22],["jiduo",68,84],["riwoche",24,190],["sangduo",70,241,"桑多镇"],["eluozhen",285,252]]},
    sources: [columnSources.jiasangkaRoad, columnSources.jiduoSnow, columnSources.riwocheRivers, columnSources.riwocheWater, columnSources.angquDistricts, columnSources.riwocheTour, columnSources.jialinChilli, columnSources.qamdoBanks],
    related: ["jiegu-valleys"]
  }]},
  wetlands: {title: "湖边细看", articles: [{
    id: "five-flower-water",
    title: "五花海的倒影和倒木",
    summary: "站在九寨沟五花海边，能看见对岸的树林倒映在水面上。透过树影，还能看见横卧在湖底的树干和枝杈。",
    place: "five-flower-lake",
    entry: ["five-flower-lake","jiuzhai-panda","jiuzhai-shuzheng"],
    image: "five-flower-lake",
    sections: [
      ["水面上下", [
        "照片左下方，一根浅色的树干斜伸进深色的山影里。旁边几根细枝向上翘着，和水里的树影交错在一起。隔着波纹看，树枝也像在摇晃。等水面静下来，枝杈还指向原来的地方。",
        "沿日则沟往上游走，就到了熊猫海。这里的水面上，连对岸岩壁的轮廓都映得清清楚楚。要是起了风，整座山的倒影就会随着水纹碎开。"
      ]],
      ["透进水里的阳光", [
        "回到五花海，避开山影，湖水本身也有颜色。阳光照进湖里，红光比较容易被水吸收。水中细小的碳酸钙颗粒把蓝光和绿光散向各处，有一部分又从水面透出来。",
        "近岸的水浅，阳光还能照到湖底。灰白的钙华、藻类和倒木反射的光穿过湖水，回到我们眼里。水越深，光来回走的路就越长，能从湖底返回水面的光也越少。"
      ]],
      ["从空中看湖水的颜色", [
        "2025 年 5 月 28 日，天晴，风小。研究人员用无人机从空中记录了五花海、五彩池和树正群海的湖水颜色。在树正群海，他们选了水面最大的那一片湖。",
        "避开阴影和强烈的反光，研究人员根据湖水反射的光，给每片水面各算出一种代表色。湖面上每一小块水的颜色，跟这片水面的代表色差多少，都可以量出来。",
        "这一天，三处水面中，五花海的平均色差最大。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"jiuzhai-panda",caption:"熊猫海，画面左侧的木栈道沿着石滩伸向远处，右侧的岩壁一直落到水边"}
    },
    sources: [columnSources.jiuzhaigouWater, columnSources.fiveFlower],
    related: ["lakes-and-pools"]
  }, {
    id: "lakes-and-pools",
    title: "黄龙和九寨沟的五彩池",
    summary: "在四川黄龙，五彩池顺着山坡一层层排开，浅色的池埂围住一片片蓝绿的水。往北到了九寨沟，也有一处五彩池。林子里，一圈灰白的石滩围着一池蓝水。",
    place: "huanglong",
    entry: ["huanglong","huanglong-five-color","zhengyan-pools","huanglong-temple","jiuzhai","jiuzhai-five-color","long-lake"],
    sections: [
      ["黄龙的钙华池埂", [
        "黄龙沟里，水从高处流下来，溶在水里的二氧化碳不断逸出，碳酸钙便沉积下来，日积月累，形成了钙华。有些地方，钙华渐渐长高，围成一道道池埂。这样的池埂叫边石坝。",
        "彩池受了损，池里的水容易往下漏。地质工程师刘馨泽介绍，修复彩池时要减少渗漏，也得让一部分水渗进地下。上面渗下去的水，到了山坡下方，又会从泉眼里冒出来。"
      ]],
      ["从长海渗来的水", [
        "九寨沟的五彩池在则查洼沟。顺着山谷往南，隔着一道山坡，就是九寨沟最大的湖泊长海。两个海子之间，却看不见一条相连的溪流。",
        "长海没有地表出水口。湖水沿着地下的岩溶通道往下渗，其中一部分流进了五彩池。",
        "五月拍下的这张照片里，岸边的石头大半露在水面上。换个时节，有些石头也许就淹在水下了。据九寨沟管理局介绍，一年之中，五彩池的水位高低可相差 5 米，长海可相差 9 米。"
      ]],
      ["岷山里的两处彩池", [
        "在地图上，九寨沟五彩池和长海的两个图钉直线相距约 2.9 公里。从长海往南偏西，越过几道山脊，就到了黄龙的五彩池。两处五彩池的图钉直线相距约 37 公里。",
        "把地图缩小，直到看得见岷江上游。江的西边是邛崃山，东边是岷山，两处五彩池都在岷山里。在图集采用的「七脉六江」划分中，岷山是横断山脉最东边的一列。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"huanglong-five-color",caption:"黄龙五彩池，画面左边有些池子已露出池底，中央的池子里还蓄着水"},
      2: {key:"jiuzhai-five-color",caption:"九寨沟五彩池，近处的石块一直铺进浅水里，到了池心，水色渐深"},
      3: {key:"long-lake",caption:"长海，右边的山脚伸向湖心，远处的水面在两面林坡之间收窄"}
    },
    sources: [columnSources.huangMineral, columnSources.karst, columnSources.seven, columnSources.jiuzhaigou],
    related: ["five-flower-water"]
  }, {
    id: "cuopu-sisters",
    title: "措普湖底的一层粗砂",
    summary: "在四川巴塘的措普湖，研究人员从湖底取出一根 45 厘米长的泥芯。泥芯里大多是细细的粉砂和黏土，中间却夹着一层粗砂。",
    place: "cuopu-lake",
    entry: ["cuopu-lake","cuopu-sisters","cuopu-temple"],
    sections: [
      ["措普湖北岸的两座小湖", [
        "措普湖南岸是一片草坝。沿东岸往北走，树林渐渐伸到水边。到了措普寺附近，树丛间又露出两片小小的水面。这就是人们称作姊妹湖的志玛拥措和康珠拉措。",
        "从空中看，较大的那座小湖向南伸出一道窄湾。窄湾和措普湖开阔的水面之间，还隔着一带树林。"
      ]],
      ["湖心取出的泥芯", [
        "2017 年 10 月，研究人员在措普湖的湖心选了一个取样点，编号 C2。这里水深 14 米。他们从湖底取出一根圆柱形的泥芯，从顶端往下，每隔一厘米切一片，一共切了 45 片。",
        "每片泥一样厚，积下这一厘米泥沙所用的时间，却有长有短。研究人员推算，最上面的泥沙沉积于 2017 年，最下面的约在 1841 年，前后相隔一百七十多年。"
      ]],
      ["粗砂沉下来的年代", [
        "从泥芯顶端往下，深 27 到 35 厘米这一段，粗砂占了一半以上。研究人员推算，这层泥沙大约沉积于 1901 年到 1923 年。",
        "据《巴塘县志》记载，从 1890 年到 1910 年，当地发生过多次强震。这两个时段有一部分重合。研究人员推测，大量粗砂进入湖里，可能和这一带频繁的地震活动有关。单凭这根泥芯，还无法把这层粗砂和某一次地震对应起来。"
      ]]
    ],
    fieldPhotos: {
      2: {satellite:"cuopu-lake"}
    },
    sources: [columnSources.cuopuMud, columnSources.cuopuPair, columnSources.cuopu],
    related: ["diexi-terraces","mountain-flood-chain"]
  }, {
    id: "lugu-shores",
    title: "泸沽湖的三段湖岸",
    summary: "从里格观景台往下看，泸沽湖的两道湖湾几乎挨在一起。到了东岸的走婚桥，水道弯进了草丛，站在桥上，倒不容易分清哪里是水，哪里是岸了。",
    place: "lugu",
    entry: ["lugu","lige-peninsula","lige-lookout","lugu-dacaohai","lugu-walking-bridge","lugu-goddess-bay"],
    sections: [
      ["里格半岛的小路", [
        "泸沽湖北岸有一条小路，贴着水边，一直通到里格半岛的尽头。那里有座长满树的小山丘，山脚下是一排房子。",
        "从高处顺着小路看过去，左边是一道湖湾，右边又是一道湖湾。两道湖湾靠得最近的地方，中间的陆地窄得几乎只容得下这条路。"
      ]],
      ["走婚桥下的水道", [
        "转到泸沽湖东边的大草海。二月里，走婚桥两旁的草一片枯黄。水道贴着桥边延伸，拐了个弯，便隐没在草丛里。从空中看，草海里这样的水道还有好几条。",
        "水草长得太密，会挡住水流。保护区工作人员王明全告诉四川在线记者，从 2022 年 7 月起，当地在五万多平方米的湿地上清理杂草，疏通河道。"
      ]],
      ["女神湾边的黑岩和树", [
        "从走婚桥往西，隔着后龙山，便是女神湾。山那边，湖面又开阔起来。到了夏天，水面上浮着一朵朵小白花，花蕊是黄色的。这是波叶海菜花，根扎在湖底。",
        "2024 年 7 月，中国科学院成都生物研究所的熊勤犁来到女神湾，要到离岸约五十米的一处泉眼取水。在岸边，他先把塑料采样瓶灌满湖水。空瓶带到水下，瓶身会被水压压扁。",
        "熊勤犁从停在岸边的猪槽船之间游出去，绕开水面上的小白花。花下面拖着长长的茎，容易缠住手脚。",
        "早先，熊勤犁得靠定位仪找准下潜的地方。潜过上百次以后，看看岸上，他就知道游到哪儿了。崖边凸出一块黑岩，旁边长着一棵树。游到这里，他便潜下水去，在泉眼旁把瓶里的湖水换成泉水。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"lige-lookout-view", caption:"从里格观景台望去，两道湖湾绕过半岛尽头的小山丘，又连成了一片"},
      2: {key:"lugu-walking-bridge", caption:"二月的走婚桥，近处的木栏杆上系着彩带，远处的桥面向右拐了个弯"}
    },
    sources: [columnSources.lige, columnSources.caohai, columnSources.luguWinter, columnSources.luguFlower, columnSources.luguPlant, columnSources.luguSamples, columnSources.luguDiver],
    related: ["wetland-seasons","seasonal-wetlands"]
  }, {
    id: "ranwu-silt",
    title: "然乌湖的泥沙和盐分",
    summary: "夏天，冰川融水裹着细碎的岩屑流进西藏然乌湖，湖水渐渐变浑了。水里悬浮的泥沙多了，溶在水里的盐却被稀释了。",
    place: "ranwu-lake",
    entry: ["ranwu","ranwu-lake","laigu","rawok-outlet"],
    sections: [
      ["从冰舌到湖岸", [
        "沿曲尺河往然乌湖上游走，到了来古村附近，在雅弄冰川的末端还能看到一座湖。冰舌上盖着碎石。冰融化时，水裹着细碎的岩屑，先流进这座冰前湖，再经曲尺河流向然乌湖。",
        "夏天，河水还把两岸冲下来的泥沙一起带进湖里。据罗伦、谢威等人的观察，然乌湖从 5 月到 10 月常常浑浊，到了 11 月，湖水才渐渐清起来。"
      ]],
      ["滤膜两边", [
        "然乌湖是淡水湖，湖水里也溶有少量的盐。罗伦等人发现，到了丰水期，湖水的盐度反而降到了一年中的最低值。",
        "另一支研究团队分别在 2018 年 11 月和 2020 年 8 月来然乌湖一带取水。他们把水慢慢推过孔径只有 0.45 微米的滤膜，再把滤过的水装进小瓶，带回去分析其中的离子。",
        "细沙留在滤膜上，溶在水里的盐却跟着水进了瓶子。夏天，河流带进湖里的泥沙多了，湖水就变浑了。这时，大量冰川融水和雨水也汇入湖里，稀释了原先溶在湖水里的盐。"
      ]]
    ],
    fieldReferences: {
      2: ["ranwu-lake","place"]
    },
    sources: [columnSources.ranwuField, columnSources.ranwuWater],
    related: ["midui-depths","cuopu-sisters"]
  }, {
    id: "baishuitai-layers",
    title: "白水台钙华里的明暗条纹",
    summary: "在香格里拉的白水台，泉水漫过一道道浅色的池埂，沿山坡往下流。研究人员切开从这里取来的一段老钙华，发现里面有一层层细纹。暗的一层，白的一层，合起来正好是一年。",
    place: "baishuitai",
    entry: ["baidi","baishuitai"],
    sections: [
      ["雨季的暗纹，旱季的白纹", [
        "在白地村附近，白水台的泉水里溶着钙离子和碳酸氢根离子。泉水涌出地面，二氧化碳不断逸出，碳酸钙便一点一点沉积下来，形成钙华。",
        "徐洪阳等人从白水台取了一段约 2.5 米长的老钙华。切面上，深浅相间的细纹一层叠着一层。暗的一层薄，白的一层厚。",
        "每年 5 月到 10 月，雨水稀释了泉水，钙华长得慢。坡面上冲下来的泥土混在里面，留下薄薄一层深褐色的钙华。到了旱季，泥沙少了，钙华沉积得快，白的一层就长得厚些。"
      ]],
      ["暗纹里的植物根", [
        "研究人员一共数出 192 对细纹。要弄清这 192 年从哪一年算起，得先给其中的纹层定个年代。",
        "编号 D165 的暗纹里，夹着植物的根。研究人员判断，根是那年雨季随水从山坡上冲下来的，当时就埋进了这层钙华里。测一测根里还剩下多少碳十四，就能估计这道暗纹形成的大致年代。",
        "白色的纹层里还含有铍十。研究人员测出每一层白色钙华里铍十的含量，按沉积的先后画出曲线，再和已有的碳十四生成速率曲线相对照。这样推算出来，这段钙华形成于公元 1510 年至 1701 年。"
      ]],
      ["白层里的铍十", [
        "宇宙射线进入地球大气，撞上原子核，就可能产生铍十。太阳的磁活动时强时弱，能到达地球的宇宙射线也时多时少。大气中形成的铍十随降水落到地面，其中一部分经泉水进入钙华。",
        "泉水能带来多少铍十，和水里的铁有关。雨水流过山坡，还会把土壤里的铍十带进来。研究人员根据白层里的铁和钾含量，分别校正了这两方面的影响。校正后的铍十含量大约每 11.3 年起伏一次，和太阳活动的周期相合。"
      ]]
    ],
    fieldReferences: {
      1: ["baishuitai","place"]
    },
    sources: [columnSources.baishuitaiLayers, columnSources.baishuitaiSeries, columnSources.baishuitaiTeam],
    related: ["lakes-and-pools"],
    fieldChart: {
      section: 2,
      source: columnSources.baishuitaiSeries,
      caption: "白水台连续六个旱季的白层厚度 · 毫米",
      decimals: 0,
      limit: 15,
      step: 3,
      note: "只计一个旱季沉积的白层厚度，年份按研究团队的测年结果标注。",
      sourceLabel: "徐洪阳等 · Figshare 第 2 版，取原表前六个白层重绘",
      observations: [[1510,14],[1511,12],[1512,5],[1513,15],[1514,10],[1515,15]],
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    }
  }, {
    id: "wetland-seasons",
    title: "纳帕海的滩地和泸沽湖的水草",
    summary: "一月到四月，纳帕海东岸的水退了，露出一大片滩地。五月到八月，从空中看泸沽湖边的大草海，原先连成一片的水面上，多了几道绿。",
    place: "lugu-walking-bridge",
    entry: ["miwa"],
    sections: [
      ["纳帕海东岸的路弯", [
        "这两张卫星图拍的是香格里拉的纳帕海东岸，都是上北下南，一个像元对应地面上十米见方的一块地方。画面右上方，一排亮白的屋顶旁边，斜斜地排着几块田。沿田边往南，一条小路在水边拐了个弯。",
        "一月，湖水一直漫到路弯旁。到了四月初，水边已经退到画面中央。再看左边，两次都有水的地方也变了颜色。卫星拍摄时，四月的太阳比一月高得多。单凭水色，还看不出水深变了多少。"
      ]],
      ["走婚桥旁的三角形水面", [
        "再看泸沽湖东边的大草海。南岸的公路从画面下方斜着伸向右上方，到了走婚桥附近，转向东去。",
        "五月，北岸的房屋和南岸的公路之间，有一片近似三角形的水面。八月，三角形里多了几道绿。此时，沿着深色水面描出来的轮廓，可能只是水草的边缘。草底下还有没有水，从图上看不出来。",
        "站在走婚桥上拍水草，不妨把对岸的一间房子也拍进去。换个季节回来，站在同一段栏杆旁，等那间房子在画面里的位置和大小都跟上次一样，再按一次快门。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"napa-winter", compare:"napa-spring"},
      2: {satellite:"caohai-may", compare:"caohai-august"}
    },
    sources: [columnSources.gooseGrass, columnSources.caohai],
    related: ["seasonal-wetlands","heqing-birdwatcher"]
  }, {
    id: "heqing-birdwatcher",
    title: "鹤庆草海的巡护员老寸",
    summary: "小时候，一到冬天，寸玉周就能在云南鹤庆的草海边见到候鸟，却叫不上它们的名字。六十多岁时，听听叫声，看看鸟飞起来的样子，他就能认出它们了。",
    place: "heqing-dongcaohai",
    entry: ["heqing-dongcaohai"],
    sections: [
      ["东草海里的鱼塘", [
        "鹤庆有两片草海，一东一西。寸玉周家所在的板桥村就在两片湿地之间。村里人都叫他老寸。上世纪八十年代初，老寸在东草海围了一片水，养起了鱼。",
        "东草海周边一度有几百户人家从事养殖。据人民网记者刘怡报道，东草海的水面曾经缩到只剩下一条五六米宽的水道。",
        "西草海先开始清淤，把一部分田地还给了湿地。2012 年，东草海也开始退塘。眼看着西草海的水清了，老寸下决心填了自家的鱼塘。当地陆续清理淤泥，把周边的河道和池塘重新连了起来。"
      ]],
      ["望远镜和一本记录簿", [
        "2014 年，老寸进了鹤庆草海湿地巡护队，跟着专家学认鸟。入了冬，候鸟陆续飞来。队员们分片巡查，一天要看好几遍。",
        "刘怡在 2024 年 11 月的报道里，记下了这样一个清晨。老寸放下望远镜，拿起笔，一边报鸟名，一边往本子上记。灰雁、赤麻鸭、绿头鸭……这还只是他口中的「先头小队」。"
      ]]
    ],
    sources: [columnSources.heqingPatrol, columnSources.heqingWater],
    related: ["seasonal-wetlands"],
    fieldPhotos: {
      1: {satellite:"heqing-dongcaohai"}
    }
  }, {
    id: "diexi-terraces",
    title: "叠溪的田地下埋着湖泥",
    summary: "在四川茂县，隔着叠溪小海子往西看，团结村的房屋散在田地间。地质学家在村边的台地上钻探，发现早在两万多年前，这段岷江河谷里就有过一座湖。",
    place: "diexi",
    entry: ["diexi","diexi-town","diexi-lookout","tuanjie-diexi","diexi-upper"],
    sections: [
      ["隔着小海子看团结村", [
        "从叠溪镇往北，走过一座碉楼，步道尽头就是观景台。脚下是小海子，左边的一道水湾直伸到山脚。水湾那头，比湖面高出一截的平地上，有房屋，也有田。",
        "小海子和上游的大海子都是 1933 年才有的。那年叠溪地震，山体崩塌，堵住岷江，河水在上游积成了湖。对岸团结村的台地里，一层又一层的湖泥，却是更早的那座湖留下的。"
      ]],
      ["湖泥上面的砾石", [
        "在团结村一带，沿着河谷从低处往高处看，地质学家辨出了七级台阶。河流曾经从这些平地上流过。后来，河床越切越深，旧日的谷底留在高处，成了河流阶地。",
        "从侧面看，最低的一级阶地里，下面是细细的湖泥，上面却压着一层河水搬来的砾石。常见的砾石，直径从两厘米到三十厘米不等。",
        "研究人员推测，古时候，岷江也曾被堵住。河谷里蓄起了湖水，细泥慢慢沉到湖底。后来，拦河的坝被冲开，水位下降，河水又从露出的湖底流过，在湖泥上铺了一层砾石。"
      ]],
      ["岩芯里的植物根", [
        "研究人员在团结村最低的一级阶地上钻了一个孔，取出一根岩芯，编号 DX-2。岩芯上部，灰色黏土里夹着薄薄的灰黄色粉砂。在地下 57.5 米深的那一层，还能见到植物的根。",
        "在地下 127.8 米和 142.7 米深的地方，也找到了植物的根。这个钻孔穿过的沉积层一共厚 166.4 米，深处还有河流留下的砂和砾石。",
        "研究人员曾试着直接测定这根岩芯的年代，那一次没有得到可靠的结果。夏亭亭等人参照附近的地层和测年资料，推算岩芯顶部的沉积物形成于约 2.2 万年前，底部的约在 3.8 万年前。"
      ]],
      ["泥沙里的弯纹", [
        "岩芯里有几道深浅相间的细纹，一起往下弯，弯下去的地方还裂开了一条小缝。另一处，浅色的砂伸进细泥里，尖端像一簇火苗。Li 等人的论文第 4472 页，图 4a 和图 4f 分别画出了这两处纹路。图中纹路旁的标尺长一厘米。",
        "这些泥沙还松软的时候，就受过扰动。研究人员在岩芯里分辨出至少十三种变形，认为其中一些很可能与强震有关。短时间内堆上大量泥沙，也能把下面的软泥压弯。单凭这些弯纹，还说不出古湖经历过几次地震。"
      ]]
    ],
    fieldPhotos: {
      2: {satellite:"diexi"}
    },
    fieldReferences: {
      1: ["diexi-lookout","observation"]
    },
    sources: [columnSources.diexiWalk, columnSources.diexiLakes, columnSources.diexiTerraces, columnSources.diexiCore, columnSources.diexiLayers],
    related: ["cuopu-sisters","mountain-flood-chain"]
  }]},
  ice: {title: "冰川脚下", articles: [{
    id: "hailuogou-monitoring",
    title: "海螺沟冰川上的碎石",
    summary: "在贡嘎山东坡，海螺沟冰川的末端灰扑扑的，像一片碎石滩。隔着厚厚一层碎石，底下的冰化得慢。要是石子只薄薄地铺了一层，冰有时比直接晒在太阳底下化得还快。",
    place: "hailuo",
    entry: ["hailuo","gongga"],
    sections: [
      ["石堆之间的月牙", [
        "2022 年 7 月，四川在线记者徐莉莎跟随贡嘎山站的冉飞，走到海螺沟一号冰川末端。冰洞口，融水一滴滴落下来。不时有碎石从冰崖顶上滑落。",
        "2018 年到 2021 年，研究者四次用无人机拍下这段冰舌。摊开航拍图，石堆之间露出的冰壁，有的又直又长，有的弯成半个月牙。",
        "冰坡陡的地方，碎石一滑落，冰面就露了出来。冰舌下段还有些冰崖，研究人员推测，它们原先可能是冰下水道的内壁。水道上方的冰层一旦塌落，两旁的冰壁就露了出来。"
      ]],
      ["一厘米和一米", [
        "从冰瀑布往下看，山谷先向东南延伸，又折向东北。冰舌跟着转弯，表面的碎石也大体越铺越厚。上段薄的地方还不到一厘米，到了冰舌尽头，有些地方已经堆了一米多厚。",
        "深色的石子晒在太阳底下，很容易吸热。石子下面紧挨着冰，热量很快就能传过去。碎石堆厚了，热量从表面传到底下就慢得多。"
      ]],
      ["夏季风吹来的夜晚", [
        "海螺沟冰川上有一处观测点，海拔 3550 米。这里的碎石层厚约一厘米，照在石子上的阳光，近九成都被吸收了。",
        "研究人员用这里 2008 年的气象记录做了模拟。夏季风到来后，照到碎石上的阳光弱了，用来融化冰的热量却比季风到来前多了。增加的那部分热量，大多来自夜间。",
        "入夜后，暖湿的空气流过冰面，把热量传给冰凉的石子。空气里的水汽遇冷凝成水滴，又放出热来。隔着薄薄的一层碎石，热量传到了冰上。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"hailuo",caption:"一月的海螺沟，积雪盖住了冰舌，左边的山影旁还露出几道深色条纹"}
    },
    sources: [columnSources.iceFirst, columnSources.iceWalls, columnSources.debris, columnSources.iceWind],
    related: ["forest-line-observations","feilai-morning"]
  }, {
    id: "forest-line-observations",
    title: "海螺沟冰川退去以后",
    summary: "在贡嘎山东坡，海螺沟冰川退去约四年后，露出的石滩上已经有了零星的杨树苗。顺着山谷再往下走，冷杉和云杉已长成一片林子。这里的冰川，一百多年前就退去了。",
    place: "hailuo",
    entry: [],
    sections: [
      ["石滩上的小杨树", [
        "沿海螺沟的河道往上游望，谷底的树林渐渐退到两旁，中间露出一大片灰白的石滩。再往上，就是冰川。",
        "来调查苔藓的研究人员在冰川前方选了七处样地。最近的一处，离当时的冰川末端约 160 米。算到 2019 年，冰川从这里退去才约四年。石滩上大半还光着，稀疏的苔藓之间，已经长出了沙棘、柳树和少量杨树苗。"
      ]],
      ["两公里外的树林", [
        "冰川末端渐渐往山谷上游退。在这七处样地里，越往下游，地面就露得越早。沿河走上两公里，便能把退冰几年、几十年和一百多年后长出的草木放在一起比较。",
        "离冰川末端约 400 米的一块地，退冰已有约 39 年。杨树、柳树和沙棘的枝叶连在一起，遮住了八成多的地面。",
        "再往下游，杨树和桦树之间出现了小冷杉。离冰川末端约两公里的那块样地，退冰已有约 129 年。林子里占大多数的，已经是冷杉和云杉。"
      ]],
      ["落叶下面的土层", [
        "树林里，枯枝落叶铺了一地。另一次调查中，研究人员在海螺沟选了六处样地，每处挖了三个小坑，每个半米见方。他们先收起地表还没有分解的枯枝落叶，再用钢钻从坑里取出一根根土芯。",
        "紧挨着落叶的这一层，草木已经开始腐烂，还认得出枝叶的碎片。研究人员称它为中度分解有机层。",
        "退冰约 15 年的那块地上，杨树和柳树已经扎下了根，这一层平均只有 0.8 厘米厚。到了退冰约 35 年的样地，底下还能分出一层，枝叶已经分解得更彻底了。",
        "六处样地里，退冰最早的一处已露出约 125 年。这里的中度分解有机层平均有 3.6 厘米厚。和退冰最晚的那处相比，地面早露出来约 110 年，这一层厚了不到 3 厘米。"
      ]]
    ],
    fieldPhotos: {
      2: {satellite:"hailuo-riverbed"}
    },
    fieldChart: {
      section: 3,
      source: columnSources.iceSoil,
      caption: "落叶下的中度分解有机层厚度 · 厘米",
      decimals: 1,
      limit: 5,
      step: 1,
      note: "左列是各处大致的退冰年数。每处取 3 个样方，青条表示均值，红线表示均值上下各一个标准差。",
      sourceLabel: "Yang、Luo、Shu、Hu、Tang、Li · PeerJ，2025 年，据表 1 重绘",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      observations: [[15,0.8,0.1],[35,1.1,0.2],[45,1.4,0.2],[57,1.8,0.3],[85,2.3,0.9],[125,3.6,0.8]]
    },
    sources: [columnSources.icePioneer, columnSources.iceSoil],
    related: ["hailuogou-monitoring"]
  }, {
    id: "midui-depths",
    title: "米堆冰川前的光谢错",
    summary: "光谢错的湖底，南北各有一处深坑。2010 年，测得最深的地方在湖的北头。十一年后再测，最深的一处却在南头，靠近米堆冰川的冰舌。",
    place: "midui-lake",
    entry: ["midui-gate","midui-houses","midui-lake"],
    sections: [
      ["村子和树林背后的湖", [
        "计毅彪去过三次米堆。头一回赶上下雨，山路泥泞。第二回赶时间，他只在国道 318 旁的帕隆藏布江边，用长焦镜头拍下了远处的雪峰。",
        "第三回是 2021 年暮春。计毅彪在游记里写道，车子从国道拐进山谷，沿着米堆河往上游开。山谷渐渐敞开，抬头已经能望见两道冰瀑布，湖面却还看不见。",
        "穿过村子，走出树林，登上第三道碎石垄，他才望见脚下那片泛黄的湖水。",
        "这就是光谢错。米堆冰川留下的碎石堆成一道坝，把水拦在山谷里。湖的南头是冰舌，北头有个缺口，湖水从那里流出来，顺着米堆河流向帕隆藏布。"
      ]],
      ["湖底的两处深坑", [
        "早在 2010 年 7 月，研究人员就给光谢错量过水深。测深仪向水底发出声波，再接收从湖底传回来的回声。用声波在水里的速度乘上这段时间，算出的是一来一回的路程，取一半才是水深。",
        "那次一共测了 110 个点，水最深的一处在湖的北头，深 14.1 米。2021 年 7 月，一艘无人船载着测深仪，沿两条航线记下了四万八千多个读数。最深的一处靠近当时的冰舌，水深 34.78 米。",
        "把两次测深绘成的湖底剖面放在一起看，从西北往东南，湖底先凹下去，中间隆起，随后又凹下去。两张图上都有这两处深坑。随着冰舌后退，湖水向南铺展。到 2021 年，南边的深坑已经比北边的还深了。",
        "这十一年间，光谢错的水面从 0.22 平方公里扩大到 0.48 平方公里，有了原来的两倍多。要是平均水深不变，蓄水量也该是原来的两倍多。可按两次测深绘出的湖底地形估算，湖里蓄的水已有原来的四倍多。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"midui-lake"}
    },
    fieldReferences: {
      1: ["midui-lake","place"]
    },
    fieldChart: {
      section: 2,
      source: columnSources.miduiSounding,
      caption: "光谢错蓄水量估算值 · 万立方米",
      decimals: 0,
      limit: 500,
      step: 100,
      note: "两次测深都在 7 月。研究人员根据各测点的读数推算周围的水深，再估算全湖的蓄水量。",
      sourceLabel: "Yanjun Che 等 · 2026 年，依图 5 旁的估算值重绘",
      observations: [[2010,113],[2021,497]],
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    },
    sources: [columnSources.miduiJourney, columnSources.miduiName, columnSources.miduiSounding],
    related: ["ranwu-silt"]
  }, {
    id: "dagu-ice-step",
    title: "达古冰川上的台阶",
    summary: "四川黑水，达古 17 号冰川上铺了一片白布。两个多月过去，布下的冰化了一些，四周的冰化得更多。沿着白布的边缘，冰面上多出一级台阶。",
    place: "dagu",
    entry: ["dagu","dagu-tear-lake"],
    sections: [
      ["白布下的冰", [
        "2026 年 10 月，达古湖保护站站长列干多站在达古冰川观景台上，隔着泪湖望向对面的山腰。那里有一片冰，明显高出四周。好几年来，研究人员和保护站的工作人员都在这里给冰川盖「被子」。",
        "最早来做这项试验的王飞腾，曾为北京冬奥会研究怎样储雪。有的赛场要提前一两个月造雪。王飞腾在雪堆上下都铺上隔热材料，后来想到，山上的冰也可以试着这样保存。",
        "2020 年 8 月 5 日，达古 17 号冰川上有一片平坦的冰面，离冰川末端约 50 米，上面没有积雪。王飞腾和同事在这里展开一卷卷两米宽的白色土工布，布边互相搭着。每隔四米，他们拉上一道绳，两头系上装满石头的布袋。",
        "冰面上插着十根测杆。每隔半个月，观测员就来量一次。冰面慢慢降低，测杆露出来的那一截就越来越长。最后，能用来比较的有五根，一根在布下，四根在布外。",
        "白布能把更多的阳光反射回去。到了 10 月 17 日，布下的冰面平均比周围的裸冰高出 46 厘米。靠布边的冰比中间化得多，留下的冰台上窄下宽，从侧面看，近似一个梯形。",
        "照这个形状估算，两个多月里，白布底下的冰少化了约 178 立方米。那年铺布的地方有 500 平方米，约占当时整条冰川面积的百分之一。"
      ]],
      ["新雪落下来以前", [
        "2022 年 8 月，南京大学的研究人员来到这条冰川上，铺了一层辐射制冷薄膜。那时，山上的冰雪从 6 月就开始融化了。第二年，他们赶在 6 月底上山，积雪已经又湿又软，一脚踩下去，能陷到大腿。",
        "后来，铺膜的日子提前到了 5 月。达古冰川管理局提供了一张 2025 年 5 月的照片。照片里，几个人正俯着身子，沿着细长的杆子把白膜铺开。",
        "到了秋天，得赶在下雪前把薄膜收起来，好让新雪直接落在冰川上。",
        "2025 年 9 月 23 日，南京大学的庄立超上了冰川，用对讲机招呼大家从石头压坏的地方开始卷。到了中午，大半的薄膜已经卷好，用绳子捆了起来。"
      ]],
      ["泪湖边的造雪机", [
        "山上的冰雪融化，水汇进泪湖。王飞腾有个打算，把一部分湖水送回山上，用造雪机把水变成雪，铺在冰川上。",
        "2024 年 9 月 4 日一早，达古冰川管理局十多名工作人员在索道口把四百多公斤的造雪设备拆开，装进缆车运上山。等工程师把机器重新装好，已是下午两点左右。",
        "记者胥辉拍下了试机时的情景。湖边的木平台上，一团白雾飘过栏杆。那天水温和气温都偏高，工程师只试了机器，教当地人怎样操作。",
        "谢宜达等人模拟过给整条 17 号冰川铺雪的情形。按其中的一种方案，每天铺 10 厘米厚的人造雪，一年铺 60 天。新雪一层层摞起来，有 6 米厚。按模型里的密度，换成同样重的冰，铺在同样大的地方，只有约 2.3 米厚。这还没扣掉中途化掉的部分。",
        "年年造雪，还得算上设备和供电的开销。在 2026 年 11 月刊出的访谈里，王飞腾说，用泪湖的水给冰川补雪，仍在计划中。"
      ]]
    ],
    fieldReferences: {
      2: ["dagu","place"]
    },
    sources: [columnSources.daguFieldwork, columnSources.daguFabric, columnSources.daguUncover, columnSources.daguShore, columnSources.daguSnow, columnSources.daguSnowModel],
    related: ["hailuogou-monitoring"]
  }]},
  life: {title: "山野生灵", articles: [{
    id: "seasonal-wetlands",
    title: "斑头雁 2639 号的两个冬天",
    summary: "一只斑头雁连续两个冬天飞到香格里拉的纳帕海。头一年，它常在湿地中部活动。第二年再来，它常去的地方换到了湿地南端。",
    place: "napa",
    entry: ["napa"],
    sections: [
      ["两年的行踪", [
        "西南林业大学的孟子文和同事在纳帕海跟踪斑头雁，取得了七只雁的有效卫星定位记录。其中一只，编号 2639，连续两个越冬季都留下了记录。",
        "研究人员把它两年的行踪分别画在地图上。为了便于比较，两年都只取 1 月 28 日到 4 月 26 日这段时间。",
        "根据定位点，可以估算出这只雁在这段时间的活动范围。把 2018 年和 2019 年的图叠在一起，两片活动区有一部分重合。再看它活动最频繁的地方，前一年和后一年却完全错开了。"
      ]],
      ["湖水往北退", [
        "纳帕海的雨季，湖水漫过草地。入秋以后，水渐渐退了，先前泡在水里的草甸又露了出来。浅沼和草甸上生长的禾草，正是斑头雁的食物。",
        "把目光移回 2018 年。2 月，纳帕海的湖面还有 8.54 平方公里。到了 4 月，南边的水洼陆续消失，湖岸往北退，湖面只剩 5 平方公里。",
        "研究人员绘出的 4 月分布图上，三只斑头雁的活动区大多集中在湿地北部。至于隔了一年，2639 号为什么更常去南边，单凭这两年的行踪还说不清。"
      ]],
      ["草滩上的斑头雁", [
        "2022 年到 2023 年的越冬季，另一项调查跟踪了在纳帕海过冬的六只斑头雁。研究人员从它们白天的定位记录里抽样，平均约有三分之二的定位点落在草地上。",
        "从岸边举起望远镜，往草滩上找。灰身子、白脑袋，嘴是黄色的。等它转过头去，脑后就露出两道黑纹。斑头雁名字里的「斑」，指的就是这两道黑纹。"
      ]]
    ],
    fieldPhotos: {
      2: {key:"napa",caption:"2025 年 5 月的纳帕海，右边的公路紧贴山脚，左边的浅滩把湖水隔成几片"}
    },
    sources: [columnSources.gooseTracks, columnSources.gooseDay, columnSources.gooseHead, columnSources.gooseGrass],
    related: ["wetland-seasons","lugu-shores"]
  }, {
    id: "pedicularis-buzz",
    title: "熊蜂和马先蒿",
    summary: "有些马先蒿的花长着细细的弯嘴。熊蜂落到花上，抱住弯嘴，咬住它的根部。嗡的一声，花粉从嘴尖的小孔里抖了出来。",
    place: "yulong",
    entry: ["yulong"],
    sections: [
      ["玉龙雪山的草甸", [
        "玉龙雪山的松林和栎林之间，散着一片片湿草甸。昆明植物研究所的徐鑫、梁欢等人选了其中三片，平均海拔约 3200 米。2016 至 2019 年，每年七到九月，他们都来记录熊蜂访花，四年里一共认出了十二种熊蜂。有些会到马先蒿上采花粉。",
        "从侧面看，马先蒿的花上半部鼓起来，像一顶头盔。盔里藏着花药，花药里装着花粉。有些马先蒿的花从盔的前端伸出一截细长的弯嘴，叫作花喙。有的花喙还拐了两道弯。"
      ]],
      ["花粉落在肚皮上", [
        "2021 年和 2022 年夏天，徐苑卿和同事在丽江和香格里拉观察了八种长着花喙的马先蒿。它们都不分泌花蜜。三台相机分别从上面、侧面和正面，拍下了熊蜂采粉的动作。",
        "熊蜂用前腿和中腿抱住花喙，一口咬在喙根。它振动胸部的肌肉，整朵花跟着颤起来。花喙的长短要是恰好和熊蜂的身子相配，喙尖的小孔就正对着它的肚皮。花粉落下来，空着的一对后腿正好把粉拢起来。",
        "从咬住花喙到振动停下来，通常只有两到四秒。"
      ]],
      ["熊蜂下口的地方", [
        "研究人员看了 113 段录像。花喙有长有短，熊蜂下口的位置却很一致，就在花喙和盔相接的地方。",
        "他们取来同一种马先蒿的 12 朵鲜花，用一把连着振动器的镊子模仿熊蜂的嘴。每朵花都试两个位置，一处是熊蜂常咬的喙根，另一处就在旁边。",
        "镊子每秒振动 300 次。研究人员把振动速度的峰值分成四档，每一档都比较这两个位置。镊子夹在喙根旁边时，喙尖的振幅约为夹在喙根时的六成。"
      ]]
    ],
    sources: [columnSources.beeYulong, columnSources.beeForce, columnSources.beeLab]
  }, {
    id: "yushu-otters",
    title: "玉树河边的水獭",
    summary: "夏天，玉树城里的河水一涨，河堤脚下有些小路就淹在水里了。调查员在岸上安了个两头开口的箱子，给水獭歇脚。",
    place: "yushu",
    entry: ["yushu"],
    sections: [
      ["河堤脚下的小路", [
        "在青海玉树，晚饭后沿巴塘河散步，偶尔能看见欧亚水獭在河里吃鱼。",
        "2018 年，韩雪松来到玉树调查水獭。天然河岸上，大片的石滩旁散落着一块块大石头。他发现，水獭排便时常挑石头尖。水獭靠气味传递消息。有时，一只水獭闻过别的水獭留下的气味，自己也留下一份，再回头闻闻。",
        "巴塘河流进结古，和扎曲河汇合。城里有些河堤，斜坡上铺着铁丝网，坡脚下有一条窄窄的水泥路。夏天河水一涨，这条路就没入了水中。韩雪松说，水獭的腿短，要在斜着的铁丝网上跑可就难了。"
      ]],
      ["箱子里的地毯", [
        "山水自然保护中心的调查员打算在这样的河岸给水獭做个隐蔽所。他们先用细铁丝和胶条搭了个模型，往里放了一只玩具藏狐，对着它调好红外相机的角度。",
        "后来，一位做炉子的师傅帮他们用钢板焊了个箱子。前面有个入口，后面也留了半个口。两边的内壁，一面衬地毯，另一面衬塑料软垫。",
        "相机最先拍到的是老鼠。2021 年，水獭第一次进了隐蔽所。后来的录像里，它在箱子里打滚，贴着铺了地毯的那一面蹭来蹭去。"
      ]],
      ["新巢箱门前", [
        "2023 年春天，调查员又在玉树安了一种新箱子。这回，他们想给水獭找个能安家、养育幼崽的地方。巢箱里面和外面，都装上了红外相机。",
        "邓星羽翻看头一个月的记录。箱外的相机十次拍到水獭。大多数时候，水獭径直走了过去，也有几次，它在门口停下来，往里望了望，又走了。",
        "这一个月，箱子里的相机拍到了老鼠，一次也没拍到水獭。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"yushu",caption:"七月的结古，画面右侧，河湾两岸的绿树一直排到桥头"}
    },
    sources: [columnSources.otterBox, columnSources.otterTalk, columnSources.otterSpring, columnSources.jieguRivers],
    related: ["jiegu-valleys"]
  }, {
    id: "bipeng-streams",
    title: "毕棚沟溪底的有机碳",
    summary: "毕棚沟的林子里，落叶掉进小溪，有的顺水漂走，有的沉在石缝里。溪底薄薄的一层泥，也存着草木留下的有机碳。",
    place: "longwang-hai",
    entry: ["longwang-hai","panyang-lake"],
    sections: [
      ["石缝里的细泥", [
        "从理小路转进毕棚沟，先到龙王海，再往上游去磐羊湖。沿途遇到林子里的浅溪，不妨往石缝里瞧瞧，落叶底下有没有积着一小撮细泥。",
        "2015 年 7 月到 2016 年 8 月，研究人员在毕棚沟海拔 3600 至 3700 米的林子里，选了 15 条常年有水的小溪。每条溪的上、中、下三段，各选一块一米见方的溪底，取表层 5 厘米以内的泥样。",
        "泥样中还混着一些小石子。这些石子也有分量，却不含有机碳。研究人员把泥烘干，摊在硬白纸板上，衬着白底，把小石子一粒粒挑出来。剩下的泥再压散，过筛。"
      ]],
      ["同一条溪的上段和下段", [
        "化验过筛的泥，能知道一公斤泥里含有多少有机碳。可是，同样大的一块溪底，有的地方泥厚，有的地方泥薄。还要量出泥层有多厚，称一称一定体积的泥有多重，才能算出每平方米溪底存了多少有机碳。",
        "同一条溪，上段和下段各取一平方米来比。用上段的有机碳储量除以下段的，比值大于 1，上段存得多。比值小于 1，下段存得多。",
        "每个时段，15 条溪就有 15 个比值。把它们平均起来，9 月到 10 月最高，达到 1.79。融雪期最低，是 1.22。",
        "五个时段的平均值都大于 1。单看一条溪，情形也会反过来，有些溪的下段存了更多的有机碳。"
      ]]
    ],
    sources: [columnSources.bipengStudy],
    related: ["lixiao-road"],
    fieldChart: {
      section: 2,
      source: columnSources.bipengStudy,
      caption: "15 条溪的有机碳储量比（上段与下段）",
      decimals: 2,
      limit: 2,
      step: 0.5,
      referenceValue: 1,
      note: "每条溪用上段的储量除以下段的储量，再取 15 条溪的平均值。竖线标在 1。调查从 2015 年 7 月到 2016 年 8 月，按原图分为五个时段。",
      sourceLabel: "Hou、Li、Wang、Li、Cao、Yang · 2023 年第 3.3 节与图 5，按均值重绘",
      observations: [["9—10 月",1.79],["积雪期",1.37],["融雪期",1.22],["生长初期",1.32],["生长期",1.43]],
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    }
  }]},
  crafts: {title: "村里的手艺", articles: [{
    id: "nixi-black-pottery",
    title: "汤堆的黑陶壶",
    summary: "汤堆村的作坊里，摆着一把酥油茶壶。壶身乌黑，壶面上亮着几小块彩瓷。瓷片镶上去的时候，壶身还是软的。",
    place: "tangdui",
    entry: ["tangdui","nixi"],
    sections: [
      ["趁泥坯还没干", [
        "汤堆村在云南香格里拉市尼西乡，国道 214 从村边经过。在一间作坊里，鲁茸恩主正给游客示范怎样做小茶罐。云南网记者黄兴能拍下了他手上的活儿。",
        "他把泥揉匀，拿木板拍成长条，用木尺量一量，再用木刀切开。泥坯成了形，他还要用小木板一下下轻轻地拍。半个钟头，一个小茶罐就做好了。要烧，还得搁在阴处晾上几天。",
        "要在壶身上镶花，得赶在晾坯以前。汤堆的手艺人格茸汪堆说，壶身做好，趁泥坯还没干，就把瓷片嵌进去。等坯子阴干了，再磨光、烧制。"
      ]],
      ["红泥在烟里变黑", [
        "尼西的手艺人到山林里取土，有时把几种颜色的土掺在一起。按当地的一种传统做法，手艺人用红胶土和泥，搓成泥条，一圈一圈往上盘。",
        "泥坯晾干了，还是红的。把这些红坯码在露天，撒上锯木灰，点着松柴。烟熏进陶土里，红色一点点变成了黑色。"
      ]]
    ],
    sources: [columnSources.nixiTeapot, columnSources.nixiClay, columnSources.blackTea, columnSources.nixiShards, columnSources.nixiKiln],
    related: ["heqing-silver","salt-and-caravan-valleys"]
  }, {
    id: "salt-and-caravan-valleys",
    title: "芒康盐井的晒盐台",
    summary: "在芒康，澜沧江两岸的盐田架在木桩上。站在晒盐台上，能看见盐工把盐粒刮成一道道白弧。走到台下，木梁上还倒挂着一根根盐柱。",
    place: "salt",
    entry: ["salt","upper-yanjing"],
    sections: [
      ["上山取土，下山取卤", [
        "澜沧江东岸的上盐井村以白盐出名，西岸的加达村常出红盐。每逢修补盐田，加达村的盐工就要往山上走，去取一种红土。",
        "他们用柏木搭起架子，在顶上铺一层红土，踩紧，抹平。四边略高，中间微微凹下去，成了一方能盛水的晒盐台。",
        "晒盐用的卤水，要到山下去取。沿台阶下到江边的盐井里，能看见卤水从石缝里渗出来。从前，盐工把卤水一桶桶背上坡，倒进贮卤池。如今开动水泵，卤水就能顺着管子流进池里。"
      ]],
      ["晒盐台上的白弧", [
        "每年三月到五月，正是晒盐的旺季。卤水在池子里渐渐变浓，盐工再把它浇到晒盐台上。风吹日晒，水里结出了盐粒。盐工把盐粒拢成一道弧，让水沥出去。",
        "《西藏日报》记下了加达村的一种收盐法。盐工拿一块薄木板或薄铁片，先刮最上面一层，收上来的是白盐。再往下刮，就会带起一些红泥，盐粒也染上了红色。"
      ]],
      ["木梁下的盐柱", [
        "红土踩得再实，也有些卤水会渗下去。走到台下，能看见卤水沿着木梁一滴滴落下来。梁上的盐越积越多，渐渐垂成了柱子。卤水滴落在地上，又结出一截向上长的盐笋。",
        "加达村的曲珍说，梁上的盐柱几个月才长一寸，每年只在春节前收一次。"
      ]]
    ],
    fieldReferences: {
      2: ["salt","place"]
    },
    sources: [columnSources.salt, columnSources.saltPans, columnSources.people, columnSources.saltStalactite],
    related: ["baizha-monkeys","jiegu-valleys"]
  }, {
    id: "cizhong-wine-labels",
    title: "霄岭酒标上的村名",
    summary: "澜沧江边的茨中村，教堂旁就种着葡萄。村里的霄岭酒庄有一款酒，酒标上印着「Cizhong」，也就是茨中。酿这款酒的葡萄，却可能来自好几个村子。",
    place: "cizhong",
    entry: ["cizhong","cizhong-church"],
    image: "cizhong",
    sections: [
      ["茨中村的葡萄架", [
        "从茨中大桥往西过江，桥头就是村里的房屋。澜沧江西岸有一层高出江面的台地，茨中村就坐落在这里。站在葡萄架前，抬头能看见教堂的钟楼。",
        "酒评人伊恩·达加塔留意到，霄岭酒庄的正牌酒上，「Cizhong」几个字母印得很小。这一行写的是酒庄所在的村子。",
        "同一家酒庄的「风土系列」，酒标上的村名格外醒目。这个系列的酒，每一款只用一个村子的葡萄。标在瓶上的，就是种葡萄的那个村子。"
      ]],
      ["十个村子的葡萄园", [
        "酒庄负责人在茨中接受采访时说，起初，酒庄向村民买葡萄。后来改为租下各家的葡萄园，仍请原来的农户照料葡萄藤。有的地块只有一亩多。",
        "这些葡萄园，有的靠近谷底，有的在高高的山坡上。2024 年初，酒庄负责人在另一次访谈中说，他们已在十个村子采收葡萄。",
        "采收时，人们用手把葡萄摘下来，去掉果梗，再装进陶罐里发酵。"
      ]],
      ["左岸的日米，右岸的茨古", [
        "把「风土系列」里同是 2019 年的两瓶酒放在一起。一瓶印着 Rimi，葡萄来自日米。另一瓶印着 Tsekou，葡萄来自茨古。",
        "站在澜沧江边，面朝下游。日米的葡萄园在左岸，酒庄最陡的几片葡萄园就在那里的山坡上。茨古的葡萄园在右岸。"
      ]]
    ],
    sources: [columnSources.wineInterview, columnSources.wineHarvest, columnSources.wineLabels, columnSources.wineChinese, columnSources.winePku],
    related: ["salt-and-caravan-valleys"]
  }, {
    id: "dege-printing-blocks",
    title: "德格印经院的木版",
    summary: "在德格印经院，印书要两个人搭手。两人面对面坐在窗边，一人管换版刷墨，另一人管铺纸、推滚筒。木版上的字，便一页页印到了藏纸上。",
    place: "dege-press",
    entry: ["dege-press","dege-town"],
    sections: [
      ["窗边的两位印工", [
        "2024 年 8 月，《南方人物周刊》的记者走过德格县城的早市，沿着缓坡来到印经院门前。开门的锣一响，扛着藏纸的工人和前来朝拜的人一起进了院子。",
        "二楼窗边，一位印工取过木版，把墨刷在一个个凸起的字上。对面的印工随即铺开一张藏纸，把裹着布的滚筒从纸面上推过去。他这边揭起纸，搭档那边就可以换版了。",
        "印好的纸页摞在一起，裁齐了，沿着边再刷上一道颜色。"
      ]],
      ["给旧版补一个字", [
        "印经院一楼，除了裁纸的地方，还有洗木版的水槽。洗过的木版搬到二楼晾晒。摄影记者大食还拍下了工人往版上涂酥油的情景。",
        "有些旧版得请彭措泽仁来修。据《四川日报》报道，早年刻好的一些木版，校对得不够仔细。动刀之前，彭措泽仁要先逐字校读。",
        "找到一个错字，他就用刻刀把刻着这个字的一小块木头剜下来。再取一小块木头，刻上正确的字，嵌回原处。"
      ]]
    ],
    sources: [columnSources.degeHands, columnSources.degeRepair, columnSources.degeValley]
  }, {
    id: "laomudeng-names",
    title: "老姆登村传唱的家谱",
    summary: "怒族的「六十四代家谱」是一首代代相传的歌谣。为了把它重新唱出来，怒江东岸老姆登村的江晓春和妻子张晓慧，花了近两年时间，一个个核对先人的名字。",
    place: "laomudeng",
    entry: ["laomudeng","zhiziluo"],
    image: "laomudeng",
    sections: [
      ["父亲的名，孩子的姓", [
        "2025 年 3 月的一个晚上，老姆登村的江家小院里，夫妻俩围着火塘，弹起达比亚，吹着一种叫「几味」的竹口琴，唱起了自己写的《老姆登之夜》。",
        "说起靠歌谣传下来的那份家谱，江晓春向来访的记者讲了怒族父子联名的习惯。父亲的名，到了孩子这一辈就成了姓。歌里唱到孩子的姓名，父亲的名便又出现了一回。"
      ]],
      ["记在书上的读音", [
        "等到夫妻俩四处寻访这首歌谣时，村里的老人也记不全这串名字了。两人挨家走访老艺人，又找来文献比对。",
        "江晓春告诉红星新闻记者胡伊文，有位老人曾把家谱记在自己的书上，用的是国际音标。江晓春为此去了昆明，请一位懂得国际音标的老师帮忙，把书上记下的读音和自己母语里的读音一个个对上。",
        "家谱复原以后，江晓春又把这首歌谣教给学员，带进了学校。"
      ]],
      ["从老姆登到知子罗", [
        "2026 年春节，人民网记者刘怡、尹馨来到老姆登。张晓慧说，刚把自家的房子改成传习馆时，看演出的人常嫌挤。记者到访时，二楼的火塘旁已经有了露天舞台。尹馨拍下了张晓慧吹口弦的样子。",
        "从老姆登沿山腰往南走，就到了知子罗。旧县城里有一座青灰砖墙的八角楼，原来是碧江县图书馆。楼里还有一道铁旋梯。",
        "同年 2 月，云南网通讯员李旭瑛写到了楼里陈列的老照片、怒族麻布和农具。展品里也有一件小乐器，是傈僳族的口弦。"
      ]]
    ],
    fieldPhotos: {
      3: {key:"zhiziluo", caption:"俯看知子罗旧县城，弯曲的街道从一排排灰屋顶之间穿过"}
    },
    sources: [columnSources.nuNames, columnSources.nuMusic, columnSources.nuStage, columnSources.nuLibrary, columnSources.nuHills],
    related: ["nujiang-villages"]
  }, {
    id: "karuo-jar",
    title: "卡若的双体陶罐",
    summary: "昌都卡若遗址出土了一只陶罐。罐口收得窄窄的，往下却鼓出两个相连的肚子。一边的折线勾出一排三角形，另一边是一串菱形。",
    place: "karuo",
    entry: ["karuo"],
    sections: [
      ["陶罐上的刻纹和烟痕", [
        "2025 年 3 月，《西藏商报》记者旦增玉珍从茶马广场往东走，来到昌都市博物馆。展厅里就有这样一只双体罐，是照着出土的原件仿制的。",
        "原件收藏在拉萨的西藏博物馆，罐子高约 19 厘米。罐身上的两种花纹，都有朱红和黑色。工匠先在陶胎上刻出一道道细槽，再把这两种颜色的矿物颜料填进槽里。",
        "罐身上还留着烟熏的痕迹，出土时就能看出修补过的印记。西藏博物馆的何晓东介绍，专家推测，这只罐子可能用在祭祀或宴饮的场合。"
      ]],
      ["沿澜沧江去卡若", [
        "看过仿制品的第二天下午，旦增玉珍一行离开昌都市区，沿国道 214 顺着澜沧江往南走。车窗外，楼房渐渐少了，田地和裸露的红土坡多了起来。",
        "到了江边的卡若遗址，从木栈道往下看，记者还能认出半地穴式房屋的石墙和屋里的火塘。双体陶罐就出土在这处遗址。"
      ]]
    ],
    sources: [columnSources.karuoWalk, columnSources.karuoPot],
    related: ["jiegu-valleys"]
  }, {
    id: "zhoucheng-knots",
    title: "周城染坊里的白花",
    summary: "在大理周城村的染坊里，白布下缸以前，手艺人先用针线把布扎紧。等布染成了蓝色，再把线拆开，原先扎紧的地方便露出一朵朵白花。",
    place: "zhoucheng",
    entry: ["zhoucheng"],
    sections: [
      ["方巾与白布", [
        "从喜洲镇往西北去，苍山脚下就是周城村。2025 年 11 月，新华社记者胡超在村里的璞真染坊拍下了一面挂满方巾的墙。",
        "一块浅蓝色的方巾上立着一只公鸡。往斜上方看，还有一条盘起的蛇。方巾的底色有深有浅，勾出鸡冠和蛇身的线条却都是白的。",
        "墙下坐着段银妹和段利兰，两人正低头扎花。她们手里的布还是白的。针线沿着花样一针针穿过白布，线一收紧，平展的布就拢成了一个个小疙瘩。"
      ]],
      ["染蓝了，再拆花", [
        "胡超这组照片的第 5 张里，段袁把缝扎好的布放进染缸。摊开的布面很容易吃进染液，线扎得紧的地方，染液就很难渗进去。线结旁边的褶缝还能透进一些染液，白花边上便晕出了一圈浅蓝。",
        "漂洗过后，还得拆花。在另一张照片里，段银妹和段利兰面前堆着一条条蜷曲的蓝布。缝进去的线一拆，紧紧攒在一起的布才舒展开来。花朵的白，就是布原来的颜色。",
        "染液也会留在手上。和丈夫一起开这家染坊的段银开告诉《中国旅游报》记者曹燕，她手上有许多茧，还有裂口。两手往染缸里一浸，染料就顺着裂口渗了进去。"
      ]]
    ],
    sources: [columnSources.zhouWorkshop, columnSources.zhouStitches, columnSources.zhouHands, columnSources.zhouFoothills],
    related: ["nixi-black-pottery"]
  }, {
    id: "baizha-monkeys",
    title: "白扎盐场和猴子的传说",
    summary: "青海囊谦的白扎盐场，当地人叫它「白扎擦卡」，意思是「猴子的盐场」。村里相传，先人是跟着猴子找到盐的。",
    place: "baizha-village",
    entry: ["baizha-village","baizha-salt","bamai"],
    sections: [
      ["盐畦里的颜色", [
        "顺着白扎盐场的木栈道往前看，右边是一排排浅池子，弧形的池沿泛着白。这些用来晒盐的池子，叫作盐畦。",
        "从空中看，白扎村的公路旁还有一片方方正正的盐畦，和一个个紧挨着的圆池连成一片。",
        "2024 年 6 月 26 日，《青海日报》记者余晖沿着小路往坡上走。有的盐畦还空着，露出棕红色的泥。有的刚注进卤水，在阳光下闪闪发亮。还有的已经晒干，雪白的盐粒连成了片。",
        "只看卤水的颜色，很难猜到能晒出什么颜色的盐。第二年，中国西藏网的记者拍下了盐工江羊巴桑做白盐的情景。他面前的卤水是深红褐色的，刚制出来的盐却是雪白的。"
      ]],
      ["传说中的盐泉和红土", [
        "说起猴子怎么帮人找到盐，余晖记下了一种讲法。猴子常聚在一处喝泉水。人也去尝，才知道水是咸的。青海新闻网记者孔令磊听到的传说里，猴子们凑在一块儿，却是在舔红土。",
        "盐工从盐泉里抽取卤水。红土也有用处。白扎村的布扎西说，早年囊谦人用红黏土垫在盐畦底下。晒盐时，黏土混进盐粒里，盐就带上了一点红。",
        "从白扎村往西南去，巴麦村坐落在白扎林场里。2024 年 8 月 3 日下午，《青海日报》记者跟着巴麦村的久安走在林场的山路上。几十只藏猕猴从树林里跑了出来，三五成群，在草地上晒太阳。"
      ]]
    ],
    fieldReferences: {
      1: ["baizha-village","place"]
    },
    sources: [columnSources.baizhaLens, columnSources.baizhaFields, columnSources.baizhaHands, columnSources.baizhaSalt, columnSources.baizhaForest, columnSources.baizhaMacaques],
    related: ["salt-and-caravan-valleys"]
  }, {
    id: "jikayi-stones",
    title: "基卡依村的古碉和石匠",
    summary: "丹巴的石匠砌墙，大小不一的石头也能垒得严丝合缝。到了基卡依村，走进古碉，顺着独木梯往上爬，石墙就在手边。",
    place: "jikayi",
    entry: ["jikayi","zhonglu"],
    sections: [
      ["一根木头做的梯子", [
        "2026 年 12 月 9 日，浙江游客李宥来到基卡依村，走进了这座古碉。碉里很窄，主人拥初先给他示范怎样爬独木梯。",
        "四川在线记者张立峰拍下了拥初爬梯子的情景。只见她一手扣住斜靠在墙边的一根粗木头。顺着她的手往下看，木头上隔一段就凿去一块，留出一小截平面，刚好能落脚。",
        "轮到李宥爬了。他后来告诉记者，上了独木梯才知道碉楼有多高。再看手边的墙，石头一块紧挨着一块，几乎找不出空隙。"
      ]],
      ["石墙上的错缝", [
        "站到门外看，门框两旁，扁平的大石头之间还夹着小石片。挑一条竖缝往上看，没多远，就碰到一块横在缝上的石头。上下两层石头的接缝就这样错开了。",
        "丹巴的石匠砌墙，先得选石头，把凸起的地方劈掉，磨平。石块之间的空隙，用黏土填实。到了两面墙相接的转角，还要嵌进一块厚重的石头加固，叫作「过江石」。",
        "基卡依村的石匠其米巴丹从十九岁起就补碉楼、建碉房。他用的铁锤，一头圆，另一头扁，收成楔形。他还有一对撮泥板，可以用木板做，也可以用牛扇骨做。",
        "村里改建民居，也请其米巴丹去看新墙。就在李宥来访前近两个月，《四川日报》记者见到他蹲在一堵新砌的石墙前。年轻工匠在一旁看着。他提起铁锤，轻轻一敲，石墙发出一声闷响。"
      ]]
    ],
    sources: [columnSources.jikayiVisit, columnSources.jikayiTools, columnSources.jikayiCorner, columnSources.jikayiMason, columnSources.jikayiHammer],
    related: ["shaxi-paving","tongle-roofs"]
  }, {
    id: "heqing-silver",
    title: "鹤庆银匠的錾刀",
    summary: "在鹤庆新华村，银匠李耀华左手里的那把錾（zàn）刀，是他自己做的。他的錾刀有的能顺着花样拐弯，有的刀头就像一片鱼鳞。",
    place: "heqing-xinhua",
    entry: ["heqing-xinhua"],
    sections: [
      ["手镯上的祥云", [
        "新华村的银器铺里，常能听到小锤叮叮地响。《人民日报》记者叶传增见过李耀华刻手镯。他左手握刀，右手拿锤。锤子一下下敲在錾刀上，刀尖沿着银面一点点挪，一朵祥云渐渐显了出来。",
        "李耀华手头的錾刀，最多时有一百多把。2024 年，云报的记者到工坊采访时，他常用的只有四五把。"
      ]],
      ["两厘米长的金鱼", [
        "在上海学做首饰时，李耀华得把花纹刻得很细。拿他举的例子来说，手镯上的一条金鱼，鱼身只有两厘米长，鳞片却要一片片看得清。",
        "刻这样的花纹，他有两把常用的錾刀，直径都不超过 5 毫米。一把叫斜剖錾，能走直线，也能走曲线。另一把叫龙鳞錾，刀头做成鳞片的形状，可以刻龙鳞，也可以刻鱼鳞。"
      ]],
      ["银壶上的牡丹", [
        "李耀华拿出一把银壶给记者看。壶身上鼓起一朵牡丹，花瓣有高有低，中间的花蕊是用黄金做的。",
        "这朵牡丹用的是「镶錾」的手艺。先在壶身上开槽，把金属嵌进去，再用錾刀一道道刻出起伏的花瓣。"
      ]]
    ],
    sources: [columnSources.heqingChisels, columnSources.heqingPeony],
    related: ["nixi-black-pottery"]
  }, {
    id: "tongle-roofs",
    title: "同乐老寨的木楞房",
    summary: "同乐老寨的木屋顶上压着石头。秋收时，有些人家虽已搬进新房，收下来的玉米还要一袋袋背回老屋。",
    place: "tongle",
    entry: ["tongle"],
    sections: [
      ["用木板当瓦", [
        "从澜沧江东岸往山沟里走，德钦县叶枝镇的同乐老寨就坐落在一面朝南的山坡上。木楞房挨得紧紧的，陡峭的石阶巷从中间穿过。",
        "肖勤在《人民日报》上记下了巷子里的高低变化。刚才还在一间木楞房的火塘边看老人编麦秆，走了十几级台阶，眼前已是黑黝黝的木片屋顶。",
        "这里的老屋用木板当瓦。村民顺着屋顶的斜面铺好木板，拿木藤或竹条拴住，再压上石块，免得大风把木板掀走。",
        "再看墙角。筑墙的圆木横着垒起来，一层叠一层。每根圆木的两端都开了槽，和另一面墙伸过来的圆木紧紧地扣在一起。"
      ]],
      ["玉米棒进屋，玉米秆留在寨外", [
        "2024 年秋收时，《浙江日报》记者陈黎明等人在同乐看到，村民从山坡上背回一袋袋玉米棒，送进木楞房。有些人家已经搬进新房，空下来的老屋就成了临时粮仓。",
        "玉米秆和麦秆另有去处。为了防火，村里把粮草架挪到寨外的路边，将秸秆分散存放。",
        "村民汉英一家也搬进了新房。记者见到她时，她正在自家的老木楞房里炒猪肉，准备招待来帮忙收玉米的乡亲。"
      ]]
    ],
    sources: [columnSources.tongleSlope, columnSources.tongleSteps, columnSources.tongleHarvest],
    related: ["jikayi-stones"],
    fieldPhotos: {
      1: {key:"tongle", caption:"隔沟望向同乐老寨，前排木楞房的屋脊看上去几乎和后排的墙脚齐平"}
    }
  }, {
    id: "engansiluo-baseballs",
    title: "跟着妻子学缝棒球",
    summary: "南花妞刚到怒江边的车间学缝棒球时，丈夫褚四华还嫌她瞎折腾。后来，褚四华每天提早一个钟头到车间，练习妻子教给他的针法。",
    place: "engansiluo",
    entry: ["engansiluo"],
    image: "engansiluo",
    sections: [
      ["怒江边的车间", [
        "路口的芭蕉树上挂着一大串青果。顺着弯道望去，浅黄色的楼房一栋挨着一栋，阳台都朝着街。",
        "这里是云南泸水市称杆乡的恩感思落社区。人们从山沟里搬到怒江西岸，敬老院和幼儿园成了邻居。2020 年，社区办起了缝棒球的车间。那些要照顾家人、不方便出远门的人，在家门口也能找到活儿干了。"
      ]],
      ["「南师傅」的徒弟", [
        "南花妞是头一批学员。她记得，刚学缝球，手上拿不准该使多大劲，手指很容易划伤。一天下来，缝出的球也没几个合格。练了几个月，工友们开始叫她「南师傅」了。",
        "褚四华原先在外地干建筑。后来做了手术，干不了工地上的重活，便跟着妻子学缝球。",
        "南花妞手把手地教，褚四华起初缝出来的线还是歪歪扭扭的。下了班，他还要拿个样品来，照着上面的针脚细细琢磨。",
        "怒江大峡谷网 2025 年 11 月的一篇报道，记下了车间里的情景。六十多平方米的屋子里，夫妻俩并肩坐在操作台前，各缝各的球。"
      ]]
    ],
    sources: [columnSources.engansiluoWorkshop, columnSources.engansiluoHomes],
    related: ["zhoucheng-knots"]
  }, {
    id: "xiaojin-stitches",
    title: "小金绣娘李琼坪",
    summary: "李琼坪一家做衣裳的手艺传了四代，从前只教自家人。后来，她到马尔康的一所学校教人做别斯满服饰，来学的是一群陪孩子念书的母亲。",
    place: "xiaojin",
    entry: ["xiaojin"],
    sections: [
      ["向花村的别斯满服饰", [
        "从大二普沿理小路下山，进了结斯沟，就会经过向花村。2024 年 10 月，川观新闻记者来到这里时，街道改造快完工了。街边一排藏房上，除了祥云，还装饰着别斯满服饰的图案。",
        "别斯满是小金县结斯乡一带的嘉绒藏族服饰。上衣的领口、袖口和下摆，都可以绣上彩边。小金的绣样里有云纹和羊角花，也有雪山和牦牛。",
        "有一种绣法叫挑花。绣娘心里记着花样，不用在布上画底稿。下一针往哪里落，要数一数布上横竖交织的经线和纬线。一朵花绣好了，翻过布来，背面也有花，连线头都看不见。"
      ]],
      ["县城里的师徒", [
        "出了结斯沟，在陈麻子桥附近转向西，顺沃日河下行，就到了小金县城。结斯乡王家寨村的绣娘李琼坪和小金县妇联，在这里合办了一间工作室。",
        "李琼坪的曾祖母、祖母和母亲都会绣。一家人靠这门手艺吃饭。2014 年前后，李琼坪去马尔康的特殊教育学校教人做衣裳。学生的母亲守在学校附近照顾孩子，几乎没有收入。李琼坪说，从那时候起，她就想把手艺教给更多的人。",
        "2025 年 8 月 26 日下午，乐山师范学院的学生来拜访李琼坪，跟她学了另一种针法，叫插针绣。",
        "据川观新闻 2026 年 1 月的报道，县城的工作室里有六名学徒。日尔乡来的周开梅一边学，一边带着还没上学的小儿子。靠墙的展柜里摆满了绣样。下楼就是工坊，几十个人正照着样品做活。",
        "李琼坪教过的绣娘，还把花绣到了酒店的枕头和拖鞋上。四姑娘山景区附近的小摊上，也有她们做的香包和腰带。"
      ]]
    ],
    sources: [columnSources.xianghuaStreet, columnSources.jiesiDress, columnSources.xiaojinStitches, columnSources.roadValleys, columnSources.woriValleys, columnSources.xiaojinSchool, columnSources.xiaojinApprentices],
    related: ["zhoucheng-knots"]
  }]}
};
