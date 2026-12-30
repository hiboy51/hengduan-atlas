// Ordered reading lists. Keep sample routes distinct from side trips. See docs/audit-west/.
const travelTrails=[
  ['large','川西大环线','大环线',[
    ['沿线','kangding honghaizi yuzixi xinduqiao yajiang letong litang-monastery shangrila-town xinlong garze-town seda-town daofu moshi danba jiaju shuangqiao'],
    ['其他走法','barkam zheduo-pass luhuo'],['沿线延伸','daocheng yading-village seda jianziwan-pass siguniang-town']]],
  ['small','川西小环线','小环线',[
    ['沿线','wenchuan maobiliang shuangqiao zhonglu danba jiaju bamei tagong balang-shengdu zheduo-pass zheduotang kangding moxi hailuo'],
    ['其他走法','moshi xinduqiao muge luding-bridge'],['沿线延伸','siguniang-town yala balang-pass yajiageng']]],
  ['lixiao','理小路','理县到小金 理县至小金 理小公路 国道662 g662',[
    ['全线','group:lixiao'],
    ['理县段','erdaoqiao sinanda bipeng-gate'],
    ['从沟口另进毕棚沟','longwang-hai panyang-lake'],
    ['回主路往凉台沟','zhuangfang liangtaigou leishenwang'],
    ['穿过邛崃山','lixiao-east lixiao-west'],
    ['小金段','daerpu xianghua jiesi daba chenmazi'],
    ['接国道 350 向东','shuangqiao siguniang-town']]],
  ['north','道孚至德格','道孚到德格 甘孜至德格 甘孜到德格 川西北线 川藏北线 川藏北线东段 g317',[
    ['道孚经炉霍到甘孜','daofu luhuo garze-town'],
    ['沿国道 317 向西','manigango yulongcuo'],
    ['穿过雀儿山隧道','group:chola-crossing chola-east chola-west'],
    ['另看旧垭口','chola-old-pass'],
    ['到德格县城','group:dege-valley dege-town dege-press gengqing-temple']]],
  ['litang-west','理塘至巴塘','理塘到巴塘 理塘往西 理塘西线 理塘至措普沟',[
    ['从理塘县城出发','group:litang-basin letong litang-monastery'],
    ['沿国道 318 向西','maoya-grassland'],
    ['转进措普沟','group:cuopu zhangde-grassland cuopu-lake cuopu-sisters cuopu-temple'],
    ['出沟回国道 318','batang']]],
  ['litang-south','理塘至亚丁','理塘到亚丁 理塘往南 理塘南线 理塘到稻城 理亚路 g227',[
    ['从理塘县城出发','group:litang-basin letong litang-monastery'],
    ['经桑堆去稻城','sangdui-town sangdui-wetland daocheng'],
    ['从稻城到日瓦','shangrila-town'],
    ['从仁村进山','yading-village']]],
  ['headwaters','三江源水系','三江源河流 三江源河谷 三江源看水',[
    ['三条河的位置','group:sanjiangyuan'],
    ['从玛多向西看两湖','sanjiang-maduo eling zhaling'],
    ['沿通天河看下游','tongtian-bridge zhimenda zhimenda-village'],
    ['沿扎曲看下游','sanjiang-zaduo sanjiang-angsai nangqen']]],
  ['shaxi','剑川至沙溪','剑川到沙溪 沙溪古镇游 沙溪沿线 剑川沙溪',[
    ['从县城去剑湖','group:jianchuan jianchuan-old-town jianhu'],
    ['回县城再去沙溪','group:shaxi sideng-square yujin-bridge'],
    ['另访北龙村','beilong']]],
  ['xizhou','喜洲至周城','喜洲到周城 洱海西岸 洱海西线 大理喜洲周城',[
    ['从镇上往北','group:xizhou-shore xizhou zhoucheng']]],
  ['heqing','鹤庆坝','鹤庆坝子 鹤庆水乡 鹤庆草海',[
    ['山脚与坝中对照','group:heqing-basin heqing-xinhua heqing-dongcaohai']]],
  ['dulong','贡山至独龙江','贡山到独龙江 独龙江公路 独龙江沿线 独龙江峡谷 独龙江支线',[
    ['从怒江一侧出发','ugong'],
    ['穿过高黎贡山','group:dulong-tunnel dulong-se dulong-nw'],
    ['下到孔当','group:dulong-valley dugong'],
    ['从孔当向北','dizhengdang'],
    ['从孔当向南','bapo']]],
  ['palung','然乌至波密','然乌到波密 然乌湖到波密 帕隆藏布上游 帕隆藏布河谷 川藏南线波密段 318然乌波密段',[
    ['从然乌镇向西找出水口','ranwu rawok-outlet'],
    ['在国道边找岔路','group:midui-valley midui-gate'],
    ['往南进米堆沟','midui-houses midui-lake'],
    ['回国道沿江向西','group:palung-valley yupu songzong bomi']]],
  ['gangtuo','江达至德格','江达到德格 江达岗托 川藏北线岗托段 江达至岗托 岗托到德格 317岗托段',[
    ['从江达往东','jiangda'],
    ['穿过矮拉山隧道','group:gangtuo-valley gangtuo'],
    ['从镇上另去江边村子','gangtuo-village'],
    ['对照河口和两座桥','group:gangtuo-crossing sequ-mouth gangtuo-old-bridge gangtuo-bridge'],
    ['由新桥过江沿色曲北上','gongya-town group:dege-valley dege-town'],
    ['进城后转入支谷','dege-press gengqing-temple']]],
  ['baizha','香达至尕尔寺','囊谦到尕尔寺 囊谦到白扎 香达到尕尔寺 白扎乡沿线 尕尔寺峡谷',[
    ['从囊谦县城向南','nangqen'],
    ['转进白扎村看盐田','group:baizha-valley baizha-village baizha-salt'],
    ['沿峡谷另去巴麦村','bamai'],
    ['折回岔路再上山','gaer-temple']]],
  ['songzoige','松潘至若尔盖','松潘到若尔盖 松潘到花湖 川主寺至若尔盖 川主寺到唐克 松潘若尔盖线',[
    ['从古城沿岷江北上','group:songpan-valley songpan yousuotun gaotunzi songpan-datun'],
    ['从车站到川主寺镇','huanglong-jiuzhai-station songpan-monument chuanzhusi'],
    ['经尕里台往班佑','huangshengguan banyou'],
    ['若尔盖县城和达扎寺','group:zoige zoige-county zoige-dazha-monastery'],
    ['北支去花湖','huahu-centre zoige-flower-lake'],
    ['西南支去唐克','tangke ese zoige-yellow-river-bend zoige-observation']]],
  ['danba-road','丹巴至小金','丹巴到小金 小金到丹巴 丹巴藏寨 丹巴小金线 丹巴到陈麻子桥',[
    ['从丹巴县城看汇口','group:danba-valley danba danba-mouth'],
    ['北支去甲居','jiaju-one jiaju'],
    ['东南支去梭坡','suopo-view moluo'],
    ['转入中路藏寨','zhonglu zhonglu-view jikayi'],
    ['回到小金川往上游','meilong-mouth banshanmen group:xiaojin-valley xiaojin menggu-mouth'],
    ['沿沃日河到理小路口','wori wori-tower chenmazi']]],
  ['lugu-ring','泸沽湖环湖','环泸沽湖 泸沽湖环线 环湖看泸沽湖 泸沽湖环湖线 泸沽湖村落',[
    ['从南岸山上看湖','group:lugu-lake lugu-south-view lugu'],
    ['沿南岸向东','daluoshui langfang puluo shekua'],
    ['在草海过木桥','miwa lugu-walking-bridge lugu-dacaohai'],
    ['桥西北端另去五支洛','wuzhiluo luowa'],
    ['隔着后龙山看另一面','lugu-goddess-bay'],
    ['回到桥头，往西北进镇','lugu-town'],
    ['沿北岸向西','dazu luyuan xiaoluoshui nisai'],
    ['从尼塞看山','gemu-peak'],
    ['转入里格湾','lige-lookout lige-peninsula lige-village']]],
  ['zagunaoriver','汶川至理县','汶川到理县 理县到汶川 威州至理县 杂谷脑河谷 汶理线 桃坪到甘堡',[
    ['从威州溯杂谷脑河','group:zagunao weizhou'],
    ['从桃坪经薛城到甘堡','taoping xuecheng ganbao'],
    ['过县城接理小路','lixian erdaoqiao']]],
  ['yezhi-road','茨中至康普','茨中到康普 茨中到同乐 叶枝到同乐 德维线 澜沧江东岸',[
    ['从茨中村过江','group:cizhong-valley cizhong cizhong-church cizhong-bridge'],
    ['南下叶枝','group:yezhi-valley yezhi'],
    ['东侧支路去同乐','tongle'],
    ['回江边再南下去岔枝村','shouguo']]],
  ['batang-mangkang','巴塘至芒康','巴塘到芒康 芒康到巴塘 巴塘到竹巴龙 川藏南线入藏 金沙江到宗拉山',[
    ['巴塘县城到金沙江东岸','batang group:zhubalong zhubalong-east'],
    ['并排看江上两桥','zhubalong-bridge zhubalong-south'],
    ['西岸往北看乡驻地','zhubalong-west'],
    ['回到国道，经海通沟上山','group:zongla jiasuding zongla-pass'],
    ['翻山下到县城','mangkang']]],
  ['nangqen-qamdo','囊谦至昌都','香达至昌都 香达到昌都 类乌齐沿线 囊谦到昌都 国道214 g214',[
    ['从香达经甲桑卡到吉多','nangqen group:jiaduo jiasangka jiduo'],
    ['越过吉拉山','group:riwoche-town riwoche chajema'],
    ['经达日通到县城','group:sangduo-valley daritong sangduo zhaxigong'],
    ['穿珠角拉山到昂曲','group:eluozhen-bend jialin eluozhen'],
    ['往东进昌都','qamdo-town']]],
  ['diexi-songping','叠溪与松坪沟','叠溪松坪沟 松潘至叠溪 松潘到叠溪 叠溪至松坪沟 叠溪到松坪沟 松坪沟游线 叠溪松坪沟景区',[
    ['沿岷江从松潘南下','songpan group:diexi-upper-bank diexi-shawan diexi-upper'],
    ['从叠溪镇看小海子','group:diexi-banks diexi-town diexi-lookout diexi'],
    ['看西岸再进松坪沟','tuanjie-diexi lianghekou-songping'],
    ['两座白腊海','group:baila-valley baila-lower baila-upper'],
    ['从长海沿水磨沟下行','group:shuimo-valley songping-long songping-ink songping-white']]],
  ['yushu','玉树河谷','玉树沿线 玉树古道 青海玉树 唐蕃古道玉树段',[
    ['通天河到结古','group:yushu-valley xiewu zhimenda-village zhimenda zhimenda-bridge giana jiegu-temple yushu'],
    ['沿巴塘河往城南','yushu-quake'],
    ['结古以南的支路','wencheng batang-qinghai'],
    ['回国道往昌都','nangqen'],
    ['北段另游称多','group:chenduo-valley chenduo guowu labu']]],
  ['changdu','藏东','川藏南线 藏东南线 昌都沿线 芒康到然乌 川藏线藏东段 g318',[
    ['从芒康向西','group:mangkang-valley mangkang zhuka-village'],
    ['沿玉曲河上行','group:yuqu zuogong tiantuo'],
    ['翻业拉山旧路','group:banda-valley banda-town yela-pass nujiang-bends nujiang-bridge'],
    ['经八宿到然乌','basu group:rawok ranwu ranwu-lake'],
    ['离开干线进村','laigu'],
    ['芒康向南的支线','group:yanjing quzika upper-yanjing salt'],
    ['昌都南下接邦达','group:karuo-valley qamdo-town karuo jitang']]],
  ['diqing','丽江至德钦','丽江到德钦 丽江至梅里 丽江到香格里拉 滇藏线 迪庆沿线',[
    ['丽江坝向北','group:lijiang-basin old-lijiang lijiang-black-dragon shuhe baisha-town'],
    ['坝西另看拉市海','lashizhen lashihai'],
    ['沿金沙江到桥头','longpan qiaotou'],
    ['经小中甸到建塘','group:jiantang xiaozhongdian dukzong songzanlin napa'],
    ['向北去奔子栏','group:nixi-valley tangdui nixi helong-bridge'],
    ['奔子栏往白马雪山','group:benzilan-valley benzilan jinsha-bend-view jinsha-bend dongzhulin'],
    ['白马雪山一号隧道','group:baima-roads baima1-se baima1-nw'],
    ['翻岭旧路','baima-pass'],
    ['雾浓顶到飞来寺','group:deqin-valley wunongding-village wunongding deqin feilai'],
    ['过江去明永','mingyong-village mingyong'],
    ['从西当翻岭到雨崩','xidang yubeng'],
    ['另从尼农沿峡谷进山','ninong'],
    ['顺澜沧江南下到茨中','group:cizhong-valley cizhong-bridge cizhong cizhong-church'],
    ['桥头另走东环线','group:hutiao-villages tiger'],
    ['虎跳峡高路','bendiwan hetaoyuan'],
    ['回公路往白地','haba-village group:sanba baidi baishuitai']]],
  ['nujiang','怒江峡谷','怒江大峡谷 怒江美丽公路 六库至丙中洛 六库到丙中洛 怒江沿线 g219',[
    ['六库往北','liuku group:chenggan engansiluo shuangkuidi pihe'],
    ['从匹河上山','group:pihe-valley laomudeng zhiziluo'],
    ['回到江边往福贡','group:fugong-valley fugong lazhudi'],
    ['沿江去贡山','group:shiyueliang-valley mieluo shiyueliang naba ugong'],
    ['丙中洛沿线','group:bing-villages bing bing-town nu-shimen'],
    ['过桥进村','wuli'],
    ['回公路再上山','qiunatong']]],
  ['scenic-roads','景观公路','观景大道 景观大道 风景道 观景公路 自驾公路',[
    ['康定至塔公','group:road-s434'],['川藏北线','group:road-g317'],
    ['G350','group:road-g350'],['川藏南线','group:road-g318'],['经墨石公园和塔公','group:road-g248'],
    ['G214','group:road-g214'],['G219','group:road-g219'],['穿过邛崃山','group:lixiao']]],
  ['autumn','赏秋','赏秋名胜 秋景 彩林 红叶',[
    ['','jiuzhai-shuzheng jiuzhai-rhinoceros jiuzhai-mirror arrow-bamboo jiuzhai-panda five-flower-lake long-lake jiuzhai-five-color zoige-flower-lake longwang-hai panyang-lake qisehai muge hulu-hai pearl luorong shuangqiao huanglong-five-color jiaju zhonglu xinduqiao jiagenba hailuo sangdui-wetland']]],
  ['snow','雪山名胜','川西雪山',[
    ['','gongga siguniang genie yang xian xianuo yala chola xuebaoding zhongshan edgar riwuqie reddomain daddomain xiaogongga jiazi longshan siguniang-da siguniang-er siguniang-san']]],
  ['view','观雪山','观雪山点位 看雪山',[
    ['望贡嘎','juli-platform zimei-pass yaha-pass minor-rock lengga zesangla'],
    ['望雅拉','yunrao-yala balang-shengdu yuzixi ge-di-la-mu'],['望幺妹峰','maobiliang'],
    ['看山区域','pearl chonggu-temple luorong siguniang-changping tagong yala-youcuo genie-eye']]],
  ['meadow','高原草甸','草甸 草原',[
    ['谷底草甸','luorong siguniang-changping chonggu zhangde-grassland maoya-grassland'],['高地草场','genie-eye tagong zesangla']]],
  ['lake','海子','川西海子',[
    ['','jiuzhai-shuzheng jiuzhai-rhinoceros jiuzhai-mirror arrow-bamboo jiuzhai-panda five-flower-lake long-lake jiuzhai-five-color diexi-upper diexi baila-lower baila-upper songping-long songping-ink songping-white dagu-tear-lake zoige-flower-lake longwang-hai panyang-lake longzhucuo yulongcuo honghaizi qisehai muge lenggacuo yala-youcuo hulu-hai cuopu-lake cuopu-sisters xingyicuo genie-eye milk yading-five-color pearl']]]
].map(([key,title,aliases,parts])=>{
  const stops=new Map();
  for(const [caption,ids] of parts) for(const id of ids.split(' ')) stops.set(id,{caption,index:stops.size});
  return {key,title,terms:[title,...aliases.split(' ')],stops};
});
// A region collects distinct approaches. Preserve stops on the side roads
// and label them with their own route rather than suggesting a through road.
const regionalTrails=[
  ['chuanxi','川西',['川西大环线','川西小环线','理小路','道孚至德格','理塘至巴塘','理塘至亚丁','松潘至若尔盖','丹巴至小金','汶川至理县','叠溪与松坪沟']],
  ['plateau','青藏高原东缘',['玉树河谷','藏东','三江源水系','然乌至波密','江达至德格','香达至尕尔寺','巴塘至芒康','囊谦至昌都']],
  ['dianxibei','滇西北',['丽江至德钦','怒江峡谷','剑川至沙溪','喜洲至周城','鹤庆坝','贡山至独龙江','泸沽湖环湖','茨中至康普']]
].map(([key,title,routes])=>{
  const stops=new Map(),sections=new Map();
  for(const name of routes){
    const route=travelTrails.find(trail=>trail.title===name);
    for(const [id,stop] of route.stops){
      const caption=name+' · '+stop.caption;
      // A shared stop appears once in the regional list but remains part
      // of every journey that passes through it.
      if(!stops.has(id))stops.set(id,{caption,index:stops.size});
      if(!sections.has(caption))sections.set(caption,{route,part:stop.caption});
    }
  }
  return {key,title,routes,stops,sections};
});
function findTrail(query){
  if(!query)return undefined;
  return regionalTrails.find(region=>atlasTermRank(region.title,query)===0)||
    travelTrails.find(trail=>trail.terms.some(term=>atlasTermRank(term,query)===0));
}

