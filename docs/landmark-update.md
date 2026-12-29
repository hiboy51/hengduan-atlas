# 双周地标更新

建议隔周三北京时间 10 点复核一次。每次沿一条沟谷或一段公路，找能连成一次探索的景物和城镇。有证据才收录，无需凑满数量。默认只更新本地调试版，发布另行安排。

首批已完成[川西摄影地标](west-sichuan-scenic.md)和[川西城镇与村落](west-sichuan-hubs.md)。第二批已复核道孚、炉霍与马尔康。下一批建议先核对叠溪古城遗址、现代镇区与海子的位置关系。先查是否可借用已有地标解释，再决定是否需要单独图钉。

## 资料时限

先在项目根目录运行 `python3 scripts/material_dates.py`。它列出未来 30 天内将失效的来源和首次失效日。按北京时间当天回推五个公历年，含边界日。闰日回推到平年按 2 月 28 日计。日期用 `YYYY-MM-DD`。只能确定年或月时，整段时间均在窗口内才可用。替换、删去或撤回资料后重跑。构建和校验均会拦截过期、未来、缺证和未登记的引用。

用 `python3 scripts/material_dates.py --days 90 --json` 查未来一季，也可把天数换成 45、60 或 180。`firstExpired` 当天已不可用。只有年月的日期从当月第一天算起。按 `uses` 找到引用文件、对象或分节。文字同一网址只列一次，保留每次直接引用及其选点、专栏或章节线索。原帖按照片分别列，拼接影像的每个产品都列出使用图幅。天数只影响提醒范围，五年核验照常执行。

用 `python3 scripts/material_dates.py --windows` 一次查看未来 1–45、46–90、91–180 天三段。加 `--json` 可依次读取 `windows[].deadlines[]`。三段互不重叠，按北京时间首次失效日分组。`lastUsable` 是最后可用日，`dateField` 分别为文字发布或有据修订日 `published`、实拍日期 `takenOn`、卫星采集日 `acquired`。年月或时段的起止边界在 `dateFrom` 和 `dateTo`。按 `uses` 逐处核对，尤其留意同张图的地点、观景、探索分类封面、三江并流切换插图和专栏分节用途。章节切换沿用 src/map/chapter.js 中 riverVisits 的顺序。第 5 项指定另配图片时，以该图为准。只登记整篇来源的，不把它分派给某一节。此命令不联网，要另查原页和图片是否仍能无登录打开。

| 资料 | 复核和登记 |
| --- | --- |
| 文字、图表依据、公布海拔、选点依据 | 在 [文字来源表](../data/text-sources.json) 用完整网址去重，填写 `published`、`evidence`。核原文、文号、期刊刊期或报告封面，指出日期和证据位置。改版需有正文实质修订的证据。新转载、模板时间、抓取时间和链接中的数字不能单独证明时效。 |
| 内嵌实拍、组图和外部原帖 | 在 [地标](../data/imagery/landmark-photos.json)、[章节](../data/imagery/photographs.js)、[外链](../content/external-landmark-photos.js) 按图填 `takenOn` 与 `dateEvidence`。核原片 EXIF、作者作品日期或明确的拍摄图注。只有上传日期、新闻日期、论文刊期的照片留空。另查作者、许可、原始机位。组图必须有具体图号并无登录实开。 |
| 专栏封面与分节插图 | 在 [专栏](../content/column-library.js) 显式选封面 `image`。正文用 `fieldPhotos` 放登记过的实拍或卫星图，用 `fieldReferences` 引用已审核的地点或观景原帖。只说明本节的器物、操作或设施照片放在[分节原图表](../content/column-photo-links.js)，按文章 ID、节号登记 `illustration`、图号、作者、出处、拍摄日及依据。同一篇报道里的不同照片分别核日期。 |
| 卫星图、拼接及图注 | 用产品采集时间 `acquired` 和原产品链接，跨景核对所有产品号与同轨批次。跨日合成登记区间以及逐日输入摘要。首尾及每次过境均须合格。复用地图图幅作配图时沿用图幅日期，明确标为卫星图。 |
| 探索分类 | 在 [路线](audit-west/routes.json)、[季节与湖泊](audit-west/seasons.json)、[雪山](audit-west/snow.json) 中逐点写明依据与来源。用 `node scripts/check-pinyin.cjs` 比对各个入口的实际成员、游线里群景和单点的先后。卫星图可支持地形方位，不能由此推断别名、现场机位或往年秋色。 |

