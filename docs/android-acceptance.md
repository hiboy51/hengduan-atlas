# 穿行横断 · Android 安装与验收

当前交付版本为 **0.1.1（4）**，已在 OPPO Find X8 Ultra 上从构建 3 覆盖安装。开发分支 `codex/feature/android-app` 基于网页 `v0.34.0`。仅供自用，未对外分发、推送、打标签或启用在线更新。见 [A 方案](android-development-plan.md)和[多端版本流程](multi-platform-workflow.md)。

## 安装与使用

1. 将 `Hengduan-Atlas-0.1.1-4.apk` 传到手机，用文件管理器打开。首次安装若系统要求，只对打开文件的来源按需授权。装过本次较早版本时选择更新，保留原有应用数据。
2. 打开「穿行横断」。飞行模式下即可读图。点「探索」搜索地点，点「了解更多」读资料。手机横放后自动全屏，点「资料」在地图旁阅读。边缘滑动可临时调出系统栏。竖放后恢复系统栏。
3. 点总览左上角的「穿行横断」查看版本 `0.1.1（4）` 和「检查更新」。未启用更新源时，自动失败不打断读图，手动检查可能提示未找到清单或连接失败。
4. 将来有新版时，在图集里点「立即更新」。首次由图集安装更新时，系统可能要求允许此来源安装应用。授权后仍须确认安装。模拟器完成页点「打开」一次回到原处。若厂商安装器没有该按钮，从桌面图标重新打开。
5. 清单和最近阅读记录只保存在应用内。卸载或清除应用数据会失去本地记录。首版没有导入导出、文件选择、登录或云同步。

## 0.1.1（4）· 2026-12-30

**OPPO Find X8 Ultra**　按使用者要求，在已配对的同一台 Android 17 手机上通过无线 ADB 从 0.1.0（3）覆盖安装。安装前后分别回读设备中的 APK，SHA-256 与两次本机交付各自一致。首次安装时间和应用数据目录标识保持不变。桌面入口指向 `atlas.mobile.AtlasActivity`。没有清除数据、修改系统音量、替使用者开启安装来源或启动应用。此项只验证安装与身份。新版在 ColorOS 上的实际显示、返回、清单内容和扬声器听感尚待使用者确认。

| 项目 | 构建 4 记录 |
|---|---|
| 代码与交付 | `3b4da862eb92d0fba2b689c4b3e7cfbbd1880f25`，主工作树 `dist/android-delivery/0.1.1-4/` 下有 APK、`SHA256SUMS`、`build.json` 和 `preview/`。下文测试证据路径相对 Android 工作树 |
| 包 | `com.hengduan.atlas`，162,356,120 字节（154.83 MiB），最低 API 29，目标 API 36，关闭调试。仍只声明 `INTERNET` 与 `REQUEST_INSTALL_PACKAGES` |
| APK SHA-256 | `171be29810553ba62dcb4bb4c8b62da35b1c582cadb9bc91ed718bb2008dfc0b` |
| 证书 SHA-256 | `46782459f1a0158f757bd797d3f095818cac1c259709013c7f4be7cd3e74072b`，v3 单签，沿用构建 3 |
| 资源清单 SHA-256 | `bf60bc14cde039574289b174562bd0134393088ef8a2eeb30c6d09c91c101c13`，664 份共 224,982,401 字节。独立离线页、调试包与签名包逐项一致。内容标识和五年资料范围与构建 3 相同 |
| 检查 | `dist/q4/rc4.log`、`signed4.log` 和 `reindex4.log`。Lint 无错误，4 个原有警告为 Gradle、两项 AndroidX 版本建议和更新时可用空间的估算，另有一项 KTX 建议 |

### 顶栏、横屏与返回