// These are existing map targets and itinerary stops. The full itinerary is
// authoritative for order, side trips, search, links and offline bundles.
const journeyGuide={
  destinations:[
    ['group:jiuzhai','九寨沟'],['group:siguniang','四姑娘山'],['group:yading','稻城亚丁'],
    ['group:yulong','玉龙雪山'],['group:meili','梅里雪山'],['ranwu-lake','然乌湖'],
    ['group:lijiang-basin','丽江'],['group:jiantang','香格里拉'],['group:lugu-lake','泸沽湖']
  ],
  routes:['small','large','lixiao','diqing','lugu-ring','palung'],
  // Short observations drawn from each stop's existing place or view card.
  // Keep turns off the road explicit even when intervening stops are folded.
  cues:{
    wenchuan:'渔子溪在镇边汇入岷江',shuangqiao:'宽谷两旁，山壁高出林梢',
    danba:'大金川和小金川在城边汇合',jiaju:'大金川西岸，白房子散在山坡的田地间',
    tagong:'力丘河拐弯处，东岸是草地', 'zheduo-pass':'公路从山脊的低处翻过去',
    kangding:'折多河和雅拉河在老城相会',hailuo:'冰舌从贡嘎山东坡伸进山谷',
    xinduqiao:'村屋和田块沿谷底铺开',letong:'越过古镇的屋顶，南面是一片草地',
    'shangrila-town':'日瓦的房屋沿河边的台地排开','garze-town':'雅砻江北岸，滩地挨着街区',
    'seda-town':'越往东南，街区越窄',
    'group:lixiao':'沿公路看邛崃山两侧的河谷','bipeng-gate':'往南进毕棚沟，往西去凉台沟',
    liangtaigou:'公路在石滩边转向南','lixiao-west':'出隧道，山谷向西南敞开',
    daerpu:'几股溪水绕过草地，又汇到一起','siguniang-town':'三条沟的水都流进沃日河',
    'old-lijiang':'水渠穿过街巷，北面是玉龙雪山',dukzong:'建塘坝上，香格里拉城南的老街',
    songzanlin:'拉姆央措湖里能看见寺院倒影',napa:'水涨时漫过草地，水退后露出草甸',
    benzilan:'金沙江西岸，房屋从河边铺到坡上',deqin:'一道山脊隔开老城和澜沧江',
    feilai:'从观景台向西望卡瓦格博',yubeng:'另从西当翻山，到梅里雪山东坡',
    'lugu-south-view':'从半山腰向北偏西，越过小岛望格姆女神山',daluoshui:'村东，一块三角形的平地伸进湖里',
    'lugu-walking-bridge':'水道贴着木桥转弯','lugu-dacaohai':'水草把湖面分成了小块',
    'lugu-goddess-bay':'隔着后龙山，湖湾朝西敞开',luyuan:'山嘴东边，湖岸凹进两道小湾',
    'lige-lookout':'从北岸俯看里格半岛','lige-village':'村东有条窄地，连着里格半岛',
    ranwu:'湖湾北侧，国道向西出镇','rawok-outlet':'湖水绕过浅滩，汇成帕隆藏布',
    'midui-gate':'在两河汇口离开国道，向南进沟','midui-lake':'米堆冰川从西南伸向湖边',
    songzong:'出沟回国道，往西到谷口的扇形平地',bomi:'帕隆藏布拐弯处，桥连着两岸的街区'
  },
  stops:{
    small:'wenchuan shuangqiao danba jiaju tagong zheduo-pass kangding hailuo',
    large:'kangding xinduqiao letong shangrila-town garze-town seda-town danba shuangqiao',
    lixiao:'group:lixiao bipeng-gate liangtaigou lixiao-west daerpu shuangqiao siguniang-town',
    diqing:'old-lijiang dukzong songzanlin napa benzilan deqin feilai yubeng',
    'lugu-ring':'lugu-south-view daluoshui lugu-walking-bridge lugu-dacaohai lugu-goddess-bay luyuan lige-lookout lige-village',
    palung:'ranwu rawok-outlet midui-gate midui-lake songzong bomi',
    north:'daofu garze-town manigango yulongcuo group:chola-crossing dege-town dege-press',
    'litang-west':'letong maoya-grassland group:cuopu cuopu-lake batang',
    headwaters:'group:sanjiangyuan eling zhaling zhimenda sanjiang-zaduo nangqen',
    gangtuo:'jiangda gangtuo group:gangtuo-crossing dege-town dege-press',
    songzoige:'songpan chuanzhusi group:zoige zoige-flower-lake tangke zoige-yellow-river-bend',
    'danba-road':'danba danba-mouth jiaju suopo-view zhonglu xiaojin wori chenmazi',
    'batang-mangkang':'batang group:zhubalong zhubalong-bridge zongla-pass mangkang',
    'nangqen-qamdo':'nangqen jiasangka riwoche sangduo eluozhen qamdo-town',
    'diexi-songping':'songpan diexi-upper diexi-town diexi group:baila-valley songping-long songping-white',
    yushu:'zhimenda-bridge giana jiegu-temple yushu wencheng nangqen chenduo',
    changdu:'mangkang zhuka-village zuogong yela-pass nujiang-bends basu ranwu-lake laigu',
    nujiang:'liuku laomudeng zhiziluo fugong ugong bing wuli qiunatong'
  }
};
