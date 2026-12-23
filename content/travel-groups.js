const travelGroups ={
  "zoige": {
    "title": "若尔盖草原与湿地",
    "area": "close-zoige-group",
    "lead": "若尔盖高原上，花湖的浅水和沼泽连成一片。花湖西南的唐克镇附近，白河汇入黄河，黄河在草地上绕出一道大弯。",
    "aliases": [
      "若尔盖",
      "热尔大坝",
      "花湖",
      "达扎寺镇",
      "达扎寺",
      "唐克",
      "九曲黄河第一湾",
      "黄河九曲第一湾",
      "法螺观景台"
    ],
    "members": [
      {
        "id": "zoige-county",
        "label": "若尔盖县城",
        "kind": "site",
        "categories": [
          "town"
        ],
        "point": [
          102.961726,
          33.5767761
        ],
        "source": "https://www.openstreetmap.org/node/628592482",
        "note": "若尔盖县城在达扎寺镇。这里的高原盆地很开阔，往北直到花湖，地势起伏都很和缓。",
        "detailCore": true,
        "overviewPriority": true,
        "positionLabel": "镇区图钉"
      },
      {
        "id": "zoige-flower-lake",
        "label": "花湖",
        "kind": "lake",
        "point": [
          102.82502,
          33.92161
        ],
        "source": "https://www.openstreetmap.org/way/1092139491",
        "note": "花湖是热尔大草原上的天然湖泊。卫星图上，深色的湖水紧挨着浅色的湿草甸。",
        "detailCore": true,
        "overviewPriority": true,
        "positionLabel": "花湖图钉"
      },
      {
        "id": "zoige-yellow-river-bend",
        "label": "九曲黄河第一湾",
        "kind": "site",
        "point": [
          102.4605346,
          33.4785429
        ],
        "source": "https://www.openstreetmap.org/node/471136350",
        "note": "白河在这里汇入黄河。黄河在平坦的草地上转过一道宽弯，河曲内侧留出草滩。",
        "detailCore": true,
        "overviewPriority": true,
        "positionLabel": "汇流点"
      },
      {
        "id": "zoige-observation",
        "label": "法螺观景台",
        "kind": "viewpoint",
        "point": [
          102.4754223,
          33.4832128
        ],
        "source": "https://www.openstreetmap.org/way/1092139509",
        "note": "观景台在两河交汇处东北侧的高地上。向西南望，白河河口和黄河的回弯都在眼前。",
        "detailCore": true,
        "target": "zoige-yellow-river-bend",
        "positionLabel": "观景台图钉"
      },
      {
        "id": "zoige-dazha-monastery",
        "label": "达扎寺",
        "kind": "site",
        "point": [
          102.9664335,
          33.5840928
        ],
        "source": "https://www.openstreetmap.org/node/4191833410",
        "note": "达扎寺在若尔盖县城东北部。县城所在的达扎寺镇就因这座寺院得名。",
        "detailCore": true,
        "positionLabel": "寺院图钉"
      },
      {
        "id": "tangke",
        "label": "唐克镇",
        "kind": "town",
        "place": "tangke"
      }
    ],
    "sources": [
      [
        "新华社 · 唐克镇的黄河九曲第一湾",
        "https://www.xinhuanet.com/politics/2023-09/11/c_1129856669.htm"
      ],
      [
        "若尔盖县人民政府 · 法螺观景台",
        "https://www.ruoergai.gov.cn/regxrmzf/c102317/202412/6b3c5c6b18a74efa9bf2d225c0a954a4.shtml"
      ],
      [
        "若尔盖县人民政府 · 达扎寺镇",
        "https://www.ruoergai.gov.cn/regxrmzf/c100050/202510/928719272a5f4b87ac1330c480529b4c.shtml"
      ],
      [
        "OpenStreetMap 地物定位",
        "https://www.openstreetmap.org/copyright"
      ],
      [
        "若尔盖县人民政府 · 达扎寺镇地名来历",
        "https://www.ruoergai.gov.cn/regxrmzf/c100131/201904/0830d8e248784e628ce6a9aa149406c8.shtml"
      ],
      [
        "中国绿色时报 · 花湖与沼泽湿地",
        "https://www.forestry.gov.cn/c/www/dfdt/694158.jhtml"
      ]
    ]
  },
  "sanjiangyuan": {
    "title": "三江源 · 东部源区",
    "lead": "三江源东部，北面的扎陵湖、鄂陵湖和玛多都在黄河源区。中部的通天河属长江水系，西南的扎曲河谷在澜沧江上游。",
    "area": "close-sanjiangyuan-group",
    "regionalScale": true,
    "aliases": [
      "三江源",
      "三江源国家公园",
      "黄河源",
      "长江源",
      "澜沧江源",
      "青海三江源"
    ],
    "members": [
      {
        "id": "sanjiang-maduo",
        "area": "close-context-sanjiang-maduo",
        "detailAngle": 53,
        "detailZoom": 270,
        "label": "玛多县城",
        "kind": "site",
        "categories": [
          "town"
        ],
        "point": [
          98.2120195,
          34.916923
        ],
        "overviewPriority": true,
        "section": "黄河源区",
        "source": "https://www.openstreetmap.org/node/8759257195",
        "positionLabel": "玛查理镇街区",
        "note": "玛多县城在玛查理镇。沿黄河向西追溯，先到鄂陵湖，再到扎陵湖。",
        "detailCore": true
      },
      {
        "id": "zhaling",
        "area": "close-context-zhaling",
        "label": "扎陵湖",
        "kind": "lake",
        "point": [
          97.2006311,
          34.8773889
        ],
        "overviewPriority": true,
        "section": "黄河源区",
        "source": "https://www.openstreetmap.org/relation/207711",
        "note": "黄河源区的两座大湖中，扎陵湖在西。源流汇合后先进入扎陵湖，再向东流入鄂陵湖。",
        "detailCore": true,
        "positionLabel": "近西南岸湖面",
        "detailZoom": 167,
        "elevation": 4294,
        "elevationApproximate": true,
        "elevationSource": "https://www.geogsci.com/EN/abstract/article/1009-637X/81513",
        "elevationSourceLabel": "《地理学报》英文版（2026）",
        "elevationCaption": "湖面海拔"
      },
      {
        "id": "eling",
        "area": "close-context-eling",
        "label": "鄂陵湖",
        "kind": "lake",
        "point": [
          97.6732711,
          34.9430694
        ],
        "section": "黄河源区",
        "source": "https://www.openstreetmap.org/relation/207688",
        "note": "鄂陵湖在扎陵湖以东，两湖之间只隔着一小段河道。黄河流出鄂陵湖后继续向东。",
        "detailCore": true,
        "positionLabel": "近西岸湖面",
        "detailZoom": 167,
        "elevation": 4269,
        "elevationApproximate": true,
        "elevationSource": "https://www.geogsci.com/EN/abstract/article/1009-637X/81513",
        "elevationSourceLabel": "《地理学报》英文版（2026）",
        "elevationCaption": "湖面海拔"
      },
      {
        "id": "tongtian-bridge",
        "area": "close-context-tongtian-bridge",
        "detailAngle": 44,
        "detailZoom": 285,
        "label": "曲麻莱通天河大桥",
        "mapLabel": "通天河大桥",
        "kind": "site",
        "point": [
          95.8249381,
          34.0363338
        ],
        "overviewPriority": true,
        "section": "长江源区",
        "source": "https://www.openstreetmap.org/way/67334553",
        "note": "G215 在曲麻莱跨过通天河。沿通天河向东南看，下游是直门达河段。",
        "detailCore": true
      },
      {
        "id": "zhimenda",
        "area": "close-context-zhimenda",
        "detailAngle": 42,
        "detailZoom": 245,
        "label": "通天河 · 直门达河段",
        "mapLabel": "直门达河段",
        "kind": "site",
        "point": [
          97.2374,
          33.0117
        ],
        "section": "长江源区",
        "positionLabel": "河段代表点",
        "source": "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SLS_20250924_0_L2A",
        "note": "在直门达，通天河沿山脚向东南流。黄褐色的河水在桥下转向南方。",
        "detailCore": true
      },
      {
        "id": "sanjiang-zaduo",
        "area": "close-context-sanjiang-zaduo",
        "detailAngle": 48,
        "detailZoom": 255,
        "label": "杂多县城",
        "kind": "site",
        "categories": [
          "town"
        ],
        "point": [
          95.2998759,
          32.8957993
        ],
        "overviewPriority": true,
        "section": "澜沧江源区",
        "source": "https://www.openstreetmap.org/node/3318129396",
        "note": "杂多县城沿扎曲河谷展开。扎曲是澜沧江上游的河流之一。",
        "detailCore": true
      },
      {
        "id": "sanjiang-angsai",
        "area": "close-context-sanjiang-angsai",
        "detailAngle": 39,
        "detailZoom": 244,
        "label": "昂赛乡 · 扎曲河谷",
        "mapLabel": "昂赛乡",
        "kind": "site",
        "point": [
          95.614794,
          32.785524
        ],
        "section": "澜沧江源区",
        "source": "https://www.openstreetmap.org/relation/8245824",
        "positionSource": "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_46SGB_20250924_0_L2A",
        "positionLabel": "乡域代表点",
        "note": "昂赛乡在澜沧江上游、扎曲流域的峡谷地带。图钉标出乡域的大致位置。",
        "detailCore": true
      }
    ],
    "sources": [
      [
        "新华网 · 黄河源头的扎陵湖与鄂陵湖",
        "https://www.forestry.gov.cn/c/www/lcdt/666930.jhtml"
      ],
      [
        "新华网 · 通天河直门达河段",
        "https://www.news.cn/politics/20260417/6d0478ead5004baf8cf0ae11722162b2/c.html"
      ],
      [
        "青海日报 · 昂赛大峡谷与扎曲河",
        "https://epaper.tibet3.com/qhrb/html/202509/19/content_242222.html"
      ],
      [
        "中国绿色时报 · 三江源国家公园",
        "https://www.forestry.gov.cn/c/www/zhzs/588200.jhtml"
      ]
    ]
  },
  "xindu": {
    "title": "新都桥",
    "lead": "新都桥、瓦泽和甲根坝沿谷地分布。居里寺垭口观景平台在新都桥以南，鱼子西和格底拉姆在北，都是看雪山的高地。",
    "area": "close-xindu-group",
    "entryPlace": "xinduqiao",
    "aliases": [
      "新都桥",
      "新都桥镇",
      "新都桥周边",
      "瓦泽村",
      "甲根坝",
      "鱼子西",
      "格底拉姆",
      "居里寺垭口"
    ],
    "members": [
      {
        "id": "xinduqiao",
        "label": "新都桥镇",
        "kind": "site",
        "place": "xinduqiao",
        "section": "河谷里的村镇",
        "overviewPriority": true,
        "note": "新都桥的房屋和田块沿谷底铺开。向东沿谷地能看到瓦泽村，往南隔着山梁是甲根坝。"
      },
      {
        "id": "waze",
        "label": "瓦泽村",
        "kind": "site",
        "categories": [
          "town"
        ],
        "section": "河谷里的村镇",
        "detailCore": true,
        "point": [
          101.5491252,
          30.0409573
        ],
        "source": "https://www.openstreetmap.org/node/11338683583",
        "note": "瓦泽村在新都桥集镇东侧的谷地里，村屋紧挨着成片的耕地。"
      },
      {
        "id": "jiagenba",
        "label": "甲根坝镇",
        "kind": "site",
        "categories": [
          "town"
        ],
        "section": "河谷里的村镇",
        "overviewPriority": true,
        "detailCore": true,
        "point": [
          101.5570287,
          29.8465066
        ],
        "source": "https://www.openstreetmap.org/node/817321618",
        "note": "甲根坝镇在新都桥以南的宽谷里，木雅藏式民居紧挨着耕地。要望见贡嘎主峰，可以转到雅哈垭口。"
      },
      {
        "id": "juli-platform",
        "label": "居里寺垭口观景平台",
        "mapLabel": "居里寺垭口",
        "aliases": [
          "居里寺垭口",
          "居里寺观景平台"
        ],
        "kind": "viewpoint",
        "section": "高地上的观景点",
        "overviewPriority": true,
        "source": "https://www.openstreetmap.org/node/12643780440",
        "note": "观景平台在居里寺以北，向东南能望见贡嘎主峰。从垭口一带向北，还能看见雅拉雪山。",
        "place": "juli-platform"
      },
      {
        "id": "yuzixi",
        "label": "鱼子西",
        "kind": "viewpoint",
        "place": "yuzixi",
        "section": "高地上的观景点",
        "overviewPriority": true,
        "note": "从营地所在的高地向北偏东望是雅拉雪山，向南望是贡嘎。"
      },
      {
        "id": "ge-di-la-mu",
        "label": "格底拉姆观景台",
        "mapLabel": "格底拉姆",
        "kind": "viewpoint",
        "place": "ge-di-la-mu",
        "section": "高地上的观景点",
        "note": "在鱼子西东北侧。向北偏东望，雅拉雪山和雅姆雪山并排出现在山脊上方。"
      }
    ],
    "sources": [
      [
        "康定市 · 新都桥镇",
        "https://www.kangding.gov.cn/kdsjgzngxzzf/article/452330"
      ],
      [
        "四川在线 · 新都桥周边雪山机位",
        "https://sichuan.scol.com.cn/ggxw/202411/82842512.html"
      ],
      [
        "四川在线 · 从格底拉姆望雅拉与雅姆",
        "https://sichuan.scol.com.cn/ggxw/202507/83086779.html"
      ],
      [
        "新都桥镇 · 瓦泽村",
        "https://www.kangding.gov.cn/kdszf/c106911/202212/a67132a34cfc482b8d323b7f9ecccbb8.shtml"
      ]
    ]
  },
  "genie-south": {
    "title": "格聂南线",
    "lead": "格聂峰东侧，老冷古寺坐落在深谷里，新冷古寺在东南面较开阔的谷段。再往东，草甸上的小湖是格聂之眼。湖西南是乃干多村，东北是下则通和伊拉卡垭口。",
    "area": "close-genie-south",
    "entryPlace": "genie",
    "aliases": [
      "格聂",
      "格聂南线",
      "格聂之眼",
      "格聂神山",
      "冷古寺",
      "下则通",
      "然日卡",
      "伊拉卡",
      "乃干多"
    ],
    "members": [
      {
        "id": "genie",
        "label": "格聂峰",
        "kind": "peak",
        "place": "genie",
        "section": "雪峰与冷古寺",
        "overviewPriority": true,
        "note": "格聂峰是这片山地的最高点。东坡下的深谷里有老冷古寺，往谷外看，谷底渐渐开阔。"
      },
      {
        "id": "lenggu",
        "label": "老冷古寺",
        "kind": "site",
        "place": "lenggu",
        "section": "雪峰与冷古寺",
        "overviewPriority": true,
        "source": "https://www.openstreetmap.org/relation/19717738",
        "note": "老冷古寺在格聂峰与肖扎峰之间的高山谷地里。往东南看，谷地较宽的地方是新冷古寺。"
      },
      {
        "id": "lenggu-new",
        "label": "新冷古寺",
        "kind": "site",
        "section": "雪峰与冷古寺",
        "detailCore": true,
        "point": [
          99.6613484,
          29.7954337
        ],
        "source": "https://www.openstreetmap.org/relation/19681674",
        "note": "新冷古寺在老冷古寺东南约 3.2 公里处，这里的谷地更开阔。图钉落在新寺主殿。"
      },
      {
        "id": "genie-eye",
        "label": "格聂之眼",
        "kind": "lake",
        "section": "草甸、村落与垭口",
        "overviewPriority": true,
        "detailCore": true,
        "point": [
          99.7593317,
          29.7983587
        ],
        "source": "https://www.openstreetmap.org/way/759957643",
        "note": "从上方看，格聂峰东侧的草甸里嵌着一片近圆的小湖。图钉标在湖内。"
      },
      {
        "id": "naiganduo",
        "label": "乃干多村",
        "kind": "site",
        "categories": [
          "town"
        ],
        "section": "草甸、村落与垭口",
        "detailCore": true,
        "point": [
          99.7474149,
          29.7916578
        ],
        "source": "https://www.openstreetmap.org/node/5074091518",
        "note": "格聂之眼西南侧的村落，列入首批四川传统村落名录。"
      },
      {
        "id": "xiazetong",
        "label": "下则通（然日卡村）",
        "mapLabel": "下则通",
        "aliases": [
          "然日卡",
          "然日卡村",
          "下则通村"
        ],
        "kind": "site",
        "categories": [
          "town"
        ],
        "section": "草甸、村落与垭口",
        "overviewPriority": true,
        "detailCore": true,
        "point": [
          99.7714203,
          29.8249287
        ],
        "source": "https://www.openstreetmap.org/node/5074091482",
        "note": "下则通在格聂之眼东北侧。如今的然日卡村一带，民居沿山谷排开。"
      },
      {
        "id": "yilaka-pass",
        "label": "伊拉卡垭口",
        "kind": "pass",
        "aliases": [
          "伊拉卡观景台"
        ],
        "section": "草甸、村落与垭口",
        "overviewPriority": true,
        "detailCore": true,
        "point": [
          99.7966579,
          29.8499303
        ],
        "source": "https://www.openstreetmap.org/node/3071404696",
        "note": "公路从格聂镇一侧翻过垭口，另一侧是然日卡村所在的山谷。据理塘县政府介绍，从垭口可望见喀麦隆山。"
      }
    ],
    "sources": [
      [
        "理塘县政府 · 伊拉卡垭口与村落",
        "https://www.gzlt.gov.cn/fmxw/article/590297"
      ],
      [
        "格聂镇 · 格聂之眼",
        "https://www.gzlt.gov.cn/xzdt/article/550489"
      ],
      [
        "四川省政府 · 首批传统村落名录",
        "https://www.sc.gov.cn/10462/zfwjts/2023/4/19/c13403fe19a74f578e48d872240968eb/files/%E5%B7%9D%E5%BA%9C%E5%87%BD85%E5%8F%B7%E5%85%AC%E5%BC%80%E7%89%88.pdf#page=55"
      ],
      [
        "格聂镇 · 乃干多村与然日卡村",
        "https://weibo.com/ttarticle/p/show?id=2309405202111318589685"
      ]
    ]
  },
  "meili": {
    "title": "梅里雪山与周边",
    "lead": "澜沧江西侧是梅里雪山，卡瓦格博、明永冰川和雨崩谷地相邻。东侧的飞来寺和雾浓顶隔谷正对雪山。",
    "area": "close-meili",
    "aliases": [
      "梅里雪山",
      "卡瓦格博",
      "飞来寺",
      "雾浓顶",
      "明永冰川",
      "雨崩"
    ],
    "members": [
      {
        "id": "kawagebo",
        "label": "卡瓦格博",
        "kind": "peak",
        "place": "kawagebo",
        "note": "梅里雪山主峰。明永冰川从主峰东坡向澜沧江方向延伸。"
      },
      {
        "id": "feilai",
        "label": "飞来寺",
        "kind": "viewpoint",
        "place": "feilai",
        "target": "kawagebo",
        "note": "飞来寺在澜沧江东岸，隔谷正对梅里雪山。"
      },
      {
        "id": "wunongding",
        "label": "雾浓顶",
        "kind": "viewpoint",
        "point": [
          98.911,
          28.45011
        ],
        "target": "kawagebo",
        "source": "https://www.openstreetmap.org/node/551208116",
        "note": "在飞来寺以东，从这里可越过澜沧江谷远眺梅里群峰。"
      },
      {
        "id": "mingyong",
        "label": "明永冰川",
        "kind": "ice",
        "place": "mingyong",
        "note": "冰川由卡瓦格博高处沿谷向东延伸。"
      },
      {
        "id": "yubeng",
        "label": "雨崩村",
        "kind": "site",
        "place": "yubeng",
        "note": "村落位于梅里山脊东侧的高山谷地。"
      }
    ],
    "itinerary": [
      [
        "丽江 · 大研古城",
        "old-lijiang"
      ],
      [
        "香格里拉 · 独克宗古城",
        "dukzong"
      ],
      [
        "奔子栏",
        "benzilan"
      ],
      [
        "白马雪山垭口",
        "baima-pass"
      ]
    ],
    "sources": [
      [
        "迪庆发布 · 飞来寺观景台",
        "https://www.ynxc.gov.cn/html/2025/dianyoumudedi_0304/3020692.html"
      ],
      [
        "云南宣传 · 雾浓顶观景视野",
        "https://www.ynxc.gov.cn/html/2026/whxdfocus_0930/3037912.html"
      ],
      [
        "德钦县 · 雨崩、明永冰川与奔子栏",
        "https://deqin.gov.cn/lyzj.html"
      ]
    ]
  },
  "yulong": {
    "title": "玉龙雪山与虎跳峡",
    "lead": "金沙江从玉龙雪山和哈巴雪山之间切过，形成虎跳峡。沿玉龙雪山一侧从峰顶降到谷地，依次经过冰川和山脚的白水河。",
    "area": "close-yulong-group",
    "aliases": [
      "玉龙雪山",
      "扇子陡",
      "虎跳峡",
      "哈巴雪山",
      "白水河",
      "蓝月谷"
    ],
    "members": [
      {
        "id": "yulong",
        "label": "扇子陡",
        "kind": "peak",
        "place": "yulong",
        "note": "玉龙雪山主峰。西北侧是金沙江切出的虎跳峡。"
      },
      {
        "id": "baishui",
        "label": "白水一号冰川",
        "kind": "ice",
        "place": "baishui",
        "note": "位于玉龙雪山东坡，冰舌沿山体向谷地延伸。"
      },
      {
        "id": "blue-moon-valley",
        "detailCore": true,
        "detailZoom": 320,
        "detailAngle": 52,
        "label": "蓝月谷",
        "kind": "site",
        "point": [
          100.24192,
          27.12939
        ],
        "source": "https://www.openstreetmap.org/way/1000077392",
        "note": "白水河从玉龙雪山东麓流过，在谷中形成多个相连的水面。"
      },
      {
        "id": "tiger",
        "label": "虎跳峡",
        "kind": "site",
        "place": "tiger",
        "note": "金沙江在这里穿过玉龙雪山和哈巴雪山之间的深谷。"
      },
      {
        "id": "haba",
        "label": "哈巴雪山",
        "kind": "peak",
        "place": "haba",
        "note": "位于金沙江北侧，与南岸的玉龙雪山隔峡相望。"
      }
    ],
    "itinerary": [
      [
        "丽江 · 黑龙潭",
        "lijiang-black-dragon"
      ],
      [
        "丽江 · 大研古城",
        "old-lijiang"
      ]
    ],
    "sources": [
      [
        "文化和旅游部 · 玉龙雪山与蓝月谷",
        "https://zhuanti.mct.gov.cn/csxz2022/yunnan/detail/1589.html"
      ],
      [
        "云南宣传 · 从丽江黑龙潭看玉龙",
        "https://www.ynxc.gov.cn/html/2026/jjlb_1015/3038305.html"
      ],
      [
        "丽江融媒 · 上虎跳与金沙江两岸",
        "https://www.lijiang.cn/article/144804.html"
      ],
      [
        "新华社 · 金沙江与两岸雪山",
        "https://www.ynxc.gov.cn/html/2024/dianyoumudedi_1029/3016522.html"
      ]
    ]
  },
  "jiuzhai": {
    "title": "九寨沟 · 三沟水景",
    "lead": "三条沟在诺日朗一带汇成 Y 形。北面的树正沟里，小湖层层相接。西南的日则沟里，海子和瀑布交替出现。东南的则查洼沟上游有长海和小得多的五彩池。",
    "area": "close-jiuzhai",
    "entryPlace": "jiuzhai",
    "aliases": [
      "九寨沟",
      "九寨沟风景名胜区",
      "树正沟",
      "日则沟",
      "则查洼沟"
    ],
    "members": [
      {
        "id": "jiuzhai",
        "overviewPriority": true,
        "label": "沟口一带",
        "kind": "site",
        "section": "树正沟",
        "note": "树正沟向北通出景区。从这里沿主沟往南，先经过一串湖泊，再到两条支沟汇合的诺日朗。",
        "place": "jiuzhai"
      },
      {
        "id": "jiuzhai-shuzheng",
        "overviewPriority": true,
        "label": "树正群海",
        "kind": "lake",
        "section": "树正沟",
        "note": "小湖顺着沟谷一级级排开，湖与湖之间是一道道小跌水。",
        "positionLabel": "群海代表图钉",
        "point": [
          103.897436,
          33.200632
        ],
        "source": "https://www.openstreetmap.org/relation/20045806"
      },
      {
        "id": "jiuzhai-rhinoceros",
        "label": "犀牛海",
        "kind": "lake",
        "section": "树正沟",
        "note": "犀牛海在树正群海上游，湖面沿狭窄的山谷连成一条长带。",
        "point": [
          103.893028,
          33.184889
        ],
        "source": "https://www.openstreetmap.org/relation/20045804"
      },
      {
        "id": "nuorilang",
        "overviewPriority": true,
        "label": "诺日朗瀑布",
        "kind": "site",
        "section": "诺日朗交汇处",
        "note": "瀑布位于汇流处附近，宽阔的瀑顶与上游成串的诺日朗群海相接。",
        "place": "nuorilang"
      },
      {
        "id": "nuorilang-lookout",
        "label": "诺日朗瀑布观景台",
        "kind": "viewpoint",
        "section": "诺日朗交汇处",
        "note": "从观景台隔谷望去，诺日朗瀑布沿着林边的断崖分成一排细瀑。",
        "place": "nuorilang-lookout",
        "target": "nuorilang",
        "mapLabel": "瀑布观景台"
      },
      {
        "id": "jiuzhai-mirror",
        "label": "镜海",
        "kind": "lake",
        "section": "日则沟",
        "note": "水从珍珠滩瀑布跌下，沿谷底流入下游的镜海。湖面狭长而平静。",
        "point": [
          103.898566,
          33.162098
        ],
        "source": "https://www.openstreetmap.org/relation/20046455"
      },
      {
        "id": "jiuzhai-pearl-shoal",
        "label": "珍珠滩瀑布",
        "kind": "site",
        "section": "日则沟",
        "note": "瀑布上方的珍珠滩是一片钙华浅滩。水漫过滩面，沿弧形的崖边跌落。",
        "point": [
          103.884978,
          33.168487
        ],
        "source": "https://www.openstreetmap.org/node/2551454333",
        "elevation": 2433,
        "elevationSource": "https://www.jzg.gov.cn/jzgrmzf/c100134/202601/753ee053b01d4b1baff45c00dc55a0c0.shtml",
        "elevationCaption": "瀑布所在海拔",
        "elevationApproximate": true,
        "elevationSourceLabel": "九寨沟县人民政府"
      },
      {
        "id": "five-flower",
        "overviewPriority": true,
        "label": "五花海",
        "kind": "lake",
        "section": "日则沟",
        "note": "从熊猫海沿日则沟往下，到了五花海，两侧山坡向外退开。五花海下游是珍珠滩瀑布。",
        "place": "five-flower-lake"
      },
      {
        "id": "jiuzhai-panda",
        "overviewPriority": true,
        "label": "熊猫海",
        "kind": "lake",
        "section": "日则沟",
        "note": "熊猫海在五花海上游。湖水从北侧的出口跌下，被崖壁和巨石分成几段瀑布。",
        "point": [
          103.872747,
          33.148113
        ],
        "source": "https://www.openstreetmap.org/relation/20046449"
      },
      {
        "id": "arrow-bamboo",
        "label": "箭竹海",
        "kind": "lake",
        "section": "日则沟",
        "place": "arrow-bamboo"
      },
      {
        "id": "jiuzhai-five-color",
        "label": "五彩池",
        "kind": "lake",
        "section": "则查洼沟",
        "note": "五彩池在长海北侧，两处水面隔着一段山坡。据九寨沟景区介绍，长海的水从地下流入五彩池。",
        "point": [
          103.930391,
          33.04856
        ],
        "source": "https://www.openstreetmap.org/way/193668233"
      },
      {
        "id": "long-lake",
        "overviewPriority": true,
        "label": "长海",
        "kind": "lake",
        "section": "则查洼沟",
        "note": "九寨沟面积最大的湖泊。它沿高山谷地弯成狭长的 S 形，与附近的五彩池大小悬殊。",
        "place": "long-lake"
      }
    ],
    "sources": [
      [
        "九寨沟县 · 五花海",
        "https://www.jzg.gov.cn/jzgrmzf/c100134/202601/4d1beb1fdaf641b085329253892c37fe.shtml"
      ],
      [
        "九寨沟县 · 箭竹海",
        "https://www.jzg.gov.cn/jzgrmzf/c100134/202501/2f488d91946049249bcc0e14554505d3.shtml"
      ],
      [
        "九寨沟县 · 诺日朗瀑布",
        "https://www.jzg.gov.cn/jzgrmzf/c100134/202601/06fb176a3775454fad975f03c3ae6f2b.shtml"
      ],
      [
        "九寨沟县 · 长海与镜海",
        "https://www.jzg.gov.cn/jzgrmzf/c101368/202507/e83ce8f389d34fb4b78ef1f9f461398e.shtml"
      ],
      [
        "九寨沟县 · 熊猫海瀑布",
        "https://www.jzg.gov.cn/jzgrmzf/c100134/202501/db0ad747e5c04e348a5d76aa7c0852df.shtml"
      ],
      [
        "红星新闻 · 五彩池的季节水位",
        "https://static.cdsb.com/micropub/Articles/202304/e764b5dd15bf447426c56f95345cc40b.html"
      ],
      [
        "《环境科学前沿》· 日则沟湖泊与震后水体变化",
        "https://www.frontiersin.org/journals/environmental-science/articles/10.3389/fenvs.2022.990185/full"
      ]
    ]
  },
  "danba-valley": {
    "title": "丹巴河谷与藏寨",
    "area": "close-danba",
    "lead": "大金川和小金川在县城相会。沿大金川往北，甲居的房屋散落在谷坡上。县城东边，中路藏寨的田地也高出河谷。",
    "aliases": [
      "丹巴",
      "甲居",
      "中路",
      "大金川",
      "小金川"
    ],
    "members": [
      {
        "id": "danba",
        "place": "danba",
        "label": "丹巴县城",
        "kind": "town",
        "overviewPriority": true
      },
      {
        "id": "jiaju",
        "place": "jiaju",
        "label": "甲居藏寨",
        "kind": "site",
        "overviewPriority": true
      },
      {
        "id": "zhonglu",
        "place": "zhonglu",
        "label": "中路藏寨",
        "kind": "site",
        "overviewPriority": true
      }
    ],
    "sources": [
      [
        "甲居藏寨",
        "https://www.openstreetmap.org/way/525755155"
      ],
      [
        "中路藏寨",
        "https://www.openstreetmap.org/way/525755153"
      ],
      [
        "丹巴县城 · 大金川与小金川汇流",
        "https://www.peopo.org/news/834267"
      ]
    ]
  },
  "tagong-basin": {
    "title": "塔公草原与寺塔",
    "area": "close-yala",
    "lead": "力丘河绕过镇子西侧。塔公寺在密集的街巷里，往东偏北，木雅金塔立在开阔的草地上。",
    "aliases": [
      "塔公",
      "塔公寺",
      "木雅金塔"
    ],
    "members": [
      {
        "id": "tagong",
        "place": "tagong",
        "label": "塔公草原",
        "kind": "site",
        "overviewPriority": true
      },
      {
        "id": "tagong-monastery",
        "place": "tagong-monastery",
        "label": "塔公寺",
        "kind": "site",
        "overviewPriority": true
      },
      {
        "id": "muya-stupa",
        "place": "muya-stupa",
        "label": "木雅金塔",
        "kind": "site",
        "overviewPriority": true
      }
    ],
    "sources": [
      [
        "四川在线 · 塔公草原与雅拉雪山",
        "https://sichuan.scol.com.cn/ggxw/202507/83086779.html"
      ],
      [
        "Sentinel-2 · 塔公寺与木雅金塔",
        "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20261025_1_L2A"
      ],
      [
        "《旅游》· 塔公寺与木雅金塔",
        "https://lyzz.visitbeijing.com.cn/news/detail?id=24699"
      ]
    ]
  },
  "muge-lakes": {
    "title": "木格措与七色海",
    "area": "close-muge",
    "lead": "木格措的湖面横在群山间。顺谷往东北，七色海细长如带。越过七色海西边的山脊，公路沿着红海子岸边的草地拐了个弯。",
    "aliases": [
      "木格措",
      "康定",
      "红海子",
      "七色海"
    ],
    "members": [
      {
        "id": "muge",
        "place": "muge",
        "label": "木格措",
        "kind": "lake",
        "overviewPriority": true
      },
      {
        "id": "qisehai",
        "place": "qisehai",
        "label": "七色海",
        "kind": "lake",
        "overviewPriority": true
      },
      {
        "id": "honghaizi",
        "place": "honghaizi",
        "label": "红海子",
        "kind": "lake",
        "overviewPriority": true
      }
    ],
    "sources": [
      [
        "文化和旅游部 · 木格措与七色海",
        "https://zhuanti.mct.gov.cn/rxhmxjgn2022/beijing/detail_g7yU_506/3477.html"
      ],
      [
        "红海子",
        "https://sichuan.scol.com.cn/ggxw/202612/83375105.html"
      ]
    ]
  },
  "huanglong-pools": {
    "title": "黄龙沟的彩池与古寺",
    "area": "close-minshan",
    "lead": "争艳池沿着沟底铺开。往上游，两侧山坡渐渐合拢。黄龙古寺背后，五彩池沿坡面层层升高。",
    "aliases": [
      "黄龙",
      "黄龙沟",
      "争艳池",
      "黄龙古寺",
      "黄龙五彩池"
    ],
    "members": [
      {
        "id": "zhengyan-pools",
        "place": "zhengyan-pools",
        "label": "争艳池",
        "kind": "site",
        "overviewPriority": true
      },
      {
        "id": "huanglong",
        "place": "huanglong",
        "label": "黄龙沟",
        "kind": "site",
        "overviewPriority": true
      },
      {
        "id": "huanglong-temple",
        "place": "huanglong-temple",
        "label": "黄龙古寺",
        "kind": "site",
        "overviewPriority": true
      },
      {
        "id": "huanglong-five-color",
        "place": "huanglong-five-color",
        "label": "五彩池",
        "kind": "site",
        "overviewPriority": true
      }
    ],
    "sources": [
      [
        "新华网 · 黄龙五彩池",
        "https://sc.news.cn/20261116/7fef479bed874ce1b0c6b0f579cdbfff/c.html"
      ],
      [
        "阿坝州地方志办公室 · 雪宝顶与黄龙",
        "https://dfzb.abazhou.gov.cn/abzdfsbgs/c104052/202204/63c1d56f8ec94cf38a232712cee551b9.shtml"
      ],
      [
        "《新民晚报》· 争艳池与五彩池",
        "https://wap.xinmin.cn/content/32206142.html"
      ],
      [
        "人民日报海外版 · 黄龙钙华",
        "https://www.forestry.gov.cn/lyj/1/dfdt/20260623/677455.html"
      ]
    ]
  },
  "songpan-valley": {
    "title": "岷江上游的松潘与川主寺",
    "area": "close-songpan",
    "lead": "从川主寺镇沿岷江往南，开阔的河谷逐渐收窄。到了松潘古城，城墙沿着山坡向上延伸。",
    "aliases": [
      "松潘",
      "松潘古城",
      "川主寺",
      "岷江"
    ],
    "members": [
      {
        "id": "songpan",
        "place": "songpan",
        "label": "松潘古城",
        "kind": "town",
        "overviewPriority": true
      },
      {
        "id": "chuanzhusi",
        "place": "chuanzhusi",
        "label": "川主寺镇",
        "kind": "town",
        "overviewPriority": true
      }
    ],
    "sources": [
      [
        "松潘古城",
        "https://www.songpan.gov.cn/spxrmzf/c100050/202607/a3d24135b3f54055ad72b2ba01505d77.shtml"
      ],
      [
        "川主寺镇",
        "https://www.songpan.gov.cn/spxrmzf/zzfxx/202608/61f879f6a24746718025c78e2c42777e.shtml"
      ]
    ]
  },
  "bipeng": {
    "title": "毕棚沟的两片湖",
    "area": "close-bipeng",
    "lead": "龙王海两岸是林地。沿沟向西南溯源，山谷几次转弯，到了磐羊湖，雪峰下的岩壁已经近在眼前。",
    "aliases": [
      "毕棚沟",
      "毕棚",
      "理县",
      "龙王海",
      "磐羊湖"
    ],
    "members": [
      {
        "id": "longwang-hai",
        "place": "longwang-hai",
        "label": "龙王海",
        "kind": "lake",
        "overviewPriority": true
      },
      {
        "id": "panyang-lake",
        "place": "panyang-lake",
        "label": "磐羊湖",
        "kind": "lake",
        "overviewPriority": true
      }
    ],
    "sources": [
      [
        "龙王海",
        "https://www.abazhou.gov.cn/abazhou/c101955/202401/8cd34c086e874a019a74b67c4064ad53.shtml"
      ],
      [
        "磐羊湖",
        "https://www.abazhou.gov.cn/abazhou/c101955/202401/8cd34c086e874a019a74b67c4064ad53.shtml"
      ]
    ]
  }
};