- 以使用者提供的两张截图和手机的 1440×3168、640 dpi 为基准。竖屏总览和「丽江群景」中，声音、主题、探索、放大镜和相邻文字中心距顶栏上沿均约 23 CSS 像素。声音触达高度为 44，启用底色半径约 16，底色与下面的双线分开。另测 320 至 480 的 22 种宽度、两个场景、三档字号，共 132 组。
- 在 Android 16 签名包横向测试中，地图延伸到 3168×1440 的窗口边缘。边缘滑动可临时显示系统栏，收起后仍在原镜头。参考原截图的留白估算，横屏全图从约 752×304 扩到 792×360，画布面积增加约 25%。这是布局比较，不代表真实手机在所有字号和显示设置下都增加相同比例。竖屏恢复系统栏。
- Android 10 和 16 的模拟挖孔分别深 48 和 34 dp，验证左右旋转、丽江群景、资料、键盘、搜索及返回。浏览器另按手机居中前摄的 40 dp 深度测试两侧。窄分栏最多占一半屏宽，岗托与龚垭群景用短名，正文保留完整标题。极窄分栏暂时收起应用标志，合上资料可恢复。地势页「看贡嘎」在 792×360、200% 字号下单行可点。保持现有入口和操作步数。
- 同资源调试包在两台模拟器用系统字号 100%、150%、200% 实走总览、沙鲁里山、格聂群景和资料。另走理小路筛选、庄房村、凉台沟、专题、小金洞口、逐级返回与普通搜索的进程恢复。离线 Chromium 覆盖三维和二维、浅深主题、480×320 至 844×390，二维遍历 472 个入口及 53 篇专栏，解码全部 159 份 WebP。未增加或修改地理关联、网格取样、影像日期及署名。
- 见 `dist/q4/final29.log`、`final36.log`、`m4c.log`、`rel36-transient.png` 和 `rel36-return.png`。网页桌面与手机导航、首屏、卫星近景和原有声音逻辑实测通过，网页 663 份文件与 `v0.34.0-rc7` 原件逐项一致。见 `dist/q4/final-web4.log` 与 `web-suite4.log`。

### 声音与开屏

- 首次使用默认打开音乐、操作音效，音乐音量 32%。先读已有偏好。系统静音、振动、勿扰、媒体音量为零或在后台时不输出，恢复后仍按用户选择。前台需要声音时复查系统状态，音量与勿扰可能有约 750 毫秒检测间隔。手动静音后马上切到后台、结束进程和重开，继续静音。后台收到迟到的许可也不会开始播放。
- 把图集现有的《江源》预先转成 120 秒、双声道、24 kHz、16 位 FLAC。编码后解码与导出的 PCM 逐样本一致。构建核对源文件与 `src/music/river.flac` 的摘要。只有修改原曲才需用 `node scripts/render-mobile-audio.cjs dist/new-river.flac` 在新的路径导出，核对后同步替换 FLAC 与其 JSON。日常打包不需要转码。音轨只随移动离线包分发，网页不加载此文件。
- 音乐开启时并行加载本地音轨与地图。加载预览图、允许读图和系统报告完成分别计时。Android 16 最终调试包的常规与静音冷开分别在 800、696 毫秒准备好音频，地图在 3151、3033 毫秒可交互。签名包升级后首次打开，在无触摸操作下观察到 Android 活跃播放器与音频焦点。浏览器确认有效音频信号，另测文件缺失、解码阻塞、后台失焦和音量归零。音频准备失败或超过 4 秒，地图可先进入。模拟器关闭外放，没有以扬声器听测。
- 在 Android 16 的专用模拟器上关闭 Wi-Fi 与移动数据后模拟来电，播放器在响铃和接听期间均已停止，挂断后恢复一个播放器。另测熄屏和唤醒，焦点和活动播放器数量都按 1 → 0 → 1 变化，页面与镜头未重置。见 `dist/q4/phone-interruption4.log`、`lock4.log`。没有拨打真实电话。
- 调试包验收同时核对系统焦点、活动播放器数量和开关状态。首轮复测在 WebView 文档生成前误读到零个开关，改为等待实际顶栏与可交互标记后再判断，保留原日志 `dist/q4/audio36b.log`、复测 `audio36c.log` 和最终的 `final36.log`。

### 签名包进程冷启动

在飞行模式下回到总览，每次先结束应用进程并保留数据。用系统 `Fully drawn` 事件计时，首次安装或更新后的第一次启动单列。以下均为模拟器，未测 OPPO 的启动耗时。

| 环境 | 第一次打开 | 后续 30 次中位数 | P95 | 最慢 |
|---|---:|---:|---:|---:|
| Android 10，WebView 91，1080×1920，480 dpi | 全新安装 3.537 秒 | 1.062 秒 | 1.114 秒 | 1.164 秒 |
| Android 16，WebView 133，1440×3168，640 dpi | 从构建 3 升级 0.752 秒 | 0.656 秒 | 0.712 秒 | 0.720 秒 |

