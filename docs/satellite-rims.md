# 卫星近景的外围地形与影像

2026 年 12 月 17 日。本次从格聂南线开始复查。格聂峰、老冷古寺、乃干多村和伊拉卡垭口所处的近景图幅约 24.5 × 12.3 公里，影像约 20 米，地形网格约 60 米。外围区域影像约 464 米，地形网格约 2.2 公里。过去两者直接相接，俯视和斜视时都能从山坡明暗和纹理认出图幅。

## 地形与影像范围

- 73 幅近景中，72 幅有约 310 米的外围地形网格。四边通常外扩 12 至 28 公里，通天河大桥按原始高程覆盖裁切。格聂南线外扩 12 公里，网格 157 × 118。三江源整组保留原 900 米宽域网格，组内七处中景均有外围网格。
- 69 幅从[既有 Mapzen Terrarium 缓存](../data/terrain/atlas-shade.json)的原始高程读取，225 个源文件与记录的 SHA-256 对照，复用已复核的负值处理。玛多、扎陵湖和鄂陵湖来自[源区 GLO-90](sanjiang-imagery.md)的六幅原始 GeoTIFF。按经纬度双线性重采样后按图幅量化，量化误差最大 13 米。外围只为绘制坡面和衔接地形服务，地标海拔和测量取样沿用原始依据。
- 外围影像取自 [EOxCloudless](https://cloudless.eox.at/) 的 [WMS](https://tiles.maps.eox.at/wms?service=WMS&request=GetCapabilities&version=1.1.1) 图层 `s2cloudless`，使用 EPSG:4326 经纬度范围，先按约 88 米取样，长边超过 850 像素时按比例降低分辨率。近景中心的地物仍来自各自原图。外围合成图的季节、积雪、水面、局部云斑可能与近景不同，不用于时序比较或精确测量。
- EOxCloudless https://cloudless.eox.at by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)。[供应商署名说明](https://cloudless.eox.at/license-non-commercial)将产品标作 2016 版，并要求按上述两年标注来源。[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。本项目按图幅裁切、重采样、转为 WebP，显示时过渡调色。逐幅范围、尺寸、原始文件与转码摘要见[数据清单](../data/imagery/satellite-rims.json)。
- 采用 61 幅合成图。亮度对比过低、黑白饱和像素过多或高亮面积过大时保留原有卫星底图。本轮筛掉白马雪山、白马雪山垭口、奔子栏、丙中洛、福贡、贡山、泸定、梅里及独龙江—容朗山口对应的 9 幅，另在逐幅查看时排除有明显色带的映秀与若尔盖。这 11 幅保留外围地形和通用过渡。

## 绘制与校验

外围地形与局部地形使用同一世界坐标。每一层边缘落在父层渲染三角面上，粗细网格交界处按像素覆盖范围保留底层，防止抗锯齿采样漏出背景。纹理按地面位置和地形起伏改变过渡宽度，向外逐步匹配粗层像素大小，单独调整低频色差。不同镜头共用同一地理位置，不将边缘像素拉伸到图幅之外。

日常构建只用仓库内的数据。网页将外围数据放入原来的近景请求，首屏及 10 米核心图层无需再下载一份。离线页内嵌全部数据。

- 重建外围高程用 `python3 scripts/build_satellite_rims.py --check`，需 NumPy、Pillow、Rasterio 及 `dist/relief-sources/cache/9` 和 `dist/sanjiang-context` 的源文件。移除检查选项才会写入。
- 核对影像用 `python3 scripts/build_rim_imagery.py --check`，需 Pillow 及 `dist/eo-rims` 缓存。首次取数可加 `--fetch`。更新时复查拼接线、云斑和来源变化，再移除检查选项重建。
- 用 `python3 scripts/debug.py --check satellite-seams terrain-blocks loading` 验证图层、完整像素覆盖、裁剪与完整网格一致、加载失败及重试。视觉复核另对照同镜头截图，至少包含格聂南线默认与转向、雪山、湖谷、草甸。像素覆盖检查不能代替图像质量判断。
