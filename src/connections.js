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
  'five-flower-water':{1:['jiuzhai-panda','沿日则沟向上游找熊猫海']},
  'how-to-read-snowline':{1:['hailuo','到贡嘎山东坡看海螺沟冰舌']},
  'hailuogou-monitoring':{2:['gongga','回到贡嘎主峰，辨认冰川上游的雪峰']}
};