Android 16 从构建 3 原地更新后保留深色主题和首次安装时间。见 `dist/q4/install29.log`、`cold29.log`、`before36update.log`、`upgrade36.log`、`dark-before36.png`、`dark-after36.png` 和 `dist/android-launch/` 两份 2026-12-30 记录。两次 ADB 安装均不代表已通过应用内下载升级。以下构建 3 的文件管理器首装、受控升级及连续浏览数据单独保留。

## 0.1.0（3）· 2026-12-29 交付物

| 项目 | 核验记录 |
|---|---|
| 源码 | `49fd51c01cb4c6ec77c51ac2e8ee76e8fcf53c20`。之后仅补验收脚本和文档 |
| 安装身份 | `com.hengduan.atlas`，显示版本 `0.1.0`，`versionCode=3`。构建 1 为首包，2 修复系统大字号，3 补普通搜索与清单恢复。后续新包使用更高的构建号 |
| APK | 156,781,377 字节，149.52 MiB。单 APK，无外置资源包或按 CPU 拆分的原生库。最低 API 29，目标 API 36 |
| APK SHA-256 | `92c02982772735a218c0c2a1723437a310e2b89729e38221f83bc6205171fe8b` |
| 签名 | 单一签名者，APK Signature Scheme v3。证书 SHA-256 为 `46782459f1a0158f757bd797d3f095818cac1c259709013c7f4be7cd3e74072b` |
| 内容标识 | `0b476a4a7c801070e33d90deeebabf86dd1e6146c42909f49937336d16e553ae`。按数据、内容和资料规则输入计算，与 UI 和宿主提交分开 |
| 资源清单 SHA-256 | `3ee5b90b73baa40d49a2101c18a6ec28217501ef771d703b6022f5b92613d331`，共 663 份文件、219,406,357 字节。与 APK 内图集目录逐项核对 |
| 系统权限 | 合并清单和成品只声明 `android.permission.INTERNET` 与 `android.permission.REQUEST_INSTALL_PACKAGES`。读图无需授权。没有定位、存储、通知、开机任务或定时检查 |
| 本机证据 | 主工作树下 `dist/android-delivery/0.1.0-3/` 保存 APK、`SHA256SUMS`、`build.json` 及正式包截图。下文测试路径相对 Android 工作树，均为本机验收产物，不进 Git |

签名身份和移动内容分别核验。正式版关闭应用调试，使用固定更新公钥和 Android 专用路径。成品检查排除了测试服务地址、测试证书和私钥文件。Android 10、16 使用的虚拟系统允许开发者调试，另以成品清单和应用代码判断 `debuggable`。构建期间 Android Lint 0 个错误、4 个警告、1 条提示。警告涉及 Gradle、Activity、WebKit 有可更新版本，以及空间估算使用 `File.usableSpace`。下载前按剩余下载量加一份完整安装包再留 16 MiB 预检，可用空间不足会停止下载。该估算不保证厂商安装器的峰值空间。

### 构建 3 离线内容与回归

- [离线构建](../scripts/build_mobile.py)在独立目录生成资源，Kotlin 宿主用 [AtlasAssets](../android/app/src/main/java/atlas/mobile/AtlasAssets.kt) 映射本机 HTTPS 来源，未命中直接返回本地错误。禁用文件、任意网页跳转、远程脚本、跨站框架和 WebView 网络加载。应用仅由原生更新模块访问更新服务。
- 保留 352 个独立地标、76 组群景、44 个仅在群景内定义的地点，共 472 个搜索入口和 53 篇专栏。以已有许可记录筛选，保留 125 条离线实拍记录。排除 180 条原站实拍、24 条外站插图和 5 项在线原片，保留适用的署名、日期、许可和数据口径。未新增地理资料，也未在本轮重新取得授权。
- 五年检查核对 583 条文字、329 条照片记录及 197 个卫星产品地址。首项失效是双桥沟照片，拍摄于 2022-02-04，按北京时间从 2027-02-05 起退出显示。按条目处理，应用本身不会随该照片到期。已模拟边界日期，核对照片、实拍筛选、图幅、路线、专题及相关入口。
- Chromium 离线二维遍历全部入口和专栏，解码 159 份 WebP。三维按代表路径核对，另测损坏的 gzip 和 raw、图幅重试、清单写入失败、过往状态、缺少宿主、手势重复、WebGL 故障和子路径。568×320、844×390 横屏覆盖浅深色及 100%、150%、200% 字号。见 `dist/qa/mobile-49fd51c.log`、`dist/offline-tests/catalogue.json`。
- 网页按原构建流程执行资料、网页、拼音与清单检查。663 个文件与 `v0.34.0-rc7` 原清单逐个一致。桌面和手机已走首屏、探索、游线、三章、阅读回图、专栏、布局、目的地、加载恢复与双图。见 `dist/qa/project-49fd51c.log`、`web-matrix.log`、`web-affected.log`、`web-extra.log`。移动分流未改变网页导入导出及在线照片入口。