历史事件、观测时段和图表数据年份按原文保留，所引文献须在窗口内。基础高程网格、矢量、定位用地图对象、版权与许可保留原始版本信息。不能以地图位置链接代替地名来历、统计和测量出处。旧版设计稿、验收记录和开发日志只用于追溯。重新采用其中的内容要逐条过当日检查。

### 补采与登记

1. 从[历次复核](material-review/README.md)中的留缺和当日临期项开始。按原说法、对象和用途列出所有入口，含专题段落、章节、地图、同地组内、地点与观景。新增时也先查最新原始版本。同样可信、同一口径下优先用更新的资料。若较新的拍摄角度、清晰度或数据口径不合，写清取舍。
2. 文字按原地名、别名、数值与对象交叉检索，优先查主管部门、原始调查、学术论文和实地记录。逐条对照正文。没有同口径的新证据就保留可观察事实，撤掉没有依据的数字、日期或因果。以图钉网格约值补充读图时，标明取样位置，原公布数值仍记为缺项。
3. 实拍先查可转载原片的许可、拍摄时间、作者和机位，再查近期图集、媒体组图和作者游记。未获图片转载许可，不复制或热链图片；先核原站整页阅读器是否符合四级展示准则，否则核普通原文链接是否符合条件。原帖均须用无登录浏览器定位到具体照片并实际看图，明确禁止相关使用或不合格则不展示。两种用途都能从同一张照片辨认时外链才用 `both`。原帖或原活动记录能限定拍摄时段时，地点、观景和专栏分节的外链均可填 `YYYY-MM-DD/YYYY-MM-DD` 并在 `dateEvidence` 记录上下限证据，整段须合格。上传、转载和旅行攻略的编辑日期不能推断拍摄日。
4. 确实找不到合格资料，才撤下旧内容、图注和失效入口。可另用有日期的卫星图说明俯视地形，实拍仍记缺。检查网页的图文、原图署名、组内入口和原路返回。脚本只能核对登记，实质内容须人工查证。

#### 实拍、在线原片和出处

