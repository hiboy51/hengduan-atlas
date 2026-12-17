# 全国区位图的国界、海岸与岛礁

本地图表达横断山区在全国地势中的位置，范围线和点符号适用于全国尺度。图上的岛礁符号不代表岛礁面积或露出水面高度。横断山区的暖色范围仍取图集自身的地理口径。

## 来源与限制

- **陆地与岛屿**　[Natural Earth 1:1000 万 Countries (China POV)](https://www.naturalearthdata.com/downloads/10m-cultural-vectors/) 5.1.1，采用[中国视角版本](https://www.naturalearthdata.com/about/disputed-boundaries-policy/)。按 CH1 的外缘合并中国大陆、港澳与各岛屿，台湾岛、海南岛分别保留完整外环。Natural Earth 为[公有领域数据](https://www.naturalearthdata.com/about/terms-of-use/)。
- **海上标记**　[国家地理信息公共服务平台“天地图”](https://cloudcenter.tianditu.gov.cn/administrativeDivision/) 的 2024 年 5 月数据，经 [JayMuShui 整理](https://github.com/JayMuShui/chinese-global-compliant-geodata/tree/main/src/geojson/countries/as/chn/global)。取 chn-level-1.json 第 41 个要素中的十条独立线段，保留东海段。包装方的 [MIT 许可](https://github.com/JayMuShui/chinese-global-compliant-geodata/blob/main/LICENSE) [单独留存](LICENSE-tianditu-pack.txt)。未使用 Natural Earth 5.1.0 的九条南海线段替代全部十段。
- **补充岛礁定位**　[国家海洋局公布的地理坐标](https://www.mfa.gov.cn/diaoyudao/chn/xwdt/201209/t20120915_8523866.htm) 第 1、37 项对应钓鱼岛与赤尾屿。[《2017 年南海航行状况研究报告》](https://info.shmtu.edu.cn/_upload/article/files/da/f7/3d13acd241db9cf595f7d21ee92a/0de7b4e2-7307-4fe8-a4b6-2adf3e606a9b.pdf#page=7) 记载东沙岛位置。黄岩岛采用[政府公布的第 1 号领海基点](https://www.mfa.gov.cn/ziliao_674904/1179_674909/202411/t20241110_11524120.shtml)，仅作岛礁位置示意，不绘制领海基线。曾母暗沙位置取[中国大百科全书出版社《军事环境》卷第 1041 页的主礁坐标](https://js.bkzx.cn/item/50m127657qnk)。
- **引用范围**　海上断续线引自天地图（[www.tianditu.gov.cn](https://www.tianditu.gov.cn/)），经 JayMuShui 整理。按平台[版权声明](https://www.tianditu.gov.cn/about/copyright)注明来源和网站，离线与网页同时保留整理方许可。图集只在全国地势图中展示处理后的线条，没有在网页包中提供上游行政区划包。整理方的 MIT 许可不替代原始权利人的声明。

## 0.28 发布复核 · 2026-12-17

以[外交部公布的竖版中国地图](https://www.mfa.gov.cn/web/ziliao_674904/zgdt/202607/t20260722_11989560.shtml)和[《公开地图内容表示规范》第三、五至七条](https://www.fmprc.gov.cn/web/wjb_673085/zzjg_673183/bjhysws_674671/bhflfg/dtdmxgfl/202303/P020230313585504979937.pdf)为参考，核看 390 × 844 与 1350 × 1080 两种视口的全国视野。大陆陆界与海岸分别设色，海南岛、台湾岛和南海岛礁保留。10 条海上标记独立绘制，最南段到北纬 3.408°，图幅延伸到曾母暗沙以南。钓鱼岛与赤尾屿使用两个独立点。小屏点符号较细，不用于精确判读。

另以整理版省级要素和海上线段交叉检查。对简化后陆界的 587 段逐段检查端点及四分点，共 2349 个取样位置。按图集使用的平面比例，最近省级外环距离的中位数为 0.0135°，最大值约 0.159°。海上各段按原顺序逐一核对，原始折点到对应简化线的最大距离约 0.0023°。上述数值用于检查缩尺差异，不能衡量实际国界位置误差。

本次是工程和版面核对，未取得本图单独的审图号，不沿用参考图的审图号。未取得对上游行政区划原始数据另行分发的独立授权。

## 重建与校验

在项目根目录执行 `python3 scripts/build_national_lines.py`，仅需 Python 标准库。直接读取缓存或获取源文件并核对 SHA-256。网站运行和离线打开时均不向上游请求数据。

大陆边界逐边判别与邻国共享的陆界和临海部分。港澳与大陆共享的 14 对反向边合并，保留岸线，无内部分界线。经纬坐标在图集的近似平面比例下简化，陆界容差 0.046°、海岸 0.045°、海上断续线 0.002°。狭窄海湾出现交叠时只补回原岸线顶点，直到圆整到 0.001° 后三个外环均无自交。相邻线段保留共同端点。陆界与海岸同源，低分辨率高程图的海岸仅供示意，局部可能有差异。

| 字段 | 内容 |
| --- | --- |
| land | 1 条陆地国界，588 点 |
| coast | 大陆海岸、海南岛、台湾岛，依次 610、51、30 点 |
| maritime | 10 条独立短线，不相连、不闭合、不参与陆域面积计算 |
| islets | 95 个小岛轮廓的缩尺代表点与 5 个补充岛礁位置，在全国图上以点符号表示 |

输入文件和输出均有独立哈希。

| 文件 | SHA-256 |
| --- | --- |
| countries.zip | `16e7589083527d01208b9f645fc8643c767170258e9d13b59d37bc5a1f6a8758` |
| tiandi-data.json | `11c45e97b70165dfb2bc0c5c8e428108a4723d055e8ffa1663b5eb05783e15d3` |
| national-lines.json | `9d20bbf62b8db7cea301f92743b929555109fbc5b4b302717cbdbf467855f59a` |
| main-rings.json | `30c4273da8aa698c7d8337018d41bf36736de39b94c9cc67fcc474366ee1507b` |

地势晕染以陆地外环和岛礁为参照，向周边过渡到纸色。山坡高程和光照只调整边缘的渐淡幅度。陆界用赭色细线和浅色衬线，海岸用细青线，独立的海上标记及岛礁点最后绘入，避免被晕染擦除。制图结果随[全国地势文件](nation-dem.md)打包。