### 构建 3 设备、场景和实测结果

以下为构建 3 当时的 ARM64 模拟器记录。Android 15、16 把可用屏幕设为 1440×3168、560 dpi，用来观察布局。系统、GPU、挖孔区域、安全扫描和后台策略仍与实际 OPPO 有差异。

| 系统及 WebView | 竖屏像素 | 首次安装后打开 | 30 次进程冷启中位数 | P95 |
|---|---|---:|---:|---:|
| Android 10 · 91.0.4472.114 | 1080×1920 | 3.295 秒 | 0.778 秒 | 0.816 秒 |
| Android 15 · 124.0.6367.219 | 1440×3168 | 3.022 秒 | 0.538 秒 | 0.587 秒 |
| Android 16 · 133.0.6943.137 | 1440×3168 | 3.151 秒 | 0.559 秒 | 0.603 秒 |

表中均测交付的签名构建 3。Android 15 把交付原件复制进空的「下载」目录并在模拟器内复核 SHA-256。从系统文件管理器打开，授权下载管理器，确认「安装」，完成后点「打开」。核对包管理器登记的安装方与实际版本后撤销来源授权。Android 10、16 在专用模拟器上用 ADB 全新安装。Android 16 用安装前后文件系统可用空间差测得约 149.7 MiB，首次启动后约 151.4 MiB。包含当时系统其他写入，未测安装峰值。

进程冷启先停止应用，保留数据，回到总览测首屏可操作。以图集实际绘制后由 Activity 调用 `reportFullyDrawn()` 的系统事件计时，首装单独记。均用飞行模式。目标为中位数 ≤2.5 秒、P95 ≤4 秒。记录见 `dist/qa/a10-release3-new.log`、`a15-files-start.log`、`a15-first-3.log`、`a16-release3-new.log` 及 `dist/android-launch/`。

### 正式包升级和界面

- Android 15 从构建 1 直接覆盖到 3。停在格聂峰横屏资料中段，升级后同一画面可继续阅读，返回格聂群景、沙鲁里山和总览。Android 16 从 1 到 2，再从 2 到 3，核对首次安装时间不变、主题、镜头、文章滚动和已加入清单的庄房村。这些是 ADB 原地覆盖测试。应用内下载升级的证据见下一节。
- 在构建 2 发现普通拼音搜索和地图共用地址时，重开后缺一层搜索结果。构建 3 按导航层级保留两者。Android 16 实测输入 `zhuangfang`，进入庄房村，退到后台后结束进程，重开再返回，恢复拼音、结果和选中项。从清单进入、编辑中退出再重开也分别通过。旧构建已经遗漏的历史层无法追溯，清单本身另行保留。
- Android 16 实测边缘返回取消后仍在格聂群景，提交后只回一层到沙鲁里山。旋转至横屏，打开格聂峰资料，检查切回竖屏和模拟挖孔、200% 字号。见 `dist/qa/a16-r3-edge-*.png`、`a16-r3-peak-*.png`、`a16-r3-edit-*.png`、`a16-release3-plain-*.png` 和 `a15-direct-3.png`。

### 同资源调试包与分阶段测试

