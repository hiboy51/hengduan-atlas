# 三江源东部七处中景与区域底图

## 七处中景

2026 年 12 月 16 日取数。各中景使用与对应近景同次过境的 [Sentinel-2 L2A 真彩影像](https://registry.opendata.aws/sentinel-2-l2a-cogs/)。下表链接指向 Earth Search 的具体产品。影像按经纬度重投影，采用 10 米 TCI 的首级 20 米概览，按面积聚合到约 30 米，存为 WebP。近景保留各自的 10 米影像和 GLO-30 地形。

| 地点 | 过境日 | 中景产品 | 中景像素 | 高程网格 | 云及云影占比 |
| --- | --- | --- | --- | --- | --- |
| 玛多县城 | 2025-09-13 | [S2A 47SMU](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47SMU_20250913_0_L2A) | 900 × 900 | 356 × 292 | 0% |
| 扎陵湖 | 2025-09-19 | [S2B 47SLU](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47SLU_20250919_0_L2A) | 1430 × 1373 | 565 × 445 | 0.0236% |
| 鄂陵湖 | 2025-09-19 | [S2B 47SLU](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47SLU_20250919_0_L2A) | 1338 × 1447 | 529 × 469 | 0.0061% |
| 曲麻莱通天河大桥 | 2025-09-24 | [S2C 46SGC](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_46SGC_20250924_0_L2A) | 902 × 900 | 353 × 292 | 0.0025% |
| 直门达河段 | 2025-09-24 | [S2C 47SLS](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SLS_20250924_0_L2A) | 651 × 649 | 252 × 211 | 0% |
| 杂多县城 | 2025-09-24 | [S2C 46SGB](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_46SGB_20250924_0_L2A) | 867 × 668 | 335 × 217 | 0% |
| 昂赛乡 | 2025-09-24 | [S2C 46SGB](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_46SGB_20250924_0_L2A) | 899 × 900 | 347 × 292 | 0% |

玛多县城取[玛查理镇的城镇节点](https://www.openstreetmap.org/node/8759257195)（东经 98.2120195°、北纬 34.916923°）。[行政区划资料](https://www.xzqh.org/show/china/2023/63/632626.html)的乡镇名录作「玛查理镇」，县政府驻地一栏作「玛查里镇」。9 月 13 日的 10 米影像中，该点落在连片街区内。近景宽约 5 公里，包含西南侧街区，影像为 500 × 501 像素，GLO-30 地形为 198 × 163 个格点。

两湖的中景按可见岸线取景，共用东经 97.48° 的边界。通天河桥离[近景 47SKT](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SKT_20250924_0_L2A) 的西边界约 6.9 公里。中景完整取自相邻的 46SGC，两个产品的采集标识均为 `GS2C_20250924T041601_005494_N05.11`。直门达靠近条带边缘，中景缩至约 19.5 公里见方。杂多取景向南偏移 0.03°，避开北侧一个场景分类缺测像素。

中景高程逐点取自 [Copernicus DEM GLO-90](https://registry.opendata.aws/copernicus-dem/) 的 3 角秒原网格，南北间距约 93 米，东西间距随纬度约为 76 至 78 米，数值四舍五入至米。图层字段 `step: 90` 表示产品标称间距。地形格点覆盖至图幅四边，影像和地形使用相同的经纬度边界。

Contains modified Copernicus Sentinel data 2025.

中景高程使用 [Copernicus WorldDEM™-90](https://dataspace.copernicus.eu/sites/default/files/media/files/2025-06/copernicus_contributing_mission_data_access_v2_cop_dem_licenses.pdf#page=20) 裁切并取整，© DLR e.V. 2010–2014、© Airbus Defence and Space GmbH 2014–2018。欧洲联盟与 ESA 通过 Copernicus 计划提供，保留所有权利。依法或受托负责 Copernicus 计划的机构对使用 Copernicus WorldDEM™-90 不承担任何责任。

## 重建与核验

在项目根目录使用装有 NumPy、Pillow 和 Rasterio 的 Python 运行 `python3 scripts/build_sanjiangyuan_context.py`。默认缓存位于 `dist/sanjiang-context/`，初次取数需要联网。常规构建和离线打开使用仓库内的两个 `sanjiangyuan-context.js` 文件。

- 逐幅核对产品采集标识和日期。20 米场景分类（SCL）检查覆盖裁片的完整源像素外接矩形，七幅均无类别 0 或 1。表中比例统计类别 3、8、9、10。分类存在误差，不能据此保证所有像素都没有云。
- 在相同经纬度范围内，将近景缩至中景的像素尺寸，比较解码后的 RGB。七处相关系数为 0.9759 至 0.9978，单通道平均偏差的绝对值最大约为 1.4 个灰阶。重叠区内，逐处对比 GLO-30 与 GLO-90 同坐标节点，高差绝对值的第 95 百分位为 0 至 6 米。该差异用于检查图层衔接，不能作为实测高程精度。

## 区域底图来源

整组远景取自 `data/imagery/satellite.js` 的 `regional`。用 [NASA Blue Marble Next Generation 月度底图](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-map/) 中的 [2004 年 7 月 D1 原片](https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-base/july/world.200407.3x21600x21600.D1.jpg) 复核，原始 JPEG 的 SHA-256 为 `d2358197c6cbc479051141a8455ee456425c6479e94498888338813daecade68`。

从 D1 的左上角起按零基像素裁出列 `[960, 4080)`、行 `[12960, 16320)`，以 Pillow 13.0.0 编码 WebP，参数为 `quality=86, method=4`，所得字节与 `regional` 完全相同。再按 `scripts/build_sanjiangyuan_group.py` 的 `satellite()` 裁切，所得影像也与整组底图逐字节一致。该月度合成图与中近景的过境时间不同。

## 同轮落点及其他图幅核查

- [直门达监测断面资料，第 20 页](https://cqsses.org.cn/upload/20250708/86371af5918b1a.pdf#page=20)中的坐标在本图层落于岸上。保留原影像范围，按 [2025 年 9 月 24 日的影像](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SLS_20250924_0_L2A)将河段代表点定在桥上游黄褐色水面（97.2374° E，33.0117° N）。监测仪器的确切位置未确认。
- 大贡巴冰川旧点在南侧山坡。查 [GLIMS 冰川轮廓](https://doi.org/10.7265/N5V98602) G101855E29563N，在 101.81° E 处两期南北界分别为 29.57414°–29.57790° N（2000，938651）、29.57340°–29.57830° N（2009，265534）。取 29.576° N 作为冰舌代表点，核对[近景影像](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250717_0_L2A)及[碎屑覆盖区实测研究](https://doi.org/10.1017/jog.2021.123)。未据此划定当前末端。
- [蓝月谷 Sentinel-2 L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RPL_20261025_1_L2A) 按约 10 米采样，搭配 GLO-30，覆盖约 6 公里。原约 40 米影像保留作中景。Contains modified Copernicus Sentinel data 2026.
- 泸沽湖和德格的旧裁片与历史版本的图像内容一致，补回 [EOX Sentinel-2 cloudless](https://s2maps.eu/) 2016 年合成图源。合成影像不标单次过境日期。多图幅观景按地图实际使用的站位与目标区分列来源。
