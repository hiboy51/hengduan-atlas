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
    title: "理小路两头的水，到乐山才会合",
    summary: "从理县去小金，进隧道前一路迎着溪水上山。出了隧道，车和水却朝着同一个方向走。",
    place: "erdaoqiao",
    entry: ["erdaoqiao","sinanda","bipeng-gate","zhuangfang","liangtaigou","leishenwang","lixiao-east","lixiao-west","daerpu","xianghua","jiesi","daba","chenmazi"],
    sections: [
      ["认准毕棚沟口", [
        "在二道桥离开杂谷脑河，沿支谷往山里走。到了毕棚沟口，眼前向南敞开一条大沟，去龙王海的路就在这里分出去。理小路继续向西，过庄房村，到凉台沟口才折向南。",
        "把车走的方向倒过来，顺着两条路旁的溪流往下游看。对上山的人来说是岔路口，对下山的水来说，正是汇合的地方。"
      ]],
      ["分水岭从头顶掠过", [
        "过了雷神王瀑布，车就要钻进长 7.03 公里的理小隧道。走垭口翻山，一到岭上，山那边的景色忽然铺开。走理小路，越过邛崃山分水岭的那一刻，窗外只有隧道壁。",
        "小金一侧的大二普沟里，溪流在石滩上分成几股，又绕过草地汇在一起。顺着谷底往西南看，公路也朝那边下山。"
      ]],
      ["溪流各走了一条长路", [
        "出洞这边，经过向花村和结斯乡的水在陈麻子桥一带入沃日河，经小金川到丹巴，与大金川相会，成了大渡河。进洞那边，水循原路回到二道桥附近，入杂谷脑河，再入岷江。",
        "隧道把两条谷地接在了一起。要等这两边的水也碰面，得把地图一直往东南翻到乐山。"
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
    title: "虎跳峡，树上的手机与墙上的明信片",
    summary: "1988 年，两位迷路的徒步客在本地湾借宿。回国后，他们给主人寄来一张合影。三十多年后，江边开了一家咖啡店，客人写的明信片多到一面墙都贴不下。",
    place: "tiger",
    entry: ["tiger","bendiwan","hetaoyuan"],
    image: "tiger",
    sections: [
      ["住在半山腰的人", [
        "金沙江从哈巴雪山和玉龙雪山之间挤过去。走虎跳峡高路，到了本地湾，脚下是江，面前是对岸的山壁，同一面坡上却铺开了屋顶、岔路和一小片一小片的田。",
        "中途客栈的冯德芳向云南网记者讲起自己接待的第一批客人。1988 年，他出门买建房的材料，路上碰到两个迷路的美国人。三人比划着弄清了来意。他把人领回家，翻出退伍时带回的军被给他们盖。冯德芳一直留着后来寄回来的合影。"
      ]],
      ["一部得挂在树上的手机", [
        "后来，想在这片山坡上接个电话，也得找对地方。按冯德芳的回忆，2006 年他买了第一部手机。试到阳台的一个角落，电话终于通了。手挪开二三十厘米，信号又断了。",
        "他找了个大塑料瓶，挂在那儿的树枝上，把手机放进瓶里。乡亲们给这个装置取了个名字，叫「手机蝈蝈笼」。"
      ]],
      ["虎跳石旁的一面墙", [
        "2024 年 10 月，新华社记者在虎跳石旁的一家咖啡店里见到另一种留信法。店长王晖给客人备了空白明信片。开张还不到三个月，图画和留言就贴满了墙，店里只好收起一部分，换上新写的。",
        "那面墙背后就是虎跳石。窗外，金沙江在最窄的地方撞上巨石，分作两股。在记者笔下，江上的水雾落到人脸上，游客的惊叹被浪声盖了过去。"
      ]]
    ],
    fieldReferences: {
      1: ["bendiwan","place"]
    },
    sources: [columnSources.tigerVillage, columnSources.tigerInn, columnSources.tigerInk],
    related: ["river-capture-evidence","nujiang-villages"]
  }, {
    id: "nujiang-villages",
    title: "隔江看得见雾里村，进村的路藏在崖壁里",
    summary: "从丙中洛往北，隔着怒江，雾里的田块和屋顶一眼就能看见。顺着江岸找一条能通进村的路，目光却被一堵岩壁挡住了。",
    place: "nu-shimen",
    entry: ["bing-town","nu-shimen","wuli","qiunatong"],
    image: "nu-shimen",
    sections: [
      ["公路拐过石门关", [
        "在丙中洛坝，田地从街边一路铺到江湾，江水绕着伸进谷底的山脚转了个大弯。出了坝子，石门关两侧的岩壁逼近水面，田地突然没了。",
        "看石门关的照片，远处公路消失的地方，恰是右边的山脚向江心突出的一段。沿着公路看，能看见的最后一截，离水已经很近了。"
      ]],
      ["先听到水声，再看见人家", [
        "怒江州融媒体中心的记者从雾里对岸过桥，走上峭壁凿出的茶马古道。报道里记下两个尺寸，走的这段路宽不足一米，头顶到路面约两米。远处看，整条路细得像岩壁上的一道缝。",
        "记者记得，那一段目光几乎没离开过脚下，耳边全是崖下的水声。到了古道尽头，抬头才又看见村屋和炊烟。"
      ]],
      ["秋那桶藏在另一道弯后", [
        "再往北，贴着怒江找，就容易错过秋那桶。这里有条小溪从北边流出来。逆着溪水把视线转进支谷，坡脚往两边退，让出安放房屋和田地的地方。",
        "隔江看雾里，能看见村子，难找进村的路。到了秋那桶，循着溪口望进去，才知道山脚背后还有一片田。"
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
    title: "怒江七十二拐，修直路的人先修了弯路",
    summary: "怒江七十二拐附近，施工图上有一条蓝线，一条红线。蓝线贴着山坡反复折回，红线短得多。开工时，工程师先得想个办法，把重型机械运到悬崖上的隧道口。",
    place: "banda-town",
    entry: ["banda-town","yela-pass","nujiang-bends","tiantuo","jianziwan-pass","jianziwan-bends-view","yajiang"],
    sections: [
      ["旧路往山脊的低处走", [
        "从邦达镇往南，路旁的草地慢慢收窄。国道 318 旧线离开谷底，爬向业拉山口。沿山脊看过去，公路翻越的地方正好凹下去一截。两峰之间的这处低地叫鞍部。",
        "山口已经挑了低处，另一边到怒江却还有好长一段陡坡。从高处看，路横着铺了好几层。"
      ]],
      ["跟着一个弯头走", [
        "挑一段浅色的直路，顺着它找到尽头。一个发夹弯把车头调了个方向，路又伸向来处，已到了下一层。相同的落差，分摊在更长的路上，坡度就小了。",
        "这条路叫七十二拐。真想数一数，得先和同伴约好从哪里开始，哪些小弯也算。只凭观景台上看见的几层，没法数清绕到山背后的弯。"
      ]],
      ["隧道口还缺一条便道", [
        "2026 年 12 月，《河南日报》记者在项目部见到那张施工图。红线是田妥村至根要村在建的新路。列希隧道出口到冷龙一号隧道进口之间，桥址排在陡壁上，重型机械却没路可走。施工人员只得先在崖壁上修出一条盘曲的便道。",
        "往东回到川西雅江，剪子弯山的隧道早在 2014 年就已通车。俯看旧垭口，弯道还留在坡上。以后走穿山的直路，也不妨在洞口两侧找一找，最先上山的路从哪里来。"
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
    title: "沙溪，哪条石板路比水泥路还新？",
    summary: "沙溪寺登村的古戏台前，有一片铺了石板的空地。修这座老集市时，建筑师黄印武为脚下这些石板争了半年。",
    place: "sideng-square",
    entry: ["sideng-square","yujin-bridge","beilong"],
    image: "yujin-bridge",
    sections: [
      ["先把路面揭起来", [
        "在沙溪，从玉津桥西头往北走，穿过东寨门。巷子尽头忽然宽敞起来，到了四方街。广场东边是古戏台，西边是兴教寺。站在大树下朝戏台看，脚边一块挨着一块的石板，一直铺到台前。",
        "当年要把管线埋进地下，得先把石板揭起来。石头风化得厉害，有的碎了。有人提议，管线埋好以后干脆换批新石板，省工夫，看着也齐整。",
        "黄印武向《农民日报》记者陈艺娇讲起这场争论。照原来的样子铺一条石板路，工匠做得到。他舍不得的是石头上的印记。一块石板上的印子，也可能和村里某个人的经历有关。最后，旧石板留住了。"
      ]],
      ["北龙村换了路面", [
        "从四方街往东北看，隔着黑潓江，田间还有一片屋顶。那里是北龙村。村里原来存粮食的仓房，后来开了书店。进门朝里望，尽头那面书架一直垒到屋梁底下。",
        "出了书店再看村里的路。陈艺娇在报道中写道，北龙村把水泥路改成了石板路。改铺的理由里有一条，游客更喜欢。",
        "两处都铺着石板。四方街的石板比地下的管线老。到了北龙村，先有了水泥路，才有脚下的石板路。"
      ]]
    ],
    fieldReferences: {
      1: ["sideng-square","place"]
    },
    sources: [columnSources.shaxiPaving, columnSources.shaxiMarket, columnSources.shaxiGate, columnSources.shaxiAlbum],
    related: ["jikayi-stones","dege-printing-blocks"]
  }, {
    id: "dulong-portrait",
    title: "在独龙江，证件照拍完，老伴想合个影",
    summary: "以前，独龙江的村民拍张证件照，得翻过高黎贡山去怒江边的贡山县城，来回要一整天。后来，照相的人把设备带进了村。",
    place: "dugong",
    entry: ["ugong","dugong","bapo","dizhengdang"],
    sections: [
      ["从一条江到另一条江", [
        "从贡山县城出发，沿怒江往北，去的是丙中洛。到独龙江要往西。两条江各走各的山谷，中间隔着高黎贡山。",
        "早年从贡山县城走到独龙江畔的巴坡，通常要走三天。1999 年，简易公路通了，冬春遇上大雪，路还是会断。2014 年，独龙江公路隧道贯通。",
        "《人民日报》记者杨文明十年里五次进独龙江。他记得，隧道打通后，山路上两辆车迎面碰到，还得找留出来的空地错车。等到公路拓宽，有些拐得最急的弯也裁直了。"
      ]],
      ["孔当集市的两辆车", [
        "翻过高黎贡山，到了独龙江边，乡政府就在孔当。巴坡村人子光荣把快递店开在了孔当集市。天刚亮，他就把头一天运进山的包裹分好，往江两岸送。",
        "子光荣有一辆皮卡、一辆摩托车。往村里送的东西，小到牙刷，大到冰箱。反过来，山里的蜂蜜也能装进包裹寄出去。",
        "云报全媒体记者李寿华在 2026 年 11 月记下了两家分店的位置。以孔当为起点，往南是子光荣的家乡巴坡，往北是独龙江乡最北边的村子迪政当。"
      ]],
      ["两把椅子并排放", [
        "去迪政当村的那天，民警余润强包里带着糖。每回进村碰见孩子，他都会分几颗。这一趟，他还带上了拍证件照的设备。同行的新华社记者陶冶跟着他到了李文仕老人家。",
        "余润强布好景，帮老人调好坐姿，请她把头稍稍往左偏。证件照拍完，老伴问，能不能给他俩也拍一张？",
        "陶冶拍下的合影里，两位老人并排坐着，老伴的双手拢在膝头。报道里还有一个照片上看不见的动作。两人刚坐定，老伴忽然握住了李文仕的手。结婚几十年，这是他们的第一张正式合影。"
      ]]
    ],
    fieldReferences: {
      2: ["dugong","place"]
    },
    sources: [columnSources.duTrail, columnSources.duRoad, columnSources.duValley, columnSources.duPost, columnSources.duPackages, columnSources.duPortrait],
    related: ["laomudeng-names"]
  }, {
    id: "gangtuo-bags",
    title: "岗托村，两座桥和摩托车上的黄袋子",
    summary: "从德格一侧看金沙江，对岸是沿着河弯排开的红屋顶。以前，船夫用牛皮筏把货送过江。现在，岗托村外有两座公路桥。到了村里，超市老板还得替骑摩托车的顾客想想，怎么把一车东西运回家。",
    place: "gangtuo-village",
    entry: ["gangtuo-village","gangtuo-old-bridge","gangtuo-bridge"],
    sections: [
      ["两座桥，三次架桥", [
        "金沙江绕过岗托村，拐向东南。顺着村边的红屋顶往下游看，两座桥一前一后跨过江面。打开两座桥同框的航拍照。上游那座有两道桥拱，下游那座，江心的桥墩托着平直的桥面。",
        "靠村子近的老桥建成于 1974 年，下游的新桥在 2008 年通车。再往前数，1956 年，岗托的江面上还架过一座吊桥。",
        "架桥以前，货物怎么过江？村里的十八军渡江战役纪念馆留着一副牛皮筏的木架。当地船夫曾经用这样的筏子帮十八军把物资运过金沙江。"
      ]],
      ["村里超市常备的袋子", [
        "把目光转到村里一家超市门口。2026 年 2 月 8 日，新华社记者党黎拍下一辆装货的摩托车。尾灯两旁各挂着一个黄袋子，上面还横着一大包。车子左右各站了一个人，正俯身帮着把货捆牢。",
        "左边是店主魏泽潘。他从河南来，记者采访时，已经在岗托村住了七年。店里有草莓、蛋糕、面包。看他往编织袋里装东西，记者问，怎么不用塑料袋？",
        "魏泽潘说，村里人常骑摩托车来买东西。塑料袋不好拿，路上又容易破。他索性备下编织袋，免费给顾客用。"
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
    title: "雀儿山通了隧道，山上的道班去哪儿了？",
    summary: "罗启勇在雀儿山上养了 24 年公路。盼了那么久，隧道终于通车了，他又有点舍不得。山上那段路，以后用不着他去修了。",
    place: "chola-east",
    entry: ["chola-east","chola-old-pass","chola-west","zheduotang","zheduo-pass"],
    sections: [
      ["一座山脚，两条路", [
        "从马尼干戈往德格走，过了新路海，就到了雀儿山东边。打开沈伯韩的航拍照，从画面下沿往上看。左边的路过了桥，在山脚消失。右边那条浅色的路还露在外面，沿着坡往上爬。",
        "两条路都曾是国道 317。如今车从左边进山。要在地图上找到过去的垭口，得跟着右边那条路，一直看到两座山肩之间的缺口。"
      ]],
      ["司机下山时捎的空水桶", [
        "过去翻雀儿山，四十公里土路分给四个道班。罗启勇所在的六道班，管其中约十公里。山上掉下大石头，得敲碎了再搬走。路面轧出坑，得填平。车在半道抛了锚，他们也去帮忙。",
        "山上缺水。司机下山，有时就把道班的空桶捎下去打水。养路工下山买菜，有时也搭他们的车。",
        "2017 年隧道通车，罗启勇调到二十多公里外的马尼干戈养护站。2024 年，他陪记者回到老路上。车开了几百米，前面横着几块大石头。他们下车，往山上走。"
      ]],
      ["山脚的民宿，还会有人停吗？", [
        "换到国道 318。康定城外，折多塘村的民宿开在翻折多山的路边。村党支部书记泽汪拉姆想知道，以后车能直接穿山过去，还会有多少人在村里歇脚？",
        "2026 年 10 月，四川在线记者探访时，折多山隧道还在掘进。设计团队说，盘山公路会保留。至于哪家门前还会停下过路车，得等到通车以后，回村里看。"
      ]]
    ],
    fieldPhotos: {
      3: {satellite:"zheduo-pass"}
    },
    sources: [columnSources.cholaComparison, columnSources.cholaKeeper, columnSources.zheduotangStop],
    related: ["banda-road"]
  }, {
    id: "zhubalong-banks",
    title: "竹巴龙和朱巴龙，隔着金沙江差一个字",
    summary: "普布和拉姆的老家各在金沙江一边。两人认识的地方，却远在拉萨。",
    place: "zhubalong-east",
    entry: ["zhubalong-east","zhubalong-west","zhubalong-bridge","zhubalong-south"],
    sections: [
      ["从桥往北看", [
        "从巴塘县城沿国道 318 往芒康走，到了川藏交界，能看见两座桥跨过金沙江。往北看，江两边各有一片房子。",
        "东岸是四川巴塘县竹巴龙乡，西岸是西藏芒康县朱巴龙乡。2024 年 8 月，竹巴龙乡乡长土登曲批告诉四川在线记者，两边的乡政府隔着江就能互相看见。",
        "桥边还留着旧桥的一截桥面。从江岸望过去，桥面在水上戛然而止，背后两座桥却能从一岸连到另一岸。"
      ]],
      ["拉姆回娘家，过了桥还得上山", [
        "在四川一侧，离桥不远的「兄弟情小商店」里，记者王眉灵等人见到了普布和拉姆。两口子正忙着理货、卖货。普布是竹巴龙人，拉姆是朱巴龙人。",
        "两人结婚后，回到江边开店。拉姆还开了家小餐馆，普布开小货车帮人拉货。",
        "拉姆的娘家在对岸山上。按记者当时记下的时间，从店里过桥回去，要一个多小时。",
        "那时，他们的女儿在西藏上学。周末，她从西岸过江回四川，还帮父母看店。"
      ]]
    ],
    sources: [columnSources.zhubalongShop, columnSources.zhubalongEast, columnSources.zhubalongWest],
    related: ["gangtuo-bags"],
    fieldPhotos: {
      1: {satellite:"zhubalong-east"}
    }
  }, {
    id: "mieluo-caoguo",
    title: "米俄洛村，一袋草果怎么下山？",
    summary: "在村里的采摘比赛上，十月普十分钟摘了 21 公斤草果。早些年，光是走上山去采果，就得花两三个小时。",
    place: "mieluo",
    entry: ["mieluo"],
    sections: [
      ["草果王比的是一串有多重", [
        "从石月亮乡驻地沿怒江往南走，到了米俄洛村，抬头看西岸的坡。村里最大的草果种植区在益马底河一带。河两侧的阴坡上，红色的草果藏在一丛丛绿叶底下。",
        "2024 年 10 月，米俄洛村办丰收节。余四林拿来的一串草果，净重 1.2 公斤，夺了「草果王」。另一场比赛比的是手快，十月普摘得最多。"
      ]],
      ["桥面还不到一米宽", [
        "十月普说，过去靠两条腿上山，下山时果子多到背不动，还得花钱雇马帮。益马底河边有一段木桥，紧贴山壁，桥面还不到一米宽。",
        "怎么把一袋袋草果运出来？村里人商量过铺管道、架滑索，甚至想到了小火车。最后选定沿河修路。丰收节那年，路通了。十月普指着路上驶过的摩托车告诉记者，骑车二三十分钟就能到地头。",
        "村民余占忠以前背着草果下山，在泥路上摔过一跤。他告诉《新华每日电讯》的记者，路通了以后，收果时开着小车，一天能跑四五个来回。"
      ]],
      ["从过江的溜索想到运果", [
        "怒江上早就有人靠一根溜索过江。农艺师杨毅从中想出了运草果的办法。把索的一头架在山林里，另一头牵到谷底，就能把果子往下送。",
        "早在 2022 年，《农民日报》记者就在米俄洛村看见了运草果的钢索。十月普说，谁家要用都能用。一袋 100 公斤，最多五分钟就到了公路边。",
        "2025 年收果时，同村的迪四友和合作社的乡亲们用上了无人机。迪四友跟运输公司算过另一笔账。一百多斤一袋，人背着下山要走两三个小时，吊在无人机底下飞，只用几分钟。"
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
    title: "认出幺妹峰，再比比二峰和三峰",
    summary: "在猫鼻梁拍下四姑娘山，把照片端平。左边的幺妹峰好认。往右数，紧挨着的两座山里，海拔高的那座，峰尖在照片上反倒可能低一点。",
    place: "siguniang",
    entry: ["siguniang","siguniang-da","siguniang-er","siguniang-san","maobiliang","siguniang-changping"],
    sections: [
      ["从左往右数四座峰", [
        "猫鼻梁在四姑娘山镇南侧。朝东北望，先找那座尖得像削过的幺妹峰，海拔 6247.8 米。从它往右，依次是三峰、二峰和大峰。",
        "三峰海拔 5355 米，二峰 5276 米，相差 79 米。可这两座山也有个远近。从观景台到二峰，水平距离约 10.9 公里。三峰还要再退后约 1 公里。"
      ]],
      ["把镜头抬高多少", [
        "把相机放平，然后慢慢抬起镜头，直到峰尖落在画面正中央。抬起来的这个角度，就是仰角。",
        "按地图图钉估算，猫鼻梁到二峰峰顶的仰角约 9.4°，到三峰约 9.0°。远出来的一公里，抵过了多出来的 79 米。计算用的是观景台图钉处的地形网格高程，约 3470 米。换个站位，两个角度也会变。"
      ]],
      ["走到山脚，四座峰散开了", [
        "再去长坪沟的木骡子草甸。幺妹峰已经转到东偏南，峰顶和草甸的水平距离只剩约 3.5 公里。仰头看西壁，眼前一面山就能占去好大一片天空。",
        "在地图上顺着山脊往南找三峰。它和幺妹峰在猫鼻梁的照片里紧挨着，两个峰顶间的水平距离却还有近 3 公里。"
      ]]
    ],
    fieldReferences: {
      1: ["maobiliang","observation"],
      3: ["siguniang-changping","place"]
    },
    sources: [columnSources.maobiliang, columnSources.sg526_2, columnSources.yaomeiHeight, columnSources.woriValleys, columnSources.sg533_1],
    related: ["feilai-morning","lixiao-road"]
  }, {
    id: "feilai-morning",
    title: "飞来寺，雪峰亮了，白塔还在阴影里",
    summary: "2025 年 5 月 10 日清晨，摄影者「瑞丽江的河水」在飞来寺拍下了眼前的白塔和澜沧江对岸的雪峰。头两张相隔 18 分 29 秒。对着白塔的塔尖，认一认雪脊上亮起来的那几座山峰。",
    place: "feilai",
    entry: ["feilai","wunongding","kawagebo","mingyong"],
    image: "feilai-morning-cover",
    sections: [
      ["塔尖上方是哪座雪峰？", [
        "找到右数第二座白塔。沿塔尖往上看，稍稍偏右，最高的尖顶就是卡瓦格博。到 6 时 51 分，峰顶的雪已经透出淡金色。循着原路看回塔尖，塔身还泛着青。",
        "在飞来寺，人朝西看山，太阳从背后升起。阳光越过东边的山岭，先照到江对面高高伸出的峰顶。再看 7 时的全景，雪坡上有一道斜斜的暗边，下面的山脊仍连成黑色的一片。"
      ]],
      ["7 时 47 分，雪面已经发白", [
        "日出时，阳光要斜穿很长一段大气。蓝光容易沿途散向四面八方，直射到雪面上的光里，黄光、红光就显得多了。等太阳升高，阳光在大气中走的路短了，雪也渐渐显出白色。",
        "镜头拉近，顺着卡瓦格博的右坡往下看。两道黑色岩壁间，一股冰沿着山谷拐了弯。换到地图上，还能沿着明永冰川往下找，直到冰舌伸进林带。"
      ]],
      ["8 时 13 分，影子落到脚边", [
        "把目光从雪山收回到观景台。银色圆顶上有一块耀眼的亮斑，木地板也晒到了太阳。画面右下角，几道细长的影子斜着伸了进来。",
        "再翻回头两张。第二张的雪峰亮了，白塔反倒显得更暗。两张都用 29 毫米焦距、f/4 光圈和 1/60 秒快门，感光度却从 ISO 1600 降到了 ISO 100。想分辨阳光照到了哪里，最好在同一张照片里对照塔身和雪坡。"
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
    title: "稻城海子山，宇宙线观测站里有条船",
    summary: "海子山上到处是湖。工程师李凯检修仪器时得划船，去的却是三座白屋顶下面的水池。船上还得带手电，哪怕外面正是大白天。",
    place: "xingyicuo",
    entry: ["xingyicuo","daocheng"],
    sections: [
      ["乱石地里找一组直角", [
        "从理塘往稻城走，翻上海子山，山顶铺开好大一片乱石地。兴伊措的湖岸曲曲折折，岸外还有好些小湖。崔海涛等人把稻城古冰帽覆盖过的约 3600 平方公里画成地貌图，初步数出了约 1096 个冰川湖。",
        "放大这幅卫星图，从兴伊措往东南看，越过一道公路。乱石地上忽然出现了一小片白色屋顶，边缘笔直。这里是海拔 4410 米的高海拔宇宙线观测站，人们管它叫「拉索」。"
      ]],
      ["屋顶下面，水深 4.5 米", [
        "《人民日报》记者随李凯划船进去，四下漆黑，只有手电筒照亮了眼前一小片地方。三座水池都罩在金属屋顶下，池里还用隔光帘分出一格格边长 5 米的小水域。李凯说，设备装好以后，他每年上山检修两次。",
        "费力把白天挡在外面，是为了等水里一闪。宇宙线闯进大气，碰撞产生许多次级粒子。其中一些带电粒子高速穿进水池，发出微弱的切伦科夫光。池底的光电倍增管把光变成电信号。合起各格的记录，便能倒推粒子从天空哪个方向来。"
      ]],
      ["再找一个画得很圆的圈", [
        "到了稻城县城，沿傍河往西南找，草地上又出现了一道规整的边。一台台白色碟形天线，排成了一个直径 1 公里的圆。这是用来观测太阳活动的圆环阵太阳射电成像望远镜。",
        "为什么排成圆形？圆心有座 100 米高的塔，给 313 台天线发送同一个信号。每台天线离塔差不多远，望向塔时彼此又不挡路，正好用来校准。站到草地上，一面面白色大碟远高过人头。换到卫星图上，三百多台天线只剩一道细圈。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"xingyicuo"},
      3: {satellite:"daocheng"}
    },
    sources: [columnSources.starIce, columnSources.prStar, columnSources.redStar, columnSources.xinhuaStar, columnSources.starRing, columnSources.ringCal]
  }, {
    id: "mountain-stations",
    title: "看过子梅的贡嘎，还要去雅哈吗？",
    summary: "只想离贡嘎主峰近一些，子梅垭口更合适。想看一座山怎样藏到另一座山背后，可以再去看看雅哈。先在地图上找一找贡嘎南偏东的龙山。",
    place: "zimei-pass",
    entry: ["zimei-pass","yaha-pass","longshan","balang-shengdu","yunrao-yala","yala"],
    sections: [
      ["贡嘎，人到了北边，镜头转向东南", [
        "在子梅垭口朝东北看，贡嘎主峰在约 17.6 公里外。雅哈垭口几乎在子梅正北方，两地直线相隔约 25 公里。到雅哈得转向东南，主峰也远了，离垭口约 22.2 公里。把两处垭口分别连到主峰，两条线在峰顶张开约 77°。",
        "再看龙山。地图上，从子梅瞄准贡嘎主峰，往右偏约 11° 才对准龙山。换到雅哈，两座山的方向只差约 3°。从雅哈到龙山的那条线，恰好撞上了贡嘎主峰西南侧的山脊。",
        "把地形沿这两条线切开。从子梅出发，山脊还在虚线下方。换到雅哈，山脊已经从虚线上冒了出来。站在垭口能不能看见峰尖，还要看脚边的坡和峰顶附近的起伏。"
      ]],
      ["梅里，白塔入了画，还是这面山", [
        "从飞来寺观景台向西，卡瓦格博隔着澜沧江谷，直线约 19 公里。移到东偏北的雾浓顶，距离增加到约 22 公里。两条线在主峰处张开的角却不到 3°。两地望见的都是东坡。",
        "倒是近处的景物变了。飞来寺的照片里，红色栏杆横在群山下面。到雾浓顶，沿着白塔旁的步道挪几步，看看塔尖和远处的山脊怎样错开。"
      ]],
      ["雅拉，先看草丘，还是先看雪壁？", [
        "在八郎生都，草地铺到一重重山梁上，雅拉立在它们后面。到了云绕雅拉，近处的两道山脊一左一右，夹着中间的雪峰。钟锐恒在这里拍的夜景里，一道道山肋从峰顶向下散开。",
        "按图上的标记量，八郎生都距雅拉主峰约 24 公里，云绕雅拉约 4 公里。看照片时，倒很难凭山峰占了多大一块画面猜出哪儿更近。用长焦镜头，远处的一座峰也能填满画面。要比两处站位的差别，试着用同一部手机、同一档焦距横着拍，各留一张不裁边的照片。"
      ]]
    ],
    fieldReferences: {
      1: ["yaha-pass","observation"],
      2: ["wunongding","place"],
      3: ["yunrao-yala","observation"]
    },
    fieldProfile: {section:1,key:'longshan',caption:'两处垭口与龙山之间的山脊',
      legend:'从左边的垭口看向右边的龙山。实线是地面，虚线从地面上方 1.6 米连到龙山图钉处的地面。实线中间的圆点标出仰角最大的山脊，选点时略去两端各 1 公里。两图同一比例，高度放大 2.5 倍。'},
    sources: [columnSources.gonggaSides, columnSources.gonggaLongshan, columnSources.mlPlatform, columnSources.mlWeatherAlt, columnSources.yalaSides],
    related: ["feilai-morning","siguniang-ridge"]
  }]},
  rivers: {title: "江河去向", articles: [{
    id: "jiegu-valleys",
    title: "从结古到囊谦，路上有两条扎曲",
    summary: "玉树市区有条扎曲河。沿国道 214 往南，翻过山，到囊谦县城，又见到一条扎曲。写旅行日记，光记河名怕是要记错了。",
    place: "yushu",
    entry: ["jiegu-temple","nangqen","sanjiang-angsai","qamdo-town","zhuka-village"],
    image: "yushu",
    sections: [
      ["结古，跟着河岸走出城", [
        "结古寺的红墙下面，楼房顺着山坡一级级降到河边。顺着河道看，城里的街道也跟着拐了弯。换到上空，两道谷地展开了，一道东西向，一道从南边进城。",
        "巴塘河从南边来，扎曲河从西边来。两股水在城里合到一起，向东流过新寨一带，最后汇入通天河。这一页日记的页眉可以写上「长江上游」。"
      ]],
      ["香达，数数桥下有几道水", [
        "囊谦县城香达镇东边，河床宽得多。桥是一根笔直的线，水道却弯弯曲曲，分开，合拢，又分开。追着其中一股往下游走，常常沙洲一到头，就和另一股碰面了。",
        "这里的扎曲属于澜沧江水系。往上游找，会找到青海杂多县昂赛峡谷的红色砂砾岩。往下游走，河水进了西藏。刚才在公路上翻过的山，已经把长江和澜沧江的水分开了。"
      ]],
      ["昌都，认出街区的尖端", [
        "到了昌都，把地图转到北朝上。东边的扎曲和西边的昂曲各沿一面山脚进城。夹在两河之间的街区越往南越窄，窄到只剩一个尖角。两河绕过这个角，汇在一起，干流从这里起叫澜沧江。",
        "从芒康往左贡走，公路下到澜沧江边，河弯旁就是如美镇的竹卡村。翻开日记，给两条扎曲各添一个去处。结古的水去通天河，香达的水过了昌都，流到了眼前。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"jiegu-valleys",caption:"结古北山，右边的红墙高出沿街的屋顶，左侧的房屋依山叠起"},
      2: {satellite:"nangqen"}
    },
    fieldReferences: {
      3: ["qamdo-town","place"]
    },
    sources: [columnSources.jieguRivers, columnSources.jieguCity, columnSources.jieguHead, columnSources.yushuRoute, columnSources.nangqenBraids, columnSources.angPaper, columnSources.qamdoBanks, columnSources.zhuka, columnSources.zhukaRoad],
    related: ["angqu-detour","salt-and-caravan-valleys"]
  }, {
    id: "river-capture-evidence",
    title: "在石鼓看金沙江，去大理找它带来的泥沙",
    summary: "在石鼓，金沙江急转向东北。离开河弯，往南到大理盆地，地质学家却在脚下的沉积层里找到了线索。几百万年前，金沙江的泥沙可能来过这里。",
    place: "yangtze-first-bend",
    entry: ["yangtze-first-bend","longpan","yanyuan-basin"],
    sections: [
      ["手指停在弯心", [
        "看石鼓镇旁的江面。江心有几条浅色的沙洲，一条细长，一条短而宽。江水绕着沙洲分开，又在弯道里汇合。沿今天的河道往下游找，过龙蟠，就走进了玉龙雪山和哈巴雪山之间的虎跳峡。",
        "要查更早的去向，得看江水留下的东西。河流把上游岩石磨成沙，沿途搬运。沙粒在盆地沉积下来，里面的矿物仍能透露上游有什么样的岩石。"
      ]],
      ["绕到河湾以南找证据", [
        "一项发表于 2026 年的研究追查了大理盆地沉积物的来源。研究者推断，约在 740 万至 640 万年前，向南流的金沙江曾把泥沙送到这里。",
        "这批泥沙的年龄，能算作大拐弯的年龄吗？研究者把这批沉积与更早的河流走向相对照，认为石鼓一带的河流至少两次改变了流向或汇合方式。泥沙给出一个去处，没留下沿途每一道弯的地址。"
      ]],
      ["石头上也有方向", [
        "两块岩石贴着滑过去，接触面上会留下擦痕和小台阶。樊春等人顺着这些痕迹，判断丽江断裂两边的岩块曾经怎样错动。站在断裂的一侧朝对面看，对面的岩块向右移过。",
        "在他们画的构造图上，丽江断裂和中甸断裂交成一个 X。研究者提出，交会处的岩层受挤压，弯成了一道道褶皱。把河道叠上去，金沙江一南一北两道大弯，正好落在褶皱的轴部。"
      ]],
      ["一条河还能丢掉上游", [
        "到川西南的盐源盆地，可以看另一种改道的线索。田地里，河流拐着缓弯，到了盆地边上，山谷突然收紧。研究人员沿分水岭比较两边的坡度和起伏，发现好几段山脊的两面很不对称。",
        "他们推测，邻谷的溪流向源头侵蚀，可能截走了原本流向盆地的一部分水。失去上游的小河，挖深河床的力气也随之小了。于是，邻谷还在加深，盆地里却可能保留下来一片平缓的谷地。"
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
    title: "梅龙沟对岸，曾有一座山挡住了河",
    summary: "去丹巴的路上，梅龙沟口像一个歪斜的字母 Y。浅色碎石从左上方一直铺到小金川河边。2020 年那次泥石流，最让人意外的变化出现在 Y 的另一边。",
    place: "meilong-mouth",
    entry: ["meilong-mouth"],
    sections: [
      ["河道横移了约 20 米", [
        "2020 年 6 月 17 日，泥石流从梅龙沟冲下来。泥沙和大石块堆在沟口，占了小金川河的一部分河床。上游的水很快积成一个湖。",
        "约两小时后，堆出来的坝溃了。水有了出路，河床里却还横着一大堆碎石。调查人员发现，河道向左岸偏了约 20 米。改了道的河水直冲阿娘寨，掏掉了坡脚的一部分泥石，坡上原本就滑过的土石又动了起来。"
      ]],
      ["沿着河岸往上游找湖底", [
        "再把时间拨远些。地质学家在小金川河两岸看到一层层的粉砂质黏土、砂和砾石。靠下游，是较深的湖水里慢慢沉下来的细泥。往上游，逐渐能认出浅水、湖岸，直到河水携着泥沙入湖的地方。",
        "河谷里曾有过一座大湖。要让一条河蓄起这么多水，拦河的坝在哪里？"
      ]],
      ["一座消失了的拦河坝", [
        "沿着这些湖底沉积往下游追，最后一处出露在团结村。坝还得在村子下游，而且得高到能把湖水托到上游那些沉积层所在的位置。谢佐彬等人对照卫星图和野外剖面，在下游找到一个合适的地方，阿娘寨古滑坡。",
        "研究者推断，一万多年前，阿娘寨一侧的山体滑下来，堵住小金川河，才有了这座古湖。等到 2020 年，泥石却从河的另一岸冲下来。当年把河拦住的山坡，这回轮到它被河水冲刷了。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"meilong-mouth"}
    },
    sources: [columnSources.meilong, columnSources.meilongMechanism, columnSources.oldLake],
    related: ["cuopu-sisters","lixiao-road"]
  }, {
    id: "zhimenda-fish",
    title: "直门达，缆索上为什么吊着一条「鱼」？",
    summary: "通天河上，一条沉甸甸的「鱼」横着过河。岸边的浅水里，另一条鱼小得落进网里都难看见。",
    place: "zhimenda",
    entry: ["zhimenda-village","zhimenda","zhimenda-bridge"],
    sections: [
      ["铅鱼横着走，河水往下流", [
        "直门达水文站用一条「铅鱼」测流。要算出通天河每秒流过多少水，只在岸边测一次流速，行吗？",
        "河心和岸边，水深和流速都可能不同。想象从一岸到另一岸，给河水切出一个横截面，再把它分成许多竖长条。每一条的面积乘上它的平均流速，就是这一小段每秒通过的水量。把各段的数加起来，才是整条河的流量。",
        "怎样换位置量流速？在都江堰灌区的柏条河，水文测验员熊伟给《人民日报海外版》记者看过一套装置。缆索横跨河面，铅鱼的尾部装着流速仪。操作员按下按钮，铅鱼降进水里，带着仪器从河的一边往另一边走。"
      ]],
      ["岸边的浅水里", [
        "2025 年 7 月 27 日下午，江源科考队到了直门达。有人拿铲子在河边采砂，有人装水样。中国水利网的两位记者留意到，另有队员拿着一张特制的渔网，一次次往水里捞。",
        "队员伸手指了指，记者这才看见，网里藏着一条小鱼。按记者的记录，它属于裂腹鱼类。",
        "科考队员告诉新华社记者，当天下午在岸边浅水里，除了裂腹鱼，他们还找到了细尾高原鳅。有些小鱼刚孵化不久，身长只有几毫米。"
      ]]
    ],
    fieldReferences: {
      1: ["zhimenda","place"]
    },
    sources: [columnSources.zhimendaLead, columnSources.sectionFlow, columnSources.flowRig, columnSources.zhimendaSurvey, columnSources.zhimendaNet],
    related: ["yushu-otters"]
  }, {
    id: "lijiang-water",
    title: "大研古城，井水过三池，河水分三路",
    summary: "半月泉边，有人打水，有人洗菜，有人洗衣。只看池子里水往哪边流，能猜出洗衣的人站在哪一头吗？",
    place: "old-lijiang",
    entry: ["old-lijiang","lijiang-black-dragon"],
    sections: [
      ["洗衣的人在下头", [
        "2026 年 10 月 14 日，半月泉三眼井旁，几个人在井边干活，旁边还有人下棋。有游客以为这就是井边的日常。其实，光义社区的居民和工作人员在演儿时的生活。",
        "泉水从高往低，依次流过三个池子。按老规矩，人们在泉眼跟前那池打水喝，往下挪一池洗菜，再往下才洗衣裳。"
      ]],
      ["过了玉龙桥，水分头走", [
        "沿着古城的西河、中河、东河，随便挑一条往上游找，最后都能找到玉河。",
        "城北黑龙潭的水沿玉河向南流。过了玉龙桥，一股水分成三股，各走各的。进了古城，河水还会分成许多细流，有的穿墙进了人家。"
      ]],
      ["清晨五点半，带上火钳", [
        "2024 年 10 月 3 日早上九点，丽江融媒记者张小秋见到和乃清时，她正站在河里，拿着垃圾桶和火钳，清理水面上的漂浮物。她和同事清晨五点半就下了河。",
        "除了收拾水面，她们还得捞起沉到河底的东西，刷掉黏在河道里的污物。和乃清从小在古城长大。她记得，小时候口渴了，就从河里捧水喝。"
      ]]
    ],
    sources: [columnSources.dayanPlayers, columnSources.dayanPools, columnSources.dayanRivers],
    related: ["taoping-channels"],
    fieldPhotos: {
      2: {key:"lijiang-water", caption:"大研古城的水车，左边的大轮高过屋檐，右边小轮的石座伸进河里"}
    }
  }, {
    id: "benzilan-flood-silt",
    title: "奔子栏，高出江面 13 米的地方，哪来近一米厚的泥沙？",
    summary: "沿金沙江从奔子栏到石鼓，同一场洪水留下的泥沙，颗粒细了近一半。可要把中间几处也排进来，有一段却越往下游越粗。",
    place: "benzilan",
    entry: ["jinsha-bend","benzilan"],
    image: "benzilan",
    sections: [
      ["观测楼旁的泥沙", [
        "在金沙江大湾，顺着绕过山脚的江水往下游看。到了奔子栏，河谷里铺开一片房屋。",
        "2018 年 11 月 3 日，上游的白格村再次发生滑坡，滑下来的岩土堵住了金沙江。人们在堰塞体上挖出一道引流槽。12 日傍晚，堰塞湖决口。14 日上午，洪水到了奔子栏水文站。站上记录的水位累计涨了 20 多米。",
        "第二年 1 月和 2 月，赵磊等人沿江调查。塔城上游的峡谷里，洪水留下的泥沙层大多厚 10 到 20 厘米。奔子栏水文站的观测楼高出金沙江平常的水面 13 米。研究人员在楼旁取样时，量到了近一米厚的泥沙。"
      ]],
      ["沿江找更细的泥沙", [
        "从茂顶村到石鼓镇，研究人员一共采了 148 份泥沙样品。峡谷里，泥沙散落在一处处河岸上。到了塔城以下，河谷宽了，江边低处的台地上，泥沙也连成了片。",
        "研究人员用激光粒度仪量泥沙的粗细。把颗粒从细到粗分档，各档的含量依次相加，加到一半时，对应的直径就叫中值粒径。翻到论文的沿江采样表，奔子栏这一行是 54.21 微米，石鼓镇是 27.05 微米。",
        "赵磊等人把这种变化归结为水流的筛选。水流渐缓，粗颗粒先落下来，细颗粒还能被带往更远的地方。",
        "把目光移到表里的夺通村。这里的中值粒径已经降到 41 微米。下一行是更靠下游的江东村，又回到了 52.47 微米，几乎和奔子栏一样粗。"
      ]]
    ],
    fieldReferences: {
      1: ["jinsha-bend","place"]
    },
    fieldChart: {
      section: 2,
      source: columnSources.baigeMud,
      caption: "金沙江五处洪水沉积物的中值粒径 · 微米",
      decimals: 2,
      limit: 60,
      step: 10,
      note: "由上游到下游排列，采样点间距不等。2018 年 11 月洪水，2019 年 1 月和 2 月采样。",
      sourceLabel: "赵磊、史正涛、叶蕾、喜文飞、苏怀 · 《沉积学报》表 2 选点重绘",
      observations: [["奔子栏",54.21],["夺通村",41.0],["江东村",52.47],["塔城",35.51],["石鼓镇",27.05]],
      licenseUrl: "https://creativecommons.org/licenses/by/3.0/"
    },
    sources: [columnSources.jinshaBay, columnSources.baigeMud, columnSources.shiguPlace],
    related: ["zoige-oxbow","river-capture-evidence"]
  }, {
    id: "zoige-oxbow",
    title: "若尔盖，草地下埋着一段黄河",
    summary: "班佑村东边是笔直的国道，西边的河却连着兜圈子。水要是抄了近路，撇下的那个弯会怎么样？",
    place: "banyou",
    entry: ["banyou","zoige-yellow-river-bend","ese"],
    sections: [
      ["草地两边，竟是同一条河", [
        "2026 年 10 月 14 日清晨，四川在线的三位记者在班佑河畔等日出。他们从空中拍了一张照片。正中是国道 213，左边是一条在建的高速公路。右边，晨光顺着河弯照亮了草地。",
        "两个月前的卫星图上，河在左，公路在右。从屋顶密集的地方往下看，有几处只隔着一小块草地，就能看见两段水面。用手指沿着水边描一遍，要绕好大一圈才能从这一段走到那一段。",
        "如果水冲开中间的窄地，河道就有了近路。原来的大弯一旦和主河道断开，弯里还留着水，便成了一座牛轭湖。"
      ]],
      ["小河切开了大河的旧河床", [
        "班佑往西，到了若尔盖盆地里的黄河干流。离黄河约一公里的地方，一条小河切开了草地，露出一面层层叠叠的土壁。这里的地面比今天黄河的平水位高约五米，向下两米多，竟是黄河的旧河床。",
        "从土壁底下往上看。最深处是斜着一层层叠起来的砂。到了距地面 2.15 米的地方，突然换成一层棕黑色的细泥，厚 15 厘米。水流慢下来，甚至几乎不动了，这么细的泥才容易沉下来。",
        "研究人员推算，大约 3240 年前，黄河在这里裁弯取直，留下了一座浅浅的牛轭湖。测年的误差约有 260 年。"
      ]],
      ["黄河还回来过", [
        "这层湖泥上，压着 30 厘米厚的黄橙色砂。黄河涨水漫过河岸，把砂带进了湖里。再往上又是湖泥，接着又有洪水带来的三层细砂，中间那层灰白，上下两层黄橙。",
        "再往上就到了草根底下。最上面 35 厘米的灰土里，满是细根和蚯蚓洞。研究人员推算，大约从 1310 年前开始，这里逐渐发育出草甸土，测年的误差约为 50 年。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"banyou"}
    },
    sources: [columnSources.banyouDawn, columnSources.zoigeBanks, columnSources.zoigeLayers],
    related: ["benzilan-flood-silt"]
  }, {
    id: "taoping-channels",
    title: "桃坪羌寨，井口下的水还在往前流",
    summary: "寨前就是杂谷脑河。石屋底下那股水，却是从寨后的山上引来的。",
    place: "taoping",
    entry: ["taoping"],
    sections: [
      ["在井边听水声", [
        "阿尔及利亚留学生 Bouchra 在中国网写到桃坪羌寨里的一条窄巷。两边的石墙高，抬头只能看见一线天光。",
        "蹲在一处井口看倒影时，Bouchra 发现，脚下的泉水还在往前流。巷子里能听见水声。"
      ]],
      ["能掀开的石板", [
        "羌寨的讲解员王利告诉游客，屋子底下四通八达的水网，起头只是一股山泉。",
        "泉水进了寨子，沿着石板砌的暗沟分成几股，再各自分岔，流到一户户人家的屋底。沟上有些石板能活动。要用水时，寨里人把石板一掀，就能舀到水。",
        "新华社记者王曦写到，水网的出水处曾经有五座磨坊。"
      ]]
    ],
    sources: [columnSources.taopingWell, columnSources.taopingFlow, columnSources.taopingChannels, columnSources.taopingSlope],
    related: ["lijiang-water"],
    fieldReferences: {
      1: ["taoping","place"]
    }
  }, {
    id: "angqu-detour",
    title: "在甲桑卡离开的河，怎么又在俄洛遇上了？",
    summary: "国道 214 翻过吉拉山，换了一条河谷。再穿过珠角拉山隧道，车窗外又是先前那条河。公路翻了山，河水走的哪条路？",
    place: "jiasangka",
    entry: ["jiasangka","jiduo","riwoche","sangduo","jialin","eluozhen"],
    sections: [
      ["甲桑卡，公路和河道在这里分开", [
        "从青海囊谦往昌都走，到了甲桑卡，村边有座桥。桥下这条河一眼就能认出来，国道两旁窄窄的排水沟倒很容易错过。",
        "2026 年夏天，《西藏日报》记者在甲桑卡看见，边巴带着工友在沟里清碎石。七个人一天最多能清出 500 米。碰上堵得厉害的地方，光一处就得干上一整天。",
        "离开村子，公路和河道并排往南走了一段。到了山谷分岔处，河水拐向东南，公路却折向西南，进了吉多乡。"
      ]],
      ["过了山，又遇见那条河", [
        "过吉拉山，迎面是另一片河谷。顺紫曲往下游走，先到类乌齐镇。再往下，格曲从西边的山谷出来。两条河在桑多镇相遇，类乌齐县城就铺在谷底。",
        "把手指放在图上的甲桑卡，沿蓝线往东南走。水从东北侧绕过群山，吉多和县城都落在了另一边。国道兜到南边，再穿过珠角拉山隧道，才又回到昂曲河谷。",
        "同一段河，换张地图还会换个名字。甲桑卡旁这段水，开放街图上标作吉曲，类乌齐县规划公示稿的地形图上写的是昂曲河。到了俄洛，沿着昂曲再往下游走，就能在昌都看见它和扎曲汇在一起。"
      ]],
      ["在烧烤摊上认出一个地名", [
        "到了俄洛，「俄洛桥」几个字还会出现在烧烤和辣椒的名字里。往上游找一处河弯，南岸是加林村。加林、郭穷和约达三个村子合建了辣椒加工厂。如今的「俄洛桥」是厂里的商标。",
        "过去，农户在家里把辣椒捶碎、研磨，烧烤摊也自己做辣椒面。厂里负责人王泽给《光明日报》记者算过一笔账。当时商户自己磨，一斤成本二十元，改从厂里拿货，一斤十六元。"
      ]]
    ],
    fieldPhotos: {
      1: {satellite:"jiasangka"},
      3: {satellite:"jialin"}
    },
    angquFigure: {"section":2,"caption":"甲桑卡到俄洛","description":"国道 214 和河道在甲桑卡以南分开。公路从西南绕经吉多、类乌齐镇和桑多镇，河水从东北绕过山地。两条线到俄洛又靠到一起。","stations":[["jiasangka",53,22],["jiduo",68,84],["riwoche",24,190],["sangduo",70,241,"桑多镇"],["eluozhen",285,252]]},
    sources: [columnSources.jiasangkaRoad, columnSources.jiduoSnow, columnSources.riwocheRivers, columnSources.riwocheWater, columnSources.angquDistricts, columnSources.riwocheTour, columnSources.jialinChilli, columnSources.qamdoBanks],
    related: ["jiegu-valleys"]
  }]},
  wetlands: {title: "湖边细看", articles: [{
    id: "five-flower-water",
    title: "五花海的水里，有两片树林",
    summary: "一片倒着长，从对岸一直伸到脚边。另一片只剩横七竖八的枝干，躺在水下。看照片里那根斜穿过湖底的树，越过深色的山影，到了映着天空的地方，它忽然就难找了。",
    place: "five-flower-lake",
    entry: ["five-flower-lake","jiuzhai-panda","jiuzhai-shuzheng"],
    image: "five-flower-lake",
    sections: [
      ["一阵风能吹散哪一片", [
        "沿日则沟往上游走，在熊猫海找一找倒过来的山尖。顺着倒影里最陡的那段斜线往上找，岸上也有一道同样陡的山脊。要是起了风，留心看那条斜线怎样随着水纹断开。",
        "回到五花海，挑一根分了杈的倒木，记住枝杈对着岸上的哪一棵树。水纹经过时，水下的树枝看起来也会摇晃。等水面平静下来，再看枝杈指向哪里。"
      ]],
      ["水里的路有多长", [
        "阳光一路往水下走，红光更容易被水吸收。九寨沟的湖水里还有细小的碳酸钙颗粒，把蓝绿光散向各处，其中一部分回到了你的眼睛里。",
        "浅水里，还有光能碰到湖底，照亮灰白色的钙华、藻类和树枝，再返回水面。水越深，这趟往返越长。走到看不清树枝的地方，湖水依然有颜色。"
      ]],
      ["一支彩铅能画出五花海吗？", [
        "2025 年 5 月 28 日，天晴，风小。研究人员用无人机拍下了九寨沟的五花海、五彩池和树正群海。他们从树正群海选了最大的一片湖面，和另外两处水面比较。避开阴影和强反光，先给每处水域算出一种代表色，再看各个小块的颜色跟它相差多远。",
        "三处放在一起比，那天最难用一种颜色画出来的是五花海。它各处与代表色的平均差距最大。把岸上的树林遮住，单看水下那截树杈。要画出它两边的水，你会挑哪两支彩铅？"
      ]]
    ],
    fieldPhotos: {
      1: {key:"jiuzhai-panda",caption:"熊猫海，木栈道从左岸的石滩上方穿过，远处的山岩倒映在水里"}
    },
    sources: [columnSources.jiuzhaigouWater, columnSources.fiveFlower],
    related: ["lakes-and-pools"]
  }, {
    id: "lakes-and-pools",
    title: "两个五彩池，一边漏水，一边等水来",
    summary: "两张照片都拍于五月，相隔一年。两处水面同叫「五彩池」。一张的池沿连成一圈套一圈的浅色花边，另一张，水边铺的是一块块灰石头。哪张在黄龙，哪张在九寨沟？",
    place: "huanglong",
    entry: ["huanglong","huanglong-five-color","zhengyan-pools","huanglong-temple","jiuzhai","jiuzhai-five-color","long-lake"],
    sections: [
      ["黄龙，水自己砌起池沿", [
        "浅色花边在黄龙。水从高处流下来，溶在里面的二氧化碳逸散到空气里，碳酸钙便沉积下来，日积月累，成了钙华。在一些地方，钙华长成一道隆起的边，把水围住，叫做边石坝。",
        "既然要把水留住，池底漏了，补严实是不是更好？地质工程师刘馨泽在黄龙讲起修复彩池的一件难事。上面的水渗入地下，到了下方，还会冒出来成为泉水。修复时，要减轻受损处的漏失，还得给下游的泉留水。"
      ]],
      ["九寨沟，水是从哪边来的？", [
        "灰石头旁边这一小片蓝，在九寨沟的则查洼沟。顺着沟往南，山坡背后藏着九寨沟面积最大的湖泊长海。站在五彩池边，看不见从长海一路流过来的溪水。",
        "长海没有地表出水口。水沿着地下岩溶通道渗下去，补给了五彩池。",
        "再去一次，照片里的碎石滩还会露出这么多吗？九寨沟管理局介绍，五彩池一年里的水位差可达 5 米，长海可达 9 米。不妨挑一块岸边好认的大石头入镜，下回翻出照片，看看水线爬到了石头的什么位置。"
      ]],
      ["两个同名的图钉，相隔多远", [
        "从九寨沟的五彩池到长海，两个图钉直线相距约 2.9 公里。再往南偏西，越过几道山脊，就到了黄龙的五彩池。两个同名的图钉，直线相距约 37 公里。",
        "把地图缩小到能看见岷江上游。江以西是邛崃山，以东是岷山。两张照片都拍在岷山里，按图集采用的「七脉六江」划分，这里是横断山脉最东边的一列。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"huanglong-five-color",caption:"黄龙，近处有几圈池底已经露出来，远处的池子还蓄着水"},
      2: {key:"jiuzhai-five-color",caption:"九寨沟，水边的碎石一直铺到浅滩里，深蓝色的一片在池心"},
      3: {key:"long-lake",caption:"长海，远处的水面在两道山脚相接的地方收窄"}
    },
    sources: [columnSources.huangMineral, columnSources.karst, columnSources.seven, columnSources.jiuzhaigou],
    related: ["five-flower-water"]
  }, {
    id: "cuopu-sisters",
    title: "措普湖底，45 厘米泥沙里的粗砂层",
    summary: "在四川巴塘的措普湖，研究者从湖底取出一根 45 厘米长的泥芯。顶端还在 2017 年，往下不到半米，已经到了 19 世纪中叶。",
    place: "cuopu-lake",
    entry: ["cuopu-lake","cuopu-sisters","cuopu-temple"],
    sections: [
      ["沿湖岸走到林子边", [
        "措普湖的南岸是一片草坝。沿着东岸向北，密林渐渐挤到水边。到了措普寺附近，林间又露出两片水面，志玛拥措和康珠拉措就藏在这里。",
        "从空中看，较大的那片小湖向南探出一道窄湾。沿着窄湾往南，越过林带，才又是开阔的措普湖。"
      ]],
      ["湖心的水下 14 米", [
        "2017 年 10 月，研究人员在这片大湖的湖心选了一个点，编号 C2。这里水深 14 米。他们从湖底取出一根圆柱状的泥芯，从顶往下一厘米切一段，分成 45 份。",
        "按这根泥芯的年代估算，最上面是 2017 年，最下面约是 1841 年。每一片一样厚，经过的年头却不一定一样多。"
      ]],
      ["从第 27 厘米开始，颗粒变粗了", [
        "泥芯大部分是很细的粉砂和黏土。偏偏从顶端往下 27 到 35 厘米这一段，粗砂占了五成以上。要把这么多粗颗粒送到湖心，湖外发生过什么？",
        "研究者把粗砂层的年代和地方志里的记载放在一起比。粗砂这一段，大约对应 1901 年到 1923 年。翻开《巴塘县志》，1890 年到 1910 年，当地记下过多次强震。两段时间有一部分重叠，他们怀疑粗砂涌入与地震活动有关。这截泥芯还不足以把粗砂层归到某一次地震。"
      ]]
    ],
    fieldPhotos: {
      2: {satellite:"cuopu-lake"}
    },
    fieldReferences: {
      1: ["cuopu-sisters","place"]
    },
    sources: [columnSources.cuopuMud, columnSources.cuopuPair, columnSources.cuopu],
    related: ["diexi-terraces","mountain-flood-chain"]
  }, {
    id: "lugu-shores",
    title: "泸沽湖的岸线，到了草海怎么画？",
    summary: "画一张泸沽湖的明信片，从里格半岛起笔最容易。两道湖湾几乎碰到一起，中间留一笔细细的陆地。到了湖东的大草海，这条线就难画了。",
    place: "lugu",
    entry: ["lugu","lige-peninsula","lige-lookout","lugu-dacaohai","lugu-walking-bridge","lugu-goddess-bay"],
    sections: [
      ["从里格的两道弧线起笔", [
        "先沿半岛左边的湖湾画，画到最细的地方，稍稍放开，绕过尽头长着树的小山丘。再贴着另一边的房屋往回走，就把里格接回了北岸。",
        "这里有个容易漏画的细节。沿岸的小路几乎贴着水走。屋顶在半岛尽头挤成一小团，到了细脖子上，空出来的地方几乎只够过路。"
      ]],
      ["走婚桥下，草地里开了河", [
        "转到东岸的走婚桥。二月里，桥边满是枯黄的草。顺着桥边的水画过去，水道忽然拐进草丛，消失了。再抬头，桥还在往前伸，看不出哪儿才算上了岸。地图上，草海里这样的水道还有好几条。",
        "湿地里，草长得太密，水也有走不动的时候。保护区工作人员王明全告诉四川在线记者，从 2022 年 7 月起，当地在五万多平方米的范围内清理杂草、疏通河道，好让水重新流动起来。"
      ]],
      ["一块黑岩，一棵树", [
        "走婚桥以西，后龙山把草海和女神湾隔开。山那边又是开阔的湖面。到了夏天，水面上浮着黄蕊的小白花。那是波叶海菜花，根扎在湖底。",
        "2024 年 7 月，中国科学院成都生物研究所的熊勤犁来女神湾采水。还没下水，他先把塑料采样瓶灌满湖水。空瓶带到水下，水压会把瓶身压扁。",
        "熊勤犁从岸边停着的猪槽船之间游出去，得绕开那些小白花。花底下拖着长长的茎，容易缠住手脚。他要找的是离岸约五十米的一处泉眼。到了泉眼旁，他才把瓶里的湖水换成泉水。",
        "在水上怎么认出下潜的地方？刚开始，熊勤犁要看定位仪。潜过上百次，他凭岸边的景物就能认出潜点。崖边凸出一块黑岩，旁边长着一棵树。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"lige-lookout-view", caption:"从里格观景台望去，半岛尽头的小山丘下聚着一排屋舍"},
      2: {key:"lugu-walking-bridge", caption:"二月的走婚桥，左边的水道转到枯草背后，桥面还在往前延伸"}
    },
    sources: [columnSources.lige, columnSources.caohai, columnSources.luguWinter, columnSources.luguFlower, columnSources.luguPlant, columnSources.luguSamples, columnSources.luguDiver],
    related: ["wetland-seasons","seasonal-wetlands"]
  }, {
    id: "ranwu-silt",
    title: "然乌湖，水浑的时候，盐度反倒低",
    summary: "三月的照片里，湖面还结着冰，近岸的水已经泛青。另一张夏天的照片里，湖水却是灰褐色。要分清湖水的颜色和它的含盐量，可以先看一张滤膜。",
    place: "ranwu-lake",
    entry: ["ranwu","ranwu-lake","laigu","rawok-outlet"],
    sections: [
      ["从冰舌到湖岸", [
        "从然乌湖沿曲尺河往上游找。到了来古村附近，在雅弄冰川的末端，还能看见一片湖。冰舌上盖着碎石，冰融化时，水裹着细碎的岩屑先流进这片冰前湖，再经曲尺河流向然乌湖。",
        "夏天，河水还会把两岸的泥沙冲进湖里。罗伦、谢威等人记录的然乌湖，从 5 月到 10 月常常浑浊，到了 11 月才渐渐清起来。"
      ]],
      ["滤过的水留在瓶子里", [
        "同一份调查还提到，然乌湖是淡水湖，湖水的盐度在丰水期降到一年中的最低值。",
        "2018 年 11 月和 2020 年 8 月，另一支研究团队来然乌湖一带取水。他们把水慢慢推过孔径只有 0.45 微米的滤膜，将滤液装进小瓶，带回去分析里面的离子。",
        "滤膜截住了细沙，溶解的盐却会跟着水进瓶子。夏天，河流把泥沙送进湖里，湖水变浑。大量冰川融水和雨水也汇进来，原先溶在湖里的盐就被稀释了。"
      ]]
    ],
    fieldReferences: {
      2: ["ranwu-lake","place"]
    },
    sources: [columnSources.ranwuField, columnSources.ranwuWater],
    related: ["midui-depths","cuopu-sisters"]
  }, {
    id: "baishuitai-layers",
    title: "白水台，第 165 道暗纹里的植物根",
    summary: "站在白水台，能看见泉水一池一池漫下山坡。把这里一段约 2.5 米长的老钙华切开，里面竟留着 192 个雨季的痕迹。",
    place: "baishuitai",
    entry: ["baidi","baishuitai"],
    sections: [
      ["雨季留下一道褐色", [
        "在香格里拉白地村附近，泉水流过白水台的池沿。水里溶着钙离子和碳酸氢根离子。泉水涌出地面，二氧化碳不断逸出，碳酸钙就沉积下来。",
        "徐洪阳等人从这里的老钙华里取出一段样品。切面上的细纹成对出现，一道薄而暗，一道厚而白。",
        "5 月到 10 月，雨水稀释了泉水，钙华长得慢，坡面上冲下的泥土又混了进来，留下薄薄一层深褐色。到了旱季，泥沙少了，钙华沉积得快，白的那一层长得更厚。"
      ]],
      ["给这些细纹定年代", [
        "研究人员在这段钙华里数出了 192 对细纹。一白一暗，合起来是一年。数到这里，知道了这段钙华长了多久，还说不出是哪一年。",
        "有一道暗纹，编号 D165，里面夹着植物根。研究人员判断，根是在那年雨季随坡面上的水冲进来的。测出根里还剩多少碳十四，就能估计这道暗纹的年代。",
        "再把白层里测得的铍十记录和已有的碳十四生成速率曲线对照，研究团队把这 192 年排到了公元 1510 年至 1701 年。"
      ]],
      ["从白水台看到太阳", [
        "同一块白层，除了量厚度，研究人员还测了里面铍十的含量。宇宙射线撞上大气中的原子核，能产生铍十。太阳的磁活动会改变到达地球的宇宙射线强度。铍十随降水落到地面，其中一部分又随泉水进了钙华。",
        "大气里生成的铍十有多少能留在钙华里，和水里的铁有关。雨水冲过山坡，还会捎来土里的铍十。研究人员用白层里的铁校正前一种影响，用钾校正后一种。校正后的铍十记录里，出现了约 11.3 年一次的起伏，和太阳活动的周期相合。"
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
      note: "每条只计一个旱季沉积的白层。年份按研究团队的测年结果排列。",
      sourceLabel: "徐洪阳等 · Figshare 第 2 版，取原表前六个白层重绘",
      observations: [[1510,14],[1511,12],[1512,5],[1513,15],[1514,10],[1515,15]],
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    }
  }, {
    id: "wetland-seasons",
    title: "水面小了，就一定是水退了吗？",
    summary: "在纳帕海和泸沽湖，各挑一处路弯作记号。隔几个月再从天上看，原先有水的地方，一处露出了滩地，另一处多了几道绿。",
    place: "lugu-walking-bridge",
    entry: ["miwa"],
    sections: [
      ["在纳帕海，认准一个路弯", [
        "先看香格里拉的纳帕海东岸。两张卫星图都是上北下南，一格像素占地十米见方。右上方那排亮白的屋顶旁，斜斜地排着几块田。沿着田边往南找，有条小路在水边拐了个弯。",
        "一月，弯道外还有水。到四月初，水边已经退到了画面中央。再看左边，两次都有水的地方也变了颜色。卫星经过时，四月的太阳比一月高得多。只看水色，猜不出水深变了多少。"
      ]],
      ["在走婚桥边，找三角形的水面", [
        "泸沽湖东边的大草海，南岸的公路从图下方斜着伸向右上方。到了走婚桥附近，公路朝东一拐，北边的水面也跟着转了个弯。",
        "五月，北岸的房屋和南岸的公路之间夹着一片三角形的水面。八月，三角形里多了几道绿。假如沿着深色的水面描一条线，画出来的可能正是水草的边缘。草底下还有没有水，得走近了看。",
        "在走婚桥上拍水草，不妨把对岸的一间房子也拍进去。换个季节回来，站在同一段栏杆旁，让那间房子在画面里占着同样大小、同样的位置，再按一次快门。"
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
    title: "鹤庆东草海，老寸填了自家的鱼塘",
    summary: "小时候，寸玉周常在冬天见到候鸟，却叫不上名字。六十多岁时，听听叫声，看看飞行的姿态，他就能把这些候鸟认出来。",
    place: "heqing-dongcaohai",
    entry: ["heqing-dongcaohai"],
    sections: [
      ["水面一度只剩五六米宽", [
        "鹤庆有两片草海，一东一西。板桥村就在两片湿地之间。村里人管寸玉周叫老寸。上世纪八十年代初，他在东草海围了一片水，养起了鱼。",
        "东草海周边一度有几百户养殖户。据人民网记者刘怡的报道，水面最窄的时候，东草海只剩下一条五六米宽的水道。",
        "西草海先清淤、退田还湿。2012 年，东草海也开始退塘。看见西边的水清了，老寸下决心填了自家的塘。此后，鹤庆县清理淤泥，把周边的河道和池塘重新连了起来。"
      ]],
      ["望远镜和一本记录簿", [
        "2014 年，老寸进了鹤庆草海湿地巡护队，跟着专家学认鸟。入了冬，队员们分片巡查，一天要看好几遍。",
        "刘怡在 2024 年 11 月的报道里记下一个清晨。老寸放下望远镜，拿起笔，边记边报鸟名。灰雁、赤麻鸭、绿头鸭……这还只是他口中的「先头小队」。"
      ]]
    ],
    sources: [columnSources.heqingPatrol, columnSources.heqingWater],
    related: ["seasonal-wetlands"],
    fieldPhotos: {
      1: {satellite:"heqing-dongcaohai"}
    },
    fieldReferences: {
      2: ["heqing-dongcaohai","place"]
    }
  }, {
    id: "diexi-terraces",
    title: "叠溪，村里的田地下面怎么会有湖泥？",
    summary: "从叠溪镇隔水往西看，团结村的房屋散在田地间。要找一座两万多年前的湖，地质学家把钻机架在了村边的平地上。",
    place: "diexi",
    entry: ["diexi","diexi-town","diexi-lookout","tuanjie-diexi","diexi-upper"],
    sections: [
      ["隔着小海子看田地", [
        "从叠溪镇往北走，经过一座碉楼，步道尽头能望见小海子。往左看，水湾一直伸到山脚下。隔水那一片比湖面高的平地上，有房子，也有田。",
        "小海子和上游的大海子都形成于 1933 年。那年叠溪地震，山体崩塌，堵住了岷江。可在对岸团结村的台地里，研究人员找到了一层又一层古老的湖泥。"
      ]],
      ["泥上面压着河里的石头", [
        "沿团结村一带的河谷，从低到高，地质学家辨出七级台阶。河流曾从这些平地上流过。河床越切越深，原先的谷底留在高处，成了河流阶地。",
        "把其中一级从侧面剖开看，下面是细泥，上面却压着一层河流搬来的砾石。在最低的一级，常见的砾石从两厘米到三十厘米不等。怎么会有这么大的石头落在湖泥上？",
        "研究者给出了一种解释。岷江被堵住，河谷里蓄起湖水，细泥慢慢沉下来。后来拦河的坝被冲开，水位下降。原来淹在水下的地方又有河流经过，把砾石铺在了旧湖底上。"
      ]],
      ["钻到 57 米多深，遇见了植物的根", [
        "研究人员在团结村最低的一级阶地上钻了一个孔，取出的岩芯编号叫 DX-2。从上往下，灰色黏土里夹着薄薄的灰黄色粉砂。到 57.5 米深的地方，记录表上多了一项，植物根系。",
        "在 127.8 米、142.7 米深处也有根系。这些深度标的是根系埋在哪一层。钻孔穿过的沉积层一共厚 166.4 米，深处还有河流留下的砂和砾石。",
        "这些泥沙有多老？给这根岩芯直接测年，一次尝试没能得出可靠结果。夏亭亭等人参照附近的地层和测年资料，推算岩芯顶部的沉积物已有约 2.2 万年，最底下约 3.8 万年。"
      ]],
      ["一厘米的标尺旁，泥纹弯了", [
        "翻到 Li 等人的论文第 4472 页，图 4 右边一列画出了泥沙的纹路。先找一厘米长的比例尺，再看最上面的图 4a。几条深浅相间的细纹一起往下弯，弯下去的地方还裂了一条小缝。图 4f 里，浅色的砂往细泥里钻，尖端像一簇火苗。",
        "泥沙还软的时候就受了扰动。研究人员在这根岩芯里分出至少十三种变形，认为强震很可能参与其中。短时间堆上大量泥沙，也能挤弯下面的软泥。单凭这几道弯纹，还数不出古湖经历过几次地震。"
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
    title: "海螺沟，冰面盖上碎石以后",
    summary: "在贡嘎山东坡，海螺沟冰川的下半截灰扑扑的，像一片碎石滩。有的地方，石头替冰挡住了暑气。有的地方，石头却让冰化得更快。",
    place: "hailuo",
    entry: ["hailuo","gongga"],
    sections: [
      ["石堆之间的月牙", [
        "2022 年 7 月，四川在线记者徐莉莎跟随贡嘎山站的冉飞，走到海螺沟一号冰川末端。冰洞口，融水一滴滴落下来。头顶上，碎石不时从冰崖滑落。",
        "2018 年到 2021 年，研究者四次用无人机拍下这段冰舌。摊开航拍图，石堆之间露出的冰壁，有的又直又长，有的弯成半个月牙。",
        "碎石从陡坡上滑下来，露出的冰壁容易理解。冰舌下段还有些冰崖，研究者推测，它们可能原本藏在冰里。流水在冰下穿行，头顶的冰层一旦塌下去，水道的内壁就露了出来。"
      ]],
      ["一厘米和一米", [
        "从冰瀑布往下看，山谷先向东南延伸，又折向东北。冰舌跟着转弯，表面的碎石也大体越铺越厚。上段薄的地方还不到一厘米，到了冰舌尽头，有些地方已经堆了一米多厚。",
        "同样晒一天太阳，薄薄一层深色石子容易吸热，热量传到冰面，冰有时比裸露着化得还快。换成一米多厚的石堆，表面晒得再热，热量也很难在一天内传到底。"
      ]],
      ["入夜以后，热从风里来", [
        "研究者还拿海螺沟一个观测点 2008 年的气象记录做了模拟。那里碎石厚约一厘米，能吸收近九成照上来的阳光。夏季风来了以后，日照弱了，融冰得到的热量反而增加了。多出来的这部分热，大多来自夜里。",
        "暖湿的风贴着冰面吹过。空气把热传给冰凉的石子，水汽遇冷凝成水滴，又放出一份热。隔着一厘米碎石，这两份热都能传给底下的冰。"
      ]]
    ],
    fieldPhotos: {
      1: {key:"hailuo",caption:"一月的海螺沟，积雪盖住了冰舌，左边的山影旁还露出几道深色条纹"}
    },
    sources: [columnSources.iceFirst, columnSources.iceWalls, columnSources.debris, columnSources.iceWind],
    related: ["forest-line-observations","feilai-morning"]
  }, {
    id: "forest-line-observations",
    title: "冰退了四年，石滩上已有小杨树",
    summary: "沿海螺沟往下游走两公里，从零星的树苗走到冷杉林。研究者还往落叶底下挖了一小段。树木在这里扎下根，地上慢慢多出一层东西来。",
    place: "hailuo",
    entry: [],
    sections: [
      ["退冰才四年", [
        "在贡嘎山东坡，顺着海螺沟的河道往上游看，谷底的树林渐渐退到两边，中间露出一大片灰白的石滩。来调查苔藓的研究人员，也把石滩上的小树记了下来。",
        "他们在冰川前方选了七处样地。最近的一处，离当时的冰川约 160 米。到 2019 年，冰离开这块地才约四年，地表大半还光着。零星的苔藓之间，已经有沙棘、柳树和少量杨树苗。"
      ]],
      ["往下游两公里", [
        "冰川退到上游去，越往下游，地面就露得越早。沿河走一段，便能把退冰几年、几十年和一百多年后长出的草木放在一起比较。",
        "离当时的冰川约 400 米，有块地退冰约 39 年，杨树、柳树和沙棘的树冠已经遮住八成多的地面。再往下游，杨树和桦树之间长出了小冷杉。到了离冰川约两公里、退冰约 129 年的样地，林子里主要是冷杉和云杉。"
      ]],
      ["落叶底下还有几层", [
        "另一次调查里，研究者在六处样地各挖了三个半米见方的小坑。先收起还没分解的枯枝落叶，再钻出土芯，看看下面的草木残体烂到了什么程度。",
        "在退冰约 15 年的样地，杨树和柳树都已扎根。落叶底下只找到一层还没烂透的草木残体，平均不到一厘米厚。在退冰约 35 年的样地，这一层底下又多出一层，枝叶分解得更彻底。",
        "单量那层还能认得出草木碎片的有机质。在退冰约 125 年的样地，平均厚度已有 3.6 厘米。两处地表露出来的时间相差 110 年，脚下这一层相差不到三厘米。"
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
      note: "左列为各处退冰年数。每处 3 个样方，青条为均值，红线为均值上下各一个标准差。",
      sourceLabel: "数据来源 · PeerJ，2025，表 1",
      observations: [[15,0.8,0.1],[35,1.1,0.2],[45,1.4,0.2],[57,1.8,0.3],[85,2.3,0.9],[125,3.6,0.8]]
    },
    sources: [columnSources.icePioneer, columnSources.iceSoil],
    related: ["hailuogou-monitoring"]
  }, {
    id: "midui-depths",
    title: "米堆冰川前的湖，哪一头更深？",
    summary: "米堆冰川前，光谢错的湖底有两个深窝。十一年间，湖面扩大到原来的两倍多，水量却有了原来的四倍多。",
    place: "midui-lake",
    entry: ["midui-gate","midui-houses","midui-lake"],
    sections: [
      ["翻过第三道石垄", [
        "计毅彪第三次到米堆，才看见这片湖。头一回碰上下雨，山路泥泞。第二回赶时间，只在国道 318 旁的帕隆藏布江边，用长焦镜头拍下了远处的雪峰。",
        "他在游记里写道，2021 年暮春，车子从国道拐进山谷，沿米堆河往上走。到了谷地敞开的地方，山上两道冰瀑已经看得见了。可要看到湖，还得过村子、穿树林。直到登上第三道碎石垄，他才看见脚下那片泛黄的湖水。",
        "这片湖叫光谢错。冰川留下的碎石堆成一道坝，把水拦在山里。湖的南头接着米堆冰川，北边是下山的水路。"
      ]],
      ["湖底有两处深窝", [
        "2010 年 7 月，研究人员朝湖底发出声波，记下听到回声要等多久。用声波在水里的速度乘上这段时间，就得到声波走过的路程。它跑了一个来回，所以要再除以二，才是水深。那次量了 110 个点，最深的一处在北边，深 14.1 米。",
        "2021 年 7 月，一艘无人船带着测深仪在湖上跑了两条航线，记下四万八千多个水深读数。这一回，测得最深的地方在南边，靠近当时的冰舌，深 34.78 米。",
        "沿着研究人员画出的剖面，从西北往东南看，湖底先凹下去，中间抬高，再凹下去。两次测深都能认出这两个窝。2010 年北边的深。冰舌后退，湖水向南扩展，到 2021 年，南边的窝更深了。",
        "这十一年间，光谢错的水面从 0.22 平方公里扩大到 0.48 平方公里。保持原先的平均水深，水量也只会增加到原来的两倍多。按两次测得的湖底地形来算，研究人员估出的水量却有了原来的四倍多。"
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
      caption: "光谢错两次测深估算的蓄水量 · 万立方米",
      decimals: 0,
      limit: 500,
      step: 100,
      note: "两次都在 7 月测深。研究者用测点推算周围的水深，再按湖底地形估算全湖水量。",
      sourceLabel: "Yanjun Che 等 · 2026 年，依图 5 旁的估算值重绘",
      observations: [[2010,113],[2021,497]],
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    },
    sources: [columnSources.miduiJourney, columnSources.miduiName, columnSources.miduiSounding],
    related: ["ranwu-silt"]
  }, {
    id: "dagu-ice-step",
    title: "达古冰川上，白布底下怎么多了一级台阶？",
    summary: "达古 17 号冰川上，白布底下的冰也在化。等到秋天，布边却多了一道坎。后来换了薄膜，山上的人还得赶在下雪前把膜收走。",
    place: "dagu",
    entry: ["dagu","dagu-tear-lake"],
    sections: [
      ["冰面降了，杆子露得更长了", [
        "2026 年 10 月，达古湖保护站站长列干多站在四川黑水的达古冰川观景台上。隔着泪湖，对面山腰有一块冰高出四周。那是 17 号冰川上连续几年盖过「被子」的地方。",
        "最早给达古冰川盖「被子」的王飞腾，曾为北京冬奥会的赛场研究怎样储雪。有的场地要提前一两个月造雪。他在雪堆上下都加了隔热材料，又想到，雪能这样存，换成山上的冰会怎么样？",
        "2020 年 8 月 5 日，王飞腾和同事们在离冰川末端约 50 米的地方，展开一卷卷两米宽的白色土工布。布边相互搭着，每隔四米拉一道绳，绳子两头系上装了石头的布袋。那天冰面很平，没覆雪。",
        "观测员每隔半个月来量一次插在冰里的杆子。冰面往下降，杆子露出来的一截就变长。十根杆子里，最后能用来比较的有五根，布下只有一根。",
        "白布能把更多阳光反射回去。布下的冰也在化，旁边的裸冰化得更快。到 10 月 17 日，布下的冰面已经比周围平均高出 46 厘米。靠布边的冰又比中间化得多，留下的这级台阶，上窄下宽。",
        "从侧面看，这级台阶近似一个梯形。按这个形状估算，两个多月里，布下少化了约 178 立方米的冰。这次铺了 500 平方米，只盖住了当时这条冰川的百分之一左右。"
      ]],
      ["赶在下雪前，把膜卷起来", [
        "2022 年 8 月，南京大学的研究人员也来到 17 号冰川。这一回铺的是辐射制冷薄膜，可冰雪从 6 月就开始化了。第二年，他们赶在 6 月底上山，雪已经又湿又软，一脚踩下去，能陷到大腿。",
        "再后来，铺膜的日子提前到了 5 月。达古冰川管理局提供的 2025 年 5 月照片里，几个人正俯下身，沿着细长的杆子铺开白色薄膜。",
        "2025 年 9 月 23 日，南京大学的庄立超又上了冰川。他用对讲机招呼大家，从石头压坏的地方开始卷。到中午，大半的薄膜已经卷好，捆在了一起。",
        "新雪要是落在膜上，就很难留在冰川上。先收起膜，让雪直接落在冰面上。等到来年，再把膜盖到雪上。"
      ]],
      ["泪湖边的造雪机", [
        "山上的冰雪化了，水汇进泪湖。王飞腾想把一部分水送回山坡，先用造雪机把水变成雪，再把雪铺回冰川上。",
        "2024 年 9 月 4 日一早，达古冰川管理局十多名工作人员到索道口帮忙。他们把四百多公斤的造雪设备拆开，装进缆车运上山。等工程师重新装好，已经是下午两点左右。",
        "记者胥辉拍下了试机的一刻。木平台上，一团白雾飘过栏杆。那天气温和水温都偏高，工程师只试了机器，教当地人怎么操作。",
        "要是给整条 17 号冰川铺上雪呢？谢宜达等人模拟过一种铺法，每天添 10 厘米人造雪，一年铺 60 天。把新雪一层层摞起来，足有 6 米厚。照模型里的密度，换成同样重的冰，铺在同样大的地方，厚度只有约 2.3 米。这还没扣掉会化去的部分。",
        "把机器运上山只用了一天，年年开动它，还得算设备和供电的开销。在 2026 年 11 月刊出的访谈里，王飞腾说，用泪湖的水给冰川补雪还在计划中。"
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
    title: "斑头雁 2639 号，在纳帕海过了两个冬天",
    summary: "冬天去香格里拉的纳帕海看雁，记住它落脚的那片草滩。明年它再飞回来，还会找这块地方吗？",
    place: "napa",
    entry: ["napa"],
    sections: [
      ["一只雁，两张图", [
        "西南林业大学的孟子文和同事在纳帕海用卫星跟踪斑头雁。在取得有效定位记录的七只雁里，有一只编号 2639，研究人员跟了它两个冬天。",
        "研究者挑出两年中相同的一段日子，从 1 月 28 日到 4 月 26 日。2018 年，2639 号主要在湿地中部活动。2019 年，它偏到了南头。用定位点估出的两年活动范围有一部分重叠，最常去的那片地方却完全错开了。"
      ]],
      ["一个冬天里，湖岸也会挪", [
        "在纳帕海，连隔一个月回来，找雁的地方都可能变。雨季的湖水漫过草地。入秋以后，水往回退，先前泡在水里的草甸渐渐露出来。浅沼和草甸上长的禾草，正是斑头雁的食物。",
        "2018 年 2 月，湖面还有 8.54 平方公里。到 4 月，只剩 5 平方公里，南边的水洼陆续消失，湖岸往北退。论文的 4 月分布图上，三只雁的活动范围也大多挪到了北部。至于 2639 号第二年为什么偏向南边，两年的行踪还解释不了。"
      ]],
      ["等它转一下头", [
        "2022 年到 2023 年的越冬季，研究人员又跟踪了六只斑头雁。从它们白天的定位记录里抽样，平均约有三分之二的点落在草地上。",
        "带着望远镜来，可以把视线从湖心移到草滩。灰身子、白脑袋、黄嘴，先认个大概。然后留在岸上，等它自己转过头去。斑头雁名字里的「斑」，是脑后那两道黑纹。"
      ]]
    ],
    fieldPhotos: {
      2: {key:"napa",caption:"2025 年 5 月的纳帕海。右边，公路贴着山脚走，左边的浅滩把湖水隔成几片"}
    },
    sources: [columnSources.gooseTracks, columnSources.gooseDay, columnSources.gooseHead, columnSources.gooseGrass],
    related: ["wetland-seasons","lugu-shores"]
  }, {
    id: "pedicularis-buzz",
    title: "熊蜂落稳了，怎么还在嗡嗡响",
    summary: "在草甸上听见第二声嗡响，留意一下弯嘴的马先蒿。有些熊蜂落到花上，会咬住花喙，把藏在里面的花粉振出来。",
    place: "yulong",
    entry: ["yulong"],
    sections: [
      ["林间的花长着弯嘴", [
        "玉龙雪山的松林和栎林之间，散着一片片湿草甸。昆明植物研究所的徐鑫、梁欢等人选了其中三片，平均海拔约 3200 米。2016 至 2019 年，每年七到九月，他们都来记录熊蜂访花，四年里一共认出了十二种熊蜂。有些会到马先蒿上采花粉。",
        "有些马先蒿从侧面看特别好认。花的上半部鼓起来，像一顶头盔，前头伸出细细的弯嘴，有的还拐了两道弯。花粉藏在盔里。"
      ]],
      ["咬住这头，花粉从那头出来", [
        "2021 和 2022 年夏天，徐苑卿和同事在丽江、香格里拉选了八种长着花喙的马先蒿。它们都不分泌花蜜。研究者把三台相机架在一起，从上面、侧面和正面拍熊蜂怎样取花粉。",
        "熊蜂用前腿和中腿抱住花喙，一口咬在喙根。它振动胸部的肌肉，整朵花跟着颤起来。遇到一朵大小合身的花，喙尖的小孔刚好对着蜂的肚皮。花粉从孔里抖出来，熊蜂还空着一对后腿，正好把粉拢起来。"
      ]],
      ["换个地方咬呢", [
        "研究者看了 113 段录像。花喙有长有短，熊蜂下口的地方倒很一致，就在细喙连着头盔的位置。",
        "研究者用同一种马先蒿的 12 朵鲜花做实验。用接了振动器的镊子代替蜂嘴。振动频率固定在每秒 300 次，振动速度的峰值也保持一致。镊子从熊蜂爱咬的地方移开一点，喙尖振动的幅度就只剩原来的六成左右。",
        "下回听见这第二声嗡响，看看熊蜂那双后腿。从咬住花到振完，通常只有两到四秒。"
      ]]
    ],
    sources: [columnSources.beeYulong, columnSources.beeForce, columnSources.beeLab]
  }, {
    id: "yushu-otters",
    title: "玉树河边，给水獭铺一小块地毯",
    summary: "玉树人饭后沿巴塘河散步，偶尔能看见欧亚水獭在河里吃鱼。河岸上有些地方砌得又陡又齐整，它要在哪儿上岸歇脚呢？",
    place: "yushu",
    entry: ["yushu"],
    sections: [
      ["涨水后，岸边少了一条路", [
        "巴塘河和扎曲河在结古的街区里会合。2018 年，韩雪松到玉树做水獭调查。天然河岸上散着大块岩石，旁边有成片的石滩。韩雪松发现，水獭连排便也常挑石头尖。水獭靠气味传递消息，有时闻过别的水獭留下的气味，自己也留一份，再回头闻闻。",
        "到了城里，有些河岸的坡面铺着铁丝网，坡脚留有一带平坦的水泥地。夏天水一涨，水泥地淹了。韩雪松说，水獭要从这里过，短短的腿很难在斜着的铁丝网上跑。"
      ]],
      ["先请一只玩具藏狐试镜", [
        "山水自然保护中心的调查员想在这样的河岸给水獭留个歇脚处。他们先用细铁丝和胶条搭出模型，往里摆了一只藏狐玩偶，调试红外相机的角度。后来请来一位做炉子的师傅，用钢板焊出一个箱子，箱子后面也留了半个开口。里面一边衬地毯，另一边衬塑料软垫。",
        "相机先拍到了老鼠。等水獭终于进来，画面里，它贴着铺地毯的那一面蹭来蹭去。"
      ]],
      ["另一个箱子，十次都没进门", [
        "2023 年春天，调查员又在玉树试了一种供水獭繁殖用的巢箱。邓星羽翻看头一个月的录像，箱外有十次水獭来访的记录。多数时候它们只是路过，偶尔停在门口往里看看。那一个月，进过门的还是老鼠。",
        "在巴塘河边散步，从步道上就能找找水面和斜坡之间那一条窄窄的平地。它还露着吗？"
      ]]
    ],
    fieldPhotos: {
      1: {key:"yushu",caption:"七月的结古。右边的河湾两岸，绿树一直排到桥头"}
    },
    sources: [columnSources.otterBox, columnSources.otterTalk, columnSources.otterSpring, columnSources.jieguRivers],
    related: ["jiegu-valleys"]
  }, {
    id: "bipeng-streams",
    title: "毕棚沟，溪底的泥为什么要摊在白纸上？",
    summary: "落进溪里的枝叶，有些顺水漂走，有些沉到水底。顺流往下，溪底每平方米存下来的有机碳会越积越多吗？",
    place: "longwang-hai",
    entry: ["longwang-hai","panyang-lake"],
    sections: [
      ["一平方米溪底", [
        "从理小路转进毕棚沟，先到龙王海，再往上游去磐羊湖。沿途要是遇见林下的浅溪，可以往石缝里瞧瞧。落叶底下，有没有积着一小撮细泥？",
        "2015 年 7 月到 2016 年 8 月，研究人员在毕棚沟海拔 3600 至 3700 米的林子里，选了 15 条常年有水的小溪。每条溪的上、中、下段各划出一块一米见方的溪底，取表层 5 厘米以内的泥。",
        "泥烘干以后，研究人员把它摊在硬白纸板上。取样时混进来的砂砾也有分量，却不含有机碳。衬着白底，一粒粒挑出去，剩下的泥再压散、过筛。"
      ]],
      ["上游和下游，各留住多少", [
        "化验能知道一公斤泥里含多少有机碳。要算一平方米溪底存了多少，还得量出泥层的厚度，称一称一定体积的泥有多重。",
        "对每条溪，研究人员都用上段每平方米的有机碳储量除以下段的储量。这样，每个时段有了 15 个比值，再取平均。",
        "9 至 10 月，这个平均值是 1.79，在五个时段里最高。到了融雪期，降到 1.22，最接近图上两段相等的那条线。单看一条溪，结果也会倒过来，有些溪的下段存了更多有机碳。"
      ]]
    ],
    sources: [columnSources.bipengStudy],
    related: ["lixiao-road"],
    fieldChart: {
      section: 2,
      source: columnSources.bipengStudy,
      caption: "15 条溪的有机碳储量比，逐溪用上段除以下段再取平均",
      decimals: 2,
      limit: 2,
      step: 0.5,
      referenceValue: 1,
      note: "竖线标在 1，两段相等。调查从 2015 年 7 月到 2016 年 8 月，按原图的五个时段分组。",
      sourceLabel: "Hou、Li、Wang、Li、Cao、Yang · 2023 年第 3.3 节与图 5，按均值重绘",
      observations: [["9—10 月",1.79],["积雪期",1.37],["融雪期",1.22],["生长初期",1.32],["生长期",1.43]],
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/"
    }
  }]},
  crafts: {title: "村里的手艺", articles: [{
    id: "nixi-black-pottery",
    title: "汤堆的黑陶壶，先镶花，后熏黑",
    summary: "汤堆村的作坊里，摆着一把酥油茶壶。壶身乌黑，壶面上亮着几小块彩瓷。壶做好以前，得先把小瓷片镶在软泥上。",
    place: "tangdui",
    entry: ["tangdui","nixi"],
    sections: [
      ["半小时做得出茶罐，还烧不得", [
        "沿国道 214 到香格里拉的尼西乡，进了汤堆的作坊，桌上做陶的家什里，有一块木板、一把木尺，还有一把木刀。",
        "云南网记者黄兴能拍下鲁茸恩主给游客做小茶罐的过程。他把泥揉匀，拿木板拍成长条，木尺量一量，再用木刀切开。半个小时，手里已经有了个小罐子。要动火，还得把它搁在阴处晾上几天。",
        "做带花的壶，多一道等不得的工序。汤堆的手艺人格茸汪堆讲过镶瓷的次序。壶身做好，趁泥坯还没干，就把瓷片嵌进去。等坯子阴干，才轮到磨光和烧制。"
      ]],
      ["红泥在烟里变黑", [
        "尼西的手艺人到山林里取土，几种颜色的土可以掺在一起用。按当地一种传统做法，匠人用红胶土和泥，把泥条一圈圈盘起来。烧前，眼前还是一堆红坯。",
        "把干坯码在露天，撒上锯木灰，点着松柴。烟熏进泥坯里，红色一点点变成了黑色。",
        "再回头看作坊里的酥油茶壶。彩瓷镶上去的时候，衬在它周围的那一圈黑还没出现。"
      ]]
    ],
    sources: [columnSources.nixiTeapot, columnSources.nixiClay, columnSources.blackTea, columnSources.nixiShards, columnSources.nixiKiln],
    related: ["heqing-silver","salt-and-caravan-valleys"]
  }, {
    id: "salt-and-caravan-valleys",
    title: "芒康盐井，棚顶刮盐，梁下长盐",
    summary: "从滇藏公路下到澜沧江边，成片的晒盐台一格挨一格，有些格子里横着一道白弧。换到木架底下看，同一块田还在往下长盐。",
    place: "salt",
    entry: ["salt","upper-yanjing"],
    sections: [
      ["上下山的两趟路", [
        "澜沧江东岸的上盐井村以白盐出名，西岸的加达村常出红盐。加达村的盐工守着江边的井，修补盐田却得先往山上爬。山坡上有他们要找的红土。",
        "盐工用柏木搭起架子，架顶铺红土，踩紧，抹平。四边略高，中间微微凹下，恰好盛住一层卤水。",
        "取卤要往反方向走。下到江边，沿台阶走进盐井，能看见卤水从山体的石缝里渗出来。早先，盐工要把卤水一桶桶背上坡。如今有了水泵，顺着管子就能把卤水送进各家的池子。"
      ]],
      ["白弧是刮出来的", [
        "三月至五月是晒盐的旺季。卤水先在池里浓缩，再浇到晒盐台上。等结出盐粒，盐工把它们拢成一道弧，好让水沥出去。",
        "《西藏日报》在加达村记下了一种收法。拿薄木板或薄铁片先刮最上面一层，收起来的盐白得干净。再往下刮，带起一点红泥，盐也就带了色。"
      ]],
      ["梁上挂着的那一茬", [
        "红土踩得再实，也有卤水会渗下去。棚顶上，盐工趁晴天收盐。棚顶下，卤水沿着木梁滴，盐柱从梁上往下垂，地上接住水滴的地方又冒出一截盐笋。",
        "加达村的曲珍说，梁上那一茬要等上好几个月才长一寸，一年只在春节前收一次。"
      ]]
    ],
    fieldReferences: {
      2: ["salt","place"]
    },
    sources: [columnSources.salt, columnSources.saltPans, columnSources.people, columnSources.saltStalactite],
    related: ["baizha-monkeys","jiegu-valleys"]
  }, {
    id: "cizhong-wine-labels",
    title: "酒标上写着茨中，葡萄长在哪个村？",
    summary: "茨中教堂旁就有葡萄架。霄岭酒庄的瓶子上，村名有时小得要凑近看，有时却印得很大。两种字号，各有各的读法。",
    place: "cizhong",
    entry: ["cizhong","cizhong-church"],
    image: "cizhong",
    sections: [
      ["同一个酒庄，两种写法", [
        "在茨中，过桥往西，是一片密密的屋顶。澜沧江沿山脚下切，西岸高出江边的那片缓地上，教堂的钟楼立在葡萄架后面。",
        "酒评人伊恩·达加塔留意到，霄岭酒庄的正牌酒标上有一行小字「Cizhong」。它说的是酒庄所在的村子。瓶子里，可以装着好几个村子的葡萄酿出的酒。",
        "换到同一家酒庄的「风土系列」，村名印得很醒目。这回，顺着名字去找，就能找到种葡萄的村子。"
      ]],
      ["分散在十个村子的秋收", [
        "酒庄负责人在茨中受访时说，起初他们向村民买葡萄。后来改租葡萄园，仍请各家照管自家的藤。有的地块才一亩多。到 2024 年初，他在另一次访谈里说，酒庄已经在十个村子采收。",
        "十个村子里的葡萄园，有的靠近河谷，有的高挂在坡上。采收的时候，葡萄得用手摘，再去梗，装进陶罐里发酵。"
      ]],
      ["同一年，江的两岸", [
        "拿两瓶 2019 年的酒并排放。写着 Tsekou 的那瓶，葡萄来自茨古。另一瓶写着 Rimi，来自日米。酒庄最陡的几片葡萄园，就在日米的山坡上。",
        "站在澜沧江边，面朝下游。日米在左岸，茨古在右岸。"
      ]]
    ],
    sources: [columnSources.wineInterview, columnSources.wineHarvest, columnSources.wineLabels, columnSources.wineChinese, columnSources.winePku],
    related: ["salt-and-caravan-valleys"]
  }, {
    id: "dege-printing-blocks",
    title: "德格印经院，木版上刻错一个字怎么改？",
    summary: "二楼窗边，两个人面对面坐着印经。一张纸揭起来，纸和木版就分了路。",
    place: "dege-press",
    entry: ["dege-press","dege-town"],
    sections: [
      ["先看一双手，再看另一双", [
        "2024 年 8 月，《南方人物周刊》的记者顺着德格县城的缓坡走过早市，来到印经院门口。开门的锣一响，扛着藏纸的工人和前来朝拜的人一起进了院子。",
        "二楼的工匠挨着窗户坐。看一页经书怎样印出来，眼睛得跟着两双手走。一人取来木版，在凸起的字上刷墨。对面的人铺开藏纸，推过裹着布的滚筒，揭起纸页。这时，搭档已经可以换版了。",
        "印好的纸页摞起来，裁齐，沿着边刷上一道颜色。"
      ]],
      ["从一楼的水槽到二楼的晾版处", [
        "在一楼，裁纸和洗木版各有一处地方。洗过的木版拿到楼上晾。摄影记者大食还拍下了工人往版上涂酥油的情景。",
        "有的旧版还得请彭措泽仁动刀。据《四川日报》报道，早年有些木版校对得不够仔细。彭措泽仁修版，第一件事是逐字校读。",
        "找出一个错字，他用刻刀把那一小块木头剜下来。另取一小块木头，刻好正确的字，嵌回原处。"
      ]]
    ],
    sources: [columnSources.degeHands, columnSources.degeRepair, columnSources.degeValley]
  }, {
    id: "laomudeng-names",
    title: "老姆登，唱家谱的人去昆明认音标",
    summary: "江晓春和张晓慧在怒江边走访老艺人，想把一份快要失传的家谱重新唱出来。有位老人曾在书上记下那些名字，夫妻俩却得先弄懂他用的记号。",
    place: "laomudeng",
    entry: ["laomudeng","zhiziluo"],
    image: "laomudeng",
    sections: [
      ["父亲的名，孩子的姓", [
        "2025 年 3 月的一个晚上，老姆登村的江家小院里，江晓春和妻子张晓慧围着火塘，弹达比亚，吹一种叫「几味」的竹口琴，唱起自己写的《老姆登之夜》。",
        "江晓春还向来访的记者讲起另一首歌。怒族的「六十四代家谱」靠歌谣一代代传下来。按他讲的父子联名习惯，父亲的名，到了孩子这一辈就成了姓。听到一个熟悉的名字再出现，两代人就接上了。"
      ]],
      ["老人留在书上的记号", [
        "到夫妻俩想把歌谣找回来时，村里的老人也记不全这串名字了。两人挨家走访老艺人，找来文献比对。江晓春告诉红星新闻记者胡伊文，有位老人曾把家谱记在自己的书上，用的是国际音标。",
        "江晓春去了昆明，找到懂音标的老师，拿书上记下的读音和自己的母语一个个对。复原这首歌谣，夫妻俩花了近两年。后来，江晓春又把它教给学员，带进学校。"
      ]],
      ["火塘边的口弦，八角楼里的口弦", [
        "2026 年春节，人民网记者刘怡、尹馨到老姆登采访。张晓慧回忆，刚把自家的房子改成传习馆时，常有人嫌挤。记者到访时，二楼火塘旁已经有了露天舞台。尹馨拍下了张晓慧吹口弦的样子。",
        "沿山腰往南，到知子罗找一座青灰砖墙的八角楼。这里原来是碧江县图书馆，楼里有一道铁旋梯。同年 2 月，云南网通讯员李旭瑛写到楼里陈列的老照片、怒族麻布和农具。在这些展品里，也能找到一件小乐器，傈僳族的口弦。"
      ]]
    ],
    fieldPhotos: {
      3: {key:"zhiziluo", caption:"从空中看知子罗，旧县城的街道和房屋挤在山坡上"}
    },
    sources: [columnSources.nuNames, columnSources.nuMusic, columnSources.nuStage, columnSources.nuLibrary, columnSources.nuHills],
    related: ["nujiang-villages"]
  }, {
    id: "karuo-jar",
    title: "卡若出土的陶罐，两个肚子各有一套花纹",
    summary: "这只罐子上的黑色，有些是工匠沿着刻痕填进去的，有些是烟熏出来的。要找它出土的地方，得从昌都市区顺着澜沧江往南走。",
    place: "karuo",
    entry: ["karuo"],
    sections: [
      ["一边是折线，一边是菱形", [
        "2025 年 3 月，《西藏商报》记者旦增玉珍从昌都的茶马广场往东走，到了昌都市博物馆。展厅里一只陶罐，口收得窄窄的，往下却鼓出两个相连的肚子。这是件仿制品。",
        "原件藏在拉萨的西藏博物馆。把这只约 19 厘米高的罐子两边比一比，一边的折线接连折出三角形，另一边却是一串菱形。工匠先在陶胎上刻出细槽，再往槽里填朱红和黑色的矿物颜料。",
        "罐身上还留有烟熏的痕迹，出土时就能看见修补过的印记。西藏博物馆的何晓东介绍，专家推测，人们可能在祭祀或宴饮时用过这只罐子。"
      ]],
      ["顺澜沧江去卡若", [
        "看过仿制品的第二天下午，旦增玉珍一行沿国道 214 往卡若走。车窗外，楼房渐渐少了，出现了田地和裸露的红土坡。双体罐就出土在澜沧江边的卡若遗址。",
        "从遗址里的木栈道往下看，记者还能认出半地穴式房屋的石墙和屋里的火塘。"
      ]]
    ],
    sources: [columnSources.karuoWalk, columnSources.karuoPot],
    related: ["jiegu-valleys"]
  }, {
    id: "zhoucheng-knots",
    title: "周城扎染，一朵白花是怎么留在蓝布上的？",
    summary: "在周城村的染坊里，手艺人沿花样一针针缝，染完又一针针拆。凑近看一块方巾，白花的边缘还晕着一圈浅蓝。",
    place: "zhoucheng",
    entry: ["zhoucheng"],
    sections: [
      ["先看墙上，再看手里", [
        "从喜洲镇区往西北，到苍山脚下的周城村。2025 年 11 月，新华社记者胡超在村里的璞真染坊拍下了一面挂满方巾的墙。",
        "一只公鸡立在浅蓝底子上，斜上方有条盘起的蛇。方巾底色有深有浅，勾出鸡冠和蛇身的线条都是白的。",
        "墙下坐着段银妹和段利兰，两个人手里的布也是白的。她们在扎花。针线顺着花样走，线一收，平展的布就拢成了一团团小疙瘩。"
      ]],
      ["蓝布上留白的地方", [
        "胡超这组照片的第 5 张里，段袁把缝扎好的布放进染缸。摊开的布面容易吃进染液，线扎得紧的地方，染液很难渗到里面。线结旁边的褶缝里，染液能钻进去一些，布上便晕开一层层深浅不一的蓝。",
        "漂洗过，还得拆花。在胡超拍的另一张照片里，段银妹和段利兰面前堆着一条条蜷曲的蓝布。缝进去的线拆掉，紧紧攒在一起的布才能展开。那些白花，留的正是布本来的颜色。",
        "还有一种细缝也会吃进颜色。和丈夫一起开这家染坊的段银开告诉《中国旅游报》记者曹燕，她手上长了许多茧，还有裂口。两手往染缸里一浸，染料就顺着那些裂口渗了进去。"
      ]]
    ],
    sources: [columnSources.zhouWorkshop, columnSources.zhouStitches, columnSources.zhouHands, columnSources.zhouFoothills],
    related: ["nixi-black-pottery"]
  }, {
    id: "baizha-monkeys",
    title: "白扎村的猴子尝到了什么？",
    summary: "囊谦的白扎盐场，当地人叫它「白扎擦卡」，意思是「猴子的盐场」。村里人讲起祖先怎么跟着猴子找到盐，故事有两个版本。一个要尝泉水，一个得舔红土。",
    place: "baizha-village",
    entry: ["baizha-village","baizha-salt","bamai"],
    sections: [
      ["深红的卤水，雪白的盐", [
        "沿着白扎盐场的木栈道往前看，右手边的盐畦排成几行，一道道弧形的池沿泛着白。",
        "从空中看，白扎村的房屋和公路在画面左边。中间的盐畦分成方格，右边是一片挨得紧紧的圆池。",
        "2024 年 6 月 26 日，《青海日报》记者余晖沿小路往坡上走。有的盐畦还空着，露出棕红的泥。有的刚注进卤水，在太阳底下闪着光。还有的已经晒干，亮白的盐粒结成了片。",
        "光看水色，猜不准收上来的是红盐还是白盐。第二年，中国西藏网记者拍下了盐工江羊巴桑做白盐的过程。他面前的卤水是深红褐色，刚制出来的盐却是雪白的。"
      ]],
      ["盐泉和红土，盐工都用得上", [
        "余晖记下的传说里，猴子常聚在一处喝泉水。人也去尝，才尝出了咸味。青海新闻网记者孔令磊记下的却是另一种讲法。猴子凑到一块儿，是在舔红土。",
        "盐工从盐泉里取卤。至于红土，白扎村的布扎西告诉记者，早年囊谦人用红黏土垫盐畦的底。晒盐时，黏土混进了盐粒里，盐就带上了一点红。",
        "白扎村西南，同在白扎乡的巴麦村就坐落在白扎林场里。2024 年 8 月 3 日下午，《青海日报》记者跟着巴麦村的久安，沿白扎林场的山路往前走。几十只藏猕猴从林子里跑了出来，三五成群地在草地上晒太阳。"
      ]]
    ],
    fieldReferences: {
      1: ["baizha-village","place"]
    },
    sources: [columnSources.baizhaLens, columnSources.baizhaFields, columnSources.baizhaHands, columnSources.baizhaSalt, columnSources.baizhaForest, columnSources.baizhaMacaques],
    related: ["salt-and-caravan-valleys"]
  }, {
    id: "jikayi-stones",
    title: "丹巴古碉，门边的石缝为什么总在拐弯？",
    summary: "浙江游客李宥进了丹巴基卡依村的一座古碉。顺着独木梯往上爬，他留意到了手边的墙。大小不一的石头，怎么能挨得这么紧？",
    place: "jikayi",
    entry: ["jikayi","zhonglu"],
    sections: [
      ["台阶凿在木头上", [
        "2026 年 12 月 9 日，李宥在丹巴体验完模拟考古，接着去了基卡依村的一座古碉。里面很窄，主人拥初让他先看自己怎么上楼。",
        "在四川在线记者张立峰拍的照片里，拥初一手扣住了斜靠在墙边的一根粗木头。顺着手往下看，木头上隔一段就凿去一块，留出一小截平面，正好落脚。",
        "李宥后来跟记者说，爬起来才知道碉有多高。再看里面的墙，一块石头贴着一块，几乎找不出空隙。"
      ]],
      ["追着一条石缝往上看", [
        "换到门外看。门框两旁，大块的石头扁扁地压在一起，中间夹着小石片。挑一条竖缝往上找，没走多远，就碰到了横在上面的一块石头。",
        "这是丹巴石匠砌墙的手法。先挑石头，把不平的地方劈掉，磨平。往上垒的时候，上下两层的石缝要错开，空隙里填上黏土。到了两面墙相接的转角，还要嵌进一块厚重的石头加固，叫「过江石」。",
        "基卡依村的石匠其米巴丹从十九岁起就补碉楼、建碉房。他的铁锤一头圆，另一头扁，收成楔形。还有一对撮泥板，可以用木板做，也可以用牛扇骨做。",
        "村里改建民居，也请其米巴丹来看新墙。就在李宥来访前近两个月，《四川日报》记者看见他蹲在一堵新砌的石墙前。年轻工匠在旁边看着。他提起铁锤，轻轻一敲，石墙发出一声闷响。"
      ]]
    ],
    sources: [columnSources.jikayiVisit, columnSources.jikayiTools, columnSources.jikayiCorner, columnSources.jikayiMason, columnSources.jikayiHammer],
    related: ["shaxi-paving","tongle-roofs"]
  }, {
    id: "heqing-silver",
    title: "新华村，银匠左手里的那把刀",
    summary: "鹤庆新华村的银器铺里，小锤叮叮地响。看李耀华刻手镯，锤子每落一下，先碰到的是他左手里的錾刀。",
    place: "heqing-xinhua",
    entry: ["heqing-xinhua"],
    sections: [
      ["一朵祥云怎么刻出来", [
        "《人民日报》记者叶传增见过李耀华刻手镯。左手拿錾（zàn）刀，右手拿锤，锤子敲在刀上，刀尖沿着银面一点点挪，一朵祥云就出来了。",
        "李耀华自己做錾刀。2024 年云报的记者去采访时，他常用的只有四五把，手头最多时却有一百多把。"
      ]],
      ["两厘米长的金鱼", [
        "在上海学做首饰时，李耀华得把花纹刻得很细。拿他举的例子来说，手镯上的一条金鱼，鱼身只有两厘米长，鳞片却要一片片看得清。",
        "他常用的两把錾刀，直径都不超过 5 毫米。一把叫斜剖錾，既能走直线，也能拐弯。另一把叫龙鳞錾，刀头做成了鳞片的形状，能刻龙鳞，也能刻鱼鳞。"
      ]],
      ["银壶上的牡丹", [
        "李耀华拿出一把银壶给记者看。壶身上鼓起一朵牡丹，花瓣有高有低，中间的花蕊是用黄金做的。",
        "这门手艺叫「镶錾」。先在器物表面开槽，往槽里填进金属。镶完了，还要在上面用錾刀一道道敲，才有了花瓣的起伏。"
      ]]
    ],
    sources: [columnSources.heqingChisels, columnSources.heqingPeony],
    related: ["nixi-black-pottery"]
  }, {
    id: "tongle-roofs",
    title: "同乐老寨，屋顶上为什么压着石头？",
    summary: "在同乐，站在巷子里就能看清木屋顶。秋收时，已经搬了家的村民还会回老屋做饭。",
    place: "tongle",
    entry: ["tongle"],
    sections: [
      ["石阶巷里的屋顶", [
        "德钦县叶枝镇的同乐老寨，建在澜沧江东岸一面朝南的山坡上。房子挨得紧，一条条陡峭的石阶巷从中间穿过。",
        "肖勤在《人民日报》上记下了巷子里的高低变化。刚才还在一间木楞房的火塘边看老人编麦秆，走了十几级台阶，眼前已是黑黝黝的木片屋顶。",
        "这里的老屋拿木板当瓦。村民在斜屋顶上铺好木板，用木藤或竹条拴住，再压上石块，免得大风掀走木板。",
        "再看墙角。筑墙的圆木横着垒，两端凿出凹凸的接口，和另一面墙伸来的圆木扣在一起。"
      ]],
      ["玉米棒进屋，玉米秆留在寨外", [
        "2024 年秋收时，《浙江日报》记者陈黎明等人在同乐见到村民从山坡上背回一袋袋玉米棒。有些人家已经搬进新房，空下来的木楞房就当了临时粮仓。",
        "为了防火，村里把粮草架挪到了寨外的路边，分散存放玉米秆和麦秆。",
        "村民汉英已经住进了新房。记者见到她时，她正在自家的老木楞房里炒猪肉，等着招待来帮忙收玉米的乡亲。"
      ]]
    ],
    sources: [columnSources.tongleSlope, columnSources.tongleSteps, columnSources.tongleHarvest],
    related: ["jikayi-stones"],
    fieldPhotos: {
      1: {key:"tongle", caption:"从沟对面望向同乐，前排屋脊几乎和后排墙脚齐平"}
    }
  }, {
    id: "engansiluo-baseballs",
    title: "怒江边，跟着妻子学缝棒球",
    summary: "南花妞刚学缝球时，丈夫还嫌她瞎折腾。后来，他每天早到车间一个钟头，练她教的针法。",
    place: "engansiluo",
    entry: ["engansiluo"],
    image: "engansiluo",
    sections: [
      ["临街的阳台", [
        "路口的芭蕉树上挂着一大串青果。顺着弯道看过去，一栋楼接着一栋，阳台朝着街。",
        "这里是泸水市称杆乡的恩感思落社区。人们从山沟里搬到怒江边，敬老院和幼儿园成了邻居。2020 年，为了让不方便出远门的人也能在家门口干活，社区办起了缝棒球的车间。"
      ]],
      ["「南师傅」的徒弟", [
        "南花妞是头一批学员。她记得，起初手上拿不准该使多大劲，手指很容易划伤。一天下来，缝出的球没几个合格。练了几个月，工友们开始叫她「南师傅」。",
        "丈夫褚四华原先在外地干建筑。后来他做了手术，干不了工地上的重活。南花妞便手把手教他缝球。",
        "褚四华记得，自己刚缝出来的线总是歪的。下了班，他还要拿个样品来，照着上面的线迹琢磨。",
        "怒江大峡谷网 2025 年 11 月的一篇报道，写到这间六十多平方米的车间。两口子并肩坐在操作台前，各缝各的球。"
      ]]
    ],
    sources: [columnSources.engansiluoWorkshop, columnSources.engansiluoHomes],
    related: ["zhoucheng-knots"]
  }, {
    id: "xiaojin-stitches",
    title: "小金的挑花，不画底稿怎么下针？",
    summary: "一朵花绣好，翻过布来，背面也有花。李琼坪一家做衣裳的手艺传了四代。到了她这一辈，一群陪孩子念书的母亲也成了她的学生。",
    place: "xiaojin",
    entry: ["xiaojin"],
    sections: [
      ["从袖口看到布背面", [
        "沿理小路从大二普下山，就进了结斯沟。2024 年 10 月，川观新闻记者走到沟里的向花村，街道改造快完工了。街边一排藏房上，除了祥云，还有别斯满服饰的图案。",
        "别斯满是小金县结斯乡一带的嘉绒藏族服饰。上衣的领口、袖口和下摆都可以绣上彩边。小金的绣样里有云纹和羊角花，也有雪山和牦牛。",
        "有一种绣法叫挑花。绣娘可以不在布上画底稿。图样记在心里，下一针该落在哪里，就数布上横竖交织的经线和纬线。绣好了翻过来，背面也能成图，连线头都看不见。"
      ]],
      ["楼上学，楼下照着样品做", [
        "出结斯沟，在陈麻子桥一带转向西，顺着沃日河下行，就到了小金县城。李琼坪是结斯乡王家寨村人，她和小金县妇联一起，在县城办起了一间工作室。",
        "李琼坪记得，曾祖母、祖母、母亲都会绣。家里靠这门手艺吃饭，以前不教外人。2014 年前后，她到马尔康一所特殊教育学校教人做别斯满服饰。来学的是学生的母亲。她们守在学校附近照顾孩子，几乎没有收入。李琼坪说，从那时起，她就想多教些人。",
        "2025 年 8 月 26 日，乐山师范学院的学生来拜访李琼坪。那天下午，他们跟她学了另一种针法，叫插针绣。",
        "川观新闻 2026 年 1 月的报道里，县城工作室有六名学徒。从日尔乡来的周开梅一边学，一边带着还没上学的小儿子。靠墙的展柜里摆满了绣样。下楼就是工坊，几十个人正照着样品做。",
        "李琼坪教过的绣娘，还把花绣到了酒店的枕头和拖鞋上。四姑娘山景区附近的小摊上，也有她们做的香包和腰带。"
      ]]
    ],
    sources: [columnSources.xianghuaStreet, columnSources.jiesiDress, columnSources.xiaojinStitches, columnSources.roadValleys, columnSources.woriValleys, columnSources.xiaojinSchool, columnSources.xiaojinApprentices],
    related: ["zhoucheng-knots"]
  }]}
};