- 主路径从「探索」输入「理小路 村庄」，进入庄房村，点「了解更多」，沿公路弯道看凉台沟，再读《理小路两头的水，到乐山才会合》，从文中回看小金洞口。结果后共 6 次前进点按，4 次返回到原筛选。另测展开全文、横屏侧栏、收起键盘、全屏照片和清单编辑。「探索」入口、输入、滑动以及专项展开测试单列。沿用原有地标与沿途关系。
- Android 10、15、16 用与构建 3 图集逐项相同的调试包走完全程。冷启和回图返回后，Android 10 的文章滚动位置均为 1707 CSS 像素，Android 15 和 16 均为约 1465.71 CSS 像素，镜头、筛选和上次选中项一致。Android 10 在早期调试包发现旧版脚本、视口、触摸、地名描边问题并修复。系统字号专项用 Android 10、16 的 100%、150%、200% 设置，群景正文字号分别为 16、24、32 CSS 像素，核查按钮文字、实际命中及地图尺寸。见 `dist/qa/a10-journey3.log`、`a15-journey3.log`、`a16-journey3.log`、`font10-2.log`、`font16-3.log`。
- Android 16 在沙鲁里山锁屏、唤醒，暂停绘制与声音后恢复同一镜头。另用模拟器虚拟来电，来电、接听时音频焦点暂停，挂断恢复。模拟器此时无数据网络，未拨打实际电话。切到格聂群景横屏资料，主动使 WebGL 上下文丢失，二维恢复同一目标、镜头和返回层次。二维进入专题后重开恢复三维与阅读位置。见 `dist/qa/lock16.json`、`interruption16.json`、`loss3-*.json`、`a16-context-journey-3.log`。
- 五花海近景测旋转、捏合、双指平移和放大。Android 16 用构建 3 资源，共 440 个触摸期间的动画帧间隔，P95 为 16.7 毫秒，全部 ≤33.3 毫秒。Android 15 先前一轮 441 个间隔也达标。这里用 `requestAnimationFrame` 和镜头变化核对，未测设备合成器和真实屏幕掉帧。见 `dist/android-gestures/`。

### 连续浏览

每轮交替访问五花海、凉台沟、冷嘎措、G318、卡瓦格博、庄房村、G219 和小金洞口。搜索从输入事件计至结果绘出，切图从选中计至目标图层、核心区和镜头连续三帧稳定。检查 WebGL 实际像素、未处理异常、页面是否重载以及渲染进程。目标为连续 30 分钟、搜索 P95 ≤150 毫秒、图幅稳定 P95 ≤2 秒。

| 系统与样本 | 时长 | 次数 | 搜索 P95 | 图幅稳定 P95 | 应用 / 渲染进程采样峰值 PSS |
|---|---:|---:|---:|---:|---:|
| Android 10 · 构建 3 资源 | 1,803 秒 | 493 | 36 毫秒 | 1,830 毫秒 | 280,073 / 418,848 KiB |
| Android 15 · 构建 1 资源 | 1,803 秒 | 550 | 36 毫秒 | 1,244 毫秒 | 170,686 / 295,323 KiB |
| Android 16 · 早期调试版 | 1,802 秒 | 549 | 35 毫秒 | 1,250 毫秒 | 171,522 / 337,895 KiB |

三轮都使用同一轮内的单个渲染进程，检查期间无页面重载或未处理的脚本异常，每次采样均取到 9 种不同颜色。Android 10 第 2 和第 106 次访问凉台沟耗时 2.185 秒及 3.416 秒，其余切图均在 2 秒内。三轮 P95 都达到目标。模拟器图形内存项未提供有效读数。原始报告在 `dist/android-endurance/`，旧版结果保留测试阶段和资源版本，不能代替交付版真机验收。

## 应用内更新 · 构建 3 的本机模拟通道

正式包内的预留地址为 `https://github.com/hiboy51/hengduan-atlas/releases/download/android-updates/stable.json`。本轮仅在本机为正式包生成签名清单样本并用公钥独立验签，1,190 字节，应用 ID、构建号和 APK 摘要相符。未上传，也没有安装私有仓库凭据或选择国内域名。没有对 GitHub 实际链路、国内运营商下载速度或线上重定向作成功承诺。

