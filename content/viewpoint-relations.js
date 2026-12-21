const viewpointRelations={
  "juli-platform":{"label":"居里寺垭口观景平台","target":"gongga","subject":"贡嘎主峰","explanation":"从平台沿东南方向望向贡嘎主峰。站位附近的河谷和远处贡嘎属于不同卫星图幅，这里只显示方向和实地位置。","source":"https://sichuan.scol.com.cn/ggxw/202411/82842512.html","area":"close-gongga-group","stationArea":"close-xindu-group","angle":27,"center":0.62,"regional":true},
  "yunrao-yala": {
    "label": "云绕雅拉",
    "target": "yala",
    "explanation": "观景台在雅拉主峰西侧。向东望，主峰从山前支脊之后升起。",
    "source": "https://cbgc.scol.com.cn/news/6524208",
    "area": "close-yala",
    "angle": 26,
    "center": 0.7,
    "maxZoom": 166
  },
  "balang-shengdu": {
    "label": "八郎生都",
    "target": "yala",
    "explanation": "观景台在雅拉雪山西南，隔着起伏的草甸和河谷望向同一座主峰。",
    "source": "https://m.12371.gov.cn/content/2025-10/22/content_500927.html",
    "area": "close-yala",
    "angle": 26,
    "center": 0.73
  },
  "yaha-pass": {
    "label": "雅哈垭口",
    "area": "close-gongga-group",
    "explanation": "从贡嘎主峰的西北面望过去，主峰与相邻雪峰在同一条高山脊上。",
    "source": "https://cbgc.scol.com.cn/news/5431645",
    "target": "gongga",
    "subject": "贡嘎主峰",
    "angle": 27
  },
  "zimei-pass": {
    "label": "子梅垭口",
    "area": "close-gongga-group",
    "explanation": "从垭口往东北是贡嘎主峰，雪山与垭口之间隔着一段深谷。",
    "source": "https://cbgc.scol.com.cn/news/5431645",
    "target": "gongga",
    "subject": "贡嘎主峰",
    "angle": 27
  },
  "feilai": {
    "label": "飞来寺",
    "area": "close-meili",
    "explanation": "从澜沧江谷东侧往西看，卡瓦格博和梅里雪山的山脊在江谷对面。",
    "source": "https://www.deqin.gov.cn/zfxxgk_deqin_whhlyj/fdzdgknr/jytabljggk/rdjybljggk/202306/20230621_201720.html",
    "target": "kawagebo",
    "angle": 26
  },
  "maobiliang": {
    "stationArea": "close-jiajin",
    "label": "猫鼻梁",
    "area": "close-siguniang",
    "explanation": "从猫鼻梁向北偏东望，幺妹峰在四座山峰的最北端。沿山脊往南，依次是三峰、二峰和大峰。",
    "source": "https://www.amosa.com.cn/m/article?id=57972&mid=63882",
    "target": "siguniang",
    "subject": "幺妹峰",
    "center": 0.78,
    "angle": 26,
    "regional": true
  },
  "nuorilang-lookout": {
    "label": "瀑布观景台",
    "area": "close-jiuzhai",
    "explanation": "观景台与诺日朗瀑布在谷地两侧，隔谷可见瀑布横跨谷坡。",
    "source": "https://www.jiuzhai.com/about/scenic-spot/eature-spot/6117-2017-11-28-02",
    "target": "nuorilang",
    "zoom": 220,
    "core": "core-nuorilang",
    "angle": 40,
    "sideOffset": 48
  },
  "bing": {
    "label": "怒江第一湾观景台",
    "area": "close-bing",
    "explanation": "怒江绕过山脚折回，来水与去水之间夹着一片向江心伸出的土地。",
    "source": "https://www.ynxc.gov.cn/html/2026/ggzslm_0805/3036451.html",
    "point": [
      98.63527,
      28.00445
    ],
    "subject": "怒江第一湾",
    "angle": 55,
    "sideOffset": 25,
    "zoom": 174,
    "core": "core-bing",
    "center": 0.8
  },
  "yangtze-first-bend": {
    "label": "石鼓观景台",
    "area": "close-shigu",
    "explanation": "金沙江在石鼓绕着山体转向，河岸较平缓的阶地上分布着村镇。",
    "source": "https://www.xgllhtx.cn/",
    "point": [
      99.97402,
      26.8863
    ],
    "subject": "金沙江大弯",
    "angle": 43,
    "zoom": 55
  },
  "yuzixi": {
    "stationArea": "close-xindu",
    "label": "鱼子西",
    "area": "close-yala",
    "explanation": "从鱼子西向北偏东望，雅拉峰前横着一道较低的山脊。郑钰霖的照片里，峰顶和山脚各有一层云。",
    "source": "https://cbgc.scol.com.cn/news/6524208?activeId=scol",
    "target": "yala",
    "subject": "雅拉雪山",
    "angle": 26,
    "center": 0.78,
    "regional": true
  },
  "ge-di-la-mu": {
    "stationArea": "close-xindu",
    "label": "格底拉姆",
    "area": "close-yala",
    "explanation": "从格底拉姆向北偏东望，雅拉与雅姆雪山并排出现。陈子卓的照片里，两座雪峰之间的山脊向下凹。",
    "source": "https://cbgc.scol.com.cn/news/6524208?activeId=scol",
    "target": "yala",
    "subject": "雅拉雪山",
    "angle": 26,
    "center": 0.77,
    "regional": true
  },
  "minor-rock": {
    "stationArea": "close-xindu",
    "label": "黑石城",
    "area": "close-gongga-group",
    "explanation": "黑石城与贡嘎隔着一片起伏山地。从观景台往东南，远处的高峰是贡嘎主峰。",
    "source": "https://www.sina.cn/news/detail/4525213976561792.html",
    "target": "gongga",
    "subject": "贡嘎主峰",
    "angle": 26,
    "center": 0.78,
    "regional": true
  },
  "zheduo-lookout": {
    "label": "折多山观雪台",
    "area": "close-zheduo",
    "explanation": "从观雪台向西看，公路越过山口，山坡向新都桥一侧降下去。虚线标出照片的朝向。",
    "source": "https://commons.wikimedia.org/wiki/File:%E6%8A%98%E5%A4%9A%E5%B1%B1%E4%B8%8A%E7%9A%84%E5%B1%B1%E5%8F%A3%E5%BE%80%E8%A5%BF%E7%9C%BA%E6%9C%9B_-_panoramio.jpg",
    "point": [
      101.7954,
      30.073987
    ],
    "subject": "西侧坡面",
    "angle": 30,
    "zoom": 155
  },
  "lijiang-black-dragon": {
    "label": "丽江黑龙潭",
    "area": "close-yulong-group",
    "stationArea": "close-lijiang",
    "explanation": "黑龙潭在丽江古城以北，从潭边向北望，玉龙雪山在远处。",
    "source": "https://www.ynxc.gov.cn/html/2026/jjlb_1015/3038305.html",
    "target": "yulong",
    "subject": "玉龙雪山",
    "angle": 26,
    "center": 0.78,
    "regional": true
  },
  "lige-lookout":{"label":"里格观景台","target":"lige-peninsula","subject":"里格半岛","explanation":"从北岸向南偏东望，半岛尽头的小丘伸进两道湖湾之间。","source":"https://commons.wikimedia.org/wiki/File:Lugu_Lake_from_Lige_Observation_Deck_(20230930180236).jpg","area":"close-lugu","core":"core-lige-peninsula","angle":53,"zoom":825},
  "jianziwan-bends-view":{"label":"天路十八弯观景台","point":[100.8800053,29.9984133],"subject":"天路十八弯","explanation":"向东看林间的弯道，公路在山坡上绕出一排发卡弯。","area":"close-jianziwan","source":"https://www.tmtpost.com/6235779.html#edit_6235787","core":"core-jianziwan-pass","angle":54,"zoom":548}
};
