# 全国视野的地形底数据

## 来源与使用范围

2026 年 12 月 16 日从 [AWS 开放数据目录中的 Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) 读取 Terrarium 第 5 级的 72 块地形数据。每块读取响应头 `x-amz-meta-x-imagery-sources`，均为 `etopo1/ETOPO1_Bed_g.tif`。全部输入图块与四份派生网格在 `data/terrain/nation-dem.json` 中逐项记录 SHA-256 摘要。

高程来源为 **Mapzen Terrain Tiles · NOAA / NCEI ETOPO1**。原始模型见 Amante 与 Eakins（2009）的 [ETOPO1 技术说明](https://doi.org/10.7289/V5C8276M)。[NOAA 产品页](https://www.ncei.noaa.gov/products/etopo-global-relief-model)将 ETOPO1 收录于历史版本。该来源没有使用后续 ETOPO 2022 模型。[Mapzen 的署名说明](https://github.com/tilezen/joerd/blob/master/docs/attribution.md#etopo1)将 ETOPO1 列为美国公共领域资料，指定引用机构为 NOAA National Centers for Environmental Information。图集应保留来源，地形不用于航行。

数据用来表现青藏高原、横断山区、四川盆地等区域在全国尺度上的起伏。低分辨率网格不能替代地标测高、山脉边线、精确海岸或行政界线。全国图层只承担区位展示，地标近景和剖面继续使用各自的数据源。

## 采样

[Mapzen Terrarium 解码说明](https://www.mapzen.com/blog/terrain-tile-service/)给出 Web Mercator 图块的高程解码方法。脚本按 RGB 编码换算成米，以原像元中心定位、双线性采样、四舍六入五成双取至整米。预览网格采样前另作横纵两次 1∶2∶1 平滑，降低细脊闪烁。主网格不进行此项平滑。

两种网格都覆盖东经 60° 至 148°、纬度 0° 至北纬 60°，含四边端点。第一行在北，每行从西向东排列。经纬度到格点坐标的换算为 `x = (lon - 60) / 88 × (w - 1)`、`y = (60 - lat) / 60 × (h - 1)`。

| 网格 | 尺寸与间距 | 高程 | 海面标记 |
| --- | --- | --- | --- |
| 主网格 | 1761 × 1201，每格 0.05° | `heights.bin` | `ocean.bin` |
| 预览 | 793 × 541，每格 1/9° | `preview-heights.bin` | `preview-ocean.bin` |

高程文件为无文件头的小端有符号 16 位整数，保留负高程与海底地形。标记文件为无文件头的无符号 8 位整数。从南侧和东侧边缘的负值格点出发，按上下左右四邻连通，所有连通的负值格点记为海面 1，其余为 0。因此吐鲁番盆地等低于海平面的内陆仍可绘作陆地。沿岸浅水、河口、细小海峡及岛礁受重采样影响，标记范围仅供小比例尺示意。

## 复核与重建

在项目根目录运行 `python3 scripts/build_nation_dem.py`。需 Python 3.10 或更高版本、curl、NumPy 与 Pillow。首次重建会下载 72 块源数据，之后使用本地缓存。中间数据集中写入 `dist/nation-work/`。脚本检查来源、摘要、取值范围、陆海连通性和典型位置。输入变更时，可用 `--propose` 在同一临时目录生成待核清单，核准后再更新仓库版本。

本批在 NumPy 2.5.5 与 Pillow 13.0.0 下二次重建，72 个来源摘要与四个网格摘要均一致。主网格及预览分别标为海洋的格点占 42.42% 与 42.44%，未标为海洋的负高程格点有 1,630 与 214 个。脚本对比了高原、盆地、台湾岛、海南岛和三个海面位置，未逐岛核对轮廓。

备好[陆界、海岸和海上标记](national-lines.md)后，运行 `python3 scripts/build_national_relief.py`，由校验后的主网格制作 `data/terrain/national-view.bin`。前 221 × 151 字节为每 0.4 度一个地形顶点，陆地高度按每级 32 米量化，负值压平。其余为同范围西北光照设色的 WebP 纹理。在本机复核的成品为 173,807 字节，SHA-256 为 `ed8931b2d7ac3ecc5f2273c5151bb92e2aac8d3196dcd392ba418307b0822538`。日常网页和离线构建读取已核对的成品，无需下载或安装制图工具。