- 每次冷启动、应用整体从后台回前台，以及手动点击时检查。旋转、切页和从安装来源授权页返回不重复检查。手动与自动检查重叠时复用请求。同一构建的自动提示每天最多一次，手动检查不受此限制。没有每日后台检查，也不会自行下载。
- 清单限制为 10 KiB，签名覆盖原始消息字节。验签后检查渠道、应用 ID、修订号、失效时间、系统、版本、大小、下载来源和摘要。下载前后分别检查，最终验证 APK 的应用 ID、版本与签名证书，再把单个文件只读交给系统安装器。没有可信系统处理组件时使用 `PackageInstaller.Session`，这条备用路径未在本轮模拟器上触发。
- **本机 HTTPS 升级**　测试包使用 `com.hengduan.atlas.debug`、测试 CA、测试清单密钥和调试证书。Android 15、16 从调试构建 1 经应用内下载、系统确认升级到 2。Android 16 再从调试 0.1.1（2）升到 0.1.2（3）。这两个显示版本仅为本机测试值。调试构建 3 的 663 份图集资源与交付版逐项相同，测试通道和签名隔离。
- **打断和恢复**　后一轮下载期间主动退到后台，回前台重验清单，从第 46,006,272 字节续传。服务端返回 HTTP 206，补齐剩余 117,155,663 字节。点系统「打开」后恢复凉台沟、三维镜头、深色、资料栏及本机清单。逐级回到庄房村和选中该村的原搜索列表。已清理下载文件。该轮证据在 `dist/qa/d16-transfer.log`、`d16-upgrade.log`、`d16-upgrade-map.json`、`d16-after-relaunch.json`、`fixture.log`。
- **未完成更新时**　覆盖了拒绝来源许可、返回设置、进程回收、取消安装、错误签名、清单不存在、飞行模式。手动检查本机 HTTPS 慢源每秒只返回一字节，约 7.25 秒出现超时提示，可重试或继续读图。自动检查失败不弹窗。见 `dist/qa/timeout-16b.log`、`a16-r3-manual.log`、`a15-other-result.png`、`after-cancel.png`。
- **独立协议测试**　[测试脚本](../scripts/android_update_test.py)用临时密钥与本机服务器验证清单签名、应用及系统版本、失效、旧修订、重定向、限长、下载损坏、续传返回 200/206/416、取消与空间不足。空间不足由可控的文件系统返回值模拟，未填满设备。见 `dist/qa/unit-storage.log`。

## 本机重建

从仓库根目录执行。需 JDK 17、Android SDK 36、Build Tools 36.0.0、Python 3、Node.js、OpenSSL 及相应依赖。第一次 Gradle 构建可能下载依赖。日常只需调试版，使用独立测试源时按下一节配置。

```sh
python3 scripts/material_dates.py
python3 scripts/build.py
python3 scripts/check.py
node scripts/check-pinyin.cjs
node scripts/check-saved-catalog.cjs
python3 -B scripts/build_mobile.py
node scripts/smoke-mobile-host.cjs dist/mobile/index.html
node scripts/smoke-mobile-audio.cjs dist/mobile/index.html
node scripts/smoke-mobile-offline.cjs dist/mobile/index.html --all
./android/gradlew -p android :app:assembleDebug :app:lintRelease
python3 -B scripts/build_mobile.py --check --apk android/app/build/outputs/apk/debug/app-debug.apk
```

构建 4 使用 `3b4da86` 对应的资源生成目录，构建 3 使用 `49fd51c`。两者分别保存，避免混用清单。制包前核对分支、Git 状态、默认编号、签名证书与资料期限。下列命令只生成本机候选，签名工具会拒绝已存在的输出目录。给使用者的新二进制须在源码中递增构建号并重新冻结。旧版本可按原始摘要核验，过期内容不得为复现而改动系统日期或跳过资料检查。

```sh
./android/gradlew -p android :app:assembleRelease :app:lintRelease
python3 -B scripts/android_apk.py --sign-to dist/local-release
python3 -B scripts/android_apk.py --verify dist/local-release/*.apk
(cd dist/local-release && shasum -a 256 -c SHA256SUMS)
```

私钥和随机口令只在本机用户私有目录 `~/.android/hengduan-atlas/`，目录权限 0700，文件权限 0600。应用签名和更新清单签名各有独立的密钥。请对整个目录做加密离线备份并保留恢复能力。源码只含公开的清单验证密钥与应用证书指纹。切勿把密钥目录随安装包一起发送。换应用 ID 会产生独立安装，丢失原签名密钥会影响原地更新能力。

## 复现模拟器测试

### 建立调试更新源

仅使用独立测试模拟器。下面的 `emulator-5572` 为示例，替换为本次创建的模拟器序列号。先准备本机源和两个有独立编号的调试 APK，两个包共用调试签名和这一次生成的测试证书。脚本中的 `publish` 只把测试包和清单放入本机 `dist/update-fixture/`。本地 HTTPS 仅监听回环地址，无需在系统安装 CA。

