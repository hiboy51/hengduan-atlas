# 2026 年 12 月 30 日全书文案复核

[全书逐项结论与验收范围](../../editorial/README.md) · [首批资料复核](../editorial-pilot-20261230.md) · [上轮实拍补采与留缺](../photo-landing-20261229/README.md)

这次校订已有图集。保持原有选点、资料地址、影像产品、照片文件、拍摄日期和高程来源。按北京时间在 2021 年 12 月 30 日至 2026 年 12 月 30 日范围内核了 583 条有日期的文字依据、329 条实拍记录和 197 个卫星产品地址。实拍缺口仍按原来的地点、观景、封面和专题用途分开。没有把外链图片拷入图集，也没有把上传日期当作拍摄日期。

## 分稿和终审

下表链接的是各阶段的原始工作记录。分稿从试修完成后算起，终审按合版稿判断，最后一轮定稿由主编复验。分稿中的题名、改留数和建议以当时为准，部分题名后来又改过。各稿的文件简称相对项目根目录、`docs/material-review/` 或本机工作目录 `dist/editorial-full/`。其中 `before-pages` 为原书快照，`after-pages` 为首轮专题，`final-pages` 为全书送审版，`book-pages` 为终审后复验。工作副本、原站实测日志和截图不随网页发行。

| 内容 | 分稿审读和证据 | 独立终审 |
|---|---|---|
| 七栏专题及章节 | [翻山进村、村里的手艺](pc-notes.md) · [江河去向、湖边细看](water-notes.md) · [看山与看天、冰川脚下、山野生灵及山河导览](ice-notes.md) | [53 篇逐篇意见](text-review.md) |
| 地标、观景、实拍与推荐 | [前 176 处](a-notes.md) · [后 176 处](b-notes.md) · [前表顺序](a-keys.txt) · [后表顺序](b-keys.txt) | [独立和组内入口对读](places-review.md) |
| 群景、游线与界面 | [76 组及游线](g-notes.md) · [组内专属推荐的出发地](g-keys.txt) | [成员、游线和提示复核](groups-review.md) |

## 合版后的取舍

