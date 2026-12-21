const placeConnections = {
  siguniang:[
    ['maobiliang','到猫鼻梁，隔谷辨认幺妹峰'],
    ['siguniang-changping','转到西侧，沿长坪沟看山壁']
  ],
  'siguniang-da':[['siguniang-er','沿山脊北上，找大峰与二峰之间的鞍部']],
  'siguniang-er':[['siguniang-san','向北看三峰，比较两座峰顶的轮廓']],
  'siguniang-san':[['siguniang','沿山脊往北，看幺妹峰隆起的山壁']],
  'siguniang-haizi':[['siguniang-changping','转到四峰西侧，比较长坪沟的宽谷底']],
  'siguniang-changping':[
    ['siguniang','从木骡子向东找幺妹峰'],
    ['shuangqiao','翻过西侧山脊，比较双桥沟的宽谷底']
  ],
  shuangqiao:[
    ['siguniang-changping','向东看长坪沟的木骡子草甸'],
    ['longzhucuo','沿双桥沟向北，找隆珠措水中的枯树']
  ],
  longzhucuo:[['shuangqiao','沿双桥沟向南，看两侧陡坡间的宽谷底']],
  'siguniang-town':[
    ['siguniang-changping','沿长坪沟向北，找木骡子草甸'],
    ['maobiliang','换到猫鼻梁，隔着河谷望幺妹峰']
  ],
  maobiliang:[
    ['siguniang-changping','到长坪沟的木骡子，近看幺妹峰西壁'],
    ['siguniang-town','到西北面的四姑娘山镇，看河谷里的台地']
  ],
  'balang-pass':[
    ['maobiliang','转到西北坡的猫鼻梁，隔谷辨认四姑娘山'],
    ['siguniang-town','往西北看四姑娘山镇，找山路落到谷底的地方']
  ],
  'longwang-hai':[['panyang-lake','向毕棚沟上游看磐羊湖背后的雪峰']],
  'panyang-lake':[
    ['longwang-hai','顺沟向东北，看龙王海两岸的森林和峭壁'],
    ['siguniang-changping','转到南侧的长坪沟，比较木骡子草甸的谷底']
  ],
  gongga: [
    ['zimei-pass', '从子梅垭口望主峰'],
    ['hailuo', '看东坡的海螺沟冰川']
  ],
  // Follow named summits, saddles and glacier valleys in content/gongga-group.js.
  xiaogongga:[['jiazi','向东南看嘉子峰与小贡嘎之间的山脊']],
  jiazi:[
    ['riwuqie','向西南找嘉子峰与日乌且峰之间的鞍部'],
    ['edgar','转向东南，找山脊另一端的爱德嘉峰']
  ],
  riwuqie:[['reddomain','往西南看勒多曼因，比较两座峰顶的轮廓']],
  reddomain:[['daddomain','沿山脊向南，看勒多曼因与达多曼因之间的起伏']],
  daddomain:[['gongga','向东南看达多曼因与贡嘎主峰之间的高差']],
  edgar:[['zhongshan','往南看贡嘎主峰东北面的中山峰']],
  zhongshan:[['gongga','隔着冰川谷地，向西南看贡嘎主峰']],
  longshan:[['gongga','往西北看龙山和贡嘎主峰之间的山脊']],
  'zimei-pass': [
    ['yaha-pass', '换到雅哈垭口，从西北看贡嘎'],
    ['hailuo', '转到东坡看海螺沟冰川']
  ],
  'yaha-pass': [
    ['zimei-pass', '换到子梅垭口，从西南看贡嘎'],
    ['zesangla', '退到西北面的泽桑拉，比较望向贡嘎的距离']
  ],
  zesangla:[['yaha-pass','换到更近的雅哈垭口，找贡嘎前方的山脊']],
  'juli-platform':[['yaha-pass','移到雅哈垭口，同样向东南看贡嘎主峰']],
  'minor-rock':[['zimei-pass','换到子梅垭口，从贡嘎西南侧看主峰']],
  'yulongxi-pass':[['zimei-pass','往南到子梅垭口，找山脊对面的贡嘎主峰']],
  // The lake, its view of Gongga (a group member) and the pass are separate destinations.
  lenggacuo:[
    ['lengga','从冷嘎措湖畔望贡嘎主峰'],
    ['lenggacuo-pass','找湖西山脊上的冷嘎措垭口']
  ],
  lengga:[
    ['lenggacuo','拉近看冷嘎措的湖岸轮廓'],
    ['zimei-pass','换到子梅垭口，从西南看贡嘎']
  ],
  'lenggacuo-pass':[['lenggacuo','向东看山脊下的冷嘎措湖盆']],
  hailuo: [
    ['yanzi', '向北看燕子沟冰川'],
    ['gongga', '回望贡嘎主峰']
  ],
  yanzi:[
    ['hailuo','向南看海螺沟，比较两条东坡冰川谷'],
    ['yajiageng','向东北看雅家埂红石滩，找林间的碎石河床']
  ],
  dagong:[
    ['xiaogong','向东北看小贡巴冰川，比较两条西坡冰川的走向'],
    ['hailuo','转到贡嘎东坡，看海螺沟冰舌下段的碎石']
  ],
  xiaogong:[['dagong','转向西南，看大贡巴冰川下段的碎石']],
  moxi:[
    ['hailuo','沿海螺沟往上游，找山林间的冰舌'],
    ['yajiageng','往西北看雅家埂红石滩，比较两处谷底的宽窄']
  ],
  yajiageng:[['moxi','向东南看磨西古镇，找河谷间的台地']],
  // Compare the western and southwestern lines of sight in content/viewpoint-relations.js.
  yala:[
    ['yunrao-yala','从云绕雅拉向东看主峰'],
    ['balang-shengdu','从八郎生都隔着草甸望雅拉']
  ],
  yuzixi:[['ge-di-la-mu','换到东北侧的格底拉姆，看雅拉旁的雅姆雪山']],
  'ge-di-la-mu':[['yuzixi','换到西南侧的鱼子西，看雅拉峰前的山脊']],
  'yunrao-yala':[
    ['balang-shengdu','换到西南侧的八郎生都，看山脊的轮廓怎样变'],
    ['yala-youcuo','转到雅拉北坡，找山脚下的雅拉友措']
  ],
  'balang-shengdu':[
    ['yala','靠近雅拉主峰看两侧山脊'],
    ['yunrao-yala','从西侧的云绕雅拉再看同一座峰']
  ],
  'yala-youcuo':[['yala','沿湖南侧的陡坡向上看雅拉主峰']],
  tagong:[
    ['tagong-monastery','向南找镇上院墙围起的塔公寺'],
    ['muya-stupa','看草原上的木雅金塔和远处的雪山']
  ],
  'tagong-monastery':[['muya-stupa','向东偏北看街巷外草地上的木雅金塔']],
  'muya-stupa':[
    ['yala','越过草原东侧的山梁，找雅拉主峰'],
    ['tagong-monastery','向西偏南看镇中密集的屋顶和塔公寺']
  ],
  bamei:[
    ['moshi','向东南看墨石公园里石林和草地的交界'],
    ['daofu','沿公路向西北，到道孚看鲜水河拐弯的地方']
  ],
  moshi:[
    ['bamei','向西北找山脚下的八美镇'],
    ['tagong','向南到塔公草原，比较石林与草丘的轮廓']
  ],
  daofu:[['luhuo','溯鲜水河到炉霍，找达曲和泥曲的交汇处']],
  luhuo:[
    ['daofu','顺鲜水河到道孚，看街巷怎样伸入山沟'],
    ['garze-town','向西北到甘孜县城，比较雅砻江边开阔的滩地']
  ],
  kangding:[
    ['zheduo-pass','沿折多河往上游，找折多山垭口的盘山路'],
    ['muge','转入雅拉河上游，看木格措的湖盆']
  ],
  'zheduo-pass':[
    ['kangding','到东侧的康定老城，找两条河交汇的地方'],
    ['xinduqiao','向西看新都桥开阔的谷底']
  ],
  'zheduo-lookout':[['zheduo-pass','到折多山垭口，看公路怎样越过山脊']],
  xinduqiao:[
    ['waze','沿谷向东到瓦泽村，看房屋与田块怎样相间分布'],
    ['juli-platform','到镇南的居里寺垭口观景平台，向东南望贡嘎']
  ],
  waze:[['jiagenba','往南到甲根坝，比较两处耕地在谷底铺开的宽度']],
  jiagenba:[['zesangla','从谷底转到东南面的泽桑拉，在山脊草甸上望贡嘎']],
  muge:[
    ['qisehai','沿沟向东北，看七色海弯曲的湖岸'],
    ['honghaizi','越过西北侧的山脊，看草地上的红海子']
  ],
  qisehai:[['muge','沿沟向西南，看木格措开阔的湖面']],
  honghaizi:[['muge','越过东南侧的山脊，比较木格措的湖盆大小']],
  danba:[
    ['jiaju','沿大金川向北，看甲居藏寨怎样铺上山坡'],
    ['zhonglu','转向小金川，找中路藏寨的田块和屋舍']
  ],
  jiaju:[
    ['danba','顺大金川向南，在丹巴找两河交汇处'],
    ['barkam','到大金川上游的马尔康，看梭磨河两岸狭长的街区']
  ],
  barkam:[['danba','沿水系向下游，到丹巴看大金川与小金川汇合']],
  zhonglu:[['danba','向西看丹巴县城的街道怎样沿河弯转向']],
  dangling:[['hulu-hai','沿村西南的山谷向上，找葫芦海曲折的湖岸']],
  'hulu-hai':[['dangling','顺谷向东北，看党岭村周围的山坡']],
  'garze-town':[
    ['garze-monastery','到城北山坡，看甘孜寺与河谷的高差'],
    ['xinlong','顺雅砻江到新龙，看谷壁怎样逼近街区']
  ],
  'garze-monastery':[['garze-town','向南看甘孜县城和雅砻江边的滩地']],
  xinlong:[
    ['garze-town','溯雅砻江到甘孜县城，看江边开阔的滩地'],
    ['yajiang','顺江到雅江县城，看两岸山脚下狭长的街区']
  ],
  yajiang:[
    ['jianziwan-pass','向西看旧公路怎样爬上剪子弯山垭口'],
    ['xinlong','溯雅砻江到新龙，看街区如何伸进支沟']
  ],
  'seda-town':[['seda','转向东南的喇荣沟，看僧舍怎样从沟底排到山坡']],
  seda:[['seda-town','向西北看色达县城，比较谷底街区与坡上僧舍']],
  'jianziwan-pass':[['yajiang','向东看雅江县城，找江岸和山脚间的街道']],
  'cuopu-temple':[
    ['cuopu-lake','向西南看措普湖与岸边树林的分界'],
    ['cuopu-sisters','从寺院前的空地往南看，找林间的姊妹湖']
  ],
  'cuopu-lake':[
    ['cuopu-sisters','移到北岸，找树林里的两片小湖'],
    ['cuopu-temple','越过东北岸的树林，找山脚下的措普寺']
  ],
  'cuopu-sisters':[
    ['cuopu-temple','向东北找措普寺，看树林在哪里让出空地'],
    ['cuopu-lake','向南看措普湖，比较大湖与小湖的岸线']
  ],
  salt:[['zhuka-village','沿澜沧江上溯到竹卡村，找跨江的桥']],
  'zhuka-village':[
    ['qamdo-town','上溯到昌都，找扎曲与昂曲的汇流处'],
    ['salt','顺江到芒康盐井，看晒盐台怎样架在坡上']
  ],
  'sanjiang-angsai':[['qamdo-town','沿扎曲往下游，到昌都看两河交汇']],
  'qamdo-town':[
    ['sanjiang-angsai','沿扎曲上溯到昂赛，比较上游峡谷与城中的河谷'],
    ['zhuka-village','沿澜沧江到竹卡村，找江岸边的村落']
  ],
  'yangtze-first-bend':[['tiger','顺金沙江到虎跳峡，看江面怎样收进陡坡之间']],
  kawagebo:[['mingyong','沿卡瓦格博东坡向下，找明永冰川的冰舌']],
  bing:[['ugong','顺怒江到贡山县城，找河岸与山脚之间的街区']],
  ugong:[['naba','沿江向南到普拉底，看房屋聚在河谷的哪一侧']],
  naba:[['fugong','向下游看福贡县城，比较街区沿江延伸的长度']],
  chola:[['yulongcuo','往东北看雀儿山脚下的新路海，找伸入山谷的湖岸']],
  yulongcuo:[['chola','转向西南，看雀儿山主峰周围的冰川谷地']],
  // Follow the same valley and its opening to the grassland in the Genyen group.
  genie:[
    ['lenggu','向东北找山谷里的老冷古寺'],
    ['genie-eye','往东看格聂之眼，找草甸上的近圆形小湖']
  ],
  lenggu:[['lenggu-new','往东南看新冷古寺，比较两座寺院所在的谷底宽度']],
  'lenggu-new':[['genie','向西看格聂峰东侧伸向谷地的山脊']],
  'genie-eye':[
    ['genie','从草甸向西看格聂峰，找山坡抬升的地方'],
    ['naiganduo','向西南找草甸旁的乃干多村']
  ],
  naiganduo:[['genie-eye','往东北找格聂之眼，比较湖面和村落的大小']],
  xiazetong:[['genie-eye','转到西南面的格聂之眼，找草甸里的水面']],
  'yilaka-pass':[['xiazetong','往西南看下则通的房屋怎样排在谷地里']],
  // Valley and slope relationships from content/other-peak-groups.js.
  'litang-monastery':[['letong','往西南看勒通古镇，找山脚下的密集街巷']],
  letong:[
    ['litang-monastery','向东北看长青春科尔寺，找镇外山坡上的屋顶'],
    ['daocheng','沿理亚路向南，看稻城县城所在的宽谷']
  ],
  daocheng:[['shangrila-town','向南到香格里拉镇，比较两处谷底的宽窄']],
  'shangrila-town':[['yading-village','再往南，到亚丁村看半山的田地和屋舍']],
  'yading-village':[
    ['chonggu','往东南看冲古草甸，比较山坡和谷底的平地'],
    ['xian','向南找仙乃日的北坡']
  ],
  milk:[
    ['yading-five-color','越过东北侧的山坡看五色海'],
    ['yang','向东南看牛奶海旁的央迈勇']
  ],
  'yading-five-color':[
    ['milk','向西南找山坡另一侧的牛奶海'],
    ['xian','向北看仙乃日宽缓的峰顶']
  ],
  xian:[['pearl','到北坡山脚找珍珠海'],['yang','比较央迈勇尖削的峰顶']],
  yang:[['milk','到西北侧看牛奶海的湖盆'],['xianuo','向东看夏诺多吉的岩壁']],
  xianuo:[['luorong','往西看洛绒牛场，找雪峰之间的谷底草甸']],
  luorong:[
    ['chonggu','顺谷向北，到冲古草甸看溪水绕出的弯'],
    ['yang','向西南找草甸尽头的央迈勇']
  ],
  pearl:[['chonggu','向东北看冲古草甸'],['xian','从湖边向南看仙乃日北坡']],
  chonggu:[
    ['chonggu-temple','看草甸西侧山坡上的冲古寺'],
    ['luorong','沿谷向南到洛绒牛场，比较两处草甸旁的谷壁']
  ],
  'chonggu-temple':[['pearl','向西南找山脚下的珍珠海']],
  // Compare lake margins using the landscape notes in the atlas catalogue.
  shudu:[['bitahai','向南看碧塔海狭长的湖盆']],
  bitahai:[['shudu','到属都湖比较湖岸与森林的交界']],
  napa:[['lashihai','比较拉市海低平湖盆中的浅水与湿地']],
  lashihai:[['napa','到纳帕海看季节性湿地的湖盆']],
  dagu:[['dagu-tear-lake','向东南找冰川旁的泪湖']],
  'dagu-tear-lake':[['dagu','向西北看达古 17 号冰川的冰面']],
  diexi:[['songpan','沿岷江向上游，看河水穿过松潘古城']],
  songpan:[['chuanzhusi','沿岷江向北，到川主寺镇看河谷分岔']],
  chuanzhusi:[
    ['huanglong','越过东侧的山岭，看黄龙沟的钙华彩池'],
    ['jiuzhai','向东北到九寨沟口，沿沟向上找湖泊']
  ],
  huanglong:[
    ['huanglong-five-color','向上游看黄龙古寺旁的五彩池'],
    ['zhengyan-pools','向下游看争艳池里弯曲的池埂']
  ],
  xuebaoding:[['huanglong','转到雪宝顶北侧，找黄龙沟里的钙华池群']],
  'huanglong-five-color':[
    ['huanglong-temple','找池群北侧的黄龙古寺'],
    ['zhengyan-pools','顺黄龙沟向下，看争艳池怎样沿沟底铺开']
  ],
  'zhengyan-pools':[['huanglong-five-color','向上游看五彩池一级级抬升的池埂']],
  'huanglong-temple':[['huanglong-five-color','看寺后沿坡面铺开的五彩池']],
  // Group notes, sections, observation sources and coordinates: content/travel-groups.js.
  tangke:[['zoige-yellow-river-bend','到镇北的九曲黄河第一湾，找白河入河口']],
  'zoige-county':[
    ['zoige-dazha-monastery','向东北找达扎寺，看寺院和县城街区怎样相接'],
    ['zoige-flower-lake','向北看花湖，找草原上水面与湿草甸的交界']
  ],
  'zoige-dazha-monastery':[['zoige-county','向西南看若尔盖县城，找寺院外的街区']],
  'zoige-flower-lake':[['zoige-yellow-river-bend','往西南看黄河第一湾，比较湖滨湿草甸和河弯内侧的草滩']],
  'zoige-observation':[['zoige-flower-lake','转向东北面的花湖，比较河弯和湖岸旁的草滩']],
  'zoige-yellow-river-bend':[
    ['zoige-observation','从法螺观景台看两河汇流'],
    ['tangke','沿白河向南找草原上的唐克镇']
  ],
  jiuzhai: [
    ['jiuzhai-shuzheng','沿树正沟看阶梯般的树正群海'],
    ['nuorilang','到诺日朗看两条支沟在哪里汇合']
  ],
  'jiuzhai-shuzheng': [
    ['jiuzhai-rhinoceros','向上游看犀牛海，比较整片湖面与一串小湖']
  ],
  'jiuzhai-rhinoceros': [
    ['nuorilang','继续向上游看诺日朗瀑布']
  ],
  nuorilang: [
    ['nuorilang-lookout','从谷地另一侧看诺日朗瀑布'],
    ['five-flower-lake','沿日则沟去看五花海']
  ],
  'nuorilang-lookout': [
    ['nuorilang','靠近看瀑顶与上游湖群'],
    ['long-lake','转入则查洼沟，看狭长的长海']
  ],
  'long-lake': [
    ['jiuzhai-five-color','向北看五彩池，比较两片水面的大小']
  ],
  'jiuzhai-five-color': [
    ['five-flower-lake','换到日则沟，比较五花海的湖岸'],
    ['huanglong-five-color','同叫五彩池，去黄龙看成片的钙华池群']
  ],
  'jiuzhai-pearl-shoal': [
    ['jiuzhai-mirror','顺流而下，看瀑布下游平缓的镜海']
  ],
  'jiuzhai-mirror': [
    ['nuorilang','沿日则沟回到诺日朗汇流处'],
    ['arrow-bamboo','向上游看箭竹海，比较两片狭长的湖面']
  ],
  'arrow-bamboo':[['jiuzhai-panda','沿日则沟向北，看下游的熊猫海']],
  'five-flower-lake': [
    ['jiuzhai-panda', '沿日则沟向上游看熊猫海'],
    ['jiuzhai-pearl-shoal','向下游看珍珠滩瀑布的弧形崖缘']
  ],
  'jiuzhai-panda': [
    ['five-flower-lake', '沿日则沟向下游看五花海'],
    ['jiuzhai-mirror','沿日则沟比较镜海狭长的湖面']
  ]
};

