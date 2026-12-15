const placeConnections = {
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
  'what-is-hengduan':{2:['jiuzhai','定位九寨沟','把九寨沟和黄龙一起放回岷山，再对照以邛崃山为东界的划法。']},
  'tiger-leaping-gorge':{2:['tiger','看虎跳峡两侧的山脊','从江面向两侧看，最近的山脊与更远的峰顶，哪一处算峡谷的上缘？']},
  'river-capture-evidence':{1:['yangtze-first-bend','到石鼓看长江第一湾','沿江面追踪今天的转弯。要知道江水从前流向哪里，还得去河谷外找沉积物。']},
  'mountain-slope-climate':{2:['tiger','沿虎跳峡看两岸山坡','从江边向上找坡面由陡转缓的地方。要比较各处的干湿，还需要降水和蒸发记录。']},
  'how-to-read-snowline':{2:['hailuo','到贡嘎山东坡看海螺沟冰舌','沿谷底向下看，找出冰面变暗、逐渐与两侧碎石混在一起的位置。']},
  'hailuogou-monitoring':{2:['gongga','回望贡嘎主峰','从高处的雪峰往谷底看，想象冰向下游流动时，冰舌的边缘怎样向上游退。']},
  'glacial-landforms':{1:['hailuo','看海螺沟冰川两侧的坡地','沿冰体边缘找裸露的坡面。要分清哪些地方刚刚露出，还得对照更早的影像。']},
  'seasonal-wetlands':{2:['lashihai','对照拉市海的湖岸','找一段低平的岸边。水位同样升高一米，水边线在缓岸和陡岸会分别移出多远？']},
  'lakes-and-pools':{2:['jiuzhai-shuzheng','沿树正沟看群海','沿谷底数一数相邻的水面，找出大湖面收窄、断开又重新出现的位置。']},
  'five-flower-water':{1:['jiuzhai-panda','沿日则沟向上游找熊猫海','先看熊猫海两侧的山坡，再沿谷底辨认湖岸。'],2:['five-flower-lake','回到五花海看岸线','对照开篇的倒木，找一找卫星图上还能分辨的水陆边界。']},
  'mountain-biodiversity':{2:['siguniang','看四姑娘山的山脊与沟谷','从一条谷地到相邻谷地，植物种子若要越过山脊，途中会经过哪些高度？']},
  'forest-line-observations':{1:['hailuo','看海螺沟谷底的林缘','从冰舌往下游找成片的树林。林缘只能提示植被分布，样地树龄要靠实地调查。']},
  'anatomy-of-a-pass':{1:['jianziwan-pass','找剪子弯山垭口','沿山脊看两侧高处之间的低凹处，再看公路怎样沿坡接近它。']},
  'salt-and-caravan-valleys':{2:['salt','看澜沧江边的盐田','在江面和陡坡之间找能铺开晒盐台的地方。盐田靠江，卤水却取自盐井。']},
  'parallel-rivers-protection':{2:['bing','在丙中洛看怒江第一湾','顺着江湾看连续的山坡。遗产地边界要对照保护区划图才能确定。']}
};