- 先核对照片本身的授权。图注和弹窗均列作者、拍摄日期、转载来源、适用许可和缩图处理方式。来源链接保留原作和许可页，遵从原作者指定的署名。核准可再分发后再用导入脚本制作缩图。山体全景可在审核输入标 `context: true`，放在地理说明后，不能代作单峰主图或指定机位的观景照。
- 另有 [图库与视频画面导入实例](material-review/photo-audit-200-20261228/approved.json)。核实单件许可，图库输入按键名准备本地 JPEG 和 SHA-256，视频另记题名、时刻与原报道是否披露 AI 辅助。相同原作若有多种用途，分别核地物、裁区和署名。用 `scripts/import_landmark_photos.py` 的 `--local-dir` 参数指定已核输入目录。
- 原片须能直接打开到同一张照片，并允许在图集内展示。现支持已核准的 Commons 全幅原片。在审核记录填 `original.url` 和 `original.integrity`。前者取文件页的原始图片地址，后者为 `sha256-` 加已审原片的 SHA-256 二进制摘要的 Base64 编码。导入器先比对原文件再做缩图。浏览器只在读者选择在线原片时请求，禁止重定向并校验版本。原作变更后重新核拍摄日期、机位、作者和许可。
- 同一地点有一张内嵌实拍和一张合格原站照片时，在原站记录写 `pair`，依次给出两个可辨的景物短名。作为相同用途的补充图时注明 `supplement: true`。若两张均可转载，按 [洛绒牛场实例](material-review/photo-landing-20261229/approved.json) 以 `地标ID--second` 登记第二张和两个短名。保留原地点与观景用途。主图和第一个标题共用按钮，第二个标题直接打开另一张。两入口同排等宽，放在署名前。单独的原文照片仍随地点、群景或专题相应段落展示，普通外链单列。未获授权不复制、不热链、不预取。
- 逐页核许可和限制，在 [原站复核表](../content/source-reader.json) 登记含原生锚点的完整地址、复核日、图号和画面细节。构建只对逐字相符的链接启用弹窗。优先单图锚点，正文或章节锚点也必须让目标图直接完整入屏。`fit` 两项分别为照片高度占原页宽度的百分数和图片上方预留的 CSS 像素。比例填 0 时第二项为该原页所需的最小高度。按原页实际布局复核，不裁剪原站、不模拟滚动。没有明示禁止不代表取得图片使用权。
- 弹窗只在明确点击后加载原站整页。默认使用禁用脚本的 `page`。确需脚本时，须经逐页复核与 `scripts/source_readers.py` 中独立的 `gallery` 许可。不得扩大到整个域名，不给同源、表单、弹出窗口、顶层跳转权限。框内后续文档沿用该框权限。保留顶部原始出处。需要找图，只有正文、图说、封面、推荐图、占位、部分画面，或首开重开不稳均判失败。先找同用途替代，仍失败就撤下该照片来源，不能改挂普通链接。
- 普通原文链接适用于独立核准的新标签阅读，例如有公开原帖且只允许链接的来源。先核作者、供图社、承载网站的授权和链接限制，实际匿名定位到目标照片。转载页不能消除上游限制。有链接限制的旧稿按原用途补查，必要时只以刊名、日期说明文字出处，照片缺项单独登记。
- 用 `node scripts/smoke-photo-original.cjs http://127.0.0.1:8890/` 检查缩图、原片损坏、关闭和返回。加 `--live` 验证原片真实加载。再用 `smoke-landmark-photos.cjs` 与 `smoke-journal.cjs` 分别核地标、群景和专栏。
- 用 `node scripts/smoke-source-reader.cjs http://127.0.0.1:8890/` 检查阅读、失败、离线和原路返回，加 `--2d` 复核二维。默认分存于 `dist/source-reader/{webgl,2d}`，可用 `ATLAS_READER_OUTPUT` 自定。用 `node scripts/smoke-photo-pairs.cjs http://127.0.0.1:8890/` 检查两入口的宽高、命中、顺序、署名、半屏和展开、键盘、横屏大字号与原路返回。常规测试只用本机替身。
- 另在成品中逐个实点独立、群景、公路与专题入口。桌面和模拟触屏各用独立匿名会话，首开、关闭、重开均不在原文中触发滚动、点击、选页或展开。等原站自然排版稳定后核目标文件、解码、整幅边界和遮挡。页面加载完成、普通标签页成功均不能替代实图。关闭后核阅读位置、焦点与返回层数。
- 在 `docs/material-review/reader-live-YYYYMMDD.json` 逐条登记完整网址。同日复测依次加小写字母后缀，保留首份记录，各网址取最后一次结果。见 [逐入口实测](material-review/reader-live-20261229b.json)。一个网址只能对应一张目标图。每个 `routes` 项填入成品地址片段 `entry`、清单用途 `use` 和四次独立的 `checks`。地标用 `use/external/地标/角色`，有图号加原定位文字，专题另列文章和节次。核对选择器、原站图序、文件名、画面细节、模式及尺寸。跨入口不可借用检查结果。可用 `node scripts/audit-reader-images.cjs --live "原文完整网址" "http://127.0.0.1:8890/"` 复测已登记的原站，还要看实图。撤换按下节登记。