// A section can offer a concrete observation on the same map.
const articleObservations={
  'lancang-confluence':{
    1:['sanjiang-angsai','到昂赛看扎曲的河弯','沿着河道看，河弯内侧的平地怎样从一岸换到了另一岸？'],
    2:['qamdo-town','在昌都找两河交汇处','沿两条河之间的街区往南看，在街区收窄的尽头，找两条河合成一条的地方。']
  },
  'cuopu-sisters':{
    1:['cuopu-lake','沿措普湖东岸找北边的树林','南岸外是开阔的草坝，东岸的林带一路延伸到湖的北端。'],
    2:['cuopu-sisters','在林间找姊妹湖','先找靠近大湖的那片水面，再向东北越过树林，找小得多的另一片。']
  },
  'siguniang-ridge':{
    1:['maobiliang','到猫鼻梁看幺妹峰的方向','虚线指向照片中最左边的峰尖。沿线望过去，观景台和主峰之间还隔着山脊。'],
    2:['siguniang-changping','沿长坪沟看幺妹峰西壁','从木骡子草甸平坦的谷底向东看，找山坡突然变陡的地方。']
  },
  'muge-lakes':{
    1:['qisehai','到七色海看弯曲的湖岸','从上方沿水面看，找出山脚伸进湖里的那一侧。'],
    2:['muge','看木格措的出水方向','把视线移到湖面东北角，找两侧山坡之间通往下游的缺口。']
  },
  'yading-meadows':{
    1:['luorong','看洛绒牛场两侧的谷壁','从草地向两边看，找出平缓的谷底与陡坡相接的两条线。'],
    2:['chonggu','顺谷到冲古草甸','沿溪谷找两侧山脚靠拢的地方，比较这里和草甸上留给溪水绕弯的空间。']
  },
  'what-is-hengduan':{2:['jiuzhai','定位九寨沟','九寨沟位于岷山山地。沿两侧山脊往沟里看，湖泊和瀑布就藏在山岭之间。']},
  'tiger-leaping-gorge':{2:['tiger','看虎跳峡两侧的山脊','从金沙江往两侧看，先找紧贴江面的陡坡，再看坡顶与远处雪峰之间还隔着几道山脊。']},
  'river-capture-evidence':{1:['yangtze-first-bend','到石鼓看长江第一湾','沿江面追踪今天的转弯。要知道江水从前流向哪里，还得去河谷外找沉积物。']},
  'mountain-slope-climate':{2:['tiger','沿虎跳峡看两岸山坡','顺金沙江看山脊怎样夹住谷底。横穿峡谷的气流，要先翻过这些山脊。']},
  'how-to-read-snowline':{2:['hailuo','到贡嘎山东坡看海螺沟冰舌','沿谷底向下看，找出冰面变暗、逐渐与两侧碎石混在一起的位置。']},
  'hailuogou-monitoring':{2:['gongga','回望贡嘎主峰','从贡嘎主峰往东看，海螺沟的冰从高处的积雪区流向林带。']},
  'glacial-landforms':{1:['hailuo','看海螺沟冰川两侧的坡地','沿冰体边缘找裸露的坡面。要分清哪些地方刚刚露出，还得对照更早的影像。']},
  'seasonal-wetlands':{2:['napa','看纳帕海的湖滨草滩','沿湖盆边缘找低平的草滩。雨季水面扩展时，这些滩地会逐渐被淹没。']},
  'lakes-and-pools':{
    1:['huanglong-five-color','到黄龙看五彩池','地图上，两侧山坡在五彩池附近收拢。再看实拍，黄龙古寺前一道道浅色的弧线，就是分隔水面的钙华埂。'],
    2:['jiuzhai-shuzheng','沿树正沟看群海','沿谷底数一数相邻的水面，找出大湖面收窄、断开又重新出现的位置。']
  },
  'five-flower-water':{1:['jiuzhai-panda','沿日则沟向上游找熊猫海','照片里映在湖中的山崖夹着日则沟，沿湖岸一直伸向下游。'],2:['five-flower-lake','沿日则沟回到五花海','从熊猫海向下游看，两侧谷坡在五花海附近退开，湖面在沟底铺展开。']},
  'mountain-biodiversity':{2:['siguniang','看四姑娘山的山脊与沟谷','沿高处的山脊找相连的峰顶，再看哪几条深谷把高山分隔开。']},
  'forest-line-observations':{1:['hailuo','看海螺沟谷底的林缘','从冰舌往下游看，灰色的碎石滩在哪里逐渐让位给成片的树林？']},
  'anatomy-of-a-pass':{1:['jianziwan-pass','找剪子弯山垭口','沿山脊看两侧高处之间的低凹处，再看公路怎样沿坡接近它。']},
  'salt-and-caravan-valleys':{2:['salt','看澜沧江边的盐田','在江面和陡坡之间找能铺开晒盐台的地方。盐田靠江，卤水却取自盐井。']},
  'parallel-rivers-protection':{2:['bing','在丙中洛看怒江第一湾','从江湾向两岸抬高视线，看林地怎样沿山坡延伸到高处。']}
};
