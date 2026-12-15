const placeConnections = {
  siguniang:[
    ['maobiliang','到猫鼻梁，隔谷辨认幺妹峰'],
    ['siguniang-changping','转到西侧，沿长坪沟看山壁']
  ],
  'siguniang-changping':[
    ['siguniang','从木骡子向东找幺妹峰'],
    ['shuangqiao','翻过西侧山脊，比较双桥沟的宽谷底']
  ],
  shuangqiao:[['siguniang-changping','向东看长坪沟的木骡子草甸']],
  gongga: [
    ['zimei-pass', '从子梅垭口望主峰'],
    ['hailuo', '看东坡的海螺沟冰川']
  ],
  'zimei-pass': [
    ['yaha-pass', '换到雅哈垭口，从西北看贡嘎'],
    ['hailuo', '转到东坡看海螺沟冰川']
  ],
  'yaha-pass': [
    ['zimei-pass', '换到子梅垭口，从西南看贡嘎'],
    ['gongga', '拉近看贡嘎主峰']
  ],
  hailuo: [
    ['yanzi', '向北看燕子沟冰川'],
    ['gongga', '回望贡嘎主峰']
  ],
  // Compare the western and southwestern lines of sight in content/viewpoint-relations.js.
  yala:[
    ['yunrao-yala','从云绕雅拉向东看主峰'],
    ['balang-shengdu','从八郎生都隔着草甸望雅拉']
  ],
  yuzixi:[['ge-di-la-mu','换到东北侧的格底拉姆，看雅拉旁的雅姆雪山']],
  'ge-di-la-mu':[['yuzixi','换到西南侧的鱼子西，看雅拉峰前的山脊']],
  'yunrao-yala':[
    ['balang-shengdu','换到西南侧的八郎生都，看山脊的轮廓怎样变']
  ],
  'balang-shengdu':[
    ['yala','靠近雅拉主峰看两侧山脊'],
    ['yunrao-yala','从西侧的云绕雅拉再看同一座峰']
  ],
  // Valley and slope relationships from content/other-peak-groups.js.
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
  pearl:[['chonggu','向东北看冲古草甸'],['xian','从湖边向南看仙乃日北坡']],
  chonggu:[['chonggu-temple','看草甸西侧山坡上的冲古寺']],
  'chonggu-temple':[['pearl','向西南找山脚下的珍珠海']],
  // Compare lake margins using the landscape notes in the atlas catalogue.
  shudu:[['bitahai','向南看碧塔海狭长的湖盆']],
  bitahai:[['shudu','到属都湖比较湖岸与森林的交界']],
  napa:[['lashihai','比较拉市海低平湖盆中的浅水与湿地']],
  lashihai:[['napa','到纳帕海看季节性湿地的湖盆']],
  // Group notes, sections, observation sources and coordinates: content/travel-groups.js.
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
    ['five-flower-lake','换到日则沟，比较五花海的湖岸']
  ],
  'jiuzhai-pearl-shoal': [
    ['jiuzhai-mirror','顺流而下，看瀑布下游平缓的镜海']
  ],
  'jiuzhai-mirror': [
    ['nuorilang','沿日则沟回到诺日朗汇流处']
  ],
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
  'what-is-hengduan':{2:['jiuzhai','定位九寨沟','九寨沟位于岷山山地。沿两侧山脊往沟里看，湖泊和瀑布就藏在山岭之间。']},
  'tiger-leaping-gorge':{2:['tiger','看虎跳峡两侧的山脊','从金沙江往两侧看，先找紧贴江面的陡坡，再看坡顶与远处雪峰之间还隔着几道山脊。']},
  'river-capture-evidence':{1:['yangtze-first-bend','到石鼓看长江第一湾','沿江面追踪今天的转弯。要知道江水从前流向哪里，还得去河谷外找沉积物。']},
  'mountain-slope-climate':{2:['tiger','沿虎跳峡看两岸山坡','顺金沙江看山脊怎样夹住谷底。横穿峡谷的气流，要先翻过这些山脊。']},
  'how-to-read-snowline':{2:['hailuo','到贡嘎山东坡看海螺沟冰舌','沿谷底向下看，找出冰面变暗、逐渐与两侧碎石混在一起的位置。']},
  'hailuogou-monitoring':{2:['gongga','回望贡嘎主峰','从贡嘎主峰往东看，海螺沟的冰从高处的积雪区流向林带。']},
  'glacial-landforms':{1:['hailuo','看海螺沟冰川两侧的坡地','沿冰体边缘找裸露的坡面。要分清哪些地方刚刚露出，还得对照更早的影像。']},
  'seasonal-wetlands':{2:['napa','看纳帕海的湖滨草滩','沿湖盆边缘找低平的草滩。雨季水面扩展时，这些滩地会逐渐被淹没。']},
  'lakes-and-pools':{2:['jiuzhai-shuzheng','沿树正沟看群海','沿谷底数一数相邻的水面，找出大湖面收窄、断开又重新出现的位置。']},
  'five-flower-water':{1:['jiuzhai-panda','沿日则沟向上游找熊猫海','照片里映在湖中的山崖夹着日则沟，沿湖岸一直伸向下游。'],2:['five-flower-lake','沿日则沟回到五花海','从熊猫海向下游看，两侧谷坡在五花海附近退开，湖面在沟底铺展开。']},
  'mountain-biodiversity':{2:['siguniang','看四姑娘山的山脊与沟谷','沿高处的山脊找相连的峰顶，再看哪几条深谷把高山分隔开。']},
  'forest-line-observations':{1:['hailuo','看海螺沟谷底的林缘','从冰舌往下游看，灰色的碎石滩在哪里逐渐让位给成片的树林？']},
  'anatomy-of-a-pass':{1:['jianziwan-pass','找剪子弯山垭口','沿山脊看两侧高处之间的低凹处，再看公路怎样沿坡接近它。']},
  'salt-and-caravan-valleys':{2:['salt','看澜沧江边的盐田','在江面和陡坡之间找能铺开晒盐台的地方。盐田靠江，卤水却取自盐井。']},
  'parallel-rivers-protection':{2:['bing','在丙中洛看怒江第一湾','从江湾向两岸抬高视线，看林地怎样沿山坡延伸到高处。']}
};