只新增来源时，在写好日期证据后运行 `python3 scripts/material_replacements.py --update`。换源或下线时，在 `docs/material-review/` 新建本轮复核文件，以下为格式示例。把 `scope`、`old` 从 [current.json](material-review/current.json) 的原记录复制过来。旧网址仅供追溯，不在图集中展示。卫星图换到另一份 JS 文件时，旧记录仍按原文件全名登记。选用新图须核对同一个图幅 ID、图钉位置和地物。另一处地标、外围影像和专题插图各自保留独立用途。

```json
{
  "reviewed": "2026-12-23",
  "items": [{
    "scope": "external/peak/observation",
    "old": "https://example.org/old",
    "query": "观景台全称 别名 目标峰 拍摄于",
    "checked": ["https://example.org/original"],
    "selected": [],
    "note": "原帖是隔谷拍摄的山壁，未见从这座观景台所见的峰顶。"
  }]
}
```

- `reviewed` 填北京时间复核日。每个撤换项一行，`checked` 填核过的原始页面或可重放的检索地址。采用的链接同时写进 `selected` 并登记到现用数据。没有合格候选才留空，并写明具体原因。原图兼有两种用途、仅补齐一种时，用 `unfilled` 列出缺的角色。
- 用 `python3 scripts/material_replacements.py --update --review docs/material-review/文件名.json` 核对后更新清单。请勿手改清单跳过检索。运行 `python3 scripts/debug.py --build-only` 和 `python3 -m unittest discover -s scripts -p 'test_*.py'`。核对实际页面与本轮登记，后续失效时间从最早可能的拍摄日算起。
- 清单的 `sources` 保留原来的网址和用途汇总，`uses` 逐项列出专栏分节、专栏封面、章节配图和原帖图号。组图的 `title` 末尾用全角括号标出图号。原帖按天或段落重新编号时，保留括号内的日期或段名。清单用 `@` 连接这段定位文字。只改图号或只撤下一个分节，也须复核。
- 换图前复制原来的 `scope` 和网址。运行 `python3 scripts/material_replacements.py --update` 会列出仍需复核的撤换项。优先按 `use/` 开头的明细登记，同一次撤换连带消失的汇总无需重复登记。没有明细的条目仍用 `sources` 里的原用途。比如只撤理小路第二节的理县端洞口照片，登记 `use/article/lixiao-road/2/external/lixiao-east/place@「大梁弯棚子」一段第 2 图`。如果地图也撤下这张照片，另登 `use/external/lixiao-east/place@「大梁弯棚子」一段第 2 图`。同一原帖换图时，`note` 里写明新图号和采用依据。
- 修改专栏标题、地标入口或节次时，核对 `entry`、`related`、`articleObservations` 与旧书签。图表数据与来源登记在同一篇，注明变量、单位、观测对象、年代及误差口径。卫星插图须用该点的高清核心，或索引明确对应的同名中景。放大后核对标注位置、画面边缘与署名。检查地图回图另等该视角的图层与镜头就位。

## 每次怎样选点