- 查「玉树 结古 巴塘河 扎曲河 西来」及「巴塘河 结古 甘达」，对照 [结古河段](../jiegu-reach-20261228.json)、[白扎行程资料](../baizha-20261227.json)、[汇流点](../confluences-20261227.json) 和 [国家林草局资料](https://www.forestry.gov.cn/c/www/zrzrgy/568944.jhtml)。南侧巴塘河有图上河段和纪念馆岸别可核。城内两河合称，西来支流的单独标名不据方位推断。囊谦的扎曲另有去向。甲桑卡一带保留资料中不同的河名。
- 查「Nutrient cycling Hailuogou Oe Table 1」，重读 [Yang 等 2025 年原文](https://pmc.ncbi.nlm.nih.gov/articles/PMC11789653/) 的表 1 与 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。原题为 *Nutrient cycling characteristics along a chronosequence of forest primary succession in the Hailuogou Glacier retreat area, eastern Tibetan Plateau*。统计图补署六位作者、刊名、重绘依据与许可。均值、标准差、样方数和单位保留。六处土壤样地与七处植被样地分开。
- 查「四方街 北龙村 玉津桥」，按 [大理街巷资料](../dali-streets-20261227.json) 区分地图上的东北方向和现场视线。跑回图时，正文专图和地标近景分别看。冰川、钙华、岩芯等写到哪一处样本、哪一年或哪次试验，就把结论限定在那里。
- 依据原有 `data/text-sources.json` 中的刊物、机构、图序、页码和采用段落，为 234 处原来通用的背景资料链接分配 183 个来源的短名。九寨沟沟口与长海引同一份报道，沟口资料不再借用长海的海拔。四姑娘山大峰、二峰、三峰的公布值各标同一份 [地质公园登山大会公告](https://www.sgnsgeopark.cn/trends/news/655-2024-09-13-08-44-38)，幺妹峰仍用另一份公告。丙中洛的怒江第一湾补齐观景点取样称呼。格里垭口收至云南迪庆，县界待核。伊拉卡垭口的远眺仅保留县政府资料支持的说法。
- 看过 122 张地标及专题实拍和 33 张内嵌场景图。木雅金塔用金色飞檐与石阶取代无法确认的塔顶，亚丁村按原图改为底层窗上两排方格。黑龙潭的桥拱倒影和朝北的观景说明分开。按「迪政当 迪正当」对读 [游记](https://www.meipian.cn/56hp0iee) 与 [原站核对表](../public-recheck-20261227.json)，正文仍作迪政当，图片入口保留原帖段名“迪正当村”和图号。原作标题、署名、许可及实拍原片上的字均按原件保留。
- 查「竹巴龙 朱巴龙」对读两岸乡镇名录，不推定两地同音。剑川组把去剑湖和去沙溪分开。鱼子西至格底拉姆据两点位置写东偏北。泸沽湖南岸观景点以 [站位与目标记录](../lugu-villages-20261227.json) 为准，向北偏西望格姆女神山，走婚桥到湖镇按相对方位写西北。黄胜关村的下一站写明黄龙九寨站。凡仅靠直线距离、无法证明能看见目标的地方，未添新的观景说法。
- 保留原群景成员、导航入口和专题回图目标。直门达是三江源组内河段，旧版直达专题时只查独立地标，顶部按钮可能回到上一处。改用现有组内河段入口。分享地址与搜索里的四个原分段名仍可用，周城、巴坡和迪政当的原沿途文字保留为检索别名。

## 终审后复验

桌面及模拟触屏各从 904 个入口复读。分节旧址 141 个，正文回图 96 处。逐一比对各端原有的 10,346 处可见链接或回图按钮，原目标与顺序不变，另加上文提到的一条图表许可。退冰图表的检查已分开核对 [PeerJ 原文](https://pmc.ncbi.nlm.nih.gov/articles/PMC11789653/) 与许可。章图在等待解码后核过 390 和 320 像素的贡嘎主峰及石鼓江湾。

对 3 处改了弹窗图名的入口和 3 处专题内原站照片，按 [实站表](../reader-live-20261229b.json) 的原图逐次检查。使用 `scripts/audit-reader-images.cjs` 里的 `check` 从实际入口点按。两端各首开和重开，未对原网站操作、翻页或滚动。以下为提交前网页实测。其余未改原站图名的旧入口保留上轮资料，普通原文链接不计作弹窗实测。

| 入口或用途 | 宽度 | 首开 | 重开 |
|---|---:|---|---|
| `#topic=ranges&article=mountain-stations` · `use/article/mountain-stations/3/external/yunrao-yala/observation` | 1378 | 通过 | 通过 |
| `#topic=ranges&article=mountain-stations` · `use/article/mountain-stations/3/external/yunrao-yala/observation` | 390 | 通过 | 通过 |
| `#group=genie-south&member=genie-eye` · `use/external/genie-eye/place` | 1378 | 通过 | 通过 |
| `#group=genie-south&member=genie-eye` · `use/external/genie-eye/place` | 390 | 通过 | 通过 |
| `#place=garze-monastery` · `use/external/garze-monastery/place@「甘孜寺」第 1 图` | 1378 | 通过 | 通过 |
| `#place=garze-monastery` · `use/external/garze-monastery/place@「甘孜寺」第 1 图` | 390 | 通过 | 通过 |
| `#topic=ranges&article=mountain-stations` · `use/article/mountain-stations/1/external/yaha-pass/observation` | 1378 | 通过 | 通过 |
| `#topic=ranges&article=mountain-stations` · `use/article/mountain-stations/1/external/yaha-pass/observation` | 390 | 通过 | 通过 |
| `#group=yading&member=chonggu-temple` · `use/external/chonggu-temple/place@正文第 37 图` | 1378 | 通过 | 通过 |
| `#group=yading&member=chonggu-temple` · `use/external/chonggu-temple/place@正文第 37 图` | 390 | 通过 | 通过 |
| `#topic=rivers&article=benzilan-flood-silt` · `use/article/benzilan-flood-silt/1/external/jinsha-bend/place@正文第 1 图` | 1378 | 通过 | 通过 |
| `#topic=rivers&article=benzilan-flood-silt` · `use/article/benzilan-flood-silt/1/external/jinsha-bend/place@正文第 1 图` | 390 | 通过 | 通过 |
