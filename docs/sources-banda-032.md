# 邦达至怒江七十二拐、六库城区的定位和图幅

表中坐标为 WGS84 经度、纬度。近景按[图钉脚本](../scripts/build_landmark_elevations.py)在 Copernicus GLO-30 栅格三角形内插值，按十米取整。位置参考 [© OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。可用[图幅脚本](../scripts/build_banda_tiles.py)复核。

| 名称 | 图钉与采样 | 地理关系和取舍 |
| --- | --- | --- |
| 八宿 · 邦达镇 | [邦达镇节点](https://www.openstreetmap.org/node/332543107) 97.2925236, 30.2104104，4121.0 米，约 4120 米 | 镇区沿谷地公路分布。[旧 G318](https://www.openstreetmap.org/way/1574057188) 与 [G214](https://www.openstreetmap.org/way/23807974) 的[交点](https://www.openstreetmap.org/node/288425185)在标记北约 108 米。图钉取镇区，排除同名机场。旧路从镇区向南爬坡，翻到业拉山口。 |
| 业拉山口 | [旧路节点](https://www.openstreetmap.org/node/14337482220) 97.3102098, 30.15634，4643.824 米，约 4640 米 | 落在[业拉山口具名范围](https://www.openstreetmap.org/way/785755392)内，距原候选面中心约 2 米。对照[旧路](https://www.openstreetmap.org/way/1574057188)附近的 132 个节点，此点在山口公路局部最高处。鞍部剖面中心在图钉北 60 米，山脊大致东西向，公路从北往南越过。向西南可追到下坡折返路。[八宿县政府介绍](https://basu.changdu.gov.cn/bsxrmzf/c100810/202005/b86ab231f4f549b9bd562f899cfb9d46.shtml)同时列 4618 米和 4651 米，均不用于替代图钉估值。 |
| 怒江七十二拐 | [盘山旧路节点](https://www.openstreetmap.org/node/14337483070) 97.2836578, 30.12158，4040.319 米，约 4040 米 | 图钉落在[旧 G318 连续弯道](https://www.openstreetmap.org/way/1574057189)上，[业拉山观景台](https://www.openstreetmap.org/node/2777294462)位于其北偏东约 1 公里。取样位置只代表弯道中的一点。用七十二拐作地名，弯道总数的说法不一。 |
| 泸水 · 六库城区 | [六库街道节点](https://www.openstreetmap.org/node/5253629601) 98.8534707, 25.8531315，824.473 米，约 820 米 | 以怒江东岸街区为城区锚点。沿江过弯前后，两岸房屋较密的一侧发生变化。图钉南约 330 米是[六库怒江大桥](https://www.openstreetmap.org/way/24348423)，其北侧另有[向阳吊桥](https://www.openstreetmap.org/way/24348425)。图钉西北可辨[中交连心桥](https://www.openstreetmap.org/way/1006216991)。桥面、水面及街道办事处均另有位置，避用为城区海拔。 |

## 图幅和验证

- 藏东三处共用 close-banda-town，12 × 18 公里。[2026-09-26 影像 S2C_47RLP_20260926_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RLP_20260926_0_L2A) 的谷地、路口和折返段比 2023-05-30 的灰褐背景更易辨认。旧路只宜观察线形，影像无法逐一道出所有急弯。
- 六库单列 close-liuku，12 × 12 公里。[2023-09-04 影像 S2B_47RMJ_20230904_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RMJ_20230904_0_L2A) 的城区地形阴影少于 2025-03-27，浅色江面衬出跨江桥。细小吊桥须配合实拍辨认。
- 中景为约 20 米 Sentinel-2 L2A 影像、约 60 米高程。四处各有约 6 × 6 公里近景，同日同场景约 10 米影像、约 30 米 GLO-30 高程。两处高程分别取自 [N30 E097](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N30_00_E097_00_DEM/Copernicus_DSM_COG_10_N30_00_E097_00_DEM.tif)、[N25 E098](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N25_00_E098_00_DEM/Copernicus_DSM_COG_10_N25_00_E098_00_DEM.tif)。六层影像 SCL 无云、云影、缺测或缺陷，RGB 三波段无缺值。四幅核心与对应中景共有 43472 个重合高程节点，数值逐点一致。
- 邦达和六库的 EOX 2016 外圈有大块云遮，仅保留过渡地形。两地的中景和核心区均用上表的卫星影像。

## 实拍核查记录

四张图均为地点照。逐一用匿名浏览器打开 Commons 原作，核对作者、许可和原图摘要，仅按图集规格缩小或压缩。表中的图号是 Commons 文件页 ID。

| 地点 | 拍摄日期、原文件及作者 | 许可 | 取景核实与用法 |
| --- | --- | --- | --- |
| 邦达镇 | 2008-09-16 · [Pomda.jpg，11571422](https://commons.wikimedia.org/wiki/File:Pomda.jpg) · Reurinkan | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | 原题注明 Pomda，Baxoi。摄影位置 97.292222, 30.194500，在图钉南约 1.8 公里。山坡、谷地草甸、镇区房屋同框，能同卫星图对读。Commons 的署名拼作 Reurinkan，原页面链到 [Flickr](https://www.flickr.com/photos/reurinkjan/2926927348/) 用户 reurinkjan，沿用文件页所署名。备用[广场近照，54469996](https://commons.wikimedia.org/wiki/File:帮达镇广场_-_panoramio.jpg)可见店铺和道路，山谷环境不如选图清楚。 |
| 业拉山口 | 2008-09-16 · [Tibet ,Gama la (pass) - 3290560477.jpg，87283601](https://commons.wikimedia.org/wiki/File:Tibet_,Gama_la_(pass)_-_3290560477.jpg) · reurinkjan | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | 照片定位 97.310111, 30.156194，距旧路山口约 19 米。石拱顶部形状、两侧裂隙、右侧独立岩块与剑刚[《业拉山垭口》第 3/7 幅](https://dp.pconline.com.cn/photo/5209667_3.html)、艾渉[《业拉山和九十九道拐》第 4、6/10 幅](https://dp.pconline.com.cn/dphoto/list_2257102.html)吻合。两组交叉核对照片均在无登录浏览器看过，仅用于辨认地物。图注限于山口旁的岩脊和石拱，照片未拍到公路，不据此图推断旧路线位。 |
| 怒江七十二拐 | 2012-08-10 · [72拐 - panoramio.jpg，56993878](https://commons.wikimedia.org/wiki/File:72拐_-_panoramio.jpg) · 山海风 | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) | 原图标题和实景均对应七十二拐。沟底绿带、路面连续折返与[四川在线华小峰摄组图第 1、4、5 幅](https://sichuan.scol.com.cn/ggxw/202409/82599114.html)相符。文件登记机位 97.289804, 30.144301 距道路图钉约 2.6 公里，未证实摄自现有观景台。只作路段本身地点照，不指定机位。 |
| 六库城区 | 2024-05-31 · [怒江泸水段 - 航拍 - 2024-05-31 04.jpg，150850237](https://commons.wikimedia.org/wiki/File:怒江泸水段_-_航拍_-_2024-05-31_04.jpg) · 瑞丽江的河水 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | 作者明确标注两座桥名。机位 98.851878, 25.853131，距标记约 160 米。在机位以南，先是向阳吊桥，再是六库怒江大桥，桥梁形态和顺序与道路数据一致。近远景同框可比较两岸房屋分布。 |

不据照片拍摄日推断卫星图拍摄日。按原许可保留作者、来源、许可链接及处理说明。