```sh
export ANDROID_SERIAL=emulator-5572
python3 -B scripts/android_update_fixture.py init
test_key="$(cat dist/update-fixture/key.b64)"
fixture_build() {
  ./android/gradlew -p android :app:assembleDebug \
    -PtestIndexUrl=https://localhost:18443/stable.json \
    "-PtestUpdateKey=$test_key" "-PatlasCode=$1" "-PatlasName=$2" &&
    cp android/app/build/outputs/apk/debug/app-debug.apk "dist/fixture-$1.apk"
}
fixture_build 1 0.1.0
fixture_build 2 0.1.1
adb reverse tcp:18443 tcp:18443
adb install dist/fixture-1.apk
python3 -B scripts/android_update_fixture.py publish --apk dist/fixture-2.apk
python3 -B scripts/android_update_fixture.py serve --rate-kib 16000
```

用旧调试包点「立即更新」，下载期间回桌面再打开，核对请求偏移和系统来源设置。分别测试取消与确认。确认后用安装器的「打开」，检查实际版本、清单、地点和阅读现场。只把旧版用 ADB 装入，不能用 ADB 代替这次应用内升级。另可用 `--drop-after-kib`、`--ignore-range`、`--not-found` 重启测试服务模拟中断、无续传和 404。结束时停止本机服务并移除对应端口转发。更换测试源密钥后重新编译测试客户端。

### 操作与指标

[导航](../scripts/smoke-android.cjs)、[字号](../scripts/android-fonts.cjs)、[手势](../scripts/android-gestures.cjs)、[连续浏览](../scripts/android-endurance.cjs)仅连接指定模拟器的调试包。启用系统 WebView，关闭更新弹窗，从竖屏总览开始。脚本使用真实系统输入和调试通道，连续浏览用页面现有输入处理器，手势用触控事件。不要在个人设备上执行。冷启动脚本单独测已装的正式包，开始前打开飞行模式，回到总览并确认没有键盘或弹窗。

```sh
# 开启模拟挖孔时加 --cutout，检查两个方向都收到挖孔矩形
node scripts/android-screen.cjs --cutout
node scripts/smoke-android.cjs
node scripts/android-fonts.cjs
# 回到竖屏总览后连续浏览，结束后从五花海的近景运行手势测试
node scripts/android-endurance.cjs 30
node scripts/android-gestures.cjs
python3 -B scripts/android_cold_start.py "$ANDROID_SERIAL" --count 30
python3 -B scripts/android_update_test.py
```

[声音测试](../scripts/android-sound.cjs)只在一次性 Android 16 模拟器的全新调试实例上运行。先确认系统为正常响铃、勿扰关闭、媒体音量大于零。它会临时改变模拟器的音量、勿扰和铃声模式，并在应用内选「全部静音」。[横屏测试](../scripts/smoke-mobile-landscape.cjs)使用仅本机可见的 HTTP 预览，分别带与不带 `--2d` 验证。实机只做使用者明确指定的安装与验证。

本轮 Node 使用 26.15.1。更新协议测试使用 Android SDK、OpenSSL 和 Android Studio 提供的 Kotlin、JBR 与 org.json，其他环境见[脚本开头](../scripts/android_update_test.py)。原始报告和截图分别位于工作树的 `dist/android-journey/`、`dist/android-fonts/`、`dist/android-gestures/`、`dist/android-endurance/` 和 `dist/android-launch/`。

## 还需要在实际设备确认的部分

- OPPO Find X8 Ultra 已通过无线 ADB 安装并核对版本与摘要。新版的真实挖孔、横屏边缘滑动、扬声器与耳机、其他实际播放器和 ColorOS 后台恢复仍需真机体验确认。
- 下一次用同签名、更高构建号验证 ColorOS 内部安装授权和安装完成页。更新期间被系统拦截时可继续用旧版，不能保证安装后自动前台重开。已安装的版本不通过卸载回退，问题版应另签更高编号的修复包。
- 本机签名备份、使用者验收、更新源开通、邀请下载和公开发布分别处理。线上托管还需确认仓库访问范围、资料使用及国内网络表现。未创建 iOS 容器，未测试 iOS。
