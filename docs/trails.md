# 从一段路开始

[打开离线图集](../dist/index.html)。下表中的链接在本机构建后，可以直接打开一条路线。网页上，在「探索」选择路线，等地址栏出现 `#trail=`，复制整个地址即可分享。同行的人打开同一份网页，能从相同的列表出发。离线使用时，请把单文件图集也带上。

## 先看主要站点

打开「探索」，点九寨沟、四姑娘山或稻城亚丁就能看整组山水。玉龙雪山、梅里雪山也从群景开始。然乌湖直接打开湖面。六条游线下还有「更多游线与主题」，可按川西、青藏高原东缘、滇西北和旅行主题找路。

比如点[理小路](../dist/index.html#trail=lixiao&stops=main)，先看毕棚沟口、理小隧道小金洞口等 7 处。选「查看全部 18 处」能找到庄房村、雷神王和隧道另一头。点「只看主要站点」收回。要找村子，也可直接搜「理小路 村庄」。

分享主要站点时保留地址中的 `&stops=main`。[原来的完整地址](../dist/index.html#trail=lixiao)仍打开全部 18 处。键入路线名、按分类或筛实拍时都查整条路线。路上有的地方要离开主路，先看各段说明再安排交通。

## 我的清单

读到想去的地方，点介绍下方的「加入清单」。在「探索」右上方打开「我的清单」，可以调整顺序、移除地点，或点地名直接回地图。比如先存庄房村、理小隧道两端和向花村，沿途只看这四站。从清单点进去，按「回我的清单」能接着往下看。再点「继续探索」，仍是刚才的路线和筛选。

这份清单留在当前浏览器里。准备换手机、换浏览器或改用单线离线版时，先「导出清单」，再在新页面点「从文件导入」。确认列表后，新地点按文件里的顺序接在末尾。已经存过的只留一份。单线版没有的地点保留编号，带回整本再打开。

导出的 JSON 文件只有格式版本和有序的地点编号。图集链接不会带上你的清单。浏览器如果阻止保存，关页前请先导出。清空浏览器数据后，本机清单也会消失。

## 只带一段路

选 [随行版](../dist/routes/README.md) 或 [沿途扩展版](../dist/routes-linked/README.md)，把相应的 HTML 文件存在手机或电脑上。试着先打开 [理小路](../dist/routes/lixiao.html)，关掉网络，从庄房村沿河走到凉台沟口，再读隧道两头的地形。卫星近景、专栏和图集内实拍都在同一份文件里。照片原帖与资料链接要联网。

随行版收录这条路的各站、群景成员，以及观景、文章和回图用到的地点。沿途扩展版还带上从沿线各站能直接接着去的地方和河段。用旧地址打开未收录的地点时，会回到这条路线的目录。跨几条游线读图，直接带整本更方便。

<details>
<summary>在项目里生成和检查离线文件</summary>

在项目根目录执行。只做一条时，把两处 `--all` 换成路线编号，例如 `lixiao`。单路线文件可独立使用，配套的 JSON 留给校验程序。

```sh
python3 scripts/build_route_pack.py --list
python3 scripts/build_route_pack.py --all
python3 scripts/verify_route_pack.py --all
python3 scripts/build_route_pack.py --all --with-links --output-dir dist/routes-linked
python3 scripts/verify_route_pack.py --all --with-links --dir dist/routes-linked
node scripts/check-route-pack.cjs --shots lixiao palung lugu-ring
node scripts/check-route-pack.cjs --2d --shots lixiao palung lugu-ring
node scripts/check-route-urls.cjs
```

两条浏览器检查命令默认用随行版。检查扩展版时传入 `--dir=dist/routes-linked` 和单独的 `--out` 目录。旧地址检查单独使用随行版，包含未收录地点、群景别名、改题专栏和手机横屏。变更资料或源码后重建，检查会比对构建输入、原图、图幅和文件摘要。

</details>

## 沿村镇找路

| 游线 | 从哪里看起 | 换一条支路 |
| --- | --- | --- |
| [汶川至理县](../dist/index.html#trail=zagunaoriver) | 从[威州](../dist/index.html#place=weizhou)沿杂谷脑河上行，在桃坪找寨后的深沟，过薛城到甘堡看石屋。 | 穿过[理县县城](../dist/index.html#place=lixian)，继续到朴头镇二道桥，就能接上理小路。 |
| [理小路](../dist/index.html#trail=lixiao) | 在[四个村](../dist/index.html#trail=lixiao&filter=village)里选庄房村。往东看，能找到[毕棚沟口](../dist/index.html#place=bipeng-gate)向南岔开的山谷。 | [从小金一侧看村落](../dist/index.html#trail=lixiao&part=小金段&filter=village)，对照向花村和大坝村。选[理小路群景](../dist/index.html#group=lixiao)看地表公路和隧道两头。 |
| [道孚至德格](../dist/index.html#trail=north) | 道孚经炉霍到甘孜，再往西经马尼干戈和新路海。在[雀儿山](../dist/index.html#group=chola-crossing)看山脚分开的两条路，隧道以西看[德格县城与印经院](../dist/index.html#group=dege-valley)。 | [雀儿山旧垭口](../dist/index.html#place=chola-old-pass)只看旧路怎样越过山脊。 |
| [理塘至巴塘](../dist/index.html#trail=litang-west) | 从[理塘城北](../dist/index.html#group=litang-basin)往西，到毛垭草原找无量河的弯道。 | 离开国道看[措普沟群景](../dist/index.html#group=cuopu)，从章德草原看到措普寺。出沟后接回国道，往巴塘。 |
| [巴塘至芒康](../dist/index.html#trail=batang-mangkang) | 在[金沙江](../dist/index.html#group=zhubalong)分清两岸，四川的竹巴龙和西藏的朱巴龙同音。两座桥在同一段江面上。 | 从西岸桥头往北才到乡驻地。回国道经海通沟、[加素顶](../dist/index.html#place=jiasuding)翻宗拉山，去芒康县城。 |
| [理塘至亚丁](../dist/index.html#trail=litang-south) | 沿国道 227 到桑堆镇，往东南去吉乙村找红草地，再到稻城县城。 | [沿途聚落](../dist/index.html#trail=litang-south&filter=town)从勒通古镇到亚丁村。香格里拉镇也叫日瓦，进山的路从镇里的仁村起。 |
| [剑川至沙溪](../dist/index.html#trail=shaxi) | 从[剑川古城](../dist/index.html#group=jianchuan)看东南面的剑湖。回县城后再去沙溪。 | [沙溪坝](../dist/index.html#group=shaxi)先看四方街，穿过东寨门到河边，往南到玉津桥。另访北龙村的旧粮仓。 |
| [喜洲至周城](../dist/index.html#trail=xizhou) | 喜洲四周的田块和村子一直铺到洱海边。 | 往北到[周城村](../dist/index.html#place=zhoucheng)，比较这回田地在村子的哪一侧。 |
| [鹤庆坝](../dist/index.html#trail=heqing) | 新华村在凤凰山下，往东南找东草海。 | 在[群景](../dist/index.html#group=heqing-basin)上对照村庄和湿地，东草海属于漾弓江流域。 |
| [茨中至康普](../dist/index.html#trail=yezhi-road) | 从[茨中](../dist/index.html#group=cizhong-valley)过桥，沿澜沧江东岸向南，到叶枝看土司衙署。 | 两条支路都往东边山里去。先到[同乐老寨](../dist/index.html#place=tongle)看木楞房，回江边再往南，到岔枝村看寿国寺。 |
| [贡山至独龙江](../dist/index.html#trail=dulong) | [贡山县城](../dist/index.html#place=ugong)是两条线共用的分岔点。沿怒江北上去丙中洛，走独龙江公路往西，经[独龙江隧道](../dist/index.html#group=dulong-tunnel)穿过高黎贡山。 | [独龙江河谷](../dist/index.html#group=dulong-valley)以孔当为起点，往北看迪政当，往南看巴坡。 |
| [然乌至波密](../dist/index.html#trail=palung) | 从[然乌湖出水口](../dist/index.html#place=rawok-outlet)顺帕隆藏布，到[玉普和松宗](../dist/index.html#group=palung-valley)，在扎木镇看跨河的街区。 | [米堆沟](../dist/index.html#group=midui-valley)单走支线。过村子看光谢错，回国道再往波密。 |
| [江达至德格](../dist/index.html#trail=gangtuo) | 从字曲河谷穿过矮拉山，依次看[岗托镇和岗托村](../dist/index.html#group=gangtuo-valley)。过江后从龚垭沿色曲上行，去更庆镇的印经院。 | [岗托的两座桥](../dist/index.html#group=gangtuo-crossing)在同一段河湾，老桥供对照，新桥接国道。 |
| [香达至尕尔寺](../dist/index.html#trail=baizha) | 从[囊谦县城](../dist/index.html#place=nangqen)往南，转入[白扎村](../dist/index.html#group=baizha-valley)，看盐田，再向西南去巴麦村。 | 进村后折回岔口，沿盘山路去[尕尔寺](../dist/index.html#place=gaer-temple)。杂多和昂赛另看三江源水系。 |
| [松潘至若尔盖](../dist/index.html#trail=songzoige) | 从[松潘古城](../dist/index.html#group=songpan-valley)找上游的佑所屯、高屯子和大屯。出川主寺镇，经黄胜关和尕里台，到[班佑村](../dist/index.html#place=banyou)。 | [若尔盖县城](../dist/index.html#group=zoige)以北是花湖，西南是唐克。从唐克到俄色村，看白河汇入黄河，另看法螺观景台。 |
| [丹巴至小金](../dist/index.html#trail=danba-road) | 在[丹巴](../dist/index.html#group=danba-valley)辨三道谷。逆小金川到[半扇门](../dist/index.html#place=banshanmen)和[美兴镇](../dist/index.html#group=xiaojin-valley)，沿沃日河向东接[陈麻子桥](../dist/index.html#place=chenmazi)。 | 甲居、梭坡和中路另列支路。梭坡的[观景台](../dist/index.html#place=suopo-view)与[莫洛村](../dist/index.html#place=moluo)隔河，过河桥在上游。 |
| [泸沽湖环湖](../dist/index.html#trail=lugu-ring) | 从大洛水沿南岸到[密洼与走婚桥](../dist/index.html#group=lugu-grass)。桥头往北去镇上，沿北岸经[达祖和尼塞](../dist/index.html#group=lugu-north)回[里格湾](../dist/index.html#group=lige-bay)。 | 桥西北端还可以沿草海去[五支洛和洛洼北](../dist/index.html#group=lugu-houlong)。隔着后龙山看[女神湾](../dist/index.html#topic=wetlands&article=lugu-shores&section=3)。过木桥是步行段，隔山看湾只换观察方向。 |
| [囊谦至昌都](../dist/index.html#trail=nangqen-qamdo) | 从香达往南，在[甲桑卡](../dist/index.html#group=jiaduo)离开吉曲。翻过吉拉山，先看[类乌齐镇的大殿](../dist/index.html#group=riwoche-town)，再去[县城](../dist/index.html#group=sangduo-valley)。 | 出扎西贡村，经珠角拉山隧道，顺着[昂曲的两道河弯](../dist/index.html#group=eluozhen-bend)往东进昌都。 |
| [叠溪与松坪沟](../dist/index.html#trail=diexi-songping) | 从松潘顺岷江往南，在[沙湾村](../dist/index.html#group=diexi-upper-bank)找大海子，再到[叠溪镇](../dist/index.html#group=diexi-banks)看小海子两岸。 | 镇南过江，往松坪沟里找[两座白腊海](../dist/index.html#group=baila-valley)。在白石海旁转进支谷，沿[水磨沟](../dist/index.html#group=shuimo-valley)从长海下行，经墨海回白石海。 |
| [玉树河谷](../dist/index.html#trail=yushu) | [从歇武到结古](../dist/index.html#group=yushu-valley)，在直门达村找[并排过河的几座桥](../dist/index.html#place=zhimenda-bridge)。进[结古](../dist/index.html#group=yushu-valley&member=yushu&detail=1)看[两河汇口和新寨的河弯](../dist/index.html#story=overview&river=batang-jiegu&reach=yushu)。 | 往南看纪念馆和[玉树巴塘乡](../dist/index.html#place=batang-qinghai)。北边的[称多、郭吾与拉布](../dist/index.html#group=chenduo-valley)单列一段。 |
| [三江源水系](../dist/index.html#trail=headwaters) | 从玛多县城向西，先看鄂陵湖，再看扎陵湖。两座湖面约差 25 米，黄河从西边较高的扎陵湖流入鄂陵湖。 | [沿通天河看下游](../dist/index.html#trail=headwaters&part=沿通天河看下游)，从曲麻莱大桥看到直门达村。另看[扎曲河谷](../dist/index.html#trail=headwaters&part=沿扎曲看下游)，从杂多经昂赛到囊谦。三段按水系分别读图。 |
| [藏东](../dist/index.html#trail=changdu) | [从芒康看起](../dist/index.html#group=mangkang-valley)，沿线会经过竹卡、左贡、邦达、八宿、然乌。 | 芒康向南另有[盐井一段](../dist/index.html#group=yanjing)。[从昌都沿江南下](../dist/index.html#group=karuo-valley)可以找另一条通向邦达的路。 |
| [丽江至德钦](../dist/index.html#trail=diqing) | 从[丽江坝](../dist/index.html#group=lijiang-basin)往北，过尼西找老贺龙桥。从[奔子栏](../dist/index.html#group=benzilan-valley)看金沙江大湾，往西到东竹林寺，再对照[白马雪山的两条路](../dist/index.html#group=baima-roads)。 | [虎跳峡沿途聚落](../dist/index.html#group=hutiao-villages)分布在江边与山腰。高路和东环线分开走。澜沧江一侧另看[茨中村](../dist/index.html#group=cizhong-valley)的桥和教堂。 |
| [怒江峡谷](../dist/index.html#trail=nujiang) | 六库往北，先在[称杆乡](../dist/index.html#group=chenggan)对照江边的楼房与坡上的村子。再经福贡、贡山，看[丙中洛坝和石门关](../dist/index.html#group=bing-villages)之间河谷怎样收窄。 | [到匹河上山](../dist/index.html#group=pihe-valley)，找高出江面的老姆登与知子罗。再回江边沿干线向北。 |

[川西的聚落](../dist/index.html#trail=chuanxi&filter=town)汇集大小环线、理小路、道孚至德格、松潘至若尔盖、丹巴至小金和理塘出发的两条路。同一地点在大区里只列一次，每条游线仍保留自己的起点。[青藏高原东缘](../dist/index.html#trail=plateau&category=town)从玉树、藏东和三江源的河谷看聚落，还能从然乌顺江往波密，从江达过金沙江去德格。[滇西北的群景](../dist/index.html#trail=dianxibei&category=cluster)收录丽江至德钦、怒江峡谷、贡山至独龙江、剑川至沙溪、喜洲至周城等游线，另有鹤庆坝的聚落与湿地、从云南进入四川再返回的泸沽湖环线。列表小字标出沿线、进沟、折返和其他走法。旧公路、徒步段和村庄的位置只说明地理关系。实际出行要另查当地通行、开放和保护区规定。

[从西当翻岭](../dist/index.html#trail=diqing&part=从西当翻岭到雨崩)先到上雨崩。[从尼农峡谷](../dist/index.html#place=ninong)溯溪上行先到下雨崩。一个从山脊往下看，一个从河口往上找。

- [川西小环线](../dist/index.html#trail=small)从折多山垭口下山，到[折多塘村](../dist/index.html#place=zheduotang)看山脚变宽的谷底。沿折多河继续去康定，看两条河在城里相遇。

在[甲桑卡和俄洛之间](../dist/index.html#topic=rivers&article=angqu-detour&section=2)，沿虚线找吉多乡、类乌齐镇和桑多镇，再看蓝色河道从山的哪一边绕回来。

从[理小路两头的水](../dist/index.html#topic=people&article=lixiao-road)接着读[小金的挑花](../dist/index.html#topic=crafts&article=xiaojin-stitches)。在向花村找顺山脚排列的房屋，再看小金县城沿河弯曲的街道。

## 从地物反查

- 从[川西大环线](../dist/index.html#trail=large)和[川西小环线](../dist/index.html#trail=small)分别找沿途湖泊。在「探索」中输入“川西小环线 海子”，直接看木格措。
- [雪山名胜](../dist/index.html#trail=snow)列出山峰，[观雪山](../dist/index.html#trail=view)列出站位与看山区域。在[看山的垭口](../dist/index.html#trail=view&category=pass)里对照子梅和雅哈。
- [赏秋](../dist/index.html#trail=autumn)、[高原草甸](../dist/index.html#trail=meadow)和[海子](../dist/index.html#trail=lake)按观察主题选点。若要全图所有同类地点，清空搜索，再选择分类。

## 先找有照片的地方

在「探索」里点「实拍筛选」。想看站在哪儿，选「地点照」。想知道从那里能看见什么，选「观景照」。[黑石城](../dist/index.html#place=minor-rock)的两张原帖照片正好能对照，一张看山脊上的石堆，另一张越过褐色的山脊看贡嘎雪峰。群景里的照片归到具体地点，同一处只列一次。

- 带离线文件出门，选「图集内」。[丽江至德钦这段路的观景照](../dist/index.html#trail=diqing&category=viewpoint&photo=observation&media=inline)有两处，先在丽江黑龙潭看桥拱和玉龙雪山，再到飞来寺看梅里雪山的晨光。
- 选「仅外链」，找需要联网打开原帖才看得到的照片。「有实拍」包含这两种来源。「无实拍」按选定的用途找缺图的地方。卫星影像不计入实拍。
- 搜索框里的「清除」去掉地名。「清空筛选」只清掉实拍条件。要重新选游线，点「返回分类」。

## 保存列表，再回到看过的位置

搜“理小路 小金段 村庄”只看向花村和大坝村。“理小路 聚落”能找到四个村、结斯乡和四姑娘山镇。

输入“理小路 村庄”或“lxl cz”，选庄房村，向西接着去凉台沟，读[两头的溪水](../dist/index.html#topic=people&article=lixiao-road&section=2)，再从第二节回看小金洞口。连续点「返回」，可以回到出发时的选中行。

分享列表的地址可以带游线、已收录的路段标题、分类和实拍条件。手动搜索的其他文字、镜头、阅读进度和地图来处保留在当前标签页。要分享某一个村的位置，先点进村子，复制带 `#place=` 的地址。分享整组景物则复制带 `#group=` 的地址。
