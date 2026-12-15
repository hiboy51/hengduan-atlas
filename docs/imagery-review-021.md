# 卫星近景复核 · 0.21

## 看的是哪些细节

海螺沟冰川是参照。2025 年 9 月 25 日的[原始产品](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250925_0_L2A)在图集中裁成 804 × 804 像素，能沿着冰舌辨认表面纹理、谷壁与林地。以相同地面尺度检查其他地点，雪坡看山脊和雪槽，谷地看阴影中的河道与街区，湖泊看岸线和出水口。深色林地和均匀水面可以天然缺少纹理。海螺沟本身也有阴影，不能让每幅图追求同一组亮度数值。

复核原有 123 幅核心区。52 幅早期合成全部换成有具体日期的单景，18 幅同一产品重制，9 幅更换时相，保留 44 幅。川西新增 28 幅。现有 151 幅包含 126 处目录地标和 25 处聚落成员，全部可追溯至 [Sentinel-2 L2A](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/S2L2A.html)。可见光地面采样约 10 米，高程网格约 30 米。没有增加物理分辨率，细小建筑、树枝和浅水细节需看实拍。冷嘎措与磐羊湖在手机上尤其小。

| 核心区 | 全幅接近白色的面积占比 | 图钉周围约一公里见方 | 复核重点 |
| --- | --- | --- | --- |
| 海螺沟 | 0.50%（沿用） | 0.04% | 冰舌、山影和林线 |
| 贡嘎山 | 63.55% → 4.20% | 61.55% → 7.70% | 原日期重制，主脊亮面仍需留意 |
| 卡瓦格博 | 48.98% → 1.74% | 90.01% → 6.24% | 原日期重制，检查雪脊、壁面 |
| 雅拉雪山 | 31.51% → 0.11% | 73.00% → 0.64% | 脊线两侧坡面 |
| 幺妹峰 | 34.76% → 1.89% | 67.12% → 1.82% | 早期合成换为单景 |
| 央迈勇 | 41.20% → 0.79% | 84.15% → 0.68% | 原日期重制，保留云分类疑点 |

## 怎样判断

