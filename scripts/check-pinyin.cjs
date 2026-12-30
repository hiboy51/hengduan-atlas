const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const read=file=>readFileSync(join(__dirname,'..',file),'utf8');
function section(file,from,to){
  const source=read(file);
  const start=source.indexOf(from),end=source.indexOf(to,start);
  assert.ok(start>=0&&end>start,'Missing search index boundary in '+file+': '+from+' … '+to);
  return source.slice(start,end).replace(/\/\* @include(?:-line)? (\S+) \*\//g,(_,path)=>read(path)+'\n');
}

// Validate the uncollapsed itinerary. A duplicate station would otherwise
// overwrite its earlier caption and make the next index ambiguous.
class DistinctStops extends Map{
  set(id,stop){
    assert.ok(!this.has(id),'Duplicate stop in one itinerary: '+id);
    return super.set(id,stop);
  }
}
runInNewContext(read('content/exploration-trails.js'),{Map:DistinctStops});

// Evaluate the same static indexes used by both directories without a browser or network.
const {atlasPinyin,atlasSearchText,atlasSearchRank,exploreEntries,travelTrails,regionalTrails,journeyGuide,findTrail,exploreFilterTerms,exploreSearch,exploreMatches,exploreStopId,photoSelection,stationPhotos}=runInNewContext([
  section('src/atlas.js','/* @include content/catalog.js','/* @include src/map/elevations.js'),
  read('content/landmark-geography.js'),
  read('content/viewpoint-relations.js'),
  'const landmarkPhotographs='+read('data/imagery/landmark-photos.json')+', photographs={river:{url:"tiger"}};',
  read('content/external-landmark-photos.js'),
  'const approvedReaders='+read('content/source-reader.json')+';',
  'for(const group of Object.values(landmarkExternalPhotos))for(const entry of group)if(approvedReaders[entry.url])entry.reader=approvedReaders[entry.url].mode;',
  read('src/explore-photos.js'),
  section('src/map/groups.js','/* @include content/gongga-group.js','function groupMemberPoint'),
  section('src/map/groups.js','function groupLinksForPlace','function groupDeparture'),
  section('src/map/directory.js','const extraAliases','function groupDirectoryLink'),
  section('src/explore.js','const exploreEntries','function exploreSnapshot'),
  '({atlasPinyin,atlasSearchText,atlasSearchRank,exploreEntries,travelTrails,regionalTrails,journeyGuide,findTrail,exploreFilterTerms,exploreSearch,exploreMatches,exploreStopId,photoSelection,stationPhotos})'
].join('\n'),{category:{add(){}},Option:class{}});

const vocabulary=[
  ...journeyGuide.destinations.map(([,label])=>label),
  ...exploreEntries.flatMap(({name,terms})=>[name,...terms]),
  ...travelTrails.flatMap(t=>[...t.terms,...Array.from(t.stops.values(),s=>s.caption)]),
  ...regionalTrails.map(t=>t.title),...Object.values(exploreFilterTerms).flat()
];
const characters=new Set(vocabulary.join('').match(/\p{Script=Han}/gu));
const missing=[...characters].filter(char=>!Object.hasOwn(atlasPinyin,char)||!/^[a-z]+$/.test(atlasPinyin[char]));
assert.equal(missing.length,0,'Missing or invalid readings in content/pinyin.js: '+missing.sort().join(' '));

for(const {name,terms} of exploreEntries){
  for(const term of terms.filter(Boolean)){
    const parts=Array.from(term,char=>atlasPinyin[char]||char);
    for(const query of [term,parts.join(''),parts.map(word=>word[0]).join('')]){
      assert.ok(Number.isFinite(atlasSearchRank(name,terms,query)),name+' is missing for '+query);
    }
  }
}

for(const [query,target] of [
  ['理小路','lixiao'],['lixiaolu','lixiao'],['lxl','lixiao'],['lixiaoluqunjing','lixiao'],
  ['quershansuidao','chola-crossing'],['zheduotangcun','zheduotang'],['queershansuidaodongkou','chola-east'],['qessdxk','chola-west'],
  ['baimaxueshanyihaosuidaodongnankou','baima1-se'],['白马雪山1号隧道西北端','baima1-nw'],
  ['dulongjiangsuidaodongnankou','dulong-se'],['dulongjiangsuidaoxibeikou','dulong-nw'],
  ['kongdang','dugong'],['dulongjiangxiang','dugong'],['dulongjiangqunjing','dulong-valley'],
  ['dizhengdangcun','dizhengdang'],['bapocun','bapo'],
  ['helongqiao','helong-bridge'],['fulongqiao','helong-bridge'],['茨中教堂','cizhong-church'],['cizhongdaqiao','cizhong-bridge'],
  ['金沙江大湾观景台','jinsha-bend-view'],['dongzhulinsi','dongzhulin'],['jianchuangucheng','jianchuan-old-town'],['shaxisifangjie','sideng-square'],['heihuijiang','yujin-bridge'],
  ['beilongcun','beilong'],['heqingxinhuacun','heqing-xinhua'],['xizhouguzhen','xizhou'],['zhouchengcun','zhoucheng'],
  ['ranwuhuchushuikou','rawok-outlet'],['miduigoukou','midui-gate'],['miduigouminju','midui-houses'],['guangxiecuo','midui-lake'],
  ['yupuxiang','yupu'],['songzongzhen','songzong'],['bomixiancheng','bomi'],['zhamuzhen','bomi'],['jiangdaxiancheng','jiangda'],['gangtuozhen','gangtuo'],['gangtuocun','gangtuo-village'],['gangtuolaoqiao','gangtuo-old-bridge'],
  ['gangtuoxinqiao','gangtuo-bridge'],['sequhekou','sequ-mouth'],['gongyazhen','gongya-town'],['zhimendatongtianhedaqiao','zhimenda-bridge'],['yushudizhenjinianguan','yushu-quake'],['baizhacun','baizha-village'],
  ['baizhaguyanchang','baizha-salt'],['bamaicun','bamai'],['gaersi','gaer-temple'],['yousuotuncun','yousuotun'],['gaotunzicun','gaotunzi'],['songpandatuncun','songpan-datun'],
  ['huanglongjiuzhaizhan','huanglong-jiuzhai-station'],['hongjunchangzhengjinianbei','songpan-monument'],
  ['huangshengguancun','huangshengguan'],['banyoucun','banyou'],['esecun','ese'],['huahuyoukezhongxin','huahu-centre'],
  ['daxiaojinchuanhuikou','danba-mouth'],['jiajuyicun','jiaju-one'],['jikayicun','jikayi'],
  ['zhongluerhaoguanjingtai','zhonglu-view'],['suopogudiaolouguanjingtai','suopo-view'],['moluocun','moluo'],
  ['banshanmenzhen','banshanmen'],['meixingzhen','xiaojin'],['fubianheyuworihehuikou','menggu-mouth'],
  ['worizhen','wori'],['woritusiguanzhai','wori-tower'],['daluoshuicun','daluoshui'],['大落水村','daluoshui'],['ligecun','lige-village'],['nisaicun','nisai'],
  ['xiaoluoshuicun','xiaoluoshui'],['小落水村','xiaoluoshui'],['luyuanya','luyuan'],['dazucun','dazu'],
  ['luguhuzhen','lugu-town'],['wuzhiluocun','wuzhiluo'],['luowabeicun','luowa'],['langfangcun','langfang'],
  ['luguhunananguanjingdian','lugu-south-view'],['shekuacun','shekua'],['puluocun','puluo'],['miwacun','miwa'],['nvshenwan','lugu-goddess-bay'],
  ['jiasangkaxiang','jiasangka'],['jiduoxiang','jiduo'],['leiwuqizhen','riwoche'],['chajiemadadian','chajema'],
  ['zhajiemadadian','chajema'],['zjmdd','chajema'],['daritongcun','daritong'],['leiwuqixiancheng','sangduo'],
  ['sangduozhen','sangduo'],['zhaxigongcun','zhaxigong'],['jialincun','jialin'],['eluozhen','eluozhen'],
  ['engansiluoshequ','engansiluo'],['egslsq','engansiluo'],['chengganxiangqunjing','chenggan'],['chengganxiangshuangkuidicun','shuangkuidi'],
  ['weizhouzhen','weizhou'],['taopingqiangzhai','taoping'],['xuechengzhen','xuecheng'],['gbzz','ganbao'],
  ['zagunaozhen','lixian'],['yezhitusiyashu','yezhi'],['tonglelaozhai','tongle'],['tllz','tongle'],
  ['shouguosi','shouguo'],['四川竹巴龙乡','zhubalong-east'],['西藏朱巴龙乡','zhubalong-west'],
  ['jinshajiangbeiqiao','zhubalong-bridge'],['金沙江南桥','zhubalong-south'],['jiasuding','jiasuding'],['zonglashanyakou','zongla-pass'],
  ['sangduizhen','sangdui-town'],['sangduihongcaodi','sangdui-wetland'],
  ['gengqingzhen','dege-town'],['gengqingsi','gengqing-temple'],['degequnjing','dege-valley'],
  ['sinanda','sinanda'],['chenmaziqiao','chenmazi'],['zhimendacun','zhimenda-village'],
  ['changduqunjing','karuo-valley'],['chenduoxiancheng','chenduo'],['basu','basu'],
  ['baishaguzhen','baisha-town'],['wunongdingcun','wunongding-village'],['feilaisiguanjingtai','feilai'],['habacun','haba-village'],
  ['ben di wan','bendiwan'],['bingzhongluozhen','bing-town'],['qiunatong','qiunatong'],
  ['zhimayongcuo','cuopu-sisters'],['康珠拉错','cuopu-sisters'],['zhukacun','zhuka-village'],['changdu','qamdo-town'],
  ['九寨沟群景','jiuzhai'],['jiuzhaigouqunjing','jiuzhai'],['jzgqj','jiuzhai'],
  ['五花海','five-flower-lake'],['Wǔ Huā Hǎi','five-flower-lake'],['WHH','five-flower-lake'],
  ['daofu','daofu'],['xianshuizhen','daofu'],['luhuo','luhuo'],['niqu','luhuo'],['maerkang','barkam'],['suomohe','barkam'],
  ['GGS','gongga'],['muya gongga','gongga'],['chang hai','long-lake'],
  ['xinduqiao','xinduqiao'],['sunzhongshanfeng','zhongshan'],['xmh','jiuzhai-panda'],
  ['jiaotongshuniu','chuanzhusi'],['lenggacuo','lenggacuo'],['日瓦','shangrila-town'],['松州古城','songpan'],
  ['chuanzhusi','chuanzhusi'],['箭竹海','arrow-bamboo'],['盘羊湖','panyang-lake'],
  ['bangdazhen','banda-town'],['banda','banda-town'],['怒江72拐','nujiang-bends'],['yelashankou','yela-pass'],
  ['sinongbingchuan','sinong-glacier'],['ligeguanjingtai','lige-lookout'],['gemunvshenshan','gemu-peak'],
  ['xingyicuo','xingyicuo'],['manigange','manigango'],['斯恰冰川','sinong-glacier']
]){
  const rank=entry=>atlasSearchRank(entry.name,entry.terms,atlasSearchText(query));
  const first=exploreEntries.filter(entry=>Number.isFinite(rank(entry))).sort((a,b)=>rank(a)-rank(b))[0];
  assert.equal(first?.member?.id||first?.id,target,'Unexpected top result for '+query);
}
console.log('Verified '+characters.size+' atlas characters across '+exploreEntries.length+' search entries.');

// Use the same resolved directory to catch broken editorial links before publishing.
const {placeConnections,articleObservations,columnLibrary,columnPhotoLinks,viewpointRelations}=runInNewContext([
  read('src/connections.js'),read('content/column-library.js'),read('content/column-photo-links.js'),read('content/viewpoint-relations.js'),
  '({placeConnections,articleObservations,columnLibrary,columnPhotoLinks,viewpointRelations})'
].join('\n'));
const targets=new Set(exploreEntries.filter(entry=>!entry.group).map(entry=>entry.member?.id||entry.id));
const memberships=['routes','snow','seasons'].flatMap(name=>JSON.parse(read('docs/audit-west/'+name+'.json')));
const destinations=new Set([...targets,...exploreEntries.filter(e=>e.group).map(e=>'group:'+e.id)]);
const codes={'川西大环线':'large','川西小环线':'small','赏秋':'autumn','雪山名胜':'snow','观雪山':'view','高原草甸':'meadow','海子':'lake',
  '景观公路':'scenic-roads',
  '理小路':'lixiao-route','叠溪与松坪沟':'diexi-songping','囊谦至昌都':'nangqen-qamdo','巴塘至芒康':'batang-mangkang','茨中至康普':'yezhi-road','汶川至理县':'zagunaoriver','泸沽湖环湖':'lugu-ring','丹巴至小金':'danba-road','松潘至若尔盖':'songzoige','香达至尕尔寺':'baizha','江达至德格':'gangtuo','然乌至波密':'palung','贡山至独龙江':'dulong','鹤庆坝':'heqing','喜洲至周城':'xizhou','剑川至沙溪':'shaxi','三江源水系':'headwaters','理塘至亚丁':'litang-south','理塘至巴塘':'litang-west','道孚至德格':'north','玉树河谷':'yushu','藏东':'changdu','丽江至德钦':'diqing','怒江峡谷':'nujiang'};
assert.deepEqual(new Set(travelTrails.map(t=>t.title)),new Set(Object.keys(codes)));
assert.equal(new Set(travelTrails.map(t=>t.key)).size,travelTrails.length,'Repeated trail key');
assert.equal(new Set(travelTrails.map(t=>t.title)).size,travelTrails.length,'Repeated trail name');
for(const region of regionalTrails){
  assert.equal(new Set(region.routes).size,region.routes.length,'Duplicate trail in '+region.title);
}
for(const id of ['zhubalong-east','zhubalong-west']){
  assert.ok(exploreEntries.some(e=>e.id===id&&Number.isFinite(atlasSearchRank(e.name,e.terms,atlasSearchText('zhubalongxiang')))),id+' homophone');
}
assert.equal(findTrail(''),undefined,'Clearing a search must leave the route filter inactive');
for(const [key,parts] of [
  ['川西',['large','small','lixiao-route','north','litang-west','litang-south','songzoige','danba-road','zagunaoriver','diexi-songping']],
  ['青藏高原东缘',['yushu','changdu','headwaters','palung','gangtuo','baizha','batang-mangkang','nangqen-qamdo']],['滇西北',['diqing','nujiang','shaxi','xizhou','heqing','dulong','lugu-ring','yezhi-road']]
]){
  // The two ring-road audits group origins by evidence, not by stop order.
  const order=[...new Set(parts.flatMap(code=>['large','small'].includes(code)?
    [...travelTrails.find(t=>t.key===code).stops.keys()]:
    memberships.filter(row=>row.categories.includes(code)).map(row=>row.id)))];
  const words=Array.from(key,char=>atlasPinyin[char]);
  for(const term of [key,words.join(''),words.map(s=>s[0]).join('')]){
    assert.deepEqual([...findTrail(term).stops.keys()],order,term);
  }
}
for(const trail of travelTrails){
  const reviewed=memberships.filter(row=>row.categories.includes(codes[trail.title])).map(row=>row.id);
  const order=[...trail.stops.keys()];
  assert.equal(new Set(reviewed).size,reviewed.length,'Duplicate route evidence for '+trail.title);
  if(order.some(id=>id.startsWith('group:')))assert.deepEqual(reviewed,order,'Check route order for '+trail.title);
  else assert.deepEqual(reviewed.sort(),order.sort(),'Check selection sources for '+trail.title);
  for(const id of trail.stops.keys())assert.ok(destinations.has(id),'Unknown '+trail.title+' destination '+id);
  for(const term of trail.terms){
    assert.equal(findTrail(term),trail,term);
    assert.equal(findTrail(Array.from(term,char=>atlasPinyin[char]||char).join('')),trail,term);
  }
}
function results(query,kind){
  return Array.from(exploreMatches(exploreSearch(query),kind).hits,hit=>exploreStopId(hit.entry));
}
const roads=memberships.filter(row=>row.categories.includes('scenic-roads'));
assert.deepEqual(results('观景大道'),roads.map(row=>row.id));
for(const {id,members} of roads){
  const entry=exploreEntries.find(e=>exploreStopId(e)===id);
  if(!entry.group.road)continue;
  assert.deepEqual(Array.from(entry.group.members,m=>m.place),members,id+' road stops');
  for(const name of [entry.name,entry.group.shortName,entry.group.road, ...entry.group.aliases]){
    for(const label of [name,name+'群景','群景'+name]){
      const parts=Array.from(label,c=>atlasPinyin[c]||c);
      for(const q of [label,parts.join(''),parts.map(p=>p[0]).join('')])assert.equal(results(q)[0],id,q);
    }
  }
}
for(const [alias,original] of [['G317','道孚至德格'],['川藏北线','道孚至德格'],['G318','藏东'],['国道214','囊谦至昌都'],['G214','囊谦至昌都'],['怒江美丽公路','怒江峡谷']]){
  assert.deepEqual(results(alias).slice(1),results(original),alias+' keeps its existing itinerary');
}
assert.equal(exploreEntries.filter(e=>e.id==='xinduqiao').length,1);
// A local member key may differ from its catalogue ID. Compare the places,
// independent of display order, names and the entry used to reach them.
const groupSets=new Map();
for(const {id,group} of exploreEntries.filter(e=>e.group)){
  const keys=new Set(group.members.map(m=>m.place||m.id));
  assert.equal(keys.size,group.members.length,'Repeated landmark in '+id);
  for(const [other,prior] of groupSets){
    const shared=[...keys].filter(key=>prior.has(key));
    assert.ok(shared.length!==keys.size||shared.length!==prior.size,'Review identical groups '+other+' and '+id);
    // Flag majority containment for editorial review. The count cannot
    // decide which name is established or whether a local view is useful.
    if(shared.length*2>Math.min(keys.size,prior.size)){
      console.warn('Review shared landmarks:',other,id,shared.length+'/'+prior.size,shared.length+'/'+keys.size,shared);
    }
  }
  groupSets.set(id,keys);
}
// The guide can only select existing destinations and ordered subsets of
// reviewed routes. Its short names must work in the normal search as well.
assert.deepEqual(JSON.parse(read('docs/audit-west/guide.json')).map(item=>item.id),[
  ...journeyGuide.destinations.map(([id])=>id),...journeyGuide.routes.map(key=>'trail:'+key)
],'Guide selection must have review evidence in display order');
for(const values of [journeyGuide.routes,...[0,1].map(i=>journeyGuide.destinations.map(pair=>pair[i]))]){
  assert.ok(values.length&&values.every(Boolean));
  assert.equal(new Set(values).size,values.length,'Duplicate shortcut');
}
for(const [id,label] of journeyGuide.destinations){
  assert.ok(destinations.has(id),'Unknown shortcut '+id);
  for(const spelling of [label,...[false,true].map(short=>Array.from(label,c=>short?atlasPinyin[c][0]:atlasPinyin[c]).join(''))])
    assert.ok(results(spelling).includes(id),spelling+' should find '+id);
}
for(const [name,pinyin,short,id] of [
  ['泸沽湖','luguhu','lgh','lugu-lake'],['丽江','lijiang','lj','lijiang-basin'],
  ['香格里拉','xianggelila','xgll','jiantang']
]){
  const target='group:'+id;
  for(const spelling of [name,pinyin,short,name+'群景',pinyin+'qunjing',short+'qj']){
    assert.equal(results(spelling)[0],target,spelling);
    assert.equal(results(spelling,'cluster')[0],target,spelling+' cluster');
  }
}
assert.deepEqual(results('泸沽湖','cluster'),['group:lugu-lake']);
assert.ok(results('泸沽湖','lake').includes('lugu'));
for(const [id,words] of [
  ['jiesi',['结斯沟','结斯乡','jiesigou','jiesixiang','jsg','jsx']],
  ['xiaozhongdian',['小中甸坝','小中甸镇','小中甸草原','xiaozhongdianba','xzdb']],
  ['zhonggu',['中谷村温泉','中谷温泉','中谷村','zhonggucunwenquan','zgcwq']],
  ['sanjiang-angsai',['昂赛乡','扎曲河谷','zhaquhegu','zqhg']]
])for(const word of words){
  assert.equal(results(word)[0],id,word);
  assert.ok(results(word,'site').includes(id),word);
  assert.ok(!results(word,'town').includes(id),word);
}
assert.equal(results('八美镇')[0],'bamei');
assert.equal(results('八美镇墨石公园')[0],'moshi');
const highlights=new Set();
for(const key of journeyGuide.routes){
  const route=travelTrails.find(t=>t.key===key);
  assert.ok(route&&regionalTrails.filter(region=>region.routes.includes(route.title)).length===1,'Unknown route '+key);
  for(const id of journeyGuide.stops[key].split(' '))highlights.add(id);
}
assert.deepEqual(new Set(Object.keys(journeyGuide.cues)),highlights,'Missing or unused observation');
for(const [key,list] of Object.entries(journeyGuide.stops)){
  const route=travelTrails.find(t=>t.key===key),ids=list.split(' ');
  assert.ok(route&&ids.length>1&&ids.length<route.stops.size,'Invalid main stops for '+key);
  assert.deepEqual(ids,[...route.stops.keys()].filter(id=>ids.includes(id)),key+' main stops must be in travel order');
  assert.deepEqual(ids,results(route.title).filter(id=>ids.includes(id)),key+' visible stops');
}
assert.deepEqual(results('道孚至德格 聚落'),['daofu','luhuo','garze-town','manigango','dege-town']);
assert.deepEqual(results('g317 另看旧垭口'),['chola-old-pass']);
assert.deepEqual(results('川藏北线 群景'),['group:road-g317','group:chola-crossing','group:dege-valley']);
assert.deepEqual(results('川藏北线 卡萨湖'),['kasa-lake','kasa-view']);
assert.deepEqual(results('G317观景台'),['shouling','kasa-view']);
assert.deepEqual(results('川藏北线 湖泊'),['kasa-lake','yulongcuo']);
assert.deepEqual(results('S434','lake'),['honghaizi','sidingcuo']);
assert.deepEqual(results('S434 中谷'),['zhonggu']);
assert.deepEqual(results('S434 观景台'),['qingrao']);
assert.deepEqual(results('理塘至巴塘 聚落'),['letong','batang']);
assert.deepEqual(results('理塘往西 群景'),['group:litang-basin','group:cuopu']);
assert.deepEqual(results('转进措普沟 理塘至巴塘 湖泊'),['cuopu-lake','cuopu-sisters']);
assert.deepEqual(results('理亚路 聚落'),['letong','sangdui-town','daocheng','shangrila-town','yading-village']);
assert.deepEqual(results('g227 经桑堆去稻城'),['sangdui-town','sangdui-wetland','daocheng']);
assert.deepEqual(results('三江源水系 聚落'),['sanjiang-maduo','zhimenda-village','sanjiang-zaduo','nangqen']);
assert.deepEqual(results('三江源水系 湖泊'),['eling','zhaling']);
assert.deepEqual(results('三江源水系 沿扎曲看下游'),['sanjiang-zaduo','sanjiang-angsai','nangqen']);
assert.deepEqual(results('川西 理塘至亚丁 聚落'),results('理塘至亚丁','town'));
assert.deepEqual(results('川西 村庄'),results('村庄 川西'));
assert.equal(results('川西 聚落').filter(id=>id==='letong').length,1);
for(const journey of ['理塘至巴塘','理塘至亚丁'])
  assert.deepEqual(results('川西 '+journey+' 从理塘县城出发'),['group:litang-basin','letong','litang-monastery']);
assert.deepEqual(results('剑川至沙溪 聚落'),['jianchuan-old-town','beilong']);
assert.deepEqual(results('剑川到沙溪 群景'),['group:jianchuan','group:shaxi']);
assert.deepEqual(results('剑川至沙溪 另访北龙村'),['beilong']);
assert.deepEqual(results('洱海西岸 村庄'),['zhoucheng']);
assert.deepEqual(results('鹤庆坝 湖泊'),['heqing-dongcaohai']);
assert.deepEqual(results('独龙江支线 穿过高黎贡山'),['group:dulong-tunnel','dulong-se','dulong-nw']);
assert.deepEqual(results('川西北线 穿过雀儿山隧道'),['group:chola-crossing','chola-east','chola-west']);
assert.deepEqual(results('丽江至德钦 白马雪山一号隧道'),['group:baima-roads','baima1-se','baima1-nw']);
assert.deepEqual(results('小环线 折多塘 村庄'),['zheduotang']);
assert.deepEqual(results('贡山到独龙江 聚落'),['ugong','dugong','dizhengdang','bapo']);
assert.deepEqual(results('独龙江支线 村庄'),['dizhengdang','bapo']);
assert.deepEqual(results('滇西北 贡山至独龙江 从孔当向南'),['bapo']);
assert.deepEqual(results('然乌至波密 聚落'),['ranwu','midui-houses','yupu','songzong','bomi']);
for(const [route,oldTitle,title,ids] of [
  ['泸沽湖环湖','回桥头向北进镇','回到桥头，往西北进镇',['lugu-town']],
  ['然乌至波密','从镇子往湖的下游','从然乌镇向西找出水口',['ranwu','rawok-outlet']],
  ['囊谦至昌都','从香达到甲桑卡','从香达经甲桑卡到吉多',['nangqen','group:jiaduo','jiasangka','jiduo']],
  ['丽江至德钦','澜沧江下游支线','顺澜沧江南下到茨中',['group:cizhong-valley','cizhong-bridge','cizhong','cizhong-church']]
]){
  for(const text of [oldTitle,title])assert.deepEqual(results(route+' '+text),ids,text);
}

assert.deepEqual(results('江达至德格 聚落'),['jiangda','gangtuo','gangtuo-village','gongya-town','dege-town']);
assert.deepEqual(results('江达到德格 群景'),['group:gangtuo-valley','group:gangtuo-crossing','group:dege-valley']);
assert.deepEqual(results('香达至尕尔寺 聚落'),['nangqen','baizha-village','bamai']);
assert.deepEqual(results('囊谦到白扎 村庄'),['baizha-village','bamai']);
assert.deepEqual(results('松潘至若尔盖 村庄'),['yousuotun','gaotunzi','songpan-datun','huangshengguan','banyou','ese']);
assert.deepEqual(results('川主寺到唐克 群景'),['group:songpan-valley','group:zoige']);
assert.deepEqual(results('松潘到若尔盖 北支去花湖'),['huahu-centre','zoige-flower-lake']);
assert.deepEqual(results('丹巴至小金 村庄'),['jiaju-one','jiaju','moluo','zhonglu','jikayi']);
assert.deepEqual(results('丹巴到小金 群景'),['group:danba-valley','group:xiaojin-valley']);
assert.deepEqual(results('丹巴到陈麻子桥 沿沃日河到理小路口'),['wori','wori-tower','chenmazi']);
assert.deepEqual(results('泸沽湖环湖 村庄'),['daluoshui','langfang','puluo','shekua','miwa','wuzhiluo','luowa','dazu','xiaoluoshui','nisai','lige-village']);
assert.deepEqual(results('泸沽湖环线 群景'),['group:lugu-lake']);
assert.deepEqual(results('环泸沽湖 转入里格湾'),['lige-lookout','lige-peninsula','lige-village']);
assert.deepEqual(results('汶川至理县 聚落'),['weizhou','taoping','xuecheng','ganbao','lixian']);
assert.deepEqual(results('杂谷脑河谷 过县城接理小路'),['lixian','erdaoqiao']);
assert.deepEqual(results('茨中至康普 群景'),['group:cizhong-valley','group:yezhi-valley']);
assert.deepEqual(results('茨中至康普 东侧支路去同乐'),['tongle']);
assert.deepEqual(results('巴塘至芒康 并排看江上两桥'),['zhubalong-bridge','zhubalong-south']);
assert.deepEqual(results('巴塘至芒康 聚落'),['batang','zhubalong-east','zhubalong-west','jiasuding','mangkang']);
assert.deepEqual(results('怒江峡谷 六库往北'),['liuku','group:chenggan','engansiluo','shuangkuidi','pihe']);
assert.deepEqual(results('怒江峡谷 六库往北 聚落'),['liuku','engansiluo','shuangkuidi','pihe']);
assert.deepEqual(results('囊谦至昌都 越过吉拉山'),['group:riwoche-town','riwoche','chajema']);
assert.deepEqual(results('香达至昌都 经达日通到县城'),['group:sangduo-valley','daritong','sangduo','zhaxigong']);
assert.equal(exploreEntries.find(r=>r.id==='tuanjie-diexi').note,'小海子西南岸');
assert.equal(exploreEntries.find(r=>r.id==='lianghekou-songping').note,'松坪沟下游的岔谷');
assert.deepEqual(results('叠溪与松坪沟 聚落'),['songpan','diexi-shawan','diexi-town','tuanjie-diexi','lianghekou-songping']);
assert.deepEqual(results('叠溪松坪沟 从长海沿水磨沟下行'),['group:shuimo-valley','songping-long','songping-ink','songping-white']);
assert.deepEqual(results('叠溪与松坪沟 湖泊'),['diexi-upper','diexi','baila-lower','baila-upper','songping-long','songping-ink','songping-white']);
const villages=['sinanda','zhuangfang','xianghua','daba'];
for(const q of ['理小路 村庄','村子 理小路','理县至小金村寨','g662 cz','lǐ xiǎo lù cūn zhuāng','lxlcz'])
  assert.deepEqual(results(q),villages,q);
assert.deepEqual(results('理小路 聚落'),['sinanda','zhuangfang','xianghua','daba','siguniang-town']);
for(const q of ['理小路 小金段 村庄','理小路 小金段 cun zhuang','村庄 理小路 小金段',
  'lǐ xiǎo lù xiǎo jīn duàn cūn zhuāng','小金段 村庄 理小路','lxl cz xjd'])
  assert.deepEqual(results(q),['xianghua','daba'],q);
assert.deepEqual(results('理小路 接国道 350 向东'),['shuangqiao','siguniang-town']);
assert.deepEqual(results('滇西北 丽江至德钦 聚落'),results('丽江至德钦','town'));
assert.equal(exploreSearch('理小路 群景').trail.key,'lixiao');
assert.equal(exploreSearch('hz qj').trail.key,'lake');
assert.equal(exploreSearch('sq hz').trail.key,'autumn');
assert.deepEqual(results('lxl xjd'),['daerpu','xianghua','jiesi','daba','chenmazi']);
assert.deepEqual(results('川西小环线 海子'),['muge']);
assert.deepEqual(results('海子 川西小环线'),['muge']);
assert.deepEqual(results('jzg qj'),['group:jiuzhai']);
assert.equal(results('九寨沟 湖泊').length,8);
assert.deepEqual(results('藏东 冰川'),[]);
assert.equal(exploreMatches(exploreSearch('理小路 村庄'),'lake').otherHits,4);
assert.ok(!results('滇西北 村庄').includes('nixi'));
const keys=new Set();
for(const t of [...travelTrails,...regionalTrails]){
  assert.match(t.key,/^[a-z][a-z0-9-]*$/);
  assert.ok(!keys.has(t.key),'Duplicate shared trail key '+t.key);
  keys.add(t.key);
  const order=[...t.stops.keys()];
  assert.deepEqual(results(t.title),order,t.title);
  for(const [filter,kind] of [['群景','cluster'],['聚落','town'],['湖泊','lake']]){
    const expected=order.filter(id=>exploreEntries.some(e=>exploreStopId(e)===id&&e.kinds.includes(kind)));
    for(const text of [t.title+' '+filter,filter+' '+t.title]){
      assert.deepEqual(results(text),expected,text);
    }
    assert.deepEqual(results(t.title,kind),expected,t.title+kind);
  }
  const journeys=t.routes?t.routes.map(name=>travelTrails.find(j=>j.title===name)):[t];
  for(const j of journeys)for(const caption of new Set(Array.from(j.stops.values(),s=>s.caption).filter(Boolean))){
    const query=t.title+' '+(t.routes?j.title+' · ':'')+caption;
    const section=[...j.stops.keys()].filter(id=>j.stops.get(id).caption===caption);
    assert.deepEqual(results(query),section,query);
  }
}

function checkSiteView(target,view){
  if(view!==undefined)assert.ok(view==='photo'&&Object.hasOwn(viewpointRelations,target),'Invalid viewing station '+target);
}
for(const [origin,links] of Object.entries(placeConnections)){
  assert.ok(targets.has(origin),'Unknown connection origin '+origin);
  const seen=new Set([origin]);
  for(const [target,label,view] of links){
    checkSiteView(target,view);
    assert.ok(targets.has(target)&&!seen.has(target)&&label.trim(),'Invalid link '+origin+' → '+target);
    seen.add(target);
  }
}
const articles=Object.values(columnLibrary).flatMap(topic=>topic.articles);
const ids=new Set(articles.map(article=>article.id)),entrances=new Map();
assert.equal(articles.length,ids.size,'Duplicate article');
function checkFieldChart({section,source,caption,sourceLabel,limit,step,decimals,note,observations,referenceValue,licenseUrl},article){
  const id=article.id;
  assert.ok(Number.isInteger(section)&&article.sections[section-1]&&article.sources.includes(source),'Unreferenced chart '+id);
  assert.ok(caption.trim()&&note.trim()&&sourceLabel.trim()&&observations.length,'Incomplete chart '+id);
  const ticks=limit/step;
  assert.ok(Number.isFinite(limit)&&limit>0&&ticks>=1&&ticks<=10&&Math.abs(ticks-Math.round(ticks))<1e-9,'Invalid scale '+id);
  assert.ok(Number.isInteger(decimals)&&decimals>=0&&decimals<=4,'Invalid precision '+id);
  if(licenseUrl!==undefined)assert.match(licenseUrl,/^https:\/\/creativecommons\.org\/licenses\/by\/[34]\.0\/$/,id);
  if(referenceValue!==undefined)assert.ok(Number.isFinite(referenceValue)&&referenceValue>0&&referenceValue<limit,'Invalid comparison '+id);
  const labels=new Set();
  for(const row of observations){
    const [label,value,spread]=row;
    assert.ok((Number.isInteger(label)||typeof label==='string'&&label.trim())&&!labels.has(label),'Invalid label '+id);
    labels.add(label);
    assert.ok(row.length===2||row.length===3,'Unexpected observation '+id);
    assert.ok(Number.isFinite(value)&&value>=0&&value<=limit,'Off-scale observation '+id);
    if(row.length===3)assert.ok(Number.isFinite(spread)&&spread>=0&&value-spread>=0&&value+spread<=limit,'Invalid spread '+id);
  }
}
const profiles=runInNewContext(read('content/sight-profiles.js')+'\nsightProfiles');
const profileKeys=new Set(Object.keys(profiles));
for(const {id,entry,place,related=[],sections,fieldPhotos,fieldReferences,fieldChart,fieldProfile,angquFigure,sources} of articles){
  assert.ok(targets.has(place)&&sections.length&&sources.length,'Incomplete article '+id);
  assert.ok(entry.length||articles.some(a=>a.entry.length&&a.related?.includes(id)),'No path from the map to '+id);
  assert.equal(new Set(sources.map(source=>source[1])).size,sources.length,'Repeated source '+id);
  for(const origin of entry){
    assert.ok(targets.has(origin)&&!entrances.has(origin),'Invalid entrance '+origin+' → '+id+' (also '+entrances.get(origin)+')');
    entrances.set(origin,id);
  }
  for(const frame of Object.values(fieldPhotos||{})){
    if(frame.caption)assert.doesNotMatch(frame.caption,/。$/,'photoFigure adds the full stop for '+id);
  }
  const seen=new Set([id]);
  for(const next of related){
    assert.ok(ids.has(next)&&!seen.has(next),'Invalid further reading '+id+' → '+next);
    seen.add(next);
  }
  for(const fields of [fieldPhotos,fieldReferences,columnPhotoLinks[id]]){
    for(const n of Object.keys(fields||{}))assert.ok(sections[n-1],'Unknown image section '+id+' '+n);
  }
  if(fieldProfile){
    const {section,key,caption,legend}=fieldProfile;
    assert.ok(profileKeys.delete(key)&&sections[section-1]&&caption&&legend,'Invalid terrain figure '+id);
    for(const site of [key,...Object.keys(profiles[key].stations)])assert.ok(entry.includes(site),'Missing profile endpoint '+site);
  }
  if(angquFigure){
    const {section,caption,description,stations}=angquFigure;
    assert.ok(Number.isInteger(section)&&sections[section-1]&&caption.trim()&&description.trim(),'Invalid road comparison '+id);
    assert.deepEqual(Array.from(stations,([key])=>key),['jiasangka','jiduo','riwoche','sangduo','eluozhen']);
    for(const [key,x,y] of stations){
      assert.ok(entry.includes(key)&&Number.isFinite(x)&&Number.isFinite(y)&&x>0&&x<340&&y>0&&y<311,'Invalid road label '+key);
    }
  }
  if(fieldChart)checkFieldChart(fieldChart,{id,sections,sources});
}
assert.equal(profileKeys.size,0,'Unreferenced terrain figure');
for(const id of Object.keys(columnPhotoLinks))assert.ok(ids.has(id),'Unknown illustration article '+id);
for(const [id,observations] of Object.entries(articleObservations)){
  const article=articles.find(entry=>entry.id===id);
  const seen=new Set();
  for(const [number,[target,label,cue,view]] of Object.entries(observations)){
    checkSiteView(target,view);
    assert.ok(article?.sections[number-1]&&targets.has(target)&&!seen.has(target)&&label.trim()&&cue.trim(),'Invalid map link in '+id+' section '+number);
    seen.add(target);
  }
}
console.log('Verified map links for '+Object.keys(placeConnections).length+' destinations, '+entrances.size+' article entrances and '+articles.length+' articles.');

// Both anchors follow the reviewed channel. Local confluences carry their
// own river geometry and must join between the two anchors.
{
  const {riverReaches,catalogAdditions,principalRiverPaths}=runInNewContext([
    read('content/river-reaches.js'),read('content/extra-landmarks.js'),
    read('data/vectors/principal-rivers.js'),'({riverReaches,catalogAdditions,principalRiverPaths})'
  ].join('\n'));
  const starts=new Set();
  const east=111.32*Math.cos(29.1*Math.PI/180);
  for(const {from,to,labels,river,title,lead,paths,name} of riverReaches){
    const line=(paths||principalRiverPaths[river])?.[0];
    assert.ok(line&&from!==to&&!starts.has(from)&&title&&lead&&labels.length===2,'Invalid river reach '+from);
    if(paths){
      assert.ok(name&&!Object.hasOwn(principalRiverPaths,river)&&paths.length===2,'Local reach must use its own river key');
      for(const channel of paths){
        assert.ok(channel.length>1&&channel.every(p=>p.length===2&&p.every(Number.isFinite)));
        assert.equal(new Set(channel.map(p=>p.join())).size,channel.length,'Repeated channel vertex');
      }
    }
    assert.ok(placeConnections[from]?.length,'No onward links for '+from);
    starts.add(from);
    const [first,last]=[from,to].map((id,i)=>{
      const place=catalogAdditions[id];
      assert.ok(place?.name.includes(labels[i])&&labels[i].trim()&&targets.has(id),'Missing river label '+id);
      const [lon,lat]=place.point;
      const distances=line.map(([x,y])=>Math.hypot((x-lon)*east,(y-lat)*111.32));
      const closest=Math.min(...distances);
      assert.ok(closest<(paths?0.6:3),'Anchor outside the reviewed tolerance for the map '+id);
      return distances.indexOf(closest);
    });
    assert.ok(first<last,'Wrong direction for '+from+' to '+to);
    if(paths){
      const arm=paths[1],join=line.findIndex(p=>p.join()===arm.at(-1).join());
      assert.ok(first<join&&join<last,'Tributary must join between '+from+' and '+to);
      const main=new Set(line.map(p=>p.join()));
      assert.ok(arm.slice(0,-1).every(p=>!main.has(p.join())),'Two incoming arms should meet only once');
    }
  }
}

// A photo filter is an intersection with the current journey. Compare the
// actual rendered roles with the index, keeping the original stop order.
{
  const photos=JSON.parse(read('data/imagery/landmark-photos.json'));
  const readers=JSON.parse(read('content/source-reader.json'));
  const external=runInNewContext(read('content/external-landmark-photos.js')+'\n;landmarkExternalPhotos');
  assert.equal(photoSelection('__proto__','none'),null);
  assert.equal(photoSelection('place','constructor'),null);
  assert.equal(photoSelection('observation',null),null);
  const ids=(query,role,media,kind='all')=>Array.from(
    exploreMatches(exploreSearch(query),kind,photoSelection(role,media)).hits,hit=>exploreStopId(hit.entry));
  const sets={};
  for(const role of ['any','place','observation']){
    const byType={inline:[],links:[],none:[],has:[]};
    for(const entry of exploreEntries){
      if(entry.group)continue;
      const id=exploreStopId(entry);
      const links=external[id]||[];
      const place=photos[id]||id==='tiger',view=photos[id+'-view']||place?.alsoObservation;
      const observation=entry.kinds.includes('viewpoint')||viewpointRelations[id]||entry.member?.target;
      if(view||links.some(link=>link.role!=='place'))assert.ok(observation,'Not a viewpoint: '+id);
      if(role==='observation'&&!observation)continue;
      const matching=links.filter(link=>role==='any'||link.role===role||link.role==='both');
      const local=(role==='any'?place||view:role==='place'?place:view)||matching.some(x=>readers[x.url]);
      const linked=matching.some(x=>!readers[x.url]);
      byType[local?'inline':linked?'links':'none'].push(id);
      if(local||linked)byType.has.push(id);
      const panel=stationPhotos(id);
      assert.equal(Boolean(panel.place),Boolean(place),id);
      assert.equal(Boolean(panel.view||panel.both),Boolean(view),id);
    }
    for(const [media,list] of Object.entries(byType)){
      const results=ids('',role,media);
      assert.deepEqual(results,list,role+' '+media);
      assert.equal(new Set(results).size,results.length);
      for(const {title,stops} of [...travelTrails,...regionalTrails]){
        assert.deepEqual(ids(title,role,media),Array.from(stops.keys()).filter(key=>list.includes(key)),title+' '+role+' '+media);
      }
    }
    sets[role]=byType;
    console.log(role+': '+byType.inline.length+' inline, '+byType.links.length+' link only, '+byType.none.length+' without this photo role.');
  }
  assert.ok(sets.place.links.includes('bing')&&sets.observation.links.includes('bing'));
  assert.ok(sets.place.inline.includes('jinsha-bend-view')&&sets.observation.links.includes('jinsha-bend-view'));
  for(const role of ['place','observation'])assert.ok(sets[role].links.includes('minor-rock'));
  assert.deepEqual(ids('滇西北','observation','inline','viewpoint'),['lijiang-black-dragon','wunongding','feilai','lugu-south-view','luyuan','lige-lookout']);
  assert.deepEqual(ids('丽江至德钦','observation','inline','viewpoint'),['lijiang-black-dragon','wunongding','feilai']);
  assert.deepEqual(ids('汤堆','any','has'),[]);
  assert.deepEqual(ids('鹤庆坝','place','links'),['heqing-xinhua']);
  assert.deepEqual(ids('鹤庆坝','observation','has'),[]);
  assert.deepEqual(ids('虎跳峡','any','inline').filter(id=>id==='tiger'),['tiger']);
  assert.equal(ids('','any','none','cluster').length,0);
}
