# 穿行横断 · A 方案与 Android 首版开发计划

**2026-12-30 · Android 0.1.1（4）已在 OPPO Find X8 Ultra 上覆盖安装。** `codex/feature/android-app` 基于网页 `v0.34.0`（`8af2b4e`）。构建 3 对应 `49fd51c`，本次签名包对应 `3b4da86`。横屏改为沉浸式，竖屏保留系统栏。移动端在地图可操作前准备声音。未推送、未发布，iOS 只保留接入边界。见[安装、构建和验收记录](android-acceptance.md)及[多端版本管理](multi-platform-workflow.md)。

**首版要验证的体验**　第一次打开就能断网读图。从庄房村沿路看到凉台沟，横过手机看山谷，打开专题再回到地图。系统返回能一步步走回来。切出去接电话、升级应用后重新打开，仍能找到刚才的位置。

## 1　共用什么，分开做什么

**图集核心只维护一份。** 网页继续直接运行。Android 首版用 Kotlin 单 Activity 和系统 WebView 加载随 APK 分发的本地图集。以后做 iOS 时，以 Swift 和 [WKWebView](https://developer.apple.com/documentation/webkit/wkwebview) 为候选，复用同一套图集逻辑和离线资源格式。首期不创建 iOS 工程、不引入额外跨平台框架，也不安排 iOS 发布。

| 范围 | 共用部分 | 平台各自负责 |
|---|---|---|
| 地图和阅读 | `src/` 中的 Three.js、WebGL 2、二维坡影、相机、探索、搜索、专题、主题和横竖布局 | 系统栏、安全区、屏幕可用尺寸、渲染进程异常和设备兼容性 |
| 内容和图片 | `content/`、`data/` 的数据、稳定标识、资料时限、署名和按用途筛选规则 | 网页保留原站和在线原片。移动离线包只收录获准离线分发的资源，每个平台制包时核对许可 |
| 导航和状态 | 一套图集历史、返回顺序、阅读位置、清单数据格式和音频偏好 | 宿主处理系统手势、键盘、原生弹窗、音频焦点或中断、生命周期与本机持久化。设备间不自动同步 |
| 更新和发布 | 图集只提供进入「关于」的意图和保存现场的能力 | 网页走站点发布。Android 由原生模块检查、下载和安装 APK。未来 iOS 单独走测试与商店渠道，不接入 APK 更新器 |

### 平台接口

核心只依赖页面事件和宿主提供的能力。Android 的接口名、资源域名、安装权限和未来 iOS 的 WebKit 对象都留在各自的适配代码中。构建时明确区分网页和移动离线包。网页无需原生宿主，继续走现有浏览器路径。移动端即使未收到宿主回应或接口不兼容，也保持离线限制和文件入口关闭，不能转成网页模式。平台差异集中处理，地图、专题与清单不按设备名称或 User-Agent 分叉。

| 交互 | 图集核心 | 宿主 |
|---|---|---|
| 页面就绪 | 报告接口版本、内容版本及是否已恢复现场 | 回传「关于」入口是否可用和应用可见状态。缺可选能力时隐藏对应入口，必需接口不兼容时给出可重试的提示 |
| 返回 | 主动报告能否返回。收到已提交的返回动作时只处理一层，并回报结果 | 先处理系统或原生层。手势取消不发送返回，同一请求只处理一次，到根页交还系统 |
| 可见性与布局 | 按视口尺寸重排，避让宿主发来的挖孔矩形。旋转不新增导航记录 | 宿主管理系统栏、键盘和窗口边界，按物理像素发送遮挡区域。图集按像素密度换算，只避让一次 |
| 声音 | 并行解码本地音轨。只有宿主允许输出且页面可见时才播放。保存用户主动改动的音乐、音效开关和音量 | Android 根据系统状态和音频焦点控制输出，备存最近一次手动选择。将来 iOS 按相同的可见性和声音消息接入自身的音频会话 |
| 保存与恢复 | 在当前应用固定的本地来源保存最近 12 层有效导航、镜头与阅读锚点。清单独立存储 | 通知进入后台、安装前保存。重建时使用同一来源并忽略失效页面的消息，恢复由图集核心完成 |
| 关于与更新 | 只请求显示宿主提供的关于页面 | 版本信息、检查方式、网络、签名和安装均由宿主决定。页面不能指定安装地址、文件或命令 |

**离线资源约定**　共用生成步骤先输出 `index.html`、`tiles/` 和资源清单。清单记录格式版本、内容标识、相对路径、大小、类型、SHA-256 与适用的资料期限。包内引用和恢复记录使用相对路径或稳定标识，不带 Android 域名、设备绝对路径或原生对象。每个平台只在装入应用时决定资源根地址。平台筛选造成的差异随包登记。资源清单与第 6 节用于升级的签名版本清单分别维护。

**未来 iOS 的验证范围**　单独立项后再评估 [WebKit 本地资源处理](https://developer.apple.com/documentation/webkit/wkurlschemehandler)和[脚本消息](https://developer.apple.com/documentation/webkit/wkscriptmessagehandler)。先在 iPhone 实测本地 `fetch`、解压、图片、离线存储和大幅纹理，再测安全区、侧滑取消、音频中断与进程恢复。用同一条理小路路径比对结果。WebKit [支持 WebGL 2](https://webkit.org/blog/11989/new-webkit-features-in-safari-15/)，图集性能和兼容性仍需真机验证。拟用 [TestFlight](https://developer.apple.com/testflight/) 邀请测试，公开前按 [App Store 审核指南](https://developer.apple.com/app-store/review/guidelines/)复核更新方式和应用体验。

### Android 首版边界

首版面向 Android 手机、自用和小范围邀请。适配横竖屏、系统返回和必要的前后台管理。保留本机清单，去掉导入导出、文件选择和相关提示。联网只用于应用内自更新。只在进入应用和手动操作时检查更新，没有每日任务、后台轮询、推送或统计。全原生重写、在线读图、单独下载地图包和增量更新均不排期。

**工程参数**　应用 ID `com.hengduan.atlas`，桌面名「穿行横断」。Android 10（API 29）起，编译与目标 API 36。工程使用 JDK 17、Gradle 8.12.1、AGP 8.10.1、Kotlin 2.1.21、AndroidX Activity 1.10.1 与 WebKit 1.13.0。调试版用 `.debug` 后缀和独立证书。自用安装包沿用长期签名，后续在相同 ID 和证书下递增 `versionCode`。更换 ID 会另装一个应用，原有本机记录不会自动迁移。

## 2　从哪个版本开始

本分支对应网页 `v0.34.0`。已将 `v0.34.0-rc7` 标签记录的清单摘要与封存原件比对，再逐文件核对 SHA-256。基线为 **663 个文件，219,322,345 字节（209.16 MiB）**，其中 497 份 JSON 合计 186.98 MiB。以上均为网页文件原始大小。移动版按用途筛选后另行构建。构建 4 含 664 份资源共 224,982,401 字节。增加本地音轨后，签名 APK 从构建 3 的 149.52 MiB 增至 154.83 MiB。每次同步主线后重新核对来源和两个产物。

[本版目录](../README.md)记录 472 个搜索入口、53 篇专栏。Android 取同一来源保留地点、群景、路线、专题和有效直达地址。资料继续遵守[五年复核和用途登记](landmark-update.md)与[探索数据标准](exploration-data-workflow.md)。每版另外核对离线再分发权、失效日期、实际显示的署名与许可。先按原用途核查合规替代，仍不可离线使用的图按用途留缺。保留必要的出处文字，不复制原站图片。

**离线到期处理**　按文字发布或实质修订日 `published`、原片拍摄日 `takenOn`、影像采集日 `acquired`，使用现有[资料时限脚本](../scripts/material_dates.py)的北京时间五公历年规则，按用途随包保存首次失效日 `firstExpired`。复核、制包和安装均不能延长有效期。冷启动、回前台和跨日时复查。用最后可用日与次日分别验证地标图、图幅、专题、筛选和关联入口，过期内容不再展示。

**读图基线**　沿用 [理小路实走脚本](../scripts/smoke-reading-pointer.cjs)。在探索中输入「理小路 村庄」，从筛选结果开始，依次选庄房村、凉台沟、《理小路两头的水，到乐山才会合》和小金洞口。现有手机脚本含两次展开资料，共 6 次前进点按，随后 4 次逐级返回。这里不计输入、滚动和最后的关闭再打开。首版同一路径前进不超过 6 次，保持 4 次返回。键盘或额外弹窗在场时另测消耗的返回手势。另开探索时仍选中庄房村，搜索词、筛选和列表位置保留。模拟器已复走。另测普通拼音搜索、清单和地图共用同一地址时，进程回收后仍能返回正确的结果层。

## 3　实施顺序

下表保留首版的实施顺序与放行条件。本次范围截至本机签名和模拟器交付，真机、邀请和公开发布分别记录。

| 阶段 | 计划交付 | 完成条件 |
|---|---|---|
| 0　先验证两项风险 | 先用最小页面验证本地资源、消息往返与缺少宿主时的网页路径。用调试包验证总览、卫星近景和二维降级。用同一测试证书、两个递增版本验证覆盖安装和重开 | 飞行模式首次启动能读图。至少在一台目标真机记录安装授权、确认和重开路径。若三维不可用或系统拦截安装，先定位原因再估后续工作 |
| 1　离线图集 | 在 `android/` 放宿主工程，在 `scripts/` 生成和核验可复用的离线资源。Android 构建只负责装入资源和接入宿主 | 全量资源核对通过，实拍与筛选一致，读图零外联，清单可保存，Android 没有文件入口。网页原功能不变 |
| 2　系统适配 | 按第 1 节接口接入横竖布局、手势返回、前后台切换和现场恢复 | 主路径、手势取消、旋转、进程被回收、深浅色和大字号都通过。三维与二维分别记录 |
| 3　应用内更新 | Android 原生关于页、签名清单、前台下载、完整性校验、安装和跨版恢复 | 用本地受控的 HTTPS 测试源走通两版升级。拒绝、断网、损坏包、存储不足均能回到旧版。合并清单和成品权限符合要求 |
| 4　邀请候选 | 固定版本和签名，形成设备结果表、资源与包摘要、权限报告、已知限制和回退办法 | 网页回归、Android 真机、使用者验收分别留证。待托管和邀请范围确认并获授权后分发 |

**阶段 0 先测旧版 WebView**　[启动脚本](../src/startup-network.js)在进入三维或二维之前就使用 `Object.hasOwn`。在目标机上验证脚本能解析、总览可解码、受限消息接口可用，并实际收到页面就绪信号。仅缺解压能力时走 raw 数据。必需能力缺失或脚本未启动时，显示可恢复的兼容提示，提供检查系统 WebView 后重试的路径，避免无限加载。本轮最低验证到 Android 10 的 WebView 91，已补离线兼容处理。

**阶段 0 的两组样本**　用 [G318 横向图幅和 G219 纵向图幅](../data/imagery/road-imagery.js)测试纹理载入、边缘接缝与连续切图，再用五花海检查近景与全局往返。二维按北向坡影单独验收，不要求显示卫星纹理。更新样本从设备上的旧版内发起，全程记录每次点击，不能用开发工具代装新版来替代。

**交付边界**　图集生成和平台接入分开检查，导航、进程回收和升级使用同一份恢复记录。首版保留 GitHub 地址，本机用隔离的测试源核对安装流程。国内托管和公开发布另行决定。

## 4　打包、加载和联网隔离

1. **在源码生成阶段分流。** 复用 [构建脚本](../scripts/build.py)和[总览打包逻辑](../scripts/overview_pack.py)。按第 1 节的离线资源约定在空目录生成内容。Android 构建用 Gradle 将核验后的资源放入应用 assets。不得从开发用 `dist/web/` 混拷旧文件，不提交构建产物。输出入口、相对路径、大小、摘要和来源版本清单。比对最终 APK 的图集目录与资源清单，缺失、多余或摘要不符都须报告。两种构建分开回归。
2. **保留现有按需加载。** 仅在 Android 容器中用 [WebViewAssetLoader](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content) 映射到固定的 `https://appassets.androidplatform.net/assets/atlas/index.html`。保留 `tiles/` 相对路径、散列文件名、查询与片段导航。随包保留三个二进制文件，分别是全国地势、gzip 总览和 raw 总览。按[启动代码](../src/startup-network.js)原样交付二进制，避免 gzip 被重复解压。分别测支持和不支持 `DecompressionStream` 的路径、资源缺失和校验失败。
3. **关掉图集网络。** 只允许受信的本地页面及其包内资源，资源未命中返回本地错误，避免回落公网。禁止远程脚本、跨站框架、任意跳转、文件访问与网页申请设备权限。验证本地 `fetch` 正常，保留包内预览所需的本地 `blob:` 和 `data:` 图像，分别测试主文档、子资源和重定向。图集的本地 HTTPS 映射与真实外联分开计数。检查 [首页](../src/index.html)、[专题](../src/journal.js)和[地图](../src/atlas.js)生成的署名、资料和许可外链。Android 用可离线阅读的出处和必要的完整地址替换不可用的跳转。普通链接、新窗口和恢复页面均不得外联、外跳或留死按钮，网页链接保持原样。
4. **先处理主线新增的在线图片。** 在各类文件写入前按用途核查许可，分别覆盖地标照片、总览里的外部记录和总览之后生成的专题照片。最终再查 APK 内没有被排除的图片。检查 [在线原片](../src/photo-viewer.js)、[原站阅读器](../src/source-reader.js)和[探索实拍筛选](../src/explore-photos.js)。同步处理原片替换、原站弹窗、并列入口、图注、筛选计数和旧历史恢复。内嵌图可放大，纯外部图不留空按钮，摄影作者和必要授权说明随适用图片保留。对照[实拍双图样本](../scripts/smoke-photo-pairs.cjs)，冷嘎措保留本地图，洛绒牛场两幅本地图分别验证。
5. **本机清单保留一个来源。** 使用固定来源的 DOM 存储与 [`hengduan.saved-places.v1`](../src/saved-places.js)，保留增删、排序、撤销和旧标识兼容。在 [清单界面](../src/saved-list.js)移除 Android 端文件选择、下载、合并预览及错误提示中的导出引导。检查 `snapshot().persistent` 和 `pending`，以重开后能读回为准。写入失败要提示未保存，保留内存修改，不覆盖损坏的旧记录。卸载或清除数据可能丢失清单。
6. **限制原生交互。** 用 AndroidX 实现第 1 节约定。[消息接口](https://developer.android.com/reference/androidx/webkit/WebViewCompat)只接收指定本地来源的主框架消息，验证类型和大小。能力缺失时不启用宽泛的脚本接口，记录受影响的 WebView 版本。[原生桥接安全说明](https://developer.android.com/privacy-and-security/risks/insecure-webview-native-bridges)

## 5　横竖屏、返回与恢复

| 场景 | 实施约定 | 需要验证的故障 |
|---|---|---|
| 转动手机 | 竖屏资料在下，横屏移到侧边。手机横屏宽度至少 480 dp、高度不超过 530 dp 且未分屏时，宿主隐藏系统栏并让地图延伸到挖孔边缘。滑动屏幕边缘可临时调出系统栏。返回竖屏或分屏时恢复常规布局 | 核对左右两种横向、顶栏、键盘、地名与画布边界。旋转不新增历史、不重复查更新，保留目标、方向、尺度和阅读段落 |
| 首屏与声音 | 首次默认音乐、音效均开，音乐 32%。先读取本机选择，音乐开启时与地图并行预解码。系统静音、振动、勿扰、通话模式、媒体静音或音量为零时暂停输出。已有媒体播放时先等待，获取焦点后才能发声 | 验证首次无需点击、静音开屏、后台暂停、失去焦点、用户手动关声后跨进程重开。音轨缺失或等待达到 4 秒时先放行地图。保留用户选择，避免循环启动播放器 |
| 返回手势 | 用 [AndroidX 返回回调](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture)。键盘由系统先收，原生弹窗由宿主处理。图集内部由网页判断最上层，按既有语义退出大图、清单编辑或探索，之后调用 [`atlasBack()`](../src/state.js) 沿历史回退。起点解除拦截 | 手势完成一次只消费一层，取消不改变状态。禁止同一次既调用 `WebView.goBack()` 又让网页回退。覆盖同地址大图记录、无新历史的面板、快速连续返回与加载中返回 |
| 切走、锁屏和来电 | 联动 [WebView 暂停与恢复](https://developer.android.com/reference/android/webkit/WebView#onPause())、[声音可见性](../src/sound.js)和绘制循环。页面显式暂停不必要的脚本与绘制 | 普通切换不回首页，后台无持续声音与无效绘制。尊重原静音设置和音频焦点，不重复创建播放器、计时器或请求 |
| 进程回收或渲染异常 | 页面就绪、目录和目标图幅可用后再恢复。区分 [WebView 渲染进程终止](https://developer.android.com/reference/android/webkit/WebViewClient#onRenderProcessGone(android.webkit.WebView,android.webkit.RenderProcessGoneDetail))、WebGL 上下文丢失和普通切换 | 销毁失效实例并重建，限制重试次数。持续失败时用新画布走二维。检查黑帧、着色器失败和缺图，不把加载遮罩消失当作成功 |

**横屏与前摄**　[Android 宿主](../android/app/src/main/java/atlas/mobile/AtlasActivity.kt)按[沉浸模式](https://developer.android.com/develop/ui/views/layout/immersive)切换系统栏，并将[挖孔边界](https://developer.android.com/develop/ui/views/layout/display-cutout)交给[移动布局](../src/mobile/layout.js)。顶部、底部工具只在存在遮挡风险时内移，地图标签避开实际矩形。资料栏包含避让区时最多占屏宽一半。窄分栏用群景短名，资料中保留完整原题。竖屏按钮保持 44 像素的触达范围，选中底色与分隔线分开。

**声音准备和中断**　[离线构建](../scripts/build_mobile.py)校验原曲与本地 FLAC 的摘要。[图集](../src/mobile/track.js)解码现有《江源》时不打开扬声器，保留原循环和混音。[Android 宿主](../android/app/src/main/java/atlas/mobile/AtlasAudio.kt)响应铃声模式变化和[音频焦点](https://developer.android.com/media/optimize/audio-focus)回调，仅在前台需要声音时每 750 毫秒复查系统音量、勿扰与其他播放状态。不调整系统音量，不增加权限。临时静音与手动关声分开保存。原生层只在用户改变开关或音量时备存这三项，页面加载时优先读取，避免刚操作就结束进程导致选择丢失。

**恢复记录**　沿用 [`navigationSnapshot()` 和 `restoreAtlasLocation()`](../src/state.js)。记录格式版本、内容版本、地标或群景成员标识、图层、相机、面板、专题段落、筛选、滚动位置和最近来处。页面完成有效导航后更新本地记录，进入后台、跳授权设置和交给安装器前立即保存，避免只依赖现有延迟写入。只保存必要数据，不保存页面对象和大纹理。

同一进程优先沿用已有历史。冷恢复只重建已验证的来处，不照搬失效的 `navigationDepth` 数值。找不到原条目时按旧标识映射、有效上级、总览的顺序退回。手势返回与页面返回共用同一结果。稳定状态下的原路往返、回收后的恢复深度和跨版后的恢复深度分开记录。

## 6　Android 更新、权限与发布

**签名 APK 仅声明 [`INTERNET`](https://developer.android.com/reference/android/Manifest.permission#INTERNET) 和 [`REQUEST_INSTALL_PACKAGES`](https://developer.android.com/reference/android/Manifest.permission#REQUEST_INSTALL_PACKAGES)。** 首次启动、读图、检查更新零授权弹窗。直接请求 HTTPS，不预读网络状态。无需文件、相册、定位、通知、开机、常驻服务、唤醒锁、精确闹钟和悬浮窗权限。用[合并清单](https://developer.android.com/build/manage-manifests)和成品 `aapt2 dump badging` 交叉核查，依赖带入的额外权限已移除。

1. **查版本并验证清单。** 仅在冷启动、整个应用从后台进入前台、用户点「关于穿行横断 → 检查更新」时触发。旋转、切页、授权返回不重复发起。手动与自动重叠时合并请求。请求结果用内置公钥验签，拒绝过期、旧修订或错误渠道。核查最低系统、应用 ID、递增版本号、下载标识、大小和摘要。检查失败不展示未核实的更新。自动失败不打断读图，手动失败可重试。同一版本每天最多主动提醒一次，仍然每次进入都检查。
2. **确认后下载。** 展示版本、主要变化和包大小。点击「立即更新」才下载完整 APK，在应用内显示进度和取消。仅前台下载，切走或锁屏后暂停，回前台核对版本与文件标识再续传。服务端不支持续传或文件已变更时重新下载。空间不足、断网、凭证过期和用户取消都要能继续读图。
3. **核对 APK。** 下载前和每次重定向都检查 HTTPS 主机。下载后对照签名清单核查长度、SHA-256、包名和版本号，核实与在用版本的签名证书一致。拒绝错包、损坏、同版或降级。签名私钥、GitHub 令牌和云端长期凭证不放入源码或 APK。
4. **授权与安装。** 校验通过后，在前台检查 [安装来源许可](https://developer.android.com/reference/android/content/pm/PackageManager#canRequestPackageInstalls())。未获准时保存现场和目标文件，再打开本应用的安装来源设置。返回后复查许可和文件，获准后继续安装，拒绝后不循环请求。优先用不对外导出的 [UpdateProvider](../android/app/src/main/java/atlas/mobile/UpdateInstaller.kt) 将单个已校验 APK 临时只读授权给已核实的[系统安装器](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/packages/PackageInstaller/AndroidManifest.xml#60)。使用 `ACTION_VIEW`，保留系统成功页显示[打开入口](https://github.com/aosp-mirror/platform_frameworks_base/blob/main/packages/PackageInstaller/src/com/android/packageinstaller/v2/model/InstallRepository.kt#L859-L867)的机会。无可确认的系统组件时选用 [PackageInstaller.Session](https://developer.android.com/reference/android/content/pm/PackageInstaller.Session)，在前台处理系统确认。一次只选一条路径，不绕过用户拒绝或系统拦截。
5. **重开与清理。** 安装前再次保存现场和目标版本。[覆盖安装通常会结束旧进程](https://developer.android.com/reference/android/content/pm/PackageInstaller.SessionParams#setDontKillApp(boolean))，且 [Android 限制后台启动](https://developer.android.com/guide/components/activities/secure-bal)。优先验证自动回到新版。未自动打开时，点安装完成页的「打开」，没有该按钮就点图集图标。新版核对实际版本，再恢复地点、镜头、清单、设置和阅读进度，清理旧安装包与待安装记录。旧版重开不误报安装成功。临时包、凭证和安装状态排除在[备份和设备迁移](https://developer.android.com/identity/data/autobackup)之外。

**更新来源**　已预留 `https://github.com/hiboy51/hengduan-atlas/releases/download/android-updates/stable.json`。当前没有对外发布的 Android 清单，手动检查可能提示暂时找不到清单或连不上更新源。正式包只接受指定仓库的下载地址和受限的 GitHub 资源重定向，未内置访问私有仓库的凭据。未来若需国内镜像或受限邀请，先调整信任域和访问方式，经测试后用同一证书分发新版。见[渠道切换](multi-platform-workflow.md)。公开前另核地图、图片授权与分发要求。

## 7　验收表

下表保留性能目标和测试范围。已测系统、WebView、构建号、原始记录位置和未测项见[本机验收](android-acceptance.md)。模拟器数字不作为 OPPO 的性能承诺。

| 项目 | 目标与实测方式 |
|---|---|
| 共用边界 | 同一份移动离线资源在两种本地路径下走通第 2 节路径，核对相对资源、旧状态恢复和返回层数。用测试宿主模拟能力缺失、重复返回、旧消息与不兼容状态。断开宿主通信时，移动离线包仍无外联、文件入口或安装能力。关闭原生更新入口后图集仍可用。网页无桥接也可用。此项不能替代 iOS 真机验收 |
| 离线与权限 | 飞行模式全新安装后首次打开，遍历有效入口与专栏。联网复测并记录真实外联，读图模块为零，仅原生更新模块访问许可地址。核对两项系统权限及拒绝授权后可读 |
| 体积和速度 | 完整 APK 暂以 ≤160 MiB 为目标，超过 180 MiB 复核构成。记录下载、安装和升级峰值空间。每机至少 30 次进程冷启，到首帧可交互中位数 ≤2.5 秒、P95 ≤4 秒。另记首次启动和更新源超时 |
| 地图与稳定性 | 搜索 P95 ≤150 毫秒，选地标到目标图幅稳定 P95 ≤2 秒，各测至少 30 次。拖动缩放时 ≥95% 帧间隔 ≤33.3 毫秒。连续 30 分钟跨图幅浏览，无崩溃、无响应或不可恢复黑屏，记录应用、渲染进程和图形内存峰值。[首屏标记](../src/atlas.js)中的 `atlas-map-interactive` 只在三维触发，二维按实际坡影绘出且可操作单测 |
| 横竖与可读性 | 手机竖屏、常规横屏、568×320 矮横屏，明暗主题和 100%、150%、200% 字号。检查长地名、手势边缘、系统栏、键盘、可见标记和触控范围。对照贡嘎群峰与卡瓦格博，旋转不丢观察对象 |
| 导航与生命周期 | 实走第 2 节路径，分别插入转屏、手势取消、来电、锁屏、进程回收、图幅加载和清单编辑。回看原图、逐级返回、重开探索并比对状态。清单跨进程、跨版本复读 |
| 更新 | 版本清单正文 ≤10 KiB，手动检查总等待 ≤8 秒。测试弱网、损坏包、错证书、空间不足、断点、取消安装、授权页进程回收。用同签名两个版本实测升级。按机型分列自动打开、点「打开」、点桌面图标，后两项不计作自动重启 |
| 网页保护 | 实施时运行 `python3 scripts/material_dates.py`、`python3 scripts/build.py`、`python3 scripts/check.py`。按[功能候选流程](release-workflow.md)覆盖 `release-smoke`、`exploration`、`trails`、`chapters` 及涉及的移动布局、实拍、清单和阅读返回。桌面与手机实走现有网页，另测 Android 真机 |

**下一步**　在 OPPO 上复核 ColorOS 的前摄遮挡、原路返回和扬声器听感。下一个更高构建号再核对应用内更新的来源授权、安装确认和重开。按[开发计划](exploration-roadmap.md)登记结果，按[仓库流程](release-workflow.md)分别记录人工验收和发布授权。