- [成图审计](../scripts/audit_imagery.py)从交付的 WebP 解码像素，核图钉位置、边界和实际像元间距。按 RGB 加权灰度统计 ≥248 的亮部、≤5 的暗部。旧图 31 幅全幅亮部达到 8%，现为 0 幅。这个数只提示白成一片的风险，不能量化真实清晰度。图钉周围按约 100 × 100 个影像像素采样，到图边截断。
- 全幅亮部 ≥8% 或图钉附近 ≥5%，全幅暗部 ≥5% 或图钉附近 ≥3%，灰度梯度第 90 百分位低于 12，分别标记复核。仍有 4 幅亮部、5 幅暗部、49 幅细节对比提示。结合实景和目标判断，不能为抬高指标强行锐化或补画。
- [重制脚本](../scripts/sentinel_scene.py)核对[表面反射率偏移元数据](https://github.com/Element84/earth-search/issues/9)，读取红、绿、蓝原始波段，使用统一的明暗映射为亮雪留出余量。比较同一时相优先，换季换日的图不能据此推断冰川退缩、水质或湖水颜色变化。日则沟箭竹海、熊猫海、五花海、镜海均为 2026 年 8 月 13 日。
- 新制或重制的 107 幅核心图和 49 幅中景有[逐幅产品号、分类统计和图片校验值](../data/imagery/scene-review.json)。20 米场景分类检查覆盖、坏像元、云和云影，另核查可见光三通道同时缺失。单通道零值按原样保留并计数。156 幅没有分类缺测或坏像元，整幅云与云影占比最高约 0.321%。山体阴影单列。旧片沿用的 44 幅只列成图指标，不套用这组源数据检查结果。
- 央迈勇 2026 年 10 月 13 日的针位为雪冰。周边 51 × 51 个分类像元中 8 个标云，约 0.308%。峰脊仍可辨，未填补或擦除。亚丁大范围中景拍摄于 2023 年 6 月 1 日，央迈勇附近另有约 0.192% 云影分类疑点。后续遇到不遮脊线的新片再比。
- [镜海湖岸](https://www.openstreetmap.org/relation/20046455)与所用影像叠核，旧点在湖岸外约 48 米。新点为东经 103.898566°、北纬 33.162098°，在该边界内约 98 米。距离相对这版地图轮廓估计，水位可能随季节变化。

## 逐点对照

点击日期可查看原始产品元数据。左侧为旧值，右侧为新值，新增点只列现值。亮部、暗部均为面积百分比。原图与新图同屏查看方法见[更新办法](landmark-update.md)。

| 地点 | 处理 | 现用拍摄日 | 全幅亮部 % | 全幅暗部 % | 针位周边亮部 % | 针位周边暗部 % | 复核提示 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 海螺沟冰川 | 沿用 | [2025-09-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250925_0_L2A) | 0.50 | 8.28 | 0.04 | 0.06 | 暗部 |
| 亚丁 · 五色海 | 同日重制 | [2026-10-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20261028_0_L2A) | 26.10 → 0.36 | 0.55 → 0.51 | 13.88 → 0.00 | 2.91 → 2.70 | — |
| 亚丁 · 仙乃日 | 同日重制 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RPM_20261025_1_L2A) | 17.62 → 0.20 | 1.17 → 1.12 | 40.59 → 1.54 | 0.00 → 0.00 | — |
| 亚丁 · 夏诺多吉 | 同日重制 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RPM_20261025_1_L2A) | 16.29 → 0.13 | 0.31 → 0.27 | 61.90 → 1.73 | 0.00 → 0.00 | — |
| 亚丁 · 央迈勇 | 同日重制 | [2026-10-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPM_20261013_0_L2A) | 41.20 → 0.79 | 0.17 → 0.15 | 84.15 → 0.68 | 0.00 → 0.00 | — |
| 冷古寺 | 同日重制 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNP_20260928_1_L2A) | 15.57 → 0.14 | 0.23 → 0.21 | 0.50 → 0.00 | 0.21 → 0.18 | — |
| 哈巴雪山 | 同日重制 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261018_0_L2A) | 14.77 → 0.07 | 0.46 → 0.38 | 78.31 → 0.90 | 0.00 → 0.00 | — |
| 嘎娃嘎普峰 | 同日重制 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 4.30 → 0.01 | 2.07 → 1.84 | 7.10 → 0.15 | 1.71 → 1.49 | — |
| 明永冰川 | 同日重制 | [2026-10-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RMM_20261028_0_L2A) | 35.85 → 0.49 | 0.25 → 0.21 | 22.11 → 0.01 | 0.49 → 0.43 | — |
| 格聂峰 | 同日重制 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNP_20260928_1_L2A) | 26.44 → 0.42 | 0.07 → 0.06 | 77.95 → 6.11 | 0.03 → 0.01 | 亮部 |
| 梅里雪山 · 卡瓦格博 | 同日重制 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 48.98 → 1.74 | 0.29 → 0.29 | 90.01 → 6.24 | 0.00 → 0.00 | 亮部 |
| 梅里雪山 · 缅茨姆 | 同日重制 | [2026-10-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RMM_20261028_0_L2A) | 15.65 → 0.58 | 1.13 → 1.02 | 50.66 → 1.11 | 0.00 → 0.00 | — |
| 白马雪山 · 扎拉雀尼 | 同日重制 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 3.79 → 0.13 | 0.59 → 0.53 | 28.54 → 2.50 | 0.15 → 0.10 | — |
| 贡嘎山 | 同日重制 | [2026-01-23](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20260123_0_L2A) | 63.55 → 4.20 | 0.22 → 0.21 | 61.55 → 7.70 | 0.57 → 0.61 | 亮部 |
| 贡嘎山 · 小贡巴冰川 | 同日重制 | [2026-01-23](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20260123_0_L2A) | 31.42 → 2.19 | 0.56 → 0.49 | 18.02 → 1.29 | 2.85 → 2.55 | — |
| 贡嘎山 · 燕子沟冰川 | 同日重制 | [2026-01-23](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20260123_0_L2A) | 45.40 → 2.49 | 0.41 → 0.38 | 9.13 → 0.83 | 0.24 → 0.20 | — |
| 达古 · 17号冰川 | 同日重制 | [2025-09-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48STA_20250925_0_L2A) | 15.43 → 0.00 | 0.02 → 0.01 | 64.44 → 0.00 | 0.00 → 0.00 | — |
| 雅哈垭口 | 同日重制 | [2026-01-23](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20260123_0_L2A) | 6.60 → 0.01 | 0.00 → 0.00 | 19.99 → 0.02 | 0.00 → 0.00 | — |
| 雅拉雪山 | 同日重制 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 31.51 → 0.11 | 0.00 → 0.00 | 73.00 → 0.64 | 0.00 → 0.00 | — |
| 九寨沟 · 五花海 | 换片 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.61 → 0.00 | 0.00 → 0.01 | 0.50 → 0.00 | 0.00 → 0.00 | — |
| 亚丁 · 松多垭口 | 换片 | [2021-03-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20210328_1_L2A) | 23.38 → 0.02 | 1.37 → 0.03 | 16.13 → 0.00 | 0.00 → 0.00 | — |
| 亚丁 · 牛奶海 | 换片 | [2026-10-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPM_20261013_0_L2A) | 27.95 → 0.90 | 0.64 → 0.53 | 14.21 → 0.15 | 0.00 → 0.00 | — |
| 熊猫海 | 换片 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.54 → 0.00 | 0.00 → 0.00 | 1.43 → 0.00 | 0.00 → 0.00 | — |
| 犀牛海 | 换片 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.06 → 0.00 | 0.00 → 0.00 | 0.07 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 玉龙雪山 · 扇子陡 | 换片 | [2025-03-27](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20250327_0_L2A) | 16.40 → 1.43 | 1.43 → 0.50 | 38.17 → 0.82 | 0.13 → 1.07 | — |
| 白水一号冰川 | 换片 | [2025-03-27](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20250327_0_L2A) | 16.11 → 1.24 | 0.35 → 0.18 | 45.15 → 0.03 | 0.02 → 0.00 | — |
| 镜海 | 换片 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.09 → 0.00 | 0.00 → 0.03 | 0.00 → 0.00 | 0.00 → 0.44 | 细节对比 |
| 雪宝顶 | 换片 | [2022-07-08](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48SUB_20220708_0_L2A) | 2.49 → 0.00 | 0.04 → 0.01 | 29.91 → 0.00 | 0.00 → 0.00 | — |
| 丹巴县城 | 新增 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQQ_20260813_0_L2A) | 0.00 | 0.07 | 0.00 | 0.09 | — |
| 九寨沟 · 箭竹海 | 新增 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | — |
| 亚丁村 | 新增 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20261018_0_L2A) | 0.00 | 0.05 | 0.00 | 0.00 | 细节对比 |
| 党岭 · 葫芦海 | 新增 | [2026-10-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQQ_20261028_0_L2A) | 0.00 | 0.00 | 0.00 | 0.03 | — |
| 八美镇 | 新增 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20261025_1_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | — |
| 冷嘎措 | 新增 | [2024-08-06](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQN_20240806_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 双桥沟 · 隆珠措 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTV_20260505_0_L2A) | 0.18 | 0.00 | 0.00 | 0.00 | — |
| 唐克镇 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48STC_20260505_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 四姑娘山镇 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTV_20260505_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 塔公寺 | 新增 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20261025_1_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 川主寺镇 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260505_0_L2A) | 0.01 | 0.00 | 0.01 | 0.00 | — |
| 康定 · 红海子 | 新增 | [2023-05-29](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20230529_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 康定老城 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTU_20260505_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | — |
| 措普湖 | 新增 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20261025_0_L2A) | 0.01 | 0.65 | 0.00 | 8.22 | 暗部 |
| 木格措 · 七色海 | 新增 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 0.00 | 0.00 | 0.00 | 0.08 | 细节对比 |
| 木雅金塔 | 新增 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20261025_1_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 松潘古城 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260505_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 毕棚沟 · 磐羊湖 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTV_20260505_0_L2A) | 0.37 | 0.01 | 0.00 | 0.00 | — |
| 毕棚沟 · 龙王海 | 新增 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTV_20260505_0_L2A) | 0.02 | 0.00 | 0.00 | 0.00 | — |
| 甘孜县城 | 新增 | [2026-07-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SNR_20260705_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | — |
| 稻城 · 香格里拉镇 | 新增 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20261018_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 稻城县城 | 新增 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPN_20261018_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | — |
| 达古 · 泪湖 | 新增 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48STA_20260813_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 雅拉友措 | 新增 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 0.09 | 0.01 | 0.00 | 0.14 | — |
| 雅江县城 | 新增 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPP_20260928_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 黄龙 · 争艳池 | 新增 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 黄龙 · 五彩池 | 新增 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 黄龙古寺 | 新增 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 中路藏寨 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RTV_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.01 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 丽江黑龙潭 | 替换合成 | [2026-05-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPK_20260513_0_L2A) | 0.06 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 九寨沟 | 替换合成 | [2026-10-30](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20261030_0_L2A) | 0.00 → 0.00 | 0.00 → 0.36 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 亚丁 · 冲古草甸 | 替换合成 | [2025-03-27](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20250327_0_L2A) | 23.09 → 0.08 | 0.00 → 0.12 | 0.02 → 0.00 | 0.00 → 0.00 | — |
| 亚丁 · 珍珠海 | 替换合成 | [2025-03-27](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20250327_0_L2A) | 20.69 → 0.34 | 0.00 → 0.12 | 0.02 → 0.00 | 0.00 → 0.02 | — |
| 八美 · 墨石公园 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 冷嘎措垭口 | 替换合成 | [2025-09-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250925_0_L2A) | 13.31 → 0.00 | 0.00 → 0.00 | 0.03 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 勒通古镇 | 替换合成 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPP_20260928_0_L2A) | 0.11 → 0.00 | 0.00 → 0.00 | 0.34 → 0.00 | 0.00 → 0.00 | — |
| 叠溪海子 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48SUA_20260418_0_L2A) | 1.97 → 0.00 | 0.00 → 0.30 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 四姑娘山 · 幺妹峰 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RTV_20260418_0_L2A) | 34.76 → 1.89 | 0.02 → 0.00 | 67.12 → 1.82 | 0.00 → 0.06 | — |
| 塔公草原 | 替换合成 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260928_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 大研古城 | 替换合成 | [2026-05-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPK_20260513_0_L2A) | 0.08 → 0.00 | 0.00 → 0.00 | 0.09 → 0.00 | 0.00 → 0.00 | — |
| 夹金山垭口 | 替换合成 | [2025-09-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RTV_20250925_0_L2A) | 2.79 → 0.00 | 0.00 → 0.00 | 17.49 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 奔子栏 | 替换合成 | [2026-05-26](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RNM_20260526_0_L2A) | 2.96 → 0.00 | 0.00 → 0.00 | 2.40 → 0.00 | 0.00 → 0.00 | — |
| 子梅垭口 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQN_20260418_0_L2A) | 15.09 → 0.11 | 0.00 → 0.02 | 19.58 → 0.00 | 0.00 → 0.00 | — |
| 居里寺垭口观景平台 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 巴塘县城 | 替换合成 | [2025-05-11](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RNP_20250511_0_L2A) | 0.18 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 德格印经院 | 替换合成 | [2024-08-12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47SMR_20240812_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 折多山垭口 | 替换合成 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 21.39 → 0.00 | 0.00 → 0.06 | 0.70 → 0.00 | 0.00 → 0.00 | — |
| 折多山观雪台 | 替换合成 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 20.87 → 0.00 | 0.00 → 0.06 | 0.65 → 0.00 | 0.00 → 0.00 | — |
| 拉市海 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPK_20261018_0_L2A) | 0.01 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 措普寺 | 替换合成 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20261025_0_L2A) | 8.10 → 0.03 | 0.03 → 1.16 | 0.51 → 0.00 | 0.00 → 1.29 | — |
| 新都桥 | 替换合成 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260928_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 映秀镇 | 替换合成 | [2025-04-08](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RUV_20250408_0_L2A) | 0.71 → 0.00 | 0.00 → 0.06 | 0.00 → 0.00 | 0.00 → 0.02 | — |
| 普达措 · 碧塔海 | 替换合成 | [2023-04-07](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20230407_0_L2A) | 0.04 → 0.00 | 0.22 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 木格措 | 替换合成 | [2023-05-29](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20230529_0_L2A) | 5.32 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.01 → 0.00 | 细节对比 |
| 束河古镇 | 替换合成 | [2026-05-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPK_20260513_0_L2A) | 0.02 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 松赞林寺 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A) | 2.27 → 0.00 | 0.00 → 0.00 | 20.31 → 0.00 | 0.00 → 0.00 | — |
| 格底拉姆观景台 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 泸定桥 | 替换合成 | [2026-05-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTU_20260505_0_L2A) | 0.53 → 0.00 | 0.00 → 0.01 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 泸沽湖 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261018_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 独克宗古城 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A) | 12.19 → 0.00 | 0.00 → 0.00 | 4.14 → 0.00 | 0.00 → 0.00 | — |
| 独龙江乡 | 替换合成 | [2026-10-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RML_20261013_0_L2A) | 0.01 → 0.00 | 0.00 → 0.36 | 0.00 → 0.00 | 0.00 → 0.34 | 细节对比 |
| 猫鼻梁观景台 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RTV_20260418_0_L2A) | 0.21 → 0.01 | 0.00 → 0.00 | 0.01 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 玉隆拉措 · 新路海 | 替换合成 | [2026-07-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SNR_20260705_0_L2A) | 0.63 → 0.01 | 0.08 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 玉龙西垭口 | 替换合成 | [2025-09-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250925_0_L2A) | 2.90 → 0.00 | 0.00 → 0.00 | 4.08 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 玛尔可垭口 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 瓦泽村 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.03 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 甘孜寺 | 替换合成 | [2025-05-11](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SNR_20250511_0_L2A) | 0.04 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 甲居藏寨 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQQ_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.01 | 0.00 → 0.00 | 0.00 → 0.00 | — |
| 甲根坝镇 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 白水台 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A) | 0.62 → 0.00 | 0.15 → 0.06 | 0.05 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 石鼓 · 长江第一湾 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNK_20261018_0_L2A) | 4.98 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 磨西古镇 | 替换合成 | [2025-04-08](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250408_0_L2A) | 1.71 → 0.00 | 0.00 → 0.02 | 0.05 → 0.00 | 0.00 → 0.05 | — |
| 纳帕海 | 替换合成 | [2026-10-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A) | 34.53 → 0.00 | 0.00 → 0.00 | 19.43 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 芒康盐井 | 替换合成 | [2026-10-21](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RMN_20261021_0_L2A) | 0.00 → 0.00 | 0.00 → 0.11 | 0.00 → 0.02 | 0.00 → 0.00 | — |
| 贡山县城 | 替换合成 | [2026-10-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RML_20261013_0_L2A) | 7.20 → 0.00 | 0.00 → 0.39 | 7.48 → 0.00 | 0.00 → 0.00 | — |
| 长青春科尔寺 | 替换合成 | [2026-09-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPP_20260928_0_L2A) | 0.15 → 0.00 | 0.00 → 0.00 | 0.07 → 0.00 | 0.00 → 0.00 | — |
| 雀儿山 · 主峰 | 替换合成 | [2026-07-05](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SNR_20260705_0_L2A) | 31.26 → 1.07 | 0.00 → 0.00 | 56.54 → 5.47 | 0.00 → 0.00 | 亮部 |
| 鱼子西 · 营地观景区 | 替换合成 | [2026-04-18](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQP_20260418_0_L2A) | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 黄龙沟 | 替换合成 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 26.77 → 0.00 | 0.00 → 0.00 | 27.07 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 黑石城观景台 | 替换合成 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20261025_1_L2A) | 0.01 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 0.00 → 0.00 | 细节对比 |
| 下则通（然日卡村） | 沿用 | [2025-06-12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20250612_0_L2A) | 0.15 | 0.00 | 0.62 | 0.00 | — |
| 丙中洛 · 怒江第一湾 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 0.01 | 0.93 | 0.00 | 0.22 | — |
| 乃干多村 | 沿用 | [2025-06-12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20250612_0_L2A) | 0.02 | 0.00 | 0.05 | 0.00 | — |
| 九寨沟 · 长海 | 沿用 | [2026-10-30](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20261030_0_L2A) | 2.21 | 0.61 | 0.00 | 0.85 | — |
| 九曲黄河第一湾 | 沿用 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48STC_20260813_0_L2A) | 0.24 | 0.00 | 0.13 | 0.00 | — |
| 云绕雅拉观景台 | 沿用 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 6.59 | 0.02 | 0.04 | 0.00 | — |
| 五彩池 | 沿用 | [2025-06-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20250617_0_L2A) | 0.63 | 0.00 | 0.00 | 0.00 | — |
| 伊拉卡垭口 | 沿用 | [2025-06-12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20250612_0_L2A) | 0.08 | 0.00 | 0.35 | 0.00 | — |
| 党岭村 | 沿用 | [2025-11-09](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RQQ_20251109_0_L2A) | 2.02 | 0.12 | 0.03 | 0.00 | — |
| 八郎生都观景台 | 沿用 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 0.00 | 0.00 | 0.01 | 0.00 | 细节对比 |
| 剪子弯山垭口 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RPP_20261025_1_L2A) | 1.20 | 0.33 | 0.36 | 0.00 | — |
| 四姑娘山 · 双桥沟 | 沿用 | [2026-10-30](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RTV_20261030_0_L2A) | 3.96 | 1.10 | 0.00 | 0.10 | — |
| 容朗山口 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RML_20261025_0_L2A) | 0.00 | 0.26 | 0.00 | 0.22 | — |
| 巴拉格宗 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNM_20261025_0_L2A) | 0.52 | 8.74 | 0.00 | 8.51 | 暗部 |
| 怒江 · 普拉底 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RML_20261025_0_L2A) | 0.00 | 2.19 | 0.00 | 0.41 | — |
| 扎陵湖 | 沿用 | [2025-09-19](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47SLU_20250919_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 新冷古寺 | 沿用 | [2025-06-12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20250612_0_L2A) | 0.65 | 0.07 | 3.29 | 0.00 | — |
| 昂赛乡 · 扎曲河谷 | 沿用 | [2025-09-24](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_46SGB_20250924_0_L2A) | 0.03 | 0.00 | 0.02 | 0.00 | — |
| 普达措 · 属都湖 | 沿用 | [2026-10-23](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RNL_20261023_0_L2A) | 0.00 | 0.02 | 0.00 | 0.00 | 细节对比 |
| 曲麻莱通天河大桥 | 沿用 | [2025-09-24](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SKT_20250924_0_L2A) | 0.01 | 0.00 | 0.04 | 0.00 | — |
| 杂多县城 | 沿用 | [2025-09-24](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_46SGB_20250924_0_L2A) | 0.20 | 0.00 | 1.69 | 0.00 | — |
| 树正群海 | 沿用 | [2025-06-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20250617_0_L2A) | 0.10 | 0.00 | 0.06 | 0.00 | — |
| 格聂之眼 | 沿用 | [2025-06-12](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20250612_0_L2A) | 0.04 | 0.00 | 0.08 | 0.00 | — |
| 格里垭口 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNM_20261025_0_L2A) | 0.00 | 0.64 | 0.00 | 0.00 | 细节对比 |
| 法螺观景台 | 沿用 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48STC_20260813_0_L2A) | 0.11 | 0.00 | 0.00 | 0.00 | — |
| 玛多县城 | 沿用 | [2025-09-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47SMU_20250913_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | — |
| 珍珠滩瀑布 | 沿用 | [2025-06-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20250617_0_L2A) | 0.35 | 0.00 | 0.00 | 0.00 | — |
| 白马雪山垭口 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 0.18 | 0.03 | 0.00 | 0.00 | — |
| 知子罗 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMK_20261025_0_L2A) | 0.02 | 1.22 | 0.00 | 0.00 | — |
| 福贡县城 | 沿用 | [2025-12-07](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RMK_20251207_0_L2A) | 0.01 | 5.46 | 0.10 | 0.41 | 暗部 |
| 老姆登村 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMK_20261025_0_L2A) | 0.01 | 1.77 | 0.04 | 0.00 | — |
| 色达 · 喇荣五明佛学院 | 沿用 | [2025-11-07](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SPR_20251107_0_L2A) | 0.24 | 0.00 | 0.23 | 0.00 | — |
| 花湖 | 沿用 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUC_20260813_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 若尔盖县城 | 沿用 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUC_20260813_0_L2A) | 1.12 | 0.00 | 3.08 | 0.00 | — |
| 虎跳峡 | 沿用 | [2025-10-28](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPL_20251028_0_L2A) | 0.24 | 0.75 | 0.56 | 0.35 | — |
| 诺日朗瀑布 | 沿用 | [2026-10-30](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20261030_0_L2A) | 0.01 | 2.00 | 0.00 | 3.61 | 暗部 |
| 诺日朗瀑布观景台 | 沿用 | [2026-10-30](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48SUB_20261030_0_L2A) | 0.01 | 2.04 | 0.00 | 2.85 | — |
| 贡嘎山 · 大贡巴冰川 | 沿用 | [2025-07-17](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250717_0_L2A) | 6.99 | 0.14 | 0.00 | 0.00 | — |
| 达扎寺 | 沿用 | [2026-08-13](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUC_20260813_0_L2A) | 1.26 | 0.00 | 1.32 | 0.00 | — |
| 通天河 · 直门达河段 | 沿用 | [2025-09-24](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SLS_20250924_0_L2A) | 0.01 | 0.01 | 0.00 | 0.00 | — |
| 鄂陵湖 | 沿用 | [2025-09-19](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47SLU_20250919_0_L2A) | 0.00 | 0.00 | 0.00 | 0.00 | 细节对比 |
| 雨崩村 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 0.00 | 0.38 | 0.00 | 0.06 | — |
| 飞来寺 | 沿用 | [2026-10-25](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 0.11 | 0.00 | 0.21 | 0.00 | — |

## 中景清单

59 个地形图层中，56 个用于目录地标，其余承担聚落或区域展示。以下 49 幅按图层列出本轮重制的 43 幅与新增的 6 幅。五幅使用[同次过境拼接](../scripts/sentinel_mosaic.py)，列出所有相邻产品。格聂南线与格聂峰、新都桥聚落与单点等各有独立图层。三江源东部的区域示意不计入高清核心区。

| 图层 | 中景 | 原始产品 | 云与云影 % |
| --- | --- | --- | --- |
| close-baima | 白马雪山 | [S2A_47RMM_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 0.00000 |
| close-baima-pass | 白马雪山垭口 | [S2A_47RMM_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A) | 0.00000 |
| close-baishuitai | 白水台 | [S2B_47RNL_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A)、[S2B_47RPL_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20261018_0_L2A) | 0.00000 |
| close-balagezong | 巴拉格宗峡谷 | [S2A_47RNM_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNM_20261025_0_L2A) | 0.00152 |
| close-bamei | 八美—墨石公园 | [S2A_47RQP_20261025_1_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQP_20261025_1_L2A) | 0.00000 |
| close-batang | 巴塘—夏邛 | [S2C_47RNP_20250511_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RNP_20250511_0_L2A) | 0.01758 |
| close-benzilan | 奔子栏—格里垭口 | [S2A_47RNM_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNM_20261025_0_L2A) | 0.00000 |
| close-bing | 丙中洛—高黎贡山 | [S2A_47RMM_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMM_20261025_0_L2A)、[S2A_47RML_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RML_20261025_0_L2A) | 0.00000 |
| close-bipeng | 毕棚沟 | [S2A_48RTV_20260505_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTV_20260505_0_L2A) | 0.00000 |
| close-chola | 雀儿山—玉隆拉措 | [S2C_47SNR_20261026_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SNR_20261026_0_L2A)、[S2C_47SMR_20261026_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SMR_20261026_0_L2A) | 0.00089 |
| close-cuopu | 巴塘措普沟 | [S2A_47RNP_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20261025_0_L2A) | 0.00000 |
| close-dagu | 达古冰川 | [S2C_48STA_20250925_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48STA_20250925_0_L2A) | 0.07917 |
| close-danba | 丹巴藏寨 | [S2A_47RQQ_20260813_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RQQ_20260813_0_L2A) | 0.29787 |
| close-daocheng | 稻城宽谷 | [S2B_47RPN_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPN_20261018_0_L2A) | 0.00000 |
| close-diexi | 叠溪海子 | [S2B_48SUA_20260418_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48SUA_20260418_0_L2A) | 0.00000 |
| close-dukzong | 香格里拉—建塘 | [S2B_47RNL_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A) | 0.00000 |
| close-fugong | 福贡—怒江峡谷 | [S2A_47RMK_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RMK_20261025_0_L2A) | 0.00000 |
| close-garze | 甘孜—雅砻江 | [S2C_47SNR_20250630_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47SNR_20250630_0_L2A) | 0.00000 |
| close-genie | 格聂峰 | [S2A_47RNP_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNP_20261025_0_L2A)、[S2A_47RNN_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RNN_20261025_0_L2A) | 0.00000 |
| close-gongga | 贡嘎山—海螺沟 | [S2C_47RQN_20260123_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20260123_0_L2A) | 0.07673 |
| close-gongga-west | 贡嘎山西侧垭口 | [S2C_47RQN_20250408_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQN_20250408_0_L2A) | 0.00033 |
| close-gongshan | 贡山—怒江峡谷 | [S2A_47RML_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RML_20261025_0_L2A) | 0.00000 |
| close-jiajin | 夹金山—猫鼻梁 | [S2C_48RTV_20250925_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RTV_20250925_0_L2A) | 0.00004 |
| close-jianziwan | 剪子弯山垭口 | [S2A_47RPP_20261025_1_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RPP_20261025_1_L2A) | 0.00000 |
| close-jiuzhai | 九寨沟 | [S2A_48SUB_20260813_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.00000 |
| close-kangding | 康定河谷 | [S2A_48RTU_20260505_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTU_20260505_0_L2A) | 0.06472 |
| close-lijiang | 丽江盆地 | [S2C_47RPK_20261023_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RPK_20261023_0_L2A) | 0.00000 |
| close-litang | 理塘盆地 | [S2B_47RPP_20260928_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPP_20260928_0_L2A) | 0.00000 |
| close-luding | 泸定—大渡河 | [S2A_48RTU_20260505_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48RTU_20260505_0_L2A) | 0.00014 |
| close-meili | 梅里雪山 | [S2B_47RMM_20231113_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RMM_20231113_0_L2A) | 0.00000 |
| close-minshan | 黄龙—雪宝顶 | [S2A_48SUB_20260813_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260813_0_L2A) | 0.22215 |
| close-moxi | 磨西—大渡河 | [S2B_48RTT_20240329_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RTT_20240329_0_L2A) | 0.00249 |
| close-muge | 木格措 | [S2C_47RQP_20250717_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 0.00000 |
| close-napa | 纳帕海 | [S2B_47RNL_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNL_20261018_0_L2A) | 0.00000 |
| close-pudacuo | 普达措 | [S2C_47RNL_20261023_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RNL_20261023_0_L2A) | 0.00000 |
| close-riwa | 日瓦河谷 | [S2B_47RPM_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPM_20261018_0_L2A) | 0.00000 |
| close-ronglang | 独龙江—容朗山口 | [S2A_47RML_20261025_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RML_20261025_0_L2A) | 0.09325 |
| close-salt | 芒康盐井 | [S2B_47RMN_20261021_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RMN_20261021_0_L2A) | 0.00000 |
| close-shigu | 石鼓—长江第一湾 | [S2B_47RNK_20261018_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RNK_20261018_0_L2A) | 0.00388 |
| close-siguniang | 四姑娘山 | [S2B_48RTV_20260418_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_48RTV_20260418_0_L2A) | 0.01936 |
| close-songpan | 岷江上游 · 松潘至川主寺 | [S2A_48SUB_20260505_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_48SUB_20260505_0_L2A) | 0.00000 |
| close-tiger | 虎跳峡—哈巴雪山 | [S2B_47RPL_20240302_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20240302_0_L2A) | 0.00007 |
| close-xindu | 新都桥—鱼子西 | [S2C_47RQP_20250408_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250408_0_L2A) | 0.02743 |
| close-yading | 稻城亚丁 | [S2A_47RPM_20230601_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_47RPM_20230601_0_L2A) | 0.03346 |
| close-yajiang | 雅江河谷 | [S2B_47RPP_20260928_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPP_20260928_0_L2A) | 0.00000 |
| close-yala | 雅拉雪山—塔公 | [S2C_47RQP_20250717_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 0.00000 |
| close-yingxiu | 岷江—映秀 | [S2C_48RUV_20250408_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_48RUV_20250408_0_L2A) | 0.01536 |
| close-yulong | 玉龙雪山 | [S2B_47RPL_20240302_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPL_20240302_0_L2A)、[S2B_47RPK_20240302_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_47RPK_20240302_0_L2A) | 0.00163 |
| close-zheduo | 折多山口—新都桥 | [S2C_47RQP_20250717_0_L2A](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2C_47RQP_20250717_0_L2A) | 0.00000 |

沿用图层为泸沽湖（close-lugu）、德格河谷（close-dege）、贡嘎群峰（close-gongga-group）、玉龙雪山—虎跳峡（close-yulong-group）、格聂南线（close-genie-south）、新都桥（close-xindu-group）、若尔盖草原与湿地（close-zoige-group）、三江源 · 东部源区（close-sanjiangyuan-group）、党岭村（close-dangling）、色达 · 喇荣五明佛学院（close-seda）。