1. 从上轮缺口开始。读者在哪里、眼前能辨认什么、哪一处变化值得追下去？按[探索数据新增标准](exploration-data-workflow.md#1-立项先确定探索价值再确定点位)核传播共识或有据例外：热门、讨论充分、冷门但已传播的真实地点优先，再核代表性取景、可辨认地貌和准确位置。没有同口径客流数据时不作热度排名。
2. 内容核对名称、别称、WGS84 经纬度、目标边界、海拔、地点照和观景照。用景区、地方政府、地籍或地图对象相互核对。镇区、车站、景区入口各有位置。补给和转车需注明依据，排除会过期的营业、库存、班次和通行承诺。
3. 对照原图和地貌核机位，查作者、原帖及实际许可。按[四级照片展示准则](exploration-data-workflow.md#照片主题与展示优先级逐张逐用途决定)逐级核验：可分发图片登记到 `data/imagery/landmark-photos.json`；不能内嵌时依据原站条款、匿名实测与技术条件核原文弹窗，否则只在第 3 级条件满足时登记原站补充链接。明确禁止相关使用或主题不符、无法核对即留缺。地点与远望目标分别验收。
4. 用卫星中景判断同框关系。沿同一条沟或同片草场的目标可合组，已有单点仍能直达。优先给一两个能预判去向的关系，必要时接一段专题。回看地图后须能回原段。没有合适关系可留空。
5. 对新增和既有地点交叉复审。请另一名审核者用地标名和拼音找到目标，对照影像、实拍、原始出处和显示的海拔，再沿文案走到下一站。核不实的点进入候选表，保留待求证的问题和已查资料。

## 从找图到入库

常规网页构建不下载影像。筛选卫星图另需 Pillow、NumPy 和 Rasterio，查询公开图源需要网络。先保存原状，再为目标找备选时相。以下示例会输出候选和复核文件，不会自动覆盖图集。

```sh
python3 scripts/audit_imagery.py --output dist/quality-before
python3 scripts/sentinel_scene.py --existing gongga --list
python3 scripts/sentinel_scene.py --existing gongga --scene S2C_47RQN_20260123_0_L2A --max-cloud .4 --output dist/review-gongga.json
python3 scripts/sentinel_scene.py --point 101.8833 30.87931 --list
python3 scripts/sentinel_mosaic.py close-bing S2A_47RMM_20261025_0_L2A S2A_47RML_20261025_0_L2A --output dist/review-bing.json
```

- 新点按经度、纬度传入 `--point`，选定单景后用 `--scene` 替换 `--list`，可用 `--size` 设置裁幅宽度（公里）。既有点沿用原边界。先剔除缺测、坏像元和遮住目标的云影，再比较雪坡、林地、谷底。跨图幅中景使用同一次过境的相邻图幅。判断口径见[海螺沟参照与逐图复核](imagery-review-021.md)。
- 将选定的地形与影像登记在 `data/terrain/`、`data/imagery/` 对应图层和 `data/terrain/closeup-index.js`。保留产品号、日期、图源和署名。把分类统计和压缩图 SHA-256 一并登记到 `data/imagery/scene-review.json`。图钉附近默认不得有云影，确有分类歧义须附人工核查说明。不可用插值冒充更高分辨率。
- 同步核对 `content/extra-landmarks.js`、`content/landmark-geography.js`、`content/landmark-categories.js`、`content/pinyin.js` 及 `content/travel-groups.js`。公开海拔单列，采样约值注明取样位置。修改 `src/connections.js` 前先找旧点能自然引入新点的位置。有专题时同时核对 `content/column-library.js` 的地标入口及 `src/connections.js` 的分节落点。

## 交付检查

```sh
python3 scripts/build_landmark_elevations.py
python3 scripts/audit_imagery.py --output dist/quality-after --previous dist/quality-before
node scripts/check-pinyin.cjs
python3 scripts/build.py
python3 scripts/check.py
ATLAS_CHECK_ALL_WEST=1 python3 scripts/debug.py --check exploration west-sichuan satellite-seams
```

检查本机 `dist/quality-after/index.html` 的原图、改后图和实际渲染。在本机预览中分别走手机和桌面两种宽度。用汉字和拼音进入，沿关系探索，阅读，回看地图，再返回并重开探索。核对地标、镜头、阅读位置、分类与关键词。加查小屏大字号、慢载、首帧与回退。川西以外的新地点按批次补对应检查。

在 `docs/exploration-roadmap.md` 记录本轮原计划、追加、后续计划。列出入选和暂缓原因、来源缺口、实际复验范围、网页资源体积与首屏变化。保留原始复核数据以备比较。仅提交本轮相关改动，报告短哈希和完整说明。
