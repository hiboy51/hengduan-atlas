
function startAtlas(opening){
  const root = document.getElementById('hengduan-atlas');
  /* @mobile include offline-expiry.js */
  /* @mobile include offline.js */
  /* @mobile const mobileAudioKey='hengduan.audio.v1';
  const mobileAudioSettings=mobileSoundChoice(mobileAudioKey);
  // Read the local track alongside the map, without opening an output device.
  let mobileTrack=window.AtlasBridge&&mobileAudioSettings?.music!==false?renderRiver():null;
  let mobileAudioPending=Boolean(mobileTrack); */
  const canvas = root.querySelector('canvas');
  const scene = root.querySelector('.scene');
  /* @include src/typography.js */
  const category = root.querySelector('#ha-category');
  const filter = root.querySelector('.filter');
  const stopList = root.querySelector('.stop-list');
  const pinHost = root.querySelector('.pins');
  const closeupAnchor=document.createElement('span');
  closeupAnchor.className='closeup-anchor';
  closeupAnchor.setAttribute('aria-hidden','true');
  const fullscreenPanel=scene.querySelector('.map-fullscreen');
  const fullscreenHome=document.createComment('Map fullscreen control');
  fullscreenPanel.before(fullscreenHome);
  const fullscreenRescue=root.querySelector('.map-fullscreen-rescue');
  const fullscreenButton=fullscreenPanel.querySelector('button');
  const fullscreenStatus=fullscreenPanel.querySelector('.map-fullscreen-status');
  let fullscreenPending=false;
  function syncFullscreen(){
    const active=document.fullscreenElement===root;
    const returningFocus=!active&&fullscreenPanel.parentNode===fullscreenRescue&&document.activeElement===fullscreenButton;
    // The atlas is fullscreen, not the scene. Keep the same exit control reachable off the map.
    if(active&&(!columnView.hidden||scene.inert)){
      if(fullscreenPanel.parentNode!==fullscreenRescue) fullscreenRescue.append(fullscreenPanel);
    }else if(fullscreenPanel.parentNode!==fullscreenHome.parentNode) fullscreenHome.after(fullscreenPanel);
    const name=active?'退出全屏':'全屏地图';
    fullscreenButton.querySelector('.map-fullscreen-label').textContent=name;
    fullscreenButton.setAttribute('aria-label',name);
    fullscreenButton.title=name;
    fullscreenButton.dataset.active=String(active);
    if(returningFocus){
      const nextFocus=!columnView.hidden?(columnArticle?columnHeading:columnDirectoryHeading):mobileReadingButton;
      nextFocus.focus({preventScroll:true});
    }
    labelLayoutReady=false;
    queueRender();
  }
  function atlasScrollTop(){
    return document.fullscreenElement===root?root.scrollTop:window.scrollY;
  }
  function scrollAtlasTo(top){
    if(document.fullscreenElement===root) root.scrollTop=top;
    else window.scrollTo(0,top);
  }
  fullscreenButton.hidden=false;
  fullscreenButton.addEventListener('click',async()=>{
    if(fullscreenPending) return;
    fullscreenStatus.textContent='';
    if(document.fullscreenElement!==root&&(!document.fullscreenEnabled||!root.requestFullscreen)){
      fullscreenStatus.textContent='当前浏览器不支持网页全屏。';
      labelLayoutReady=false;
      queueRender();
      return;
    }
    fullscreenPending=true;
    try{
      if(document.fullscreenElement===root){
        const articleScroll=mapView.hidden?atlasScrollTop():null;
        await document.exitFullscreen();
        if(articleScroll!==null&&mapView.hidden) scrollAtlasTo(articleScroll);
      }else await root.requestFullscreen({navigationUI:'hide'});
    }catch{
      fullscreenStatus.textContent='浏览器未能切换全屏，请重试。';
    }finally{
      fullscreenPending=false;
      syncFullscreen();
    }
  });
  document.addEventListener('fullscreenchange',syncFullscreen);
  /* @include src/map/viewpoints.js */
  /* @include src/map/saddle.js */
  const labelControls=scene.querySelectorAll('.map-intro,.map-brand,.map-discovery,.map-status,.map-help,.map-fullscreen,.compass,.locator-controls,.map-facts,.section-marker,.viewpoint-controls,.saddle-controls,.group-return');
  const mapLabelPlacements=new WeakMap();
  let mapLabelMeasures=new WeakMap();
  let labelLayoutReady=false,lastLabelLayout=0,overviewPinTier=0,wideRegionLabels=true;
  const regionLabels=[
    ['青藏高原东缘',98.86,31.97],
    ['川西',102.78,30.48],
    ['滇西北',100.12,26.27]
  ].map(([text,lon,lat])=>{
    const node=document.createElement('span');
    node.textContent=text;
    node.hidden=true;
    root.querySelector('.atlas-labels').append(node);
    return {node,position:[lon,lat]};
  });
  const title = root.querySelector('#ha-title');
  const description = root.querySelector('#ha-description');
  const descriptionHome = document.createComment('reading introduction');
  description.before(descriptionHome);
  const placeFacts = root.querySelector('#ha-place-facts');
  const example = root.querySelector('#ha-example');
  const tag = root.querySelector('#ha-tag');
  const action = root.querySelector('#ha-action');
  const range = root.querySelector('#ha-level');
  const rangeLabel = root.querySelector('.level-control');
  range.addEventListener('input',()=>{
    state.amount=Number(range.value)/100;
    syncChapter();
    scheduleNavigationSnapshot();
    queueRender();
  });
/* @include content/catalog.js *//* @include-line content/extra-landmarks.js */
for(const [id,entry] of Object.entries(catalogAdditions)){
  places[id]=[entry.name,entry.type,0,0,entry.description,entry.story];
}
/* @include-line content/landmark-categories.js */
const landmarkCategories=Object.fromEntries(Object.entries(places).map(([id,[,type]])=>
  [id,[...new Set([type,...(landmarkExtraCategories[id]||[]),...(type==='lake'?['site']:[])])]]
));
function landmarkCategoryText(id){
  return landmarkCategories[id].map(type=>types[type][0]).join(' · ');
}
/* @include src/map/elevations.js */
/* @include data/text-sources.json */
/* @include-line content/landmark-geography.js */
const principalRivers=[["367","岷江","岷江在乐山接纳大渡河，到宜宾与金沙江汇合。",[103.57,31.47]],["309","大渡河","大渡河穿过川西的高山峡谷，在乐山汇入岷江。",[102.19,29.63]],["540","雅砻江","雅砻江从沙鲁里山和大雪山之间流过，到攀枝花汇入金沙江。",[101.1,29.62]],["15","金沙江","金沙江是长江的上游。在宜宾和岷江汇合以后，干流通常就叫长江。",[99.03,29.61]],["40","澜沧江","出境后称湄公河，流入南海。",[98.59,28.26]],["146","怒江","出境后称萨尔温江，流入安达曼海。",[98.8,27.83]]];
const ridgeRiverPalette=['#efd0ff','#88daff','#a6e679','#ffd063','#4fe8d3','#81aaff'];
/* @include-line data/vectors/principal-rivers.js */
const researchAreaAnchors=[["北缘","昌都—德格—马尔康—若尔盖",[102.96,33.58],"若尔盖"],["西缘","类乌齐—察隅—腾冲",[98.5,25.02],"腾冲"],["南缘","保山—南涧—攀枝花—寻甸以北",[101.72,26.58],"攀枝花"],["东缘","文县—北川—都江堰—天全—永善—会泽以西",[103.62,31.0],"都江堰"]];
/* @include content/sources.js */
function rangeScene(story){return ['relief','climate','ice'].includes(story);}

/* @include-line data/terrain/elevation.js */
/* @include-line data/vectors/three-rivers.js */
/* @include-line data/vectors/glaciers.js */
/* @include-line data/vectors/local-water.js */
/* @include-line data/terrain/relief-light.js */
/* @include-line data/imagery/satellite.js */
/* @include-line data/terrain/expanded-elevation.js */
/* @include-line data/imagery/expanded-satellite.js */
/* @include-line data/terrain/detail-elevation.js */
/* @include-line data/imagery/detail-satellite.js */
/* @include-line data/terrain/jiuzhai-detail.js */
/* @include-line data/imagery/jiuzhai-detail.js */
/* @include-line data/terrain/genie-south.js */
/* @include-line data/imagery/genie-south.js */
/* @include-line data/terrain/xindu-group.js */
/* @include-line data/imagery/xindu-group.js */
/* @include-line data/terrain/zoige-group.js */
/* @include-line data/imagery/zoige-group.js */
/* @include-line data/terrain/sanjiangyuan-group.js */
/* @include-line data/imagery/sanjiangyuan-group.js */
/* @include-line data/terrain/sanjiangyuan-context.js */
/* @include-line data/imagery/sanjiangyuan-context.js */
/* @include-line data/terrain/dangling-seda.js */
/* @include-line data/imagery/dangling-seda.js */
/* @include-line data/terrain/western-sichuan.js */
/* @include-line data/imagery/western-sichuan.js */
/* @include-line data/terrain/lancang-rc.js */
/* @include-line data/imagery/lancang-rc.js */
/* @include-line data/terrain/banda.js */
/* @include-line data/imagery/banda.js */
/* @include-line data/terrain/valleys.js */
/* @include-line data/imagery/valleys.js */
/* @include-line data/terrain/settlements.js */
/* @include-line data/imagery/settlements.js */
/* @include-line data/terrain/scenic-road-sites.js */
/* @include-line data/imagery/scenic-road-sites.js */
/* @include-line data/terrain/road-imagery.js */
/* @include-line data/imagery/road-imagery.js */
/* @include-line data/terrain/gongga-group-elevation.js */
/* @include-line data/imagery/gongga-group-satellite.js */
/* @include-line data/terrain/travel-group-elevation.js */
/* @include-line data/imagery/travel-group-satellite.js */
for(const [elevation,imagery] of [[gonggaGroupElevation,gonggaGroupSatellite],[danglingSedaElevation,danglingSedaSatellite],[westernSichuanElevation,westernSichuanSatellite],[lancangRcElevation,lancangRcSatellite],
  [bandaElevation,bandaSatellite],[valleysElevation,valleysSatellite],[settlementElevation,settlementSatellite],
  [scenicSiteElevation,scenicSiteSatellite]]){
  for(const id of Object.keys(elevation)){
    if(id.startsWith('core-')){
      detailElevation[id]=elevation[id];
      detailSatellite[id]=imagery[id];
    }
  }
}
// This Xindu tile is also the dedicated catalogue close-up for its lookout.
detailElevation['core-juli-platform']=xinduGroupElevation['core-juli-platform'];
detailSatellite['core-juli-platform']=xinduGroupSatellite['core-juli-platform'];
Object.assign(demSource,expandedElevation,detailElevation,gonggaGroupElevation,travelGroupElevation,jiuzhaiDetailElevation,genieSouthElevation,xinduGroupElevation,zoigeGroupElevation,sanjiangyuanGroupElevation,sanjiangyuanContextElevation,danglingSedaElevation,westernSichuanElevation,lancangRcElevation,bandaElevation,valleysElevation,settlementElevation,scenicSiteElevation,roadElevation);
Object.assign(satelliteData,expandedSatellite,detailSatellite,gonggaGroupSatellite,travelGroupSatellite,jiuzhaiDetailSatellite,genieSouthSatellite,xinduGroupSatellite,zoigeGroupSatellite,sanjiangyuanGroupSatellite,sanjiangyuanContextSatellite,danglingSedaSatellite,westernSichuanSatellite,lancangRcSatellite,bandaSatellite,valleysSatellite,settlementSatellite,scenicSiteSatellite,roadSatellite);
/* @include-line data/terrain/ridge-colors.js */
/* @include src/map/motion-clock.js */
/* @include src/map/terrain.js */
const geographicPlaces={
  tiger:[100.1141,27.1922],bing:[98.63212,28.00184],salt:[98.59337,29.04726],
  gongga:[101.87906,29.59585],siguniang:[102.902,31.1064],kawagebo:[98.6843785,28.439403],
  yulong:[100.1767,27.09841],milk:[100.3467,28.3745],shudu:[99.94961,27.91138],
  yulongcuo:[99.11385,31.84806],hailuo:[101.941,29.574],mingyong:[98.718,28.461],baishui:[100.18988,27.10268]
};
for(const id of ['hailuo','mingyong']){
  const outline=iceSource[id]?.outline;
  if(outline?.length){
    geographicPlaces[id]=outline.reduce(([x,y],[lon,lat])=>[x+lon/outline.length,y+lat/outline.length],[0,0]);
  }
}
function uv(lon,lat){
  const [w,s,e,n]=demSource.regional.bounds;
  return [(lon-w)/(e-w),(n-lat)/(n-s)];
}
for(const [id,{point,area}] of Object.entries(catalogAdditions)){
  geographicPlaces[id]=point;
  if(area) areaForPlace[id]=area;
}
for(const [id,point] of Object.entries(geographicPlaces)){
  const [x,y]=uv(...point);
  places[id][2]=x;places[id][3]=y;
}
const sceneForPlace={
  tiger:[32,-.65],bing:[26,.2],gongga:[24,-Math.PI/2],hailuo:[33,1.0],
  siguniang:[22,.36],kawagebo:[25,1.08],mingyong:[32,.92],
  milk:[30,.45],yulong:[26,.83],baishui:[32,.84],salt:[6,.23],shudu:[6,.39],yulongcuo:[6,.14]
};
// Keep the approaches to small structures and the valley upstream of waterfalls in frame.
// A shallow tilt hides the Lixiao valley floor behind the near ridge on a turn.
const placeViewingAngles={'diexi-shawan':67,'diexi-upper':62,'diexi-town':66,'diexi-lookout':61,'tuanjie-diexi':69,'lianghekou-songping':68,'baila-lower':70,'baila-upper':68,'songping-white':65,'songping-ink':70,'songping-long':66,'jiasangka':65,'jiduo':67,'riwoche':67,'chajema':70,'daritong':69,'sangduo':69,'zhaxigong':66,'jialin':64,'eluozhen':68,'engansiluo':65,'weizhou':66,'taoping':62,'xuecheng':67,'ganbao':62,'lixian':67,'yezhi':62,'tongle':60,'shouguo':66,'zhubalong-east':65,'zhubalong-bridge':72,'zhubalong-south':72,'zhubalong-west':66,'jiasuding':64,'zongla-pass':64,'zheduotang':57,'chola-east':58,'chola-west':61,'baima1-se':61,'baima1-nw':65,'dulong-se':59,'dulong-nw':65,'daluoshui':59,'lige-village':62,'nisai':58,'xiaoluoshui':62,'luyuan':56,'dazu':61,'lugu-town':60,'wuzhiluo':62,'luowa':61,'langfang':59,'lugu-south-view':56,'shekua':61,'puluo':63,'miwa':61,'lugu-goddess-bay':61,'danba-mouth':65,'jiaju-one':54,'jikayi':58,'zhonglu-view':55,'suopo-view':57,'moluo':60,'banshanmen':58,'xiaojin':57,'menggu-mouth':64,'wori':60,'wori-tower':58,'yousuotun':60,'gaotunzi':63,'songpan-datun':63,'huanglong-jiuzhai-station':61,'songpan-monument':55,'banyou':65,'ese':61,'huahu-centre':60,'zhimenda-bridge':64,'baizha-salt':64,'baizha-village':58,'gaer-temple':57,'gangtuo-bridge':64,'gangtuo-old-bridge':64,'sequ-mouth':61,'lixiao-east':62,'lixiao-west':62};
const localFraming={
  // Show the flanking ridges at the widest scale with the full summit texture.
  gongga:144,
  xinlong:268,'seda-town':211,yajiageng:320,bamei:256,
  zhongshan:196,edgar:196,riwuqie:193,reddomain:205,daddomain:205,xiaogongga:187,jiazi:197,longshan:204,
  'siguniang-da':225,'siguniang-er':242,'siguniang-san':214,'siguniang-haizi':265,'siguniang-changping':298,
  luorong:308,'chonggu-temple':270,
  daofu:215,luhuo:202,barkam:228,
  danba:232,'siguniang-town':242,'garze-town':189,tangke:235,kangding:220,
  yajiang:250,daocheng:196,songpan:254,chuanzhusi:222,'shangrila-town':242,'yading-village':263,
  'tagong-monastery':310,'muya-stupa':310,'zhengyan-pools':305,'huanglong-temple':320,
  // Keep the near river bend in frame, or the settlement and both valley walls.
  tiger:225,shuangqiao:216,balagezong:257,salt:255,
  'banda-town':260,'yela-pass':232,'nujiang-bends':238,liuku:255,
  erdaoqiao:278,sinanda:280,'bipeng-gate':286,zhuangfang:278,liangtaigou:252,leishenwang:314,
  'lixiao-east':303,'lixiao-west':290,daerpu:235,xianghua:278,jiesi:260,daba:275,chenmazi:284,
  chenduo:219,guowu:300,labu:262,xiewu:238,'zhimenda-village':236,giana:295,
  'jiegu-temple':281,yushu:190,wencheng:313,'batang-qinghai':230,nangqen:142,
  mangkang:216,quzika:261,'upper-yanjing':280,zuogong:234,tiantuo:242,basu:225,
  'nujiang-bridge':308,ranwu:227,laigu:243,karuo:257,jitang:224,
  'baisha-town':237,lashizhen:230,longpan:227,qiaotou:235,bendiwan:266,hetaoyuan:249,
  'haba-village':224,baidi:243,xiaozhongdian:215,tangdui:284,nixi:245,
  'wunongding-village':264,deqin:219,xidang:260,ninong:254,cizhong:246,
  shuangkuidi:263,pihe:258,lazhudi:273,mieluo:277,shiyueliang:269,'bing-town':225,
  'nu-shimen':300,wuli:294,qiunatong:265,
  'yanyuan-basin':167,'meilong-mouth':292,'chola-old-pass':255,manigango:242,
  'bapo':305,'dizhengdang':297,'jianchuan-old-town':251,'sideng-square':335,'yujin-bridge':335,'beilong':284,'jianhu':162,'xizhou':234,'zhoucheng':218,'heqing-xinhua':220,'heqing-dongcaohai':203,
  'helong-bridge':338,'jinsha-bend':237,'jinsha-bend-view':303,'dongzhulin':335,'cizhong-bridge':340,'cizhong-church':335,'rawok-outlet':230,'midui-gate':257,'midui-houses':299,'midui-lake':238,'yupu':281,'songzong':240,'bomi':194,'jiangda':218,'gangtuo':263,'gangtuo-village':317,'gangtuo-old-bridge':333,'gangtuo-bridge':333,'sequ-mouth':314,'gongya-town':203,'zhimenda-bridge':328,'yushu-quake':319,'baizha-village':575,'baizha-salt':720,'bamai':306,'gaer-temple':332,'yousuotun':320,'gaotunzi':329,'songpan-datun':326,'huanglong-jiuzhai-station':337,'songpan-monument':324,'huangshengguan':295,'banyou':241,'ese':227,'huahu-centre':260,'danba-mouth':392,'jiaju-one':294,'jikayi':319,'zhonglu-view':331,'suopo-view':338,'moluo':338,'banshanmen':301,'xiaojin':283,'menggu-mouth':314,'wori':330,'wori-tower':336,'daluoshui':288,'lige-village':402,'nisai':315,'xiaoluoshui':377,'luyuan':386,'dazu':307,'lugu-town':267,'wuzhiluo':354,'luowa':347,'langfang':329,'lugu-south-view':298,'shekua':286,'puluo':340,'miwa':332,'lugu-goddess-bay':259,'zheduotang':340,'chola-east':306,'chola-west':335,'baima1-se':288,'baima1-nw':304,'dulong-se':310,'dulong-nw':322,'weizhou':264,'taoping':342,'xuecheng':284,'ganbao':330,'lixian':263,'yezhi':327,'tongle':330,'shouguo':269,'zhubalong-east':319,'zhubalong-bridge':393,'zhubalong-south':393,'zhubalong-west':316,'jiasuding':306,'zongla-pass':256,'engansiluo':350,'jiasangka':305,'jiduo':299,'riwoche':342,'chajema':386,'daritong':252,'sangduo':262,'zhaxigong':287,'jialin':293,'eluozhen':276,'diexi-shawan':326,'diexi-upper':225,'diexi-town':294,'diexi-lookout':319,'tuanjie-diexi':306,'lianghekou-songping':260,'baila-lower':364,'baila-upper':334,'songping-white':241,'songping-ink':392,'songping-long':286,'sangdui-town':234,'zhangde-grassland':216,'maoya-grassland':176,
  'mingyong-village':280,'sinong-glacier':192,'yubeng-waterfall':280,
  'gemu-peak':202,'lige-lookout':300,'jianziwan-bends-view':305,
  'lugu-dacaohai':230,
  naba:265,dugong:250,fugong:245,'zhuka-village':296,'qamdo-town':216,
  'luding-bridge':310,'dege-press':305,songzanlin:260,
  nuorilang:300,baishuitai:280,huanglong:242,moshi:255,jiaju:246,zhonglu:246
};
// Multiple nearby landmarks can use the same exact terrain and optical pixels.
function placeCoreKey(id){
  return 'core-'+(catalogAdditions[id]?.sharedCore||id);
}
// A shared tile must keep every station and observation target out of
// the edge fade, regardless of which catalogue or route opened it.
const coreFeathers=new Map();
const corePins=new Map();
function protectCorePoint(key,point){
  const photo=satelliteData[key];
  if(!photo||!point)return;
  const [x,z]=world(...point),[w,n,e,s]=opticalBounds(photo);
  const margin=Math.min(x-w,z-n,e-x,s-z);
  if(margin<=0) return;
  coreFeathers.set(key,Math.min(coreFeathers.get(key)??2.55,margin/1.5));
  if(!corePins.has(key)) corePins.set(key,[]);
  corePins.get(key).push([point]);
}
for(const [id,point] of Object.entries(geographicPlaces)){
  protectCorePoint(placeCoreKey(id),point);
  const view=viewpointRelations[id];
  if(view?.core){
    protectCorePoint(view.core,point);
    protectCorePoint(view.core,view.point||geographicPlaces[view.target]);
  }
}
function placeCamera(id){
  const original=sceneForPlace[id];
  const key=closeupForPlace[id];
  const nominal=original?.[0]||48;
  const zoom=detailElevation[placeCoreKey(id)]?(localFraming[id]??180):key?Math.max(53,Math.min(75,nominal*2.2)):nominal;
  return [places[id][2],places[id][3],zoom,original?.[1]??.34];
}
chapters.overview[7]=[...uv(100.32,29.71),1.11,0];
chapters.relief[7]=[...uv(100.62,29.60),2.42,0];
chapters.rivers[7]=[...uv(99.20,27.95),2.44,0];
chapters.climate[7]=placeCamera('gongga');
chapters.life[7]=placeCamera('milk');
chapters.people[7]=[...uv(98.86,28.87),2.9,.12];
chapters.ice[7]=placeCamera('hailuo');
chapters.overview[3]='拖动旋转，滚轮或双指缩放，右键拖动或双指平移。';
chapters.relief[3]='南北移动剖面线，比较谷底和山脊的海拔。';
chapters.rivers[3]='选一条江，顺流看它在哪里转弯。';
chapters.climate[3]='拖动滑块，看同一海拔的地方分布在哪些山坡上。植被和雪线还受坡向、地点和季节的影响。';
chapters.life[3]='俯视亚丁的高山谷地与湖盆。';
chapters.people[3]='沿澜沧江找到芒康盐井，看看盐田架在岸边什么地方。';
chapters.ice[3]='冰蓝色线条是开放街图收录的冰川轮廓。';
chapters.relief[2]='沿剖面从西往东看，雅砻江谷地两边是沙鲁里山和大雪山。剖面上的海拔由间距约 2.2 公里的地形网格估算。';
function terrainSourceText(area,real=false){
  const group=state.group&&selectedGroup();
  const place=state.place||(state.groupDetail&&selectedGroupMember()?.place);
  const label=group&&!state.groupDetail&&(area.id===group.overviewCore||group.road&&area.id===group.area)?groupDestination(state.group):
    catalogAdditions[place]?.sharedCore&&area.id===placeCoreKey(place)?places[place][0]:area.label;
  return label+' · 网格约 '+(area.step>=1000?(area.step/1000).toFixed(1)+' 公里':area.step+' 米')+(real?' · 高程 1×':'');
}
  const state={mode:'story',story:'overview',place:null,preview:null,ridge:null,rangeSegment:null,amount:.5,river:'all',area:'regional',extent:false,indexRiver:null,reach:null,placeContext:false,localPose:null,locatorLayout:null,placeRelation:false,passView:null,group:null,groupMember:null,groupDetail:false,groupDirection:false,groupReturn:null};
  const [startU,startV,startZoom,startYaw]=chapters.overview[7];
  const overviewAngle=72;
  const camera={u:startU,v:startV,zoom:startZoom,yaw:startYaw,angle:overviewAngle,lift:0};
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let flight;
  /* @include src/ui-motion.js */
  const chapterFrame={inset:0};
  let frame;
  let nextPose=false;
  const overviewVertical=2.5;
  let vertical=overviewVertical;
  // Frame lakes by basin size. Adjacent Rize lakes share the same valley axis.
  const rizeFraming={zoom:520,maxZoom:620,angle:50,yaw:0,valley:'rize'};
  const shuzhengFraming={zoom:420,maxZoom:520,angle:54,valley:'shuzheng'};
  const yadingLakes={zoom:435,maxZoom:540,angle:54,valley:'yading'};
  const lakeFraming={
    'danba-mouth':{zoom:392,maxZoom:635,angle:65},
    'baizha-village':{zoom:575,maxZoom:815,angle:58},'baizha-salt':{zoom:720,maxZoom:940,angle:64},
    zhaling:{zoom:167,angle:49},eling:{zoom:167,angle:51},
    'five-flower-lake':rizeFraming,'jiuzhai-panda':rizeFraming,
    'arrow-bamboo':{zoom:420,maxZoom:540,angle:50,valley:'rize'},
    'genie-eye':{zoom:855,maxZoom:1050,angle:58,smallWater:true},
    'huanglong-five-color':{zoom:630,maxZoom:810,angle:57,smallWater:true},
    honghaizi:{zoom:510,maxZoom:645,angle:54},qisehai:{zoom:480,maxZoom:590,angle:51},longzhucuo:{zoom:490,maxZoom:610,angle:53},
    lenggacuo:{zoom:730,maxZoom:930,angle:59,smallWater:true},'yala-youcuo':{zoom:460,maxZoom:575,angle:50},'hulu-hai':{zoom:375,maxZoom:480,angle:51},
    'cuopu-sisters':{zoom:690,maxZoom:970,angle:62},
    'midui-lake':{zoom:238,angle:60},'cuopu-lake':{zoom:246,angle:50},'longwang-hai':{zoom:465,maxZoom:565,angle:52},'panyang-lake':{zoom:650,maxZoom:875,angle:58,smallWater:true},
    'dagu-tear-lake':{zoom:565,maxZoom:670,angle:54},
    'jiuzhai-mirror':{zoom:325,angle:55,valley:'rize'},
    'jiuzhai-shuzheng':shuzhengFraming,'jiuzhai-rhinoceros':shuzhengFraming,
    // Compare the small pool with the north end of Long Lake along the same axis.
    'long-lake':{zoom:165,angle:49,valley:'zechawa'},
    'jiuzhai-five-color':{zoom:1050,maxZoom:1240,angle:59,smallWater:true,valley:'zechawa'},
    milk:yadingLakes,'yading-five-color':yadingLakes,
    pearl:{zoom:510,maxZoom:610,angle:56},yulongcuo:{zoom:222,angle:49},
    'yubeng-ice-lake':{zoom:515,maxZoom:715,angle:57},xingyicuo:{zoom:208,angle:54},
    'lige-peninsula':{zoom:492,maxZoom:650,angle:58},'lugu-walking-bridge':{zoom:540,maxZoom:750,angle:61},
    'sangdui-wetland':{zoom:560,maxZoom:750,angle:60},
    lugu:{zoom:144,angle:54},shudu:{zoom:216},bitahai:{zoom:198,angle:50}
  };
  function lakePose(id,point,zoom,from){
    const preset=lakeFraming[id];
    const yaw=from?.yaw??preset?.yaw??sceneForPlace[id]?.[1]??0;
    return {values:[...uv(...point),preset?.zoom??zoom,yaw],angle:preset?.angle??45};
  }
  function flyToCloseup(values,angle,core){
    const view=rendererCache.get(canvas);
    if(core&&terrainLayerReady(core)&&view) getOptical(view,getArea(core));
    fly(values,!root.hasAttribute('data-atlas-loading'),angle,1100,true);
    if(!flight||view?.detail?.id!==state.area) return;
    smoothLocalFlight(view);
    if(view.core&&view.core.id!==core){
      const span=Math.hypot((flight.from.u-flight.to.u)*(region.x1-region.x0),
        (flight.from.v-flight.to.v)*(region.z1-region.z0));
      shapeLandmarkFlight(span);
    }
  }
  function prepareGroupFlight(){
    const view=rendererCache.get(canvas);
    if(!flight||!view?.detail) return;
    if(state.area.startsWith('close-')) terrainLayerReady(state.area);
    const core=currentPlaceScale()!=='local'?null:state.groupDetail?groupDetailCore(selectedGroupMember()):currentViewpoint()?.core||detailCoreId();
    if(core) terrainLayerReady(core);
    flight.duration=1100;
    smoothLocalFlight(view);
  }
  function smoothLocalFlight(view){
    const {u,v}=flight.to;
    // Keep the focus above a smooth path rather than tracking each intervening ridge.
    const x=region.x0+(region.x1-region.x0)*u;
    const z=region.z0+(region.z1-region.z0)*v;
    flight.focusStart=view.orbit.target.y-flight.from.lift;
    flight.focusX=x;
    flight.focusZ=z;
    flight.focusEnd=currentElevation(view.detail,x,z)*.001*flight.toVertical;
    flight.localApproach=true;
  }
  function presetVertical(){
    if(state.group&&state.placeContext) return overviewVertical;
    if(state.group) return state.passView==='saddle'?1.35:1.1;
    if(state.place) return state.placeContext?overviewVertical:state.passView==='saddle'?1.35:1.1;
    if(overviewScene()) return currentTributary()?1:overviewVertical;
    if(state.ridge) return 2.42;
    const nominal=chapters[state.mode==='story'?state.story:'overview'][7][2];
    return Math.max(1.12,5.8/Math.sqrt(nominal));
  }
  function detailCoreId(){
    const id=state.group&&!state.groupDetail?selectedGroup()?.overviewCore:placeCoreKey(state.place);
    return detailElevation[id]?.parent===state.area?id:null;
  }
  function clearOrbitDamping(view){
    const {orbit}=view;
    view.controlTime=0;
    orbit.enabled=false;
    orbit.enableDamping=false;
    orbit.update();
    orbit.enableDamping=!motion.matches;
    orbit.enabled=true;
  }
  function finishFlight(){
    if(!flight)return;
    if(flight.locatorReset) state.locatorLayout=null;
    if(flight.groupSlots) restoreGroupSlots(flight.groupSlots);
    Object.assign(camera,flight.savedPose||flight.to);
    vertical=flight.toVertical;
    flight=null;
    nextPose=true;
  }
  function fly(values,animate=true,angle=defaultViewingAngle(),duration=680,geographic=false){
    const view=rendererCache.get(canvas);
    if(view) clearOrbitDamping(view);
    nextPose=true;
    const [u,v,zoom,yaw]=values;
    const targetYaw=geographic?camera.yaw+Math.atan2(Math.sin(yaw-camera.yaw),Math.cos(yaw-camera.yaw)):yaw;
    const target={u,v,zoom,yaw:targetYaw,angle:Math.max(25,angle),lift:0};
    const targetVertical=presetVertical();
    if(!animate || motion.matches){
      Object.assign(camera,target);
      vertical=targetVertical;
      flight=null;
    }else{
      flight={from:{...camera},to:target,start:performance.now(),duration,geographic,
        fromVertical:vertical,toVertical:targetVertical,fromInset:chapterFrame.inset};
    }
    queueRender();
  }
  function visibleMapDeparture(){
    if(mapView.hidden||scene.inert||root.hasAttribute('data-atlas-loading')||!canvas.dataset.mode) return null;
    const view=rendererCache.get(canvas);
    const terrain=view?.detail&&view.detail!==region?{area:view.detail.id,core:view.core?.id}:null;
    const group=state.group||state.groupReturn?.id;
    const local=Boolean(group||places[state.place]?.[1]==='lake'&&!state.placeRelation);
    return {key:mapSceneKey(state),camera:{...camera},vertical,terrain,local,group,regional:ridgeMapScene()};
  }
  function retainDeparture(terrain){
    if(!flight||!terrain||flight.departure) return;
    flight.departure=terrain;
    // Keep the detailed outgoing surface while the camera leaves it; the HD patch fades as zoom falls.
    flight.departureCutoff=flight.zoomArc?108:Math.max(108,flight.to.zoom*1.04);
    flight.departureLatest=.74;
    if(terrain.core){
      // A slow first frame can already be outside the outgoing HD zoom band.
      // Draw the start of the pullback before allowing the normal handoff.
      flight.checkpoints=[.0625,...(flight.checkpoints||[.25])];
      flight.departureFirstFrame=true;
    }
  }
  function shapeLandmarkFlight(distance){
    if(!flight||distance<.8) return;
    const {from,to}=flight;
    const approach=clamp(1240/(9+distance*1.5),2.6,112);
    if(Math.min(from.zoom,to.zoom)<=approach*1.12) return;
    // One continuous flight. The zoom-out peaks along the path, not at a
    // separate stop, and the camera turns along the shortest heading.
    flight.zoomArc=approach/Math.sqrt(from.zoom*to.zoom);
    flight.checkpoints=[.25,.5,.75];
    flight.pitchCrest=distance>=25?72:distance>=8?60:53;
  }
  function flyToSavedPose(pose,heightScale){
    fly([pose.u,pose.v,pose.zoom,pose.yaw],true,pose.angle,1050,true);
    if(flight){
      flight.returning=true;
      flight.to.angle=pose.angle;
      flight.to.lift=pose.lift||0;
      flight.savedPose=pose;
      flight.toVertical=heightScale;
    }else{
      Object.assign(camera,pose);
      vertical=heightScale;
    }
  }
  function restoreMapFlight(pose,heightScale,source){
    Object.assign(camera,source.camera);
    vertical=source.vertical;
    flyToSavedPose(pose,heightScale);
    if(flight){
      const distance=Math.hypot((pose.u-source.camera.u)*(region.x1-region.x0),(pose.v-source.camera.v)*(region.z1-region.z0));
      const view=rendererCache.get(canvas);
      if(source.local&&view?.detail&&(source.group===state.group||view.detail.id===state.area)) smoothLocalFlight(view);
      if(distance>8) shapeLandmarkFlight(distance);
      retainDeparture(source.terrain);
    }
  }
  function makeButton(id,kind) {
    const place=places[id];
    const button=document.createElement('button');
    button.type='button';
    button.dataset.place=id;
    button.setAttribute('aria-pressed',String(id===state.place));
    if(kind==='pin'){
      button.className='pin';
      if(id==='gongga'&&overviewScene()) button.dataset.featured='true';
    const symbol=document.createElement('i');
      symbol.setAttribute('aria-hidden','true');
      symbol.textContent=types[place[1]][1];
      button.append(symbol,place[0]);
    }else{
      if(kind==='directory'){
        const name=document.createElement('span');
        setGeographicText(name,place[0]);
        const labels=document.createElement('small');
        labels.className='place-result-type';
        labels.textContent=landmarkCategoryText(id);
        button.append(name,labels);
      }else{
        button.textContent=place[0];
      }
    }
    button.addEventListener('click',()=>{
      const linked=kind==='pin'&&overviewScene()&&groupLinksForPlace(id)[0];
      if(linked&&['gongga','siguniang','yala'].includes(id)) openLandmarkGroup(linked.id);
      else {
        const fromDirectory=kind==='directory'||kind==='pin'&&state.mode==='places'&&!state.place;
        const requested=fromDirectory?category.value==='pass'?'saddle':category.value==='viewpoint'?'viewpoint':null:null;
        showPlace(id,null,requested);
      }
      title.focus({preventScroll:true});
    });
    return button;
  }
  title.tabIndex=-1;
/* @include-line data/imagery/photographs.js */
/* @include-line content/satellite-plates.js */
function satellitePlate(id){
  const plate=satellitePlates[id];
  if(!plate) return null;
  const scene=plate.scene||satelliteData[plate.tile];
  return {
    satellite:true,expandTop:plate.expandTop,src:plate.src,width:scene.w,height:scene.h,caption:plate.caption,
    alt:plate.caption+'（卫星图）',url:scene.source,author:'Sentinel-2 · '+scene.acquired+(plate.scene?' · '+scene.step+' 米':''),
    license:'Copernicus',licenseUrl:'https://dataspace.copernicus.eu/terms-and-conditions',
    takenOn:scene.acquired
  };
}
/* @include-line data/imagery/landmark-photo-runtime.js */
/* @include-line content/external-landmark-photos.js */
/* @include content/exhibits.js */
const mediaDialog=root.querySelector('#ha-media');
/* @include src/photo-viewer.js */
/* @include src/source-reader.js */
const diagramParts={
  life:{
    title:'山脊、深谷与生境',
    caption:'地形剖面示意。深谷把相邻山头的高山草甸隔开。有些物种却能沿着河谷迁移。',
    labels:['高山草甸','河谷与水体','高山碎石坡']
  },
  climate:{
    title:'从谷底到冰雪带',
    caption:'山地垂直带示意。森林的上界、冰雪带的下界，都随水分、气温和坡向而变。',
    labels:['河谷','山地森林','高山植被','冰雪带']
  },
  people:{
    title:'沿河与翻山',
    caption:'路线示意。沿河走，路要从河岸和陡崖之间穿过。翻山时，人们往往选坡度较缓的山口。',
    labels:['谷地通道','渡点','山口']
  },
  ice:{
    title:'冰川怎样流动',
    caption:'冰川运动示意。冰体沿山谷向下流动。冰川的末端却可能向上游退缩。',
    labels:['积累区','冰体向下游流动','消融区']
  }
};
function diagram(context,kind){
  const {title,labels}=diagramParts[kind];
  const W=760,H=330;
  context.fillStyle='#142a37';
  context.fillRect(0,0,W,H);
  for(let y=80;y<H-32;y+=38){
    context.beginPath();context.moveTo(35,y);context.lineTo(W-35,y);
    context.strokeStyle='#375d68';context.lineWidth=1;context.stroke();
  }
  const color=['#5b9380','#73c7c0','#e6c694','#b7d9e2'];
  function path(points,{fill=null,stroke=null,width=2,dash=[]}={}){
    context.beginPath();
    points.forEach(([x,y],index)=>index?context.lineTo(x,y):context.moveTo(x,y));
    if(fill){context.closePath();context.fillStyle=fill;context.fill();}
    context.setLineDash(dash);
    if(stroke){context.lineWidth=width;context.strokeStyle=stroke;context.stroke();}
    context.setLineDash([]);
  }
  function annotate(label,x,y,ax,ay,tone='#f4f7ec'){
    path([[x,y+6],[x,ay],[ax,ay]],{stroke:'#89b1b8',width:1.5});
    context.fillStyle=tone;context.font='600 25px system-ui';
    context.fillText(label,x,y);
  }
  context.fillStyle='#e7f0ed';context.font='700 30px system-ui';context.fillText(title,34,45);
  if(kind==='life'){
    const ground=[[32,274],[92,215],[146,134],[202,114],[276,183],[336,250],[389,269],[449,245],[517,167],[592,121],[654,154],[727,230],[727,292],[32,292]];
    path(ground,{fill:'#385d5c',stroke:'#7db8a8'});
    path([[93,214],[148,134],[203,115],[261,165],[218,171],[162,182]],{fill:color[0]});
    path([[496,190],[517,167],[592,121],[654,154],[686,188],[644,201],[561,187]],{fill:'#728e95'});
    path([[323,252],[361,268],[412,267],[448,248],[421,282],[367,284]],{fill:'#5eadd0'});
    annotate(labels[0],70,97,156,145);
    annotate(labels[1],282,213,369,263);
    annotate(labels[2],520,104,594,145);
  }else if(kind==='climate'){
    const face=[[52,285],[159,247],[235,239],[307,185],[359,175],[418,137],[472,116],[529,88],[580,139],[641,173],[709,232],[709,286],[52,286]];
    context.save();
    path(face,{fill:'#3f625b',stroke:'#aac3b4'});
    context.clip();
    [[240,285,color[0]],[188,240,'#4e8879'],[140,188,color[2]],[85,140,color[3]]].forEach(([y1,y2,fill])=>{
      context.fillStyle=fill;context.fillRect(52,y1,657,y2-y1);
    });
    context.restore();
    annotate(labels[0],36,232,157,260);
    annotate(labels[1],180,178,310,207);
    annotate(labels[2],296,128,430,160);
    annotate(labels[3],533,76,558,112);
  }else if(kind==='people'){
    path([[30,261],[109,172],[182,114],[241,137],[310,164],[375,188],[438,143],[531,105],[599,142],[716,242],[716,289],[30,289]],{fill:'#405f62',stroke:'#789f9d'});
    path([[37,257],[150,241],[245,247],[300,229],[392,244],[469,247],[561,234],[714,239]],{stroke:'#5abccf',width:10});
    path([[57,272],[159,258],[250,267],[323,258],[393,260],[450,260]],{stroke:color[2],width:4,dash:[12,7]});
    path([[289,260],[310,226],[344,184],[375,179],[409,181],[484,151],[568,155],[632,179]],{stroke:'#f1bc84',width:4,dash:[12,7]});
    annotate(labels[0],58,214,157,254);
    annotate(labels[1],244,200,313,242);
    annotate(labels[2],398,120,414,178);
  }else{
    path([[37,254],[100,164],[164,100],[227,89],[295,133],[347,157],[411,172],[469,203],[531,219],[635,235],[720,264],[720,291],[37,291]],{fill:'#536f71',stroke:'#8fb4b8'});
    path([[132,151],[165,105],[224,94],[290,126],[345,148],[406,176],[484,199],[530,221],[579,234],[532,250],[470,230],[393,218],[325,181],[235,161],[184,147]],{fill:'#a4d9e6',stroke:'#d5f1f2',width:2});
    path([[185,124],[272,142],[365,177],[449,201],[513,224]],{stroke:'#255e78',width:6});
    path([[490,204],[523,225],[489,225]],{fill:'#255e78'});
    annotate(labels[0],62,85,181,110);
    annotate(labels[1],286,112,399,178);
    annotate(labels[2],568,196,521,226);
  }
}
function imageFigure(key){
  /* @mobile if(offlineMissingPhoto(key))return null; */
  const data=photographs[key]||landmarkPhotographs[key]||satellitePlate(key);
  return data?photoFigure(data):null;
}
/* @include src/explore-photos.js */
// Supplementary landscapes follow the explanation, separate from a peak portrait.
function renderStationPhotos(id,member=null){
  const {place,view,both,readerPhotos}=stationPhotos(id);
  const scenic=landmarkCategories[id]?.includes('site')||member?.kind==='site';
  const lead=[];
  if(both)lead.push(photoFigure(place,'both','景点与观景实拍'));
  else{
    if(place?.context){
      const landscape=photoFigure(place,'place','山景实拍');
      landscape.classList.add('context-photo');
      description.after(landscape);
    }else if(place)lead.push(photoFigure(place,'place',scenic?'景点实拍':'地标实拍'));
    if(view)lead.push(photoFigure(view,'observation','观景实拍'));
  }
  const second=landmarkPhotographs[id+'--second'];
  if(lead.length===1&&(second||(readerPhotos.length===1&&readerPhotos[0].pair))){
    pairPhotos(lead[0],second||readerPhotos[0]);
  }else{
    appendPhotoSources(placeFacts,readerPhotos,null,placeFacts.firstChild);
  }
  placeFacts.prepend(...lead);
}
// The image and its label are one button. The next photograph sits
// beside that label, with its own opener, credit and history entry.
function pairPhotos(figure,second){
  const first=figure.firstElementChild;
  const [left,right]=second.pair;
  const label=(number,title,source)=>{
    const tile=document.createElement('b'),index=document.createElement('i'),type=document.createElement('em'),name=document.createElement('strong');
    tile.className='shot-label';
    tile.setAttribute('aria-hidden','true');
    index.textContent=number;
    type.textContent=source;
    name.textContent=title;
    tile.append(index,type,name);
    return tile;
  };
  figure.classList.add('photo-pair');
  first.append(label('01',left,'图集大图'));
  first.setAttribute('aria-label','01 '+left+'，'+first.getAttribute('aria-label'));
  first.setAttribute('aria-haspopup','dialog');
  first.setAttribute('aria-controls',mediaDialog.id);
  let action;
  /* @web */
  if(second.reader){
    const list=appendPhotoSources(figure,[second],null,figure.lastElementChild);
    action=list.querySelector('a');
    for(const detail of action.children)detail.hidden=true;
    action.setAttribute('aria-label','02 '+right+'，'+action.getAttribute('aria-label'));
  }else{
  /* @end-web */
  /* @mobile   { */
    action=document.createElement('button');
    action.type='button';
    action.className='second-photo';
    action.setAttribute('aria-label','02 '+right+'，查看实拍：'+second.caption);
    action.setAttribute('aria-haspopup','dialog');
    action.setAttribute('aria-controls',mediaDialog.id);
    atlasPhotoViewer.bind(second,action);
    first.after(action);
  }
  /* @web */
  action.append(label('02',right,second.reader?'原站照片':'图集大图'));
  /* @end-web */
  /* @mobile action.append(label('02',right,'图集大图')); */
}
// A citation alone never grants permission to display the file.
function sourceReference(url,label,newTab=false){
  /* @mobile if(offlineExpired.has(url))return document.createDocumentFragment(); */
  const credit=printedSources[url];
  if(credit){
    const [publisher,day]=credit,cite=document.createElement('cite');
    cite.className='print-source';
    cite.textContent=[label,!label.includes(publisher)&&publisher,day].filter(Boolean).join(' · ');
    return cite;
  }
  const link=document.createElement('a');
  /* @web */
  link.href=url;
  link.textContent=label;
  if(newTab){
    link.target='_blank';
    link.rel='noopener noreferrer';
  }
  return link;
  /* @end-web */
  /* @mobile return offlineCredit(link,url,label); */
}
/* @web */
function appendPhotoSources(host,references,articleLabels=null,before=null){
  if(!references?.length)return;
  const list=document.createElement('ul');
  list.className='external-photo-list';
  if(references[0].reader)list.classList.add('reader-photos');
  // One article can cite several photographs from the same report.
  const reports=new Map();
  for(const {role,title,source,url,takenOn,section,reader,fit} of references){
    const label=articleLabels?.get(url);
    let link=reports.get(url);
    if(!link){
      const item=document.createElement('li'),text=document.createElement('span');
      link=document.createElement('a');
      text.textContent=label||title;
      link.href=url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.dataset.referenceRole=role;
      if(reader)sourceReader.bind(link,reader,fit);
      link.append(text);
      item.append(link);
      list.append(item);
      if(articleLabels)reports.set(url,link);
    }
    const meta=document.createElement('small');
    const kind=role==='both'?'地点与观景照':role==='observation'?'观景照':role==='illustration'?'插图':'地点照';
    if(section){
      meta.dataset.section=section;
      meta.dataset.referenceRole=role;
    }
    const detail=(label||link.childElementCount>1)?title+' · ':'';
    meta.textContent=(section&&!reader?'第 '+section+' 节 · ':'')+kind+' · '+detail+source+' · ';
    takenOn.split('/').forEach((day,i)=>{
      const time=document.createElement('time');
      time.dateTime=time.textContent=day;
      if(i)meta.append(' 至 ');
      meta.append(time);
    });
    link.append(meta);
    link.setAttribute('aria-label',Array.from(link.children,n=>n.textContent).join('，')+
      (reader?'（弹窗看原文照片）':'（新标签页打开）'));
  }
  host.insertBefore(list,before);
  return list;
}
/* @end-web */
/* @mobile function appendPhotoSources(){} */
function photoFigure(data,kind=null,role=null,loading='eager'){
  const figure=document.createElement('figure');
  figure.className=kind?'photo landmark-photo':'photo';
  if(kind) figure.dataset.photoKind=kind;
  const action=document.createElement('button');
  action.type='button';
  action.setAttribute('aria-label',(data.satellite?'查看卫星图：':'查看实拍：')+data.caption);
  if(data.satellite) figure.classList.add('satellite-plate');
  if(data.expandTop) figure.classList.add('expand-top');
  const img=document.createElement('img');
  img.alt=data.alt;
  img.loading=loading;
  img.src=data.src;
  img.decoding='async';
  if(data.width&&data.height){
    img.width=data.width;
    img.height=data.height;
    // The folio's "aspect-ratio: auto" overrides the HTML size hint. Keep
    // the original slot while decoding, including on a history traversal.
    img.style.aspectRatio='auto '+data.width+' / '+data.height;
  }
  action.append(img);
  atlasPhotoViewer.bind(data,action);
  const caption=document.createElement('figcaption');
  const original=document.createElement('a');
  /* @web */
  original.href=data.url;original.textContent=data.author+' · '+photoSourceLabel(data);
  original.target='_blank';original.rel='noopener noreferrer';
  if(data.title) original.title=data.title;
  const licence=document.createElement('a');
  licence.href=data.licenseUrl;licence.textContent=data.license;
  licence.target='_blank';licence.rel='noopener noreferrer';
  /* @end-web */
  /* @mobile offlineCredit(original,data.url,data.author+' · '+photoSourceLabel(data));
  if(data.title)original.title=data.title;
  const licence=offlineCredit(document.createElement('a'),data.licenseUrl,data.license); */
  if(role){
    const label=document.createElement('strong');
    label.className='photo-role';
    label.textContent=role;
    caption.append(label,' · ');
  }
  caption.append(data.caption+'。');
  const credit=document.createElement('span');
  credit.className='photo-credit';
  credit.append(original,' · ',licence,data.satellite?' · 卫星图':' · '+data.takenOn+photoCopyNote(data));
  /* @web */
  if(data.original){
    const full=document.createElement('button');
    full.type='button';
    full.dataset.originalPhoto='';
    full.textContent='查看在线原片';
    full.setAttribute('aria-haspopup','dialog');
    full.setAttribute('aria-label','查看在线原片，'+data.caption);
    atlasPhotoViewer.bind({...data,online:true},full);
    credit.append(full);
  }
  /* @end-web */
  caption.append(credit);
  figure.append(action,caption);
  return figure;
}
function diagramFigure(kind){
  const info=diagramParts[kind];
  if(!info) return null;
  const figure=document.createElement('figure');
  figure.className='diagram';
  const image=document.createElement('canvas');
  image.width=760;image.height=330;
  image.setAttribute('role','img');image.setAttribute('aria-label',info.title+'。'+info.labels.join('、'));
  diagram(image.getContext('2d'),kind);
  const caption=document.createElement('figcaption');
  caption.textContent=info.caption;
  figure.append(image,caption);
  return figure;
}
/* @include-line content/mountain-ranges.js */
/* @include-line data/vectors/range-water.js */
const riverNames={'367':'岷江','15':'金沙江','125':'独龙江','134':'怒江','146':'怒江','309':'大渡河','35':'澜沧江','40':'澜沧江','540':'雅砻江'};
/* @include src/map/transect.js */
/* @include content/articles.js */function referenceList(keys){
  const footer=document.createElement('footer');
  footer.className='article-references';
  const label=document.createElement('h2');label.textContent='资料来源';
  footer.append(label);
  for(const key of keys){
    const [text,href]=sources[key];
    footer.append(sourceReference(href,text));
  }
  return footer;
}
const rangeOrder=["minshan","qionglai","daxue","shaluli","yunling","nu","gaoligong"];
const rangeLabels=root.querySelector('.range-labels');
const mapIntro=scene.querySelector('.map-intro');
const rangeCaption=mapIntro.querySelector('.range-caption');
/* @include src/map/geography-index-labels.js */
const extentButton=root.querySelector('.extent-button');
function toggleResearchExtent(){
  if(!overviewScene()||state.reach) showStory('overview');
  state.extent=!state.extent;
  state.indexRiver=state.reach=null;
  extentButton.setAttribute('aria-pressed',String(state.extent));
  prepareRangeMarkers();
  if(state.extent){
    scrollToMapOnMobile();
    const points=researchAreaAnchors.map(([, ,point])=>point);
    const longitudes=points.map(([lon])=>lon),latitudes=points.map(([,lat])=>lat);
    const center=[(Math.min(...longitudes)+Math.max(...longitudes))/2,(Math.min(...latitudes)+Math.max(...latitudes))/2];
    const zoom=fitMapPoints(points,center,0,84,1.18,{model:true,vertical:overviewVertical,padY:68,padX:74});
    fly([...uv(...center),zoom,0],true,84,900,true);
  }else frameMap(chapters.overview[7]);
}
extentButton.addEventListener('click',toggleResearchExtent);
function highlightNamedRiver(id,point,origin=null){
  if(!overviewRiver(id,origin)||!point) return;
  if(!navigationInProgress) return navigateAtlas(()=>highlightNamedRiver(id,point,origin));
  if(!overviewScene()||mapView.hidden) showStory('overview');
  if(state.extent){
    state.extent=false;
    extentButton.setAttribute('aria-pressed','false');
  }
  const previous=state.reach;
  state.indexRiver=id;
  state.reach=riverReachFor(origin,id)?.from||null;
  if(previous||state.reach) renderDetails();
  else prepareRangeMarkers();
  for(const label of root.querySelectorAll('.range-river-toggle')){
    label.setAttribute('aria-pressed',String(label.dataset.river===id));
  }
  fly(indexRiverPose(id,point),true,currentTributary()?tributaryPitch:72);
  scrollToMapOnMobile();
}
function appendGeographyGuide(host,inFocus=false){
  const guide=document.createElement('div');
  guide.className=inFocus?'geography-guide range-comparison':'geography-guide';
  guide.setAttribute('aria-label','七脉六江');
  for(let index=0;index<rangeOrder.length;index++){
    const id=rangeOrder[index];
    const mountain=makeRangeButton(id,'list');
    mountain.classList.add('range-index-link');
    guide.append(mountain);
    const river=principalRivers[index];
    if(river){
      const [key,name,info,point]=river;
      const button=document.createElement('button');
      button.type='button';
      button.className='range-river-toggle';
      button.dataset.river=key;
      button.style.setProperty('--river-tone',ridgeRiverPalette[index]);
      button.setAttribute('aria-pressed',String(state.indexRiver===key));
      button.textContent=name;
      button.title=info;
      button.addEventListener('click',()=>highlightNamedRiver(key,point));
      guide.append(button);
    }
  }
  host.append(guide);
}
function appendResearchExtent(host){
  const list=document.createElement('dl');
  list.className='extent-notes';
  for(const [direction,locations] of researchAreaAnchors){
    const term=document.createElement('dt');
    term.textContent=direction;
    const detail=document.createElement('dd');
    detail.textContent=locations;
    list.append(term,detail);
  }
  const link=document.createElement('a');
  link.className='extent-source';
  /* @web */
  link.textContent='查看论文图 1 的研究区范围';
  link.href=sources.limits[1];
  /* @end-web */
  /* @mobile offlineCredit(link,sources.limits[1],'研究区范围 · 论文图 1'); */
  host.append(list,link,extentButton);
}
function rangePosition(id){
  const [lon,lat,zoom,yaw]=mountainRanges[id].center;
  return [...uv(lon,lat),zoom,yaw];
}
function makeRangeButton(id,kind){
  const entry=mountainRanges[id];
  const node=document.createElement('button');
  node.type='button';
  node.dataset.mountain=id;
  node.style.setProperty('--range-tone',entry.color);
  node.textContent=entry.name;
  if(kind==='map'){
    node.className='range-marker';
    node.hidden=true;
    const divider=entry.name.indexOf('—');
    if(divider>=0){
      node.replaceChildren(entry.name.slice(0,divider+1),document.createElement('wbr'),entry.name.slice(divider+1));
    }
  }
  if(kind==='inline') node.className='range-inline';
  if(kind==='list') node.setAttribute('aria-pressed',String(state.ridge===id));
  node.addEventListener('click',()=>{
    showMountainRange(id);
    if(kind!=='map') title.focus({preventScroll:true});
  });
  return node;
}
function rangeSegment(){
  const focus=mountainRanges[state.ridge]?.focus;
  return focus&&state.rangeSegment===focus.id?focus:null;
}
function selectRiversForRange(id,center){
  const entry=mountainRanges[id];
  const [lon,lat]=center||entry.center;
  const names=new Map();
  for(const key of entry.waters){
    const riverName=riverNames[key];
    for(const part of rangeWater[key]||[]) for(const point of part){
      const [x,y]=point;
      const error=(x-lon)**2*.30+(y-lat)**2;
      const prior=names.get(riverName);
      if(!prior||error<prior.error) names.set(riverName,{point,error});
    }
  }
  return [...names.entries()].map(([name,value])=>[name,...value.point,'river']);
}
function appendRangeReading(host,id){
  const entry=mountainRanges[id];
  const focus=rangeSegment();
  if(!focus) appendGeographyGuide(host,true);
  for(const [name,copy] of (focus||entry).sections){
    const section=document.createElement('section');
    section.className='article-passage';
    const heading=document.createElement('h2');
    heading.textContent=name;
    const paragraph=document.createElement('p');
    paragraph.textContent=copy;
    section.append(heading,paragraph);
    host.append(section);
  }
  const reference=document.createElement('footer');
  reference.className='article-references';
  const label=document.createElement('h2');
  label.textContent='资料来源';
  reference.append(label);
  for(const [name,href] of entry.links){
    reference.append(sourceReference(href,name));
  }
  host.append(reference);
}
function prepareRangeMarkers(){
  labelLayoutReady=false;
  mapIntro.hidden=!ridgeMapScene()||state.extent;
  const range=mountainRanges[state.ridge];
  const focus=rangeSegment();
  const river=overviewRiver(state.indexRiver,state.reach);
  rangeCaption.textContent=focus?.name||range?.name||river?.[1]||'';
  if(range){
    const segment=document.createElement('small');
    segment.textContent=focus?.caption||range.segment.replace(/^横断七脉 · /,'');
    rangeCaption.append(segment);
  }
  syncOverviewReturn();
  rangeLabels.replaceChildren();
  const activeLabels=appendGeographyIndexLabels();
  if(overviewScene()&&state.extent){
    for(const [direction,,point,location] of researchAreaAnchors){
      const label=document.createElement('span');
      label.className='range-context extent-label';
      label.textContent=direction+' · '+location;
      label.dataset.longitude=point[0];
      label.dataset.latitude=point[1];
      rangeLabels.append(label);
    }
  }else if(overviewScene()){
    if(!state.reach)for(const id of rangeOrder){
      rangeLabels.append(makeRangeButton(id,'map'));
    }
    for(const [name,lon,lat,widePoint] of overviewRiverLabels){
      const river=principalRivers.find(([,riverName])=>riverName===name);
      if(state.reach&&compactSection.matches&&canvas.clientHeight<320&&river?.[0]!==state.indexRiver)continue;
      const label=document.createElement(river?'button':'span');
      label.className='range-context map-river overview-river';
      if(widePoint) wideRiverAnchors.set(label,uv(...widePoint));
      label.textContent=name;
      if(river){
        label.type='button';
        label.setAttribute('aria-pressed',String(state.indexRiver===river[0]));
        label.dataset.inlandTributary=String(['岷江','大渡河','雅砻江'].includes(name));
        label.setAttribute('aria-label','聚焦'+name);
        label.addEventListener('click',()=>highlightNamedRiver(river[0],river[3]));
      }
      label.dataset.longitude=lon;
      label.dataset.latitude=lat;
      rangeLabels.append(label);
    }
  }else if(state.ridge){
    const id=state.ridge,entry=mountainRanges[id];
    const keySpot=focus?entry.anchors.find(([name])=>name===focus.anchor):rangeKeySpot(entry);
    const locations=[keySpot,...entry.anchors.filter(anchor=>anchor!==keySpot),...selectRiversForRange(id,focus&&keySpot.slice(1,3))];
    for(const [name,lon,lat,type] of locations){
      if(activeLabels.some(item=>item.label===name||
        (item.anchor||item.place)===rangeLandmarks[name])) continue;
      const selected=name===focus?.anchor;
      const interactive=Boolean(rangeLandmarks[name])||(!selected&&name===entry.focus?.anchor);
      const node=document.createElement(interactive?'button':'span');
      node.className=interactive?'range-context map-anchor':type==='river'?'range-context map-river focus-river':'range-context';
      node.textContent=name;
      node.dataset.longitude=lon;
      node.dataset.latitude=lat;
      if(selected){
        node.classList.add('map-anchor');
        node.setAttribute('aria-current','location');
        node.textContent=focus.name;
      }else if(interactive){
        node.type='button';
        node.style.setProperty('--range-tone',entry.color);
        node.dataset.primary=String(name===keySpot[0]);
        node.setAttribute('aria-label',rangeLandmarks[name]?'进入'+name+'卫星近景':'聚焦'+name);
        node.addEventListener('click',()=>focusRangeSpot(id,[name,lon,lat,type]));
      }
      rangeLabels.append(node);
    }
  }
  const key=root.querySelector('.range-key');
  key.hidden=!overviewScene()&&!state.ridge;
  key.classList.toggle('extent-active',state.extent);
}
function labelFits({left,right,top,bottom},occupied,gap=5){
  return occupied.every(other=>
    right+gap<=other.left||left-gap>=other.right||bottom+gap<=other.top||top-gap>=other.bottom);
}
function mapLabelObstacles(){
  const bounds=canvas.getBoundingClientRect();
  const controls=[...labelControls,groupReturnButton];
  if(sectionPanel.parentElement===scene) controls.push(sectionPanel);
  const occupied=[];
  for(const control of controls){
    if(!scene.contains(control)) continue;
    const rect=control.getBoundingClientRect();
    if(rect.width&&rect.height) occupied.push({
      left:rect.left-bounds.left,right:rect.right-bounds.left,
      top:rect.top-bounds.top,bottom:rect.bottom-bounds.top
    });
  }
  return occupied;
}
function placeMapLabel(node,coords,x,y,left,top){
  node.style.transform='translate3d('+left+'px,'+top+'px,0)';
  mapLabelPlacements.set(node,{coords,dx:left-x,dy:top-y});
}
function moveMapLabels(projected){
  const labels=[...regionLabels.map(({node})=>node),...rangeLabels.children,...pinHost.children];
  for(const node of labels){
    const placement=mapLabelPlacements.get(node);
    if(!placement||node.hidden||node.classList.contains('occluded')) continue;
    const [x,y]=projected(...placement.coords);
    const left=Math.round(x+placement.dx),top=Math.round(y+placement.dy);
    node.style.transform='translate3d('+left+'px,'+top+'px,0)';
  }
}
function labelMeasure(node){
  let measure=mapLabelMeasures.get(node);
  if(!measure){
    measure=[node.offsetWidth,node.offsetHeight];
    if(measure[0]&&measure[1]) mapLabelMeasures.set(node,measure);
  }
  return measure;
}
// Keep the same side of the geographic anchor until there is a real collision.
// Try small slides along that edge before choosing a different side.
const markerSlots=new WeakMap();
function markerBox(node,boxes,occupied,gap,w,h,preferred=-1){
  const old=markerSlots.get(node);
  const remember=(index,box,dx=0,dy=0)=>{
    markerSlots.set(node,{index,dx,dy});
    return box;
  };
  if(old&&boxes[old.index]){
    const b=boxes[old.index];
    const horizontal=old.index<2||old.index>=4;
    const shift=(dx,dy)=>({left:b.left+dx,right:b.right+dx,top:b.top+dy,bottom:b.bottom+dy});
    const fits=r=>r.left>=4&&r.top>=4&&r.right<=w-4&&r.bottom<=h-4&&labelFits(r,occupied,1);
    const retained=shift(old.dx,old.dy);
    if(fits(retained)) return retained;
    for(const delta of [0,4,-4,8,-8,12,-12,16,-16]){
      const dx=horizontal?delta:0,dy=horizontal?0:delta;
      const r=shift(dx,dy);
      if(fits(r)) return remember(old.index,r,dx,dy);
    }
  }
  if(boxes[preferred]&&labelFits(boxes[preferred],occupied,gap))return remember(preferred,boxes[preferred]);
  const index=boxes.findIndex(r=>labelFits(r,occupied,gap));
  return index<0?null:remember(index,boxes[index]);
}
function stableLabelBox(node,x,y,xBounds,yBounds,width,height,occupied,gap,positions){
  // Retain the label's placement until it truly collides. A newly admitted
  // placement must have additional clearance so touching boxes don't flicker.
  const old=!node.hidden&&mapLabelPlacements.get(node);
  const box=(left,top)=>({left,top,right:left+width,bottom:top+height});
  const fits=(rect,clearance)=>rect.left>=xBounds[0]&&rect.right<=xBounds[1]&&rect.top>=yBounds[0]&&rect.bottom<=yBounds[1]&&labelFits(rect,occupied,clearance);
  if(old){
    const previous=box(Math.round(x+old.dx),Math.round(y+old.dy));
    if(fits(previous,0)) return previous;
  }
  return positions.map(([left,top])=>box(Math.round(left),Math.round(top))).find(rect=>fits(rect,gap));
}
function positionRegionLabels(projected,w,h,visible,occupied){
  for(const {node,position} of regionLabels){
    const coords=uv(...position);
    const [x,y]=projected(...coords);
    const margin=node.hidden?6:0;
    if(!visible||x<margin||x>w-margin||y<margin||y>h-margin){node.hidden=true;continue;}
    const wasHidden=node.hidden;
    if(wasHidden) node.hidden=false;
    const [width,height]=labelMeasure(node);
    if(wasHidden) node.hidden=true;
    const offsets=[[0,0],[0,-24],[0,24],[22,0],[-22,0],[0,-48],[0,48],[30,-26],[-30,-26],[42,0],[-42,0]];
    const nearestTop=Math.round(clamp(y-height/2,72,h-height-59));
    const positions=offsets.map(([dx,dy])=>[clamp(x-width/2+dx,10,w-width-10),nearestTop+dy]);
    const box=stableLabelBox(node,x,y,[10,w-10],[72,h-59],width,height,occupied,8,positions);
    node.hidden=!box;
    if(!box) continue;
    placeMapLabel(node,coords,x,y,box.left,box.top);
    occupied.push(box);
  }
}
function positionRangeMarkers(projected,w,h,occupied,reduceRiverLabels){
  // The mobile overview also places its toolbar below the map in portrait.
  // Reserve the actual caption and obstacles, not a second toolbar inside it.
  /* @web */
  const outsideControls=compactSection.matches&&(h<320||overviewScene());
  /* @end-web */
  /* @mobile const outsideControls=compactSection.matches&&(h<320||overviewScene()||root.hasAttribute('data-app-landscape')); */
  const caption=outsideControls?mapIntro.offsetHeight:0;
  const tributary=currentTributary();
  for(const node of rangeLabels.children){
    const id=node.dataset.mountain;
    const entry=mountainRanges[id];
    const wideAnchor=!compactSection.matches&&wideRiverAnchors.get(node);
    const coords=wideAnchor||uv(...(entry?entry.label:[+node.dataset.longitude,+node.dataset.latitude]));
    const bank=tributary&&node.dataset.geographyLabel;
    const [x,y]=projected(...coords,Boolean(bank));
    const secondaryRiver=reduceRiverLabels&&node.dataset.inlandTributary==='true';
    const margin=node.hidden?6:0;
    const extent=node.classList.contains('extent-label');
    const geography=Boolean(node.dataset.geographyLabel);
    const compact=extent||outsideControls;
    const topLimit=compact?Math.max(8,caption):63;
    const bottomLimit=h-(compact?8:65);
    if(secondaryRiver||x<margin||x>w-margin||y<topLimit+margin||y>bottomLimit-margin){node.hidden=true;continue;}
    const wasHidden=node.hidden;
    if(wasHidden) node.hidden=false;
    const [width,height]=labelMeasure(node);
    if(wasHidden) node.hidden=true;
    const overviewRiver=node.classList.contains('overview-river');
    const [dx,dy]=entry?entry.shift:overviewRiver?[0,0]:[0,node.classList.contains('map-anchor')?-21:-14];
    const px=x-width/2+dx,py=y-height/2+dy;
    // Try the mapped ridge itself before displacing its name along the
    // valley. A long, wrapped name can also clear a neighbour diagonally.
    const side=width/2+4;
    const shifts=bank?[
      ...(bank===tributary.from?[[-side,14],[-side,24],[side,14],[side,24]]:[]),
      [0,0],[0,-10],[0,-22],[side,0],[-side,0],[side,-14],[-side,-14],
      [0,40],[side,37],[-side,37],[width+6,12],[-width-6,12],[0,58]
    ]:geography?[
      [0,0],[0,-31],[0,22],[24,0],[-24,0],[24,-24],[-24,-24],[0,-53],[0,47]
    ]:entry?[
      [0,0],[-dx,-dy],[-dx-24,0],[-dx+24,0],[0,-24],[0,24],[-18,-12],[18,12],[-dx-16,-dy],[-dx+16,-dy],
      [0,-49],[0,49],[-22,-28],[22,28],[-18,16],[18,-16],[0,-76],[0,76]
    ]:overviewRiver?[
      [0,0],[0,17],[0,-17],[15,0],[-15,0],[0,34],[0,-34],[15,22],[-15,22],
      [15,-22],[-15,-22],[25,38],[-25,38],[25,-38],[-25,-38],[0,60],[0,-60]
    ]:[[0,0],[0,-24],[0,24],[-18,0],[18,0],[0,-49],[0,49],[-22,-28],[22,28],[0,-76],[0,76]];
    const [top,bottom]=compact?[Math.max(8,caption+8),h-8]:[64,h-73];
    const choices=shifts.map(([ox,oy])=>[clamp(px+ox,7,w-width-7),clamp(py+oy,top,bottom-height)]);
    const box=stableLabelBox(node,x,y,[7,w-7],[top,bottom],width,height,occupied,bank?3:compactSection.matches?8:5,choices);
    node.hidden=!box;
    if(!box) continue;
    placeMapLabel(node,coords,x,y,box.left,box.top);
    occupied.push(box);
  }
}
function updateLabelZoomBands(zoom){
  const cuts=[1.65,2.8,4.6];
  if(!labelLayoutReady){
    overviewPinTier=cuts.filter(cut=>zoom>=cut).length;
    wideRegionLabels=zoom<=2.9;
    return true;
  }
  const previous=overviewPinTier,wide=wideRegionLabels;
  while(overviewPinTier<cuts.length&&zoom>=cuts[overviewPinTier]*1.04) overviewPinTier++;
  while(overviewPinTier>0&&zoom<cuts[overviewPinTier-1]*.96) overviewPinTier--;
  if(zoom>3.02) wideRegionLabels=false;
  else if(zoom<2.78) wideRegionLabels=true;
  return previous!==overviewPinTier||wide!==wideRegionLabels;
}
const mobileViewButtons=[...root.querySelectorAll('.mobile-map-switch button[data-mobile-view]')];
const mobileReadingButton=mobileViewButtons.find(button=>button.dataset.mobileView==='reading');
const readingPanel=root.querySelector('#ha-reading-panel');
// A hidden mobile panel has no scroll box. Apply its destination when shown.
let pendingPanelScroll=null;
function positionReadingPanel(top){
  if(compactSection.matches&&mapView.dataset.mobileView!=='reading'){
    pendingPanelScroll=top;
    return;
  }
  readingPanel.scrollTop=top;
  pendingPanelScroll=null;
}
function setMobileView(view){
  const changed=mapView.dataset.mobileView!==view;
  // History may be saved after the reader switches to the map. Capture the
  // last visible paragraph before display:none makes scrollTop read as zero.
  if(view==='map'&&compactSection.matches&&mapView.dataset.mobileView==='reading'&&readingPanel.clientHeight){
    pendingPanelScroll=readingPanel.scrollTop;
  }
  mapView.dataset.mobileView=view;
  const reading=compactSection.matches&&view==='reading';
  scene.inert=reading;
  readingPanel.inert=compactSection.matches&&!reading;
  syncOverviewReturn();
  for(const button of mobileViewButtons){
    button.setAttribute('aria-pressed',String(button.dataset.mobileView===view));
  }
  syncFullscreen();
  if(pendingPanelScroll!==null&&(reading||!compactSection.matches))positionReadingPanel(pendingPanelScroll);
  if(changed&&compactSection.matches&&!navigationInProgress) uiMotion.page(!reading);
}
for(const button of mobileViewButtons){
  button.addEventListener('click',event=>{
    setMobileView(button.dataset.mobileView);
    if(!event.detail&&button===mobileReadingButton&&!readingPanel.scrollTop) title.focus({preventScroll:true});
    scheduleNavigationSnapshot();
  });
}
function scrollToMapOnMobile(){
  setMobileView('map');
  if(compactSection.matches&&atlasScrollTop()) scrollAtlasTo(0);
}
function showMountainRange(id,segmentId=null){
  if(!Object.hasOwn(mountainRanges,id)) return;
  if(!navigationInProgress) return navigateAtlas(()=>showMountainRange(id,segmentId));
  const entry=mountainRanges[id];
  const anchor=segmentId&&entry.focus?.id===segmentId&&entry.anchors.find(([name])=>name===entry.focus.anchor);
  const yaw=state.ridge===id?camera.yaw:entry.center[3];
  openMap();
  clearLandmarkGroup();
  state.preview=null;
  state.mode='story';
  state.story='overview';
  state.ridge=id;
  state.rangeSegment=anchor?segmentId:null;
  state.area=demSource['range-'+id]?'range-'+id:id==='qionglai'?'siguniang':'regional';
  if(state.area.startsWith('range-')) terrainLayerReady(state.area);
  state.extent=false;
  state.indexRiver=state.reach=null;
  state.place=null;
  state.river='all';
  renderDetails();
  if(anchor) fly([...uv(anchor[1],anchor[2]),8.4,yaw],!root.hasAttribute('data-atlas-loading'),57,900,true);
  else frameMap(rangePosition(id));
  scrollToMapOnMobile();
}
function rangeKeySpot(entry){
  if(entry.spot!==undefined) return entry.anchors[entry.spot];
  const [lon,lat]=geographicPlaces[entry.place];
  const distance=anchor=>(anchor[1]-lon)**2+(anchor[2]-lat)**2;
  return entry.anchors.reduce((best,anchor)=>distance(anchor)<distance(best)?anchor:best);
}
const rangeLandmarks={
  '雅拉雪山':'yala','贡嘎山':'gongga','雀儿山':'chola','格聂峰':'genie',
  '卡瓦格博':'kawagebo','嘎娃嘎普峰':'gawagapu','雪宝顶':'xuebaoding','黄龙沟':'huanglong',
  '四姑娘山 · 幺妹峰':'siguniang','双桥沟':'shuangqiao','白马雪山 · 扎拉雀尼':'baima'
};
function focusRangeSpot(id,anchor=rangeKeySpot(mountainRanges[id])){
  const [name]=anchor;
  if(rangeLandmarks[name]){
    showPlace(rangeLandmarks[name]);
    return;
  }
  const focus=mountainRanges[id].focus;
  if(name===focus?.anchor) showMountainRange(id,focus.id);
}

function renderPlaceFacts(place){
  // Restore the shared live region before replacing the previous destination.
  if(placeFacts.contains(description)) descriptionHome.after(description);
  delete placeFacts.dataset.kind;
  placeFacts.hidden=!place;
  placeFacts.replaceChildren();
  if(!place) return;
  const [name,basin,note,range]=landmarkGeography[place]||[places[place][0]];
  const kind=places[place][1]==='site'&&landmarkCategories[place].includes('viewpoint')?'viewpoint':places[place][1];
  placeFacts.dataset.kind=kind;
  const elevation=listedElevation(place)||gridElevation(place,kind);
  if(elevation) placeFacts.append(elevationFigure(elevation));
  const identity=document.createElement('div');
  identity.className='place-geography';
  // Plain geographic names are already in the eyebrow. Keep interactive
  // range names here, beside the location they describe.
  if(range){
    const label=makeRangeButton(range,'inline');
    label.textContent=name;
    identity.append(label);
  }
  for(const line of [basin,peakElevations[place]?'':note].filter(Boolean)){
    const paragraph=document.createElement('p');
    paragraph.textContent=line;
    identity.append(paragraph);
  }
  if(identity.childElementCount) placeFacts.append(identity);
  placeFacts.append(description);
  renderStationPhotos(place);
  addConnections(place);
  addNearbyLandmarks(place);
}
const readingCover=root.querySelector('.reading-cover');
const chapterCovers={overview:null,relief:'gongga'};
let currentCover;

function updateOverviewPlate(){
  const plate=root.querySelector('.reading-header .plate');
  const overview=state.mode==='story'&&!state.ridge&&state.story==='overview';
  if(!overview){
    if(plate.parentElement.contains(description)) descriptionHome.after(description);
    plate.replaceChildren();
    return;
  }
  const reach=riverReachFor(state.reach,state.indexRiver);
  const id='yangtze-first-bend';
  const key=reach?.to||id;
  if(plate.childElementCount&&plate.dataset.cover===key) return;
  plate.replaceChildren();
  plate.dataset.cover=key;
  // The question belongs with its heading, before the photograph and map action.
  plate.before(description);
  const data=landmarkPhotographs[key]||satellitePlate(key);
  /* @mobile if(!data||offlineMissingPhoto(key))return; */
  const figure=photoFigure(data,null,null,'lazy');
  const caption=figure.querySelector('figcaption');
  const observation=document.createElement('span');
  observation.textContent=data.caption+'。';
  const credit=caption.querySelector('a');
  if(data.satellite){
    const detail=reach?' · '+satelliteData[satellitePlates[key].tile].step+' 米':'';
    credit.textContent='卫星图 · '+data.author+detail;
  }else{
    credit.textContent+=' · '+data.takenOn+photoCopyNote(data);
  }
  credit.setAttribute('aria-label','原图出处 · '+credit.textContent);
  caption.replaceChildren(observation,credit,' · ',caption.querySelector('a:last-of-type'));
  const visit=makeButton(key,'list');
  visit.textContent='在地图上看'+(reach?.labels[1]||'石鼓 · 长江第一湾');
  plate.append(figure,visit);
}

function updateReadingCover(){
  updateOverviewPlate();
  const key=state.ridge?null:state.mode==='story'?chapterCovers[state.story]:null;
  if(currentCover===key) return;
  currentCover=key;
  const cover=imageFigure(key);
  readingCover.replaceChildren(...(cover?[cover]:[]));
  readingCover.hidden=!cover;
}

function renderAtlasArticle(story,place){
  const host=root.querySelector('#ha-knowledge');
  host.replaceChildren();
  const article=atlasArticles[story];
  host.hidden=!place&&!article;
  if(host.hidden) return;
  if(place){
    if(place==='gongga'){
      const observe=document.createElement('section');
      observe.className='article-passage observation';
      observe.innerHTML='<h2>一座山，两条冰川谷</h2><p>贡嘎山东坡有两条相邻的山谷，北边是燕子沟，南边是海螺沟，中间隔着一道山脊。顺着山谷往下看，高处连成一片的冰雪渐渐收窄，各伸出一条冰舌。</p>';
      host.append(observe);
      /* @mobile if(offlineStalePlaces.has(place))observe.remove(); */
    }
    const addition=catalogAdditions[place];
    let references;
    if(addition){
      references=document.createElement('footer');
      references.className='article-references';
      const heading=document.createElement('h2');
      heading.textContent='资料来源';
      const label=addition.source.includes('openstreetmap.org')?'OpenStreetMap · 地图定位':
        addition.source.includes('earth-search.aws.element84.com')?'Sentinel-2 · 地标所在图幅':addition.name+' · 地理资料';
      references.append(heading,sourceReference(addition.source,label));
      if(addition.backgroundSource){
        const background=addition.backgroundLabel||(addition.backgroundSource.includes('earth-search.aws.element84.com')?
          'Sentinel-2 · 地标所在图幅':addition.backgroundSource.includes('openstreetmap.org')?'OpenStreetMap · 地图定位':'地理资料');
        references.append(sourceReference(addition.backgroundSource,background));
      }
      if(addition.travelRole){
        references.append(sourceReference(addition.travelSource,addition.travelLabel||addition.travelRole));
      }
    }else{
      const image=satelliteData['core-'+place];
      const keys={gongga:['officialPeak','climate'],tiger:['tiger','dryValley'],siguniang:['officialPeak'],salt:['people'],hailuo:['ice']};
      references=referenceList(keys[place]||[]);
      const link=document.createElement('a');
      /* @web */
      link.href=image.source;
      /* @end-web */
      /* @mobile offlineCredit(link,image.source); */
      link.textContent='Sentinel-2 · 地标所在图幅 · '+image.acquired;
      references.append(link);
      /* @mobile if(offlineExpired.has(image.source))link.remove(); */
    }
    const photos=stationPhotos(place).references;
    if(photos.length){
      const heading=references.querySelector('h2');
      heading.textContent='照片与资料来源';
      appendPhotoSources(references,photos,null,heading.nextSibling);
    }
    host.append(references);
    return;
  }
  if(story==='overview'){
    const guide=document.createElement('section');
    guide.id='ha-river-guide';
    guide.className='article-passage overview-guide';
    guide.innerHTML='<h2></h2><p></p>';
    appendGeographyGuide(guide);
    const reach=riverReachFor(state.reach,state.indexRiver);
    if(reach){
      guide.querySelector('h2').textContent='七脉六江';
      guide.querySelector('p').remove();
      const references=document.createElement('footer');
      references.className='article-references';
      const heading=document.createElement('h2');
      heading.textContent='资料来源';
      references.append(heading);
      for(const [i,key] of [reach.from,reach.to].entries()){
        const place=catalogAdditions[key];
        references.append(sourceReference(place.backgroundSource||place.source,reach.labels[i]+' · 地理资料'));
      }
      host.append(guide,references);
      return;
    }
    const landmark=document.createElement('section');
    landmark.className='featured-landmark';
    landmark.innerHTML='<p class="tag">代表地标</p><h2>贡嘎山</h2><p>大雪山主峰 · 7508.9 米</p>';
    const visit=makeButton('gongga','list');
    visit.classList.add('primary');
    visit.textContent='查看卫星近景';
    visit.setAttribute('aria-label','查看贡嘎山卫星近景');
    landmark.append(visit);

    const narrative=document.createElement('div');
    narrative.innerHTML='<section class="article-passage"><h2>三条江的下游</h2><p>金沙江是长江的上游。从石鼓往下，江水绕过几道山岭，转向东流，最后随长江流入东海。西边的两条江继续向南。澜沧江出境后叫湄公河，流入南海。怒江出境后叫萨尔温江，流入安达曼海。</p></section>';
    guide.querySelector('h2').textContent='横穿七脉六江';
    guide.querySelector('p').textContent='横断山脉位于青藏高原东南缘，纵贯川西、藏东南和滇西北。山岭大多南北延伸，江水沿着岭间的河谷不断下切。从金沙江往东，翻过沙鲁里山，下到雅砻江边，隔江就是大雪山。主峰贡嘎山的东坡上，积雪在高处压实成冰。冰川顺着海螺沟缓缓下移，冰舌一直伸到两侧的森林之间。';
    const scope=document.createElement('details');
    scope.innerHTML='<summary>地图范围与划分依据</summary>';
    const bounds=document.createElement('p');
    bounds.textContent=article.sections[0][1];
    scope.append(bounds);
    appendResearchExtent(scope);
    host.append(narrative,guide,landmark,scope,referenceList(article.references));
    /* @mobile filterOfflineOverview(narrative,guide,landmark,scope); */
    return;
  }
  article.sections.forEach(([name,copy],index)=>{
    const section=document.createElement('section');
    section.className='article-passage';
    const heading=document.createElement('h2'); heading.textContent=name;
    const paragraph=document.createElement('p');
    paragraph.textContent=copy;
    section.append(heading,paragraph);host.append(section);

    if(index===article.imageAfter&&article.image!==currentCover){
      const photo=imageFigure(article.image);
      if(photo) host.append(photo);
    }
  });
  host.append(referenceList(article.references));
}

const mapView=root.querySelector('#ha-map-view');
const columnView=root.querySelector('#ha-column-view');
/* @include-line content/sight-profiles.js */
/* @include content/column-library.js */
/* @include content/column-photo-links.js */
/* @mobile filterOfflineColumns(); */
const legacyTopics={climate:'ranges',conservation:'rivers'};
const columnTopics=Object.keys(columnLibrary);
const columnHeading=root.querySelector('#ha-column-title');
const columnNav=columnView.querySelector('.column-library-topics');
const columnDirectory=columnView.querySelector('.column-library');
const columnDirectoryHeading=root.querySelector('#ha-column-library-title');
const columnArticleList=root.querySelector('#ha-column-articles');
const columnHero=columnView.querySelector('.column-hero');
const columnContent=columnView.querySelector('.column-content');
const columnRelated=columnView.querySelector('.column-related');
const columnRelatedList=root.querySelector('#ha-column-related-articles');
const columnDirectoryLink=root.querySelector('#ha-column-directory-link');
const columnExample=root.querySelector('#ha-column-map-example');
const columnOutline=root.querySelector('#ha-column-outline');
const articlesById=new Map(),articlesByPlace=new Map();
for(const topic of columnTopics){
  for(const article of columnLibrary[topic].articles){
    articlesById.set(article.id,{topic,article});
    for(const place of article.entry) articlesByPlace.set(place,[topic,article.id]);
  }
}
let columnTopic=columnTopics[0];
let columnArticle=null;
let columnSection=null;

function columnRoute(topic,article,section){
  const params=new URLSearchParams({topic});
  if(article) params.set('article',article);
  if(article&&section) params.set('section',section);
  return '#'+params.toString();
}

function handleAtlasLink(event,activate){
  if(event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.defaultPrevented) return;
  event.preventDefault();
  activate();
}

function columnEntry(topic,article){
  const row=document.createElement('li');
  const link=document.createElement('a');
  link.href=columnRoute(topic,article.id);
  link.className='column-entry';
  link.addEventListener('click',event=>handleAtlasLink(event,()=>openColumn(topic,article.id)));
  const heading=document.createElement('h3');
  heading.textContent=article.title;
  const summary=document.createElement('p');
  summary.textContent=article.summary;
  const arrow=document.createElement('span');
  arrow.className='column-entry-arrow';
  arrow.setAttribute('aria-hidden','true');
  arrow.textContent='→';
  link.append(heading,summary,arrow);
  row.append(link);
  return row;
}

function compatibleTopic(key){
  if(Object.hasOwn(columnLibrary,key)) return key;
  return Object.hasOwn(legacyTopics,key)?legacyTopics[key]:null;
}

for(const key of columnTopics){
  const link=document.createElement('a');
  link.href=columnRoute(key);
  link.dataset.column=key;
  link.textContent=columnLibrary[key].title;
  link.addEventListener('click',event=>handleAtlasLink(event,()=>openColumn(key)));
  columnNav.append(link);
}

function highlightBrowseMode(){
  root.dataset.view=state.mode;
  root.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===(columnView.hidden?state.mode:'columns'))));
}

function openMap(){
  if(columnView.hidden) return false;
  delete root.dataset.journal;
  root.removeAttribute('data-long-read');
  mapView.hidden=false;
  columnView.hidden=true;
  const view=rendererCache.get(canvas);
  if(view) view.modelBlend=view.modelScale=undefined;
  highlightBrowseMode();
  scrollAtlasTo(0);
  syncFullscreen();
  queueRender();
  return true;
}

function focusColumnSection(index,animate){
  const section=index&&root.querySelector('#ha-column-section-'+index);
  if(!section) return;
  columnOutline.querySelectorAll('a').forEach(link=>{
    if(link.dataset.section===index) link.setAttribute('aria-current','location');
    else link.removeAttribute('aria-current');
  });
  section.focus({preventScroll:true});
  section.scrollIntoView({block:'start',behavior:animate&&!motion.matches?'smooth':'instant'});
}

function openColumn(key,articleId,sectionId){
  const topicKey=compatibleTopic(key);
  const topic=columnLibrary[topicKey];
  if(!topic) return;
  if(!navigationInProgress) return navigateAtlas(()=>openColumn(topicKey,articleId,sectionId));

  const article=topic.articles.find(item=>item.id===articleId);
  columnTopic=topicKey;
  columnArticle=article?.id||null;
  if(article && String(sectionId)==='3' && article.sections.length===2) sectionId='2';
  columnSection=article&&/^[1-9]\d*$/.test(sectionId)&&Number(sectionId)<=article.sections.length?String(sectionId):null;
  if(flight){finishFlight();queueRender()}
  displayJournal();
  highlightBrowseMode();
  syncFullscreen();
  for(const link of columnNav.querySelectorAll('[data-column]')){
    if(link.dataset.column===topicKey) link.setAttribute('aria-current','true');
    else link.removeAttribute('aria-current');
  }
  const activeTopic=columnNav.querySelector('[aria-current]');
  const navBounds=columnNav.getBoundingClientRect();
  const topicBounds=activeTopic.getBoundingClientRect();
  if(topicBounds.left<navBounds.left||topicBounds.right>navBounds.right){
    columnNav.scrollLeft+=(topicBounds.left+topicBounds.right-navBounds.left-navBounds.right)/2;
  }

  columnDirectory.hidden=Boolean(article);
  columnHero.hidden=columnContent.hidden=!article;
  if(!article){
    columnDirectoryHeading.textContent=topic.title;
    columnArticleList.replaceChildren(...topic.articles.map(item=>columnEntry(topicKey,item)));
    scrollAtlasTo(0);
    columnDirectoryHeading.focus({preventScroll:true});
    return;
  }

  columnDirectoryLink.href=columnRoute(topicKey);
  root.querySelector('#ha-column-topic').textContent=topic.title;
  setArticleHeading(columnHeading,article.title);
  root.querySelector('#ha-column-deck').textContent=article.summary;
  const cover=root.querySelector('#ha-column-cover');
  const image=article.image?imageFigure(article.image):null;
  cover.replaceChildren(...(image?[image]:[]));
  cover.hidden=!image;

  const body=root.querySelector('#ha-column-body');
  body.replaceChildren();
  columnOutline.replaceChildren();
  const photos=[];
  article.sections.forEach(([heading,copy],index)=>{
    const id=String(index+1);
    const section=document.createElement('section');
    section.className='column-section';
    section.id='ha-column-section-'+id;
    section.tabIndex=-1;
    const title=document.createElement('h2');
    title.textContent=heading;
    section.append(title);
    for(const paragraphText of Array.isArray(copy)?copy:[copy]){
      const paragraph=document.createElement('p');
      paragraph.textContent=paragraphText;
      section.append(paragraph);
    }
    const plate=article.fieldPhotos?.[id];
    if(plate){
      const frames=plate.satellite?[satellitePlate(plate.satellite)]:
        [{...landmarkPhotographs[plate.key],caption:plate.caption}];
      if(plate.earlier)frames.unshift(landmarkPhotographs[plate.earlier]);
      if(plate.compare) frames.push(satellitePlate(plate.compare));
      for(const data of frames){
        /* @mobile if(!data?.src)continue; */
        const photo=photoFigure(data,null,null,'lazy');
        photo.classList.add('field-photo');
        section.append(photo);
      }
    }
    const reference=article.fieldReferences?.[id];
    const sectionPhotos=reference?(landmarkExternalPhotos[reference[0]]||[])
      .filter(photo=>photo.role===reference[1]):[];
    const illustration=columnPhotoLinks[article.id]?.[id];
    if(illustration)sectionPhotos.push(illustration);
    const annotated=sectionPhotos.map(photo=>({...photo,section:index+1}));
    photos.push(...annotated);
    appendPhotoSources(section,annotated.filter(photo=>photo.reader));
    if(article.angquFigure?.section===index+1) section.append(angquFigure(article.angquFigure));
    if(article.fieldProfile?.section===index+1) section.append(sightProfileFigure(article.fieldProfile));
    if(article.fieldChart?.section===index+1) section.append(fieldChartFigure(article.fieldChart));
    const observation=articleObservations[article.id]?.[id];
    if(observation){
      const inset=document.createElement('div');
      inset.className='continue-trip map-observation';
      const [target,label,hint,view]=observation;
      const cue=document.createElement('p');
      cue.textContent=hint;
      const link=tripButton([target,label,view]);
      link.textContent='地图观察 · '+link.textContent;
      inset.append(cue,link);
      section.append(inset);
    }
    const outline=document.createElement('a');
    outline.href=columnRoute(topicKey,article.id,id);
    outline.dataset.section=id;
    outline.textContent=heading;
    outline.addEventListener('click',event=>handleAtlasLink(event,()=>navigateAtlas(()=>{
      columnSection=id;
      focusColumnSection(id,true);
    })));
    columnOutline.append(outline);
    body.append(section);
  });

  const sourceList=root.querySelector('#ha-column-source');
  sourceList.replaceChildren();
  const photoUrls=new Set(photos.map(photo=>photo.url));
  const articleLabels=new Map();
  for(const [label,url] of article.sources){
    if(photoUrls.has(url)){
      articleLabels.set(url,label);
      continue;
    }
    sourceList.append(sourceReference(url,label,true));
  }
  appendPhotoSources(sourceList,photos.filter(photo=>!photo.reader),articleLabels);
  const place=Object.hasOwn(places,article.place)?article.place:null;
  columnExample.hidden=!place||state.place===place||
    Object.values(articleObservations[article.id]||{}).some(([target])=>target===place);
  if(place){
    columnExample.href='#'+new URLSearchParams({place});
    columnExample.dataset.place=place;
    columnExample.textContent='在地图上看'+places[place][0];
  }
  const related=(article.related||[]).map(id=>articlesById.get(id));
  columnRelated.hidden=!related.length;
  columnRelatedList.replaceChildren(...related.map(item=>columnEntry(item.topic,item.article)));

  if(columnSection) focusColumnSection(columnSection,false);
  else {
    scrollAtlasTo(0);
    columnHeading.focus({preventScroll:true});
    if(compactSection.matches&&columnHeading.matches(':focus-visible')) columnHeading.scrollIntoView({block:'nearest'});
  }
}

columnDirectoryLink.addEventListener('click',event=>handleAtlasLink(event,()=>openColumn(columnTopic)));
columnExample.addEventListener('click',event=>handleAtlasLink(event,()=>{
  if(Object.hasOwn(places,columnExample.dataset.place)) showPlace(columnExample.dataset.place);
}));

const placeQuery=root.querySelector('#ha-place-query');
const placeCount=root.querySelector('#ha-place-count');
const searchClear=root.querySelector('.atlas-search-clear');
const searchEmpty=root.querySelector('.atlas-empty');
/* @include src/map/groups.js */
const previewPin=document.createElement('span');
previewPin.className='pin atlas-preview-pin';
previewPin.hidden=true;
/* @include src/map/directory.js */
// Old shared reference links still resolve; the directory no longer has a second search.
function referencePreviewById(id){
  const extent=researchAreaAnchors.find(([direction])=>id==='preview-extent-'+direction);
  if(extent){
    const [direction,,point,name]=extent;
    return {id,name,point,region:'研究区'+direction+'参照点',source:sources.limits[1]};
  }
  const parts=/^preview-([a-z]+)-(\d+)$/.exec(id);
  if(!parts||!Object.hasOwn(mountainRanges,parts[1])) return null;
  const range=mountainRanges[parts[1]],anchor=range.anchors[Number(parts[2])];
  if(anchor?.[3]!=='site') return null;
  return {id,name:anchor[0],point:anchor.slice(1,3),region:range.name+'代表岭段的参照点',source:range.links[0]?.[1]};
}

function showReferencePreview(candidate){
  if(!candidate?.point?.every(Number.isFinite)) return;
  if(!navigationInProgress) return navigateAtlas(()=>showReferencePreview(candidate));
  openMap();
    clearLandmarkGroup();
  state.mode='places';
  state.place=null;
  state.ridge=null;
  state.preview=candidate;
  state.extent=false;
  state.indexRiver=state.reach=null;
  state.area='regional';
  state.river='all';
  renderDetails();
  fly([...uv(...candidate.point),3.8,0],true,67);
  scrollToMapOnMobile();
}

function renderReferencePreview(){
  const candidate=state.preview;
  tag.textContent='参考定位'+(candidate.region?' / '+candidate.region:'');
  setGeographicText(title,candidate.name);
  description.textContent='图钉标示大致位置。';
  renderAtlasArticle(null,null);
  if(candidate.source?.startsWith('https://')){
    const source=sourceReference(candidate.source,'参考定位资料');
    const reading=root.querySelector('#ha-knowledge');
    reading.hidden=false;
    reading.append(source);
  }
  previewPin.textContent=candidate.name;
  pinHost.append(previewPin);
  action.textContent='打开地标目录';
  syncChapter();
}

/* @include src/sound.js */
/* @include src/state.js */
  const satelliteDirectory=root.querySelector('.satellite-directory');

  function landmarkDistance(first,second){
    return surfaceDistance(geographicPlaces[first],geographicPlaces[second]);
  }

  const shortName={yuzixi:'鱼子西',chola:'雀儿山主峰',dagu:'达古17号冰川','jiuzhai-five-color':'九寨五彩池',
    'huanglong-five-color':'黄龙五彩池','yading-five-color':'亚丁五色海','shangrila-town':'稻城香格里拉镇'};
  function mapPlaceName(id,name){
    return shortName[id]||name.split(' · ').at(-1);
  }
  function renderDetails(){
    syncExplorationExits();
    action.hidden=false;
    highlightBrowseMode();
    updateViewpointUI();
    updateSaddleUI();
    syncGroupUI();
    updatePlaceLocator();
    root.dataset.chapter=state.mode==='story'&&!state.ridge?state.story:'';
    updateReadingCover();
    renderPlaceFacts(state.mode==='places'?state.place:null);
  root.querySelectorAll('[data-story]').forEach(button=>button.setAttribute('aria-pressed',String(state.mode==='story' && button.dataset.story===state.story)));
    const browsing=state.mode==='places'&&!state.place&&!state.preview&&!state.group;
    const showingPlace=state.mode==='places'&&Boolean(state.place);
    setMobileView(browsing?'reading':'map');
    root.querySelector('.place-directory').hidden=!browsing;
    satelliteDirectory.hidden=true;
    root.querySelector('.mobile-reading-actions').hidden=!overviewScene();
    const railTitle=root.querySelector('#ha-mobile-place-type');
    const locationName=groupCloseup()?.label||state.preview?.name||
      (showingPlace&&places[state.place][0])||landmarkGroups[state.group]?.title||'全部地标';
    railTitle.textContent=selectedGroup()&&!state.groupMember
      ?groupDestination(state.group):mapPlaceName(state.place||groupCloseup()?.id,locationName);
    /* @mobile if(selectedGroup()&&state.groupMember&&!groupCloseup()&&!showingPlace&&!state.preview){
      railTitle.textContent=groupDestination(state.group);
    } */
    railTitle.title=locationName;
    filter.hidden=stopList.hidden=root.querySelector('#ha-place-count').hidden=!browsing;
    positionReadingPanel(0);
    pinHost.replaceChildren();
    stopList.replaceChildren();
    prepareRangeMarkers();
    sectionLaunch.hidden=!overviewScene();
    extentButton.hidden=!overviewScene();
    extentButton.setAttribute('aria-pressed',String(state.extent));
    if(!overviewScene()) setRidgeSection(false);
    if(state.ridge){
      const entry=mountainRanges[state.ridge];
      const focus=rangeSegment();
      tag.textContent=focus?focus.parent+' · '+focus.caption:entry.segment;
      setGeographicText(title,(focus||entry).name);
      description.textContent=(focus||entry).lead;
      const reading=root.querySelector('#ha-knowledge');
      reading.hidden=false;
      reading.replaceChildren();
      appendRangeReading(reading,state.ridge);
      const [spotName]=rangeKeySpot(entry);
      action.textContent=rangeLandmarks[spotName]?'进入'+spotName+'卫星近景':'聚焦'+spotName;
      syncChapter();
      return;
    }
    if(state.mode==='story'){
      const [label,,,,cta]=chapters[state.story];
      const reach=state.indexRiver&&riverReachFor(state.reach,state.indexRiver);
      const article=reach||atlasArticles[state.story];
      tag.textContent=reach?(reach.name||riverNames[reach.river]):label;
      if(reach) setGeographicText(title,article.title);
      else title.textContent=article.title;
      // Start the second sentence of the overview on its own line.
      const pause=article.lead.indexOf('。')+1;
      if(!reach&&state.story==='overview'&&pause&&pause<article.lead.length){
        description.replaceChildren(article.lead.slice(0,pause),document.createElement('br'),article.lead.slice(pause));
      }else description.textContent=article.lead;
      renderAtlasArticle(state.story,null);
      action.textContent=state.story==='overview'?'继续阅读三江并流':cta;
      if(reach)action.hidden=true;
      syncChapter();
      if(state.story==='rivers'){
        action.hidden=true;
        updateRiverReading();
      }
      if(overviewScene()&&!state.extent){
        const representative=['gongga','siguniang','kawagebo','milk','tiger'];
        for(const id of [...representative,...Object.keys(places).filter(id=>!representative.includes(id))]){
          const button=makeButton(id,'pin');
          button.dataset.overviewTier=representative.includes(id)?'1':['peak','lake','ice'].includes(places[id][1])?'2':'3';
          button.hidden=true;
          pinHost.append(button);
        }
      }
      return;
    }
    if(state.group){
      closeupAnchor.hidden=true;
      pinHost.append(closeupAnchor);
      renderGroupReading();
      syncChapter();
      return;
    }
    if(state.preview){
      renderReferencePreview();
      return;
    }
    if(browsing) renderLandmarkDirectory();
    else if(state.place){
      closeupAnchor.hidden=true;
      pinHost.append(closeupAnchor);
    }
    if(!state.place){
      tag.textContent='地标探索';
      title.textContent='在地图上选一处';
      description.textContent='按类别浏览，或搜索地名。';
      renderAtlasArticle(null,null);
      action.textContent='回到地图导览';
      syncChapter();
      return;
    }
    const [name,,,,body,related]=places[state.place];
    const [area,,,range]=landmarkGeography[state.place]||[];
    setPlaceEyebrow(tag,landmarkCategoryText(state.place),name,range?null:area);
    setGeographicText(title,name);
    description.textContent=geoPlaceNarrative[state.place]||body;
    renderAtlasArticle(related,state.place);
    const article=placeArticle(state.place);
    action.hidden=!!placeConnections[state.place]||!article;
    if(article)action.textContent='专题 · '+columnLibrary[article[0]].articles.find(a=>a.id===article[1]).title;
    syncChapter();
  }
  function showStory(key){
    if(!['overview','relief','rivers'].includes(key)){
      if(compatibleTopic(key)){openColumn(key);return;}
      key='overview';
    }
    if(!navigationInProgress) return navigateAtlas(()=>showStory(key));
    openMap();
    clearLandmarkGroup();
    state.preview=null;
    state.area='regional';
    state.mode='story';
    state.story=key;
    state.ridge=null;
    state.extent=false;
    state.indexRiver=state.reach=null;
    state.amount=key==='ice'?0:.5;
    state.river='all';
    state.place=null;
    state.passView=null;
    renderDetails();
    frameMap(chapters[key][7]);
    scrollToMapOnMobile();
  }
  function groupLocation(){
    const member=selectedGroupMember();
    return member?groupMemberPoint(member):geographyOfGroup(selectedGroup()).center;
  }
  function placeRegionCamera(id){
    const point=id?geographicPlaces[id]:groupLocation();
    const [u,v]=uv(...point);
    // Keep individual pins clear of the controls on narrow maps.
    // Keep the same regional scale and the original group overview framing.
    const individual=id||selectedGroupMember();
    const horizontal=individual?clamp((canvas.clientWidth-390)/300,0,.6):.6;
    const vertical=individual?clamp((canvas.clientHeight-180)/300,0,.6):.6;
    const cx=startU*horizontal+u*(1-horizontal),cz=startV*vertical+v*(1-vertical);
    const center=coords(region.x0+(region.x1-region.x0)*cx,region.z0+(region.z1-region.z0)*cz);
    const zoom=fitMapPoints([point],center,0,82,1.04,{vertical:overviewVertical,padX:58,padY:88});
    return [cx,cz,zoom,0];
  }
  function placeLocalArea(id,relation=null){
    if(relation?.area) return relation.area;
    const candidate=closeupForPlace[id]||areaForPlace[id];
    const bounds=candidate&&demSource[candidate]?.bounds;
    const point=geographicPlaces[id];
    const covered=bounds&&point&&point[0]>=bounds[0]&&point[1]>=bounds[1]&&point[0]<=bounds[2]&&point[1]<=bounds[3]&&satelliteData[candidate];
    return covered?candidate:'regional';
  }
  function currentPlaceScale(map=state){
    return map.placeContext?'region':'local';
  }
  function locatorLandmarkId(){
    const member=groupCloseup();
    const id=state.place||member?.place||member?.id;
    return nearbyPoints.has(id)?id:null;
  }
  function setLocatorScale(scale){
    if(!state.place&&!selectedGroup()) return;
    const global=scale==='region';
    if(!global&&!state.placeContext) return;
    // Entering the global view always uses its default frame. A history
    // return instead restores the camera saved by navigateAtlas.
    const resetting=global&&state.placeContext;
    if(global&&!resetting){
      state.localPose=currentMapPose();
      if(selectedGroup()&&!selectedGroupMember()){
        state.localPose.groupSlots=Array.from(groupMarkers,([id,node])=>[id,markerSlots.get(node)]);
      }
    }
    state.placeContext=global;
    if(!resetting) state.locatorLayout=null;
    if(state.place){
      state.area=placeLocalArea(state.place,scale==='local'&&state.placeRelation&&currentViewpoint());
      updateViewpointUI();
    }
    updateSaddleUI();
    updatePlaceLocator();
    if(global){
      fly(placeRegionCamera(state.place),true,82,resetting?560:1050,true);
      if(resetting&&flight&&locatorNeighbors&&!locatorNeighbors.layer.hidden) flight.locatorReset=true;
      else state.locatorLayout=null;
    }else if(state.localPose){
      flyToSavedPose(state.localPose.camera,state.localPose.vertical);
      if(state.localPose.groupSlots){
        if(flight) flight.groupSlots=state.localPose.groupSlots;
        else restoreGroupSlots(state.localPose.groupSlots);
      }
    }else if(state.place){
      setPlaceScope();
    }else{
      const local=groupPose(state.group,selectedGroupMember(),state.groupDetail,state.groupDirection);
      fly(local.values,true,local.angle,1050,true);
    }
    if(flight&&global&&!resetting){
      // Keep the departing relief while it is still large on screen. An
      // immediate return to the regional DEM would flatten the whole valley.
      const detail=rendererCache.get(canvas)?.detail;
      if(detail&&detail!==region){
        flight.departure={area:detail.id};
        flight.departureCutoff=3;
      }
    }
    saveNavigationSnapshot();
  }
  function setPlaceScope(previous=null,departure=null,continuation=null){
    const id=state.place;
    state.placeContext=false;
    const relation=state.placeRelation&&currentViewpoint();
    state.area=placeLocalArea(id,relation);
    updateViewpointUI();
    updateSaddleUI();
    const saddle=state.passView==='saddle';
    const view=relation?viewpointPose(id,relation):
      Object.hasOwn(passSaddles,id)&&!continuation?saddlePose(id,saddle):null;
    const values=view?.values||placeCamera(id);
    if(state.area==='regional'&&!view) values[2]=Math.min(values[2],7.5);
    const carry=continuation&&!view;
    if(carry) values[3]=continuation.yaw;
    // Keep the incoming bearing. A lower pitch separates the summit from its back slope.
    const angle=view?.angle??placeViewingAngles[id]??(id==='gongga'?31:carry?clamp(continuation.angle,35,50):defaultViewingAngle());
    // Begin fetching the chosen area before zoom crosses the detail threshold.
    // A direct overview/search entry has no previous landmark.
    if(state.area.startsWith('close-')) terrainLayerReady(state.area);
    const change=previous&&previous!==id;
    const distance=change?landmarkDistance(previous,id):0;
    if(!view&&(places[id][1]==='lake'||Object.hasOwn(lakeFraming,id))&&detailCoreId()){
      const lake=lakePose(id,geographicPlaces[id],values[2],continuation);
      flyToCloseup(lake.values,lake.angle,detailCoreId());
    }else fly(values,!root.hasAttribute('data-atlas-loading'),angle,change?clamp(980+distance*5,980,1750):1100,true);
    if(change&&flight){
      if(!flight.zoomArc) shapeLandmarkFlight(distance);
      retainDeparture(departure);
    }
    // Start the high-resolution crop alongside its parent on first entry too.
    const incoming=relation?.core||detailCoreId();
    if(incoming&&values[2]>106) terrainLayerReady(incoming);
    updatePlaceLocator();
    scheduleNavigationSnapshot();
  }

  function showPlace(id,continuation=null,requestedView=null,origin=null){
    if(id!=null&&!Object.hasOwn(places,id)) return;
    if(!navigationInProgress) return navigateAtlas(()=>showPlace(id,continuation,requestedView,origin));
    openMap();
    clearLandmarkGroup();
    state.groupReturn=origin;
    state.preview=null;
    const previous=state.place;
    const view=rendererCache.get(canvas);
    const departure=previous&&view?{area:view.detail.id,core:view.core?.id}:null;
    const place=places[id];
    state.mode='places';
    state.place=id;
    state.nearbySameKind=false;
    state.passView=passViewFor(id,requestedView??(continuation?'photo':null));
    state.placeRelation=state.passView?state.passView==='viewpoint':
      requestedView!=='photo'&&!continuation&&Object.hasOwn(viewpointRelations,id);
    state.ridge=null;
    state.extent=false;
    state.indexRiver=state.reach=null;
    state.area=placeLocalArea(id,state.placeRelation?viewpointRelations[id]:null);
    state.amount=place?.[5]==='ice'?0:.5;
    state.river='all';
    if(id && category.value!=='all' && !landmarkCategories[id].includes(category.value)) category.value='all';
    renderDetails();
    if(compactSection.matches&&atlasScrollTop()) scrollAtlasTo(0);
    if(id) setPlaceScope(previous,departure,continuation);
    else frameMap(chapters.overview[7]);
  }
  mapReturn.addEventListener('click',atlasBack);
  overviewReturn.addEventListener('click',atlasBack);
  root.querySelectorAll('[data-place-directory]').forEach(button=>button.addEventListener('click',()=>{
    const next=button.dataset.placeDirectory;
    if(!next){atlasBack();return;}
    navigateAtlas(()=>{
      if(next){
        category.value=next;
        placeQuery.value='';
      }
      showPlace(null);
    });
    placeQuery.focus({preventScroll:true});
  }));
  root.querySelectorAll('[data-story]').forEach(button=>button.addEventListener('click',()=>button.dataset.story==='overview'?returnToOverview():showStory(button.dataset.story)));
  root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.mode==='columns'){
      const article=placeArticle(state.place||selectedGroupMember()?.place||state.groupMember);
      if(!columnView.hidden)atlasBack();
      else if(article)openColumn(...article);
      else openColumn(columnTopic);
    }else if(button.dataset.mode==='places') showPlace(null);
    else returnToOverview();
  }));
  action.addEventListener('click',()=>{
    if(state.group){if(selectedGroupMember()) openGroupDetail();else showPlace(null);return;}
    if(state.ridge){
      focusRangeSpot(state.ridge);
      return;
    }
    if(state.mode==='places'){
      if(state.preview){showPlace(null);return;}
      const article=placeArticle(state.place);
      if(article) openColumn(...article);
      else showStory('overview');
      return;
    }
    const next=chapters[state.story][5];
    if(next.startsWith('place:')) showPlace(next.slice(6));
    else showStory(next);
  });
  function defaultViewingAngle(){
    return state.ridge?Math.max(47,mountainRanges[state.ridge].viewAngle):overviewScene()?overviewAngle:state.place||state.area!=='regional'?45:56;
  }
  function frameMap(pose){
    fly(pose,!root.hasAttribute('data-atlas-loading'),defaultViewingAngle(),900,true);
  }
  const compass=root.querySelector('.compass');
  compass.addEventListener('click',()=>{
    const north=camera.yaw-Math.atan2(Math.sin(camera.yaw),Math.cos(camera.yaw));
    fly([camera.u,camera.v,camera.zoom,north],true,camera.angle);
  });

  const riverTraces=root.querySelector('.river-traces');
  const riverColors=['#55cbff','#55f3c3','#ffc460'];
  const svgNS='http://www.w3.org/2000/svg';
  function riverOverlayPaths(color,segments,group){
    const pair=['#102532',color].map((stroke,index)=>{
      const path=document.createElementNS(svgNS,'path');
      path.setAttribute('stroke',stroke);
      path.setAttribute('stroke-width',index===0?'5':'2.65');
      group.append(path);
      return path;
    });
    return {pair,data:segments.map(points=>points.map(point=>uv(...point)))};
  }
  const chapterRiverGroup=document.createElementNS(svgNS,'g');
  /* @include src/map/chapter.js */
  const ridgeRiverGroup=document.createElementNS(svgNS,'g');
  riverTraces.append(chapterRiverGroup,ridgeRiverGroup);
  const ridgeRiverPaths=principalRivers.map(([id],index)=>({
    id,color:ridgeRiverPalette[index],...riverOverlayPaths('#b1f1f6',principalRiverPaths[id],ridgeRiverGroup)
  }));
  for(const {river:id,from,paths} of riverReaches){
    if(!paths)continue;
    const trace=riverOverlayPaths(tributaryTone,paths,ridgeRiverGroup);
    for(const path of trace.pair)path.dataset.reach=from;
    ridgeRiverPaths.push({id,from,color:tributaryTone,...trace});
  }
  function riverChoice(id,name){
    const label=document.createElement('button');
    label.type='button';
    label.dataset.flow=id;
    label.textContent=name;
    label.addEventListener('click',()=>chooseRiver(id));
    chapterKey.append(label);
    return label;
  }
  riverChoice('all','三江');
  const riverPaths=channels.map(({name},id)=>{
    const label=riverChoice(String(id),name);
    label.style.setProperty('--river-color',riverColors[id]);
    return {id:String(id),...riverOverlayPaths(riverColors[id],parallels[id],chapterRiverGroup)};
  });
  function drawRiverTraces(chapter,atlas,projected,width,height,locatorChannels){
    riverTraces.toggleAttribute('hidden',!chapter&&!atlas);
    chapterRiverGroup.style.display=chapter?'':'none';
    ridgeRiverGroup.style.display=atlas?'':'none';

    if(!chapter&&!atlas) return;
    riverTraces.setAttribute('viewBox','0 0 '+width+' '+height);
    const paths=atlas?ridgeRiverPaths:riverPaths;
    const selection=atlas?state.indexRiver:state.river;
    let banks;
    paths.forEach(({id,pair,data,color,from})=>{
      if(from&&(state.reach!==from||selection!==id)){
        if(pair[0].hasAttribute('d'))for(const path of pair)path.removeAttribute('d');
        return;
      }
      const active=selection===null||selection==='all'||selection===id;
      if(chapter){
        pair[0].setAttribute('stroke-width',selection===id?'5.5':'3.8');
        pair[1].setAttribute('stroke-width',selection===id?'3.35':'2.2');
        pair[0].style.opacity=active?'1':'.78';
        pair[1].style.opacity=active?'1':'.68';
      }
      if(atlas){
        const chosen=selection===id;
        const dark=root.dataset.theme==='dark';
        pair[0].setAttribute('stroke',chosen?'#102532':dark?'#082336':'#103c50');
        pair[1].setAttribute('stroke',chosen?color:dark?'#75e6fd':'#b1f1f6');
        pair[0].setAttribute('stroke-width',chosen?'6.0':dark?'3.6':'2.8');
        pair[1].setAttribute('stroke-width',chosen?'3.15':dark?'1.9':'1.3');
        pair[0].style.opacity=chosen?'1':active?'.78':'.42';
        pair[1].style.opacity=active?'1':'.49';
      }
      // Use the very same projected vertices for names and strokes. The index
      // counts offscreen points too so panning never reassigns an anchor.
      const channel=locatorChannels?.get(id);
      let i=0,commands='';
      for(const points of data){
        let previous=null;
        for(const point of points){
          const [x,y]=projected(...point,Boolean(from));
          if(from&&x>=0&&x<=width&&y>=0&&y<=height){
            // The town label must leave both arms of a small junction visible.
            (banks??=[]).push({left:x-3,right:x+3,top:y-3,bottom:y+3});
          }
          if(channel){
            if(x>=4&&x<=width-4&&y>=4&&y<=height-4) channel.push({x,y,i});
            i++;
          }
          if(x===-10000){previous=null;continue;}
          const next=x.toFixed(1)+' '+y.toFixed(1);
          if(previous) commands+='L'+next;
          else commands+='M'+next;
          previous=next;
        }
      }
      for(const path of pair){
        path.setAttribute('d',commands);
      }
    });
    return banks;
  }
  addFlowArrows();
  const mobileControlSlots=[
    ['.locator-controls','.mobile-camera-tools'],
    ['.group-return','.mobile-camera-tools'],
    ['.camera-actions','.mobile-camera-tools'],
    ['.map-facts','.mobile-context-tools']
  ].map(([control,slot])=>{
    const node=scene.querySelector(control);
    const marker=document.createComment('Desktop '+control);
    node.before(marker);
    return {node,marker,slot:root.querySelector(slot)};
  });
  function syncMobileControls(){
    const compact=compactSection.matches;
    for(const {node,marker,slot} of mobileControlSlots){
      const docked=compact&&(locatorControls.hidden||!node.matches('.camera-actions'));
      if(docked&&node.parentNode!==slot) slot.append(node);
      if(!docked&&node.parentNode!==scene) marker.after(node);
    }
    // On a phone the opposite scale button takes over the inset map's
    // shortcut, without adding a fourth action to the dock.
    const useScale=compact&&!locatorScales.hidden;
    placeLocator.classList.toggle('place-locator',!useScale);
    const opposite=locatorScope==='region'?'local':'region';
    for(const button of locatorButtons){
      const shortcut=useScale&&button.dataset.locatorScale===opposite;
      button.classList.toggle('place-locator',shortcut);
      if(shortcut) button.setAttribute('aria-label',placeLocator.getAttribute('aria-label'));
      else button.removeAttribute('aria-label');
    }
  }
  compactSection.addEventListener('change',()=>{
    setMobileView(mapView.dataset.mobileView);
    syncMobileControls();
    queueRender();
  });
  let lastProfile='';
  function setReadout(id,value){
    const node=root.querySelector(id);
    if(node.textContent!==value) node.textContent=value;
  }
  // A viewpoint can show two different passes. An inset can also sit on
  // a different product. Credit the textures actually drawn, once per change.
  function secondaryCredits(primary,stationId,surroundId){
    const node=root.querySelector('#ha-secondary-credit');
    const rimId=canvas.dataset.rimImagery;
    const key=[primary?.source,stationId,surroundId,rimId].join('|');
    if(node.dataset.layers===key) return;
    node.dataset.layers=key;
    node.replaceChildren();
    for(const [label,image] of [['站位影像',satelliteData[stationId]],['外围影像',satelliteData[surroundId]],['过渡影像',rimCredits[rimId]]]){
      if(!image?.source||(!image.acquired&&!image.mosaic)) continue;
      if(label==='外围影像'&&image.source===primary?.source&&image.step===primary.step&&image.sources?.length===primary?.sources?.length) continue;
      const year=image.mosaic?null:image.acquired.slice(0,4);
      const title=year?'Sentinel-2 L2A':'NASA GIBS · Terra / MODIS';
      const date=image.acquired;
      if(node.hasChildNodes()) node.append('。');
      node.append(label+' ');
      for(const [i,href] of (image.sources?.length?image.sources:[image.source]).entries()){
        const a=document.createElement('a');
        /* @web */
        a.href=href;
        a.textContent=i?' · 图幅 '+(i+1):title;
        a.target='_blank';
        a.rel='noopener noreferrer';
        /* @end-web */
        /* @mobile offlineCredit(a,href,i?' · 图幅 '+(i+1):title); */
        node.append(a);
      }
      node.append(' · '+date+' · 约 '+image.step+' 米');
      if(year) node.append('（Contains modified Copernicus Sentinel data '+year+'，已裁切与重采样）');
    }
    node.hidden=!node.hasChildNodes();
  }
  const chapterDock=root.querySelector('.mobile-context-tools');
  function draw(moveCamera,cameraInMotion){
    const chapterInset=chapterFrame.inset;
    const story=state.mode==='story'?state.story:state.place?places[state.place][5]:null;
    const place=state.place && places[state.place];
    const group=selectedGroup();
    const localPoint=groupCloseup();
    const model=!satelliteScene();
    updatePlaceLocator();
    const departure=flight?.departure;
    const scenic=Boolean((state.groupDirection||state.placeRelation)&&currentPlaceScale()==='local');
    const groupLocationUV=group&&state.placeContext?uv(...groupLocation()):null;
    const groupScenicCore=state.groupDirection&&viewpointRelations[selectedGroupMember()?.place]?.core;
    const targetCore=currentPlaceScale()!=='local'?null:scenic?(currentViewpoint()?.core||groupScenicCore):
      state.groupDetail?groupDetailCore(selectedGroupMember()):detailCoreId();
    const stationArea=scenic?currentViewpoint()?.stationArea||currentViewpoint()?.surroundArea:null;
    const local=state.mode==='places'&&!state.placeContext;
    const tributary=currentTributary();
    const reachArea=tributary?closeupForPlace[tributary.from]:null;
    // The original valley can still be on screen while pulling back to its
    // regional locator. Do not cancel and immediately restart it each frame.
    retireLocalLayers(local||!model?state.area:reachArea,local||!model?targetCore:null,stationArea);
    scene.dataset.model=String(model);
    scene.dataset.range=state.ridge||'';
    scene.dataset.group=group?state.group:'';
    scene.dataset.groupMember=group?state.groupMember||'':'';
    scene.dataset.satellite=String(!model);
    scene.dataset.scenic=String(scenic);
    const projected=drawTerrain(canvas,camera,{
      area:state.area,departureArea:departure?.area,group:Boolean(group&&!localPoint),focusRange:state.ridge,indexRiver:state.indexRiver,
      model,scenic,extent:overviewScene()&&state.extent,stationArea,reachArea,satellite:!model,
      locatorCamera:locatorNeighbors?placeRegionCamera(state.place):null,
      locatorGroup:locatorNeighbors?.group||null,
      reading:compactSection.matches&&mapView.dataset.mobileView==='reading',
      warmSatellite:Boolean(flight?.to.zoom>=5&&local&&(group||place)),
      lines:false,scan:false,soft:false,moveCamera,exaggeration:vertical,bottomInset:chapterInset,
      overlay:state.mode==='story'?chapters[story][6]:place?.[1]==='ice'?'glacier':null,
      amount:state.amount,
      selectedRiver:state.river,
      focus:place?[place[2],place[3]]:localPoint?uv(...groupMemberPoint(localPoint)):groupLocationUV||undefined,
      coreId:departure?departure.core:targetCore
    });
    const targetZoom=flight?.to.zoom??camera.zoom;
    const loadingArea=state.ridge||local&&(group?.road||targetZoom>=5)?state.area:reachArea;
    followLayer(loadingArea,local&&targetZoom>106?targetCore:null,Boolean(reachArea));
    drawGroupMarkers(projected);
    const saddleDisplayed=drawSaddle(projected,model);
    if(!projected){viewpointGraphic.hidden=true;return;}
    const relationDisplayed=drawViewpoint(projected)||saddleDisplayed;
    if(overviewScene()&&!sectionPanel.hidden){
      updateSectionMap(projected,canvas.clientWidth,canvas.clientHeight);
    }
    const rendered=rendererCache.get(canvas);
    const flat=canvas.dataset.mode==='relief';
    const detail=rendered?.detail||areaCache.get(canvas.dataset.terrain)||region;
    const core=rendered?.core;
    const baseCredit=root.querySelector('#ha-satellite-credit');
    baseCredit.hidden=model||flat;
    /* @mobile if(offlineExpired.has('tile/regional'))baseCredit.hidden=true; */
    if(!baseCredit.hidden) setReadout('#ha-base-date',satelliteData.regional.acquired.replace('/',' 至 '));
    const mapKind=state.preview?'参考定位':model?(place||localPoint||groupLocationUV?'全局位置':'模拟地形')
      :flat?'二维地形':canvas.dataset.imagery==='close-sanjiangyuan-group'?'源区总图'
      :scenic?(currentViewpoint()?.regional?'区域观景示意':'观景视角'):core?'高清卫星近景':group&&!localPoint?(state.groupDetail?'群景局部':group.road&&canvas.dataset.imagery!==group.area?'区域卫星图':'卫星中景'):canvas.dataset.imagery?.startsWith('close-')?'卫星近景':'区域卫星图';
    setReadout('#ha-map-kind',mapKind);
    /* @mobile if(!flat&&!model&&!canvas.dataset.imagery&&offlineExpired.has('tile/regional'))setReadout('#ha-map-kind','模拟地形'); */
    const glo90=detail.source==='copernicus-glo90';
    root.querySelector('#ha-core-credit').hidden=!(core||detail.source==='copernicus-glo30');
    root.querySelector('#ha-context-credit').hidden=!glo90;
    const currentImagery=satelliteData[core?.id||canvas.dataset.imagery];
    const backdrop=canvas.dataset.stationImagery;
    const stationId=backdrop===currentViewpoint()?.surroundArea?'':backdrop;
    const surroundId=core&&canvas.dataset.imagery?.startsWith('close-')?canvas.dataset.imagery:stationId?'':backdrop;
    secondaryCredits(currentImagery,stationId,surroundId);
    setReadout('#ha-primary-caption',stationId?'目标区影像':'卫星影像');
    const coreDate=currentImagery?.mosaic?null:currentImagery?.acquired;
    const coreSceneCredit=root.querySelector('#ha-core-scene-credit');
    coreSceneCredit.hidden=!coreDate;
    if(coreDate){
      const date=root.querySelector('#ha-core-date');
      if(date.textContent!==coreDate){
        date.textContent=coreDate;
        date.dateTime=coreDate;
        root.querySelector('#ha-core-year').textContent=coreDate.slice(0,4);
      }
      const link=root.querySelector('#ha-core-sentinel-link');
      const tileId=core?.id||canvas.dataset.imagery;
      if(link.dataset.tile!==tileId){
        link.dataset.tile=tileId;
        /* @web */
        link.href=currentImagery.source;
        /* @end-web */
        /* @mobile offlineCredit(link,currentImagery.source); */
        const otherScenes=root.querySelector('#ha-companion-scenes');
        otherScenes.replaceChildren();
        for(const [index,href] of (currentImagery.sources||[]).slice(1).entries()){
          const companion=document.createElement('a');
          /* @web */
          companion.href=href;
          /* @end-web */
          /* @mobile offlineCredit(companion,href); */
          companion.textContent='图幅 '+(index+2);
          otherScenes.append(' · ',companion);
        }
      }
    }
    if(rendered){
      const {position}=rendered.camera,{target}=rendered.orbit;
      canvas.dataset.cameraZoom=camera.zoom.toFixed(3);
      canvas.dataset.cameraPitch=(Math.atan2(position.y-target.y,Math.hypot(position.x-target.x,position.z-target.z))*180/Math.PI).toFixed(3);
    }
    compass.querySelector('i').style.transform='rotate('+Number(nationalView.bearing(rendered).toFixed(3))+'deg)';
    const placeRelief=model&&Boolean(place||localPoint||groupLocationUV);
    const showLocator=placeRelief&&state.placeContext&&(!flight||flight.locatorReset);
    const locatorChannels=showLocator?new Map(principalRivers.map(([id])=>[id,[]])):null;
    const banks=drawRiverTraces(state.mode==='story'&&story==='rivers',(ridgeMapScene()&&!state.extent)||placeRelief,
      projected,canvas.clientWidth,canvas.clientHeight,locatorChannels);
    locatorRivers.hidden=!showLocator;
    const imageryCredit=coreDate?(stationId?'目标区':'卫星影像')+' · Sentinel-2 · '+coreDate:'区域影像 · NASA Terra / MODIS';
    const elevationCredit=glo90?(core?'高程 · Copernicus GLO-30 / GLO-90':'高程 · Copernicus GLO-90'):
      (core||detail.source==='copernicus-glo30')?'高程 · Copernicus GLO-30 / Mapzen Terrain Tiles':'高程 · Mapzen Terrain Tiles';
    setReadout('#ha-map-credit',nationalView.active()?'地势 · NOAA / Mapzen　 国界示意 · Natural Earth / 天地图':
      model?elevationCredit+'　 河流 · Natural Earth / OpenStreetMap':flat?elevationCredit:imageryCredit+'　 '+elevationCredit);
    setReadout('#ha-reading-credit',root.querySelector('#ha-map-credit').textContent);
    const opticalScale=satelliteData[core?.id||canvas.dataset.imagery]?.step;
    // Only identify the image actually in view. A late tile or a regional
    // fallback must not inherit the preceding close-up's date or resolution.
    const imageDate=coreDate||currentImagery?.acquired?.replace('/',' 至 ')||'';
    const photoLabel=stationId?'目标区影像':'影像';
    setReadout('#ha-image-scale',!model&&imageDate&&opticalScale&&canvas.dataset.mode==='webgl'
      ?imageDate+' · '+photoLabel+'约 '+opticalScale+' 米':'');
    const wantsPhoto=!model;
    const opticalLabel=opticalScale?' · '+photoLabel+'约 '+opticalScale+' 米':wantsPhoto&&canvas.dataset.mode==='webgl'?' · 正在准备影像':'';
    setReadout('#ha-grid',model?(detail===region?'主区网格约 2.2 公里':terrainSourceText(detail))+(canvas.dataset.mode==='webgl'?' · 垂直 ×'+vertical.toFixed(1):' · 2D 坡影'):terrainSourceText(core||detail)+(canvas.dataset.mode==='relief'?' · 2D 坡影':'')+opticalLabel);
    const [longitude,latitude]=coords(region.x0+(region.x1-region.x0)*camera.u,region.z0+(region.z1-region.z0)*camera.v);
    setReadout('#ha-reading',latitude.toFixed(3)+'° N · '+longitude.toFixed(3)+'° E'+(!model&&canvas.dataset.mode==='webgl'?' · 垂直 ×'+vertical.toFixed(1):''));
    if(!fieldLayer.hidden) drawChapterField(story,projected,canvas.clientWidth,canvas.clientHeight-chapterInset);
    if(state.mode==='story'&&story==='relief'){
      const chart=root.querySelector('#ha-profile');
      const key=[detail.id,state.amount,chart.clientWidth,chart.clientHeight,root.dataset.theme].join('|');
      if(lastProfile!==key){
        drawProfile(chart,state.amount);
        lastProfile=key;
      }
    }else lastProfile='';
    const pinPriority=button=>2*Number(button.dataset.place===state.place)+Number(button.dataset.featured==='true');
    if(state.preview){
      const [x,y]=projected(...uv(...state.preview.point));
      previewPin.hidden=x<3||x>canvas.clientWidth-3||y<4||y>canvas.clientHeight-5;
      if(!previewPin.hidden){
        const left=clamp(x-previewPin.offsetWidth/2,4,Math.max(4,canvas.clientWidth-previewPin.offsetWidth-4));
        previewPin.style.transform='translate3d('+Math.round(left)+'px,'+Math.round(y-previewPin.offsetHeight/2)+'px,0)';
      }
    }
    let closeupPoint;
    if(state.place||localPoint||groupLocationUV&&!locatorNeighbors?.group){
      const [u,v]=groupLocationUV||(localPoint?uv(...groupMemberPoint(localPoint)):places[state.place].slice(2,4));
      // Keep the centre of a small water body visible through the open marker.
      const smallWater=local&&lakeFraming[state.place||localPoint?.place||localPoint?.id]?.smallWater===true;
      const [x,y]=projected(u,v,smallWater);
      closeupAnchor.hidden=relationDisplayed||x<5||x>canvas.clientWidth-5||y<5||y>canvas.clientHeight-5;
      if(!closeupAnchor.hidden){
        closeupAnchor.classList.toggle('small-water',smallWater);
        closeupAnchor.style.transform='translate3d('+x+'px,'+y+'px,0)';
      }
      if(!closeupAnchor.hidden) closeupPoint=[x,y];
    }else if(group) closeupAnchor.hidden=true;
    // The underlying map selection is frozen while travelling between
    // scales. Carry visible labels with the lens, keeping their offsets.
    if(nationalView.active()&&labelLayoutReady){
      if(!scene.hasAttribute('data-far-map'))moveMapLabels(projected);
      return;
    }
    const bandChanged=updateLabelZoomBands(camera.zoom);
    const now=performance.now();
    // Positions stay tied to the terrain on every frame. Re-run collision
    // checks during the gesture too, without doing repeated DOM measurements
    // on every tiny damping step. A crossed zoom band takes effect at once.
    // Reproject the independent hit targets together with their labels.
    const showNeighbors=locatorNeighbors&&(closeupPoint||locatorNeighbors.group)&&showLocator;
    if(locatorNeighbors) locatorNeighbors.layer.hidden=!showNeighbors;
    if(cameraInMotion&&!showLocator&&labelLayoutReady&&(!model||!bandChanged&&now-lastLabelLayout<36)){
      moveMapLabels(projected);
      return;
    }
    lastLabelLayout=now;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const regionalOverview=overviewScene()&&!state.extent&&!state.indexRiver;
    const occupied=mapLabelObstacles();
    if(banks)occupied.push(...banks);
    let locatorLayout=[];
    if(showNeighbors&&locatorNeighbors.group){
      locatorLayout=positionLocatorGroups(projected,w,h,occupied);
    }else if(closeupPoint){
      const [x,y]=closeupPoint;
      if(showNeighbors) locatorLayout=positionLocatorNeighbors(projected,closeupPoint,w,h,occupied);
      else occupied.push({left:x-8,right:x+8,top:y-8,bottom:y+8});
    }
    const wasShown=button=>!button.hidden&&!button.classList.contains('occluded')&&mapLabelPlacements.has(button);
    const pins=Array.from(pinHost.querySelectorAll('button.pin')).sort((a,b)=>pinPriority(b)-pinPriority(a)||
      Number(a.dataset.overviewTier||0)-Number(b.dataset.overviewTier||0)||Number(wasShown(b))-Number(wasShown(a)));
    const regionOrientation=model&&wideRegionLabels&&(regionalOverview||(place||group)&&state.placeContext);
    // A shallow landscape view can only hold a few names. Give the
    // destinations first choice before placing regional lettering there.
    const labelsFirst=regionalOverview&&compactSection.matches&&h<320;
    if(!labelsFirst) positionRegionLabels(projected,w,h,regionOrientation,occupied);
    const reduceRiverLabels=regionalOverview&&compactSection.matches&&overviewPinTier===0;
    positionRangeMarkers(projected,w,h,occupied,reduceRiverLabels);
    if(labelsFirst) positionRegionLabels(projected,w,h,regionOrientation,occupied);
    const labelBudget=compactSection.matches?5:10;
    let overviewPins=0;
    for(const button of pins){
      const tier=Number(button.dataset.overviewTier||0);
      const retained=wasShown(button);
      if(tier&&(state.extent||state.indexRiver||tier>overviewPinTier||overviewPins>=labelBudget)){
        button.hidden=true;
        continue;
      }
      const [, ,u,v]=places[button.dataset.place];
      const [x,y]=projected(u,v);
      const margin=retained?0:6;
      const [gx,gz]=world(...geographicPlaces[button.dataset.place]);
      const outside=x<margin||x>w-margin||y<margin||y>h-margin||(detail!==region&&!inArea(detail,gx,gz));
      if(outside){button.hidden=true;continue;}
      button.hidden=false;
      const [width,height]=labelMeasure(button);
      const left=clamp(x-12,4,Math.max(4,w-width-4)),top=clamp(y-height/2,58,Math.max(58,h-height-66));
      const box={left,top,right:left+width,bottom:top+height};
      const fits=labelFits(box,occupied,retained?0:8);
      button.classList.toggle('occluded',!fits);
      if(fits){
        if(tier) overviewPins++;
        occupied.push(box);
        placeMapLabel(button,[u,v],x,y,left,top);
      }
    }
    if(showLocator){
      positionLocatorRivers(projected,locatorChannels,w,h,occupied,locatorLayout);
      if(!compactSection.matches||mapView.dataset.mobileView!=='reading') state.locatorLayout=locatorLayout;
    }
    labelLayoutReady=true;
  }
  function advanceOrbit(now){
    const view=rendererCache.get(canvas);
    // Locator gestures already update synchronously without damping. A
    // resize of the reading sheet is not a second orbit gesture.
    if(!view?.projection||nationalView.active()||view.locator) return false;
    const orbit=view.orbit;
    const damping=orbit.dampingFactor;
    const elapsed=view.controlTime?now-view.controlTime:1000/60;
    if(orbit.enableDamping) orbit.dampingFactor=1-(1-damping)**clamp(elapsed*60/1000,.5,4);
    const changed=orbit.update();
    orbit.dampingFactor=damping;
    view.controlTime=changed?now:0;
    return changed;
  }
  const locatorControls=root.querySelector('.locator-controls');
  const placeLocator=locatorControls.querySelector('[data-locator-map]');
  const locatorScales=locatorControls.querySelector('.locator-scales');
  const locatorButtons=locatorScales.querySelectorAll('[data-locator-scale]');
  const locatorDot=placeLocator.querySelector('.locator-dot');
  const locatorAction=placeLocator.querySelector('.locator-action');
  let locatorPlace,locatorScope,locatorNeighborId=null;
  function locatorPoint([lon,lat]){
    // Use the full atlas coverage, including the northern headwaters. Apply
    // the same projection to the river network, mountain traces and dot.
    const [west,south,east,north]=satelliteData.regional.bounds;
    return [6+(lon-west)*108/(east-west),6+(north-lat)*94/(north-south)];
  }
  function initializePlaceLocator(){
    const appendPath=(group,segments)=>{
      const path=document.createElementNS(svgNS,'path');
      const shape=segments.filter(line=>line.length>1).map(line=>
        line.map((point,index)=>(index?'L':'M')+locatorPoint(point).map(value=>value.toFixed(1)).join(' ')).join(' ')
      ).join(' ');
      path.setAttribute('d',shape);
      group.append(path);
    };
    const ranges=placeLocator.querySelector('.locator-ranges');
    Object.values(mountainRanges).forEach(range=>appendPath(ranges,[range.trace]));
    const rivers=placeLocator.querySelector('.locator-rivers');
    for(const [id] of principalRivers) appendPath(rivers,principalRiverPaths[id]);
    placeLocator.addEventListener('click',()=>setLocatorScale(currentPlaceScale()==='region'?'local':'region'));
    for(const button of locatorButtons){
      button.addEventListener('click',()=>setLocatorScale(button.dataset.locatorScale));
    }
  }
  function updatePlaceLocator(){
    const group=selectedGroup(),point=selectedGroupMember();
    const place=state.place||(group?state.group+'/'+(point?.id||'')+'/'+state.groupDetail+'/'+state.groupDirection:null);
    const scale=place?currentPlaceScale():'';
    if(place===locatorPlace&&scale===locatorScope) return;
    locatorPlace=place;
    locatorScope=scene.dataset.placeScope=scale;
    const id=place&&locatorLandmarkId();
    const whole=group&&!point?state.group:null;
    const neighborId=scale==='region'?(whole?'group:'+whole:id):null;
    if(neighborId!==locatorNeighborId){
      locatorNeighborId=neighborId;
      locatorNeighbors?.layer.remove();
      locatorNeighbors=null;
      if(neighborId){
        if(whole) prepareLocatorGroups(whole);
        else prepareLocatorNeighbors(id);
      }
    }
    locatorControls.hidden=!place;
    locatorScales.hidden=!id&&!whole;
    locatorScales.querySelector('[data-locator-scale=local]').textContent=whole?'群景':'近景';
    for(const button of locatorButtons){
      const key=button.dataset.locatorScale;
      button.setAttribute('aria-pressed',String(key===scale));
    }
    if(!place) return syncMobileControls();
    const [x,y]=locatorPoint(group?groupLocation():geographicPlaces[place]);
    locatorDot.setAttribute('cx',x);
    locatorDot.setAttribute('cy',y);
    const back=group&&!point?'飞回群景':group&&state.groupDirection?'飞回观景视角':'飞回卫星近景';
    locatorAction.textContent=scale==='region'?back:'查看全局位置';
    placeLocator.setAttribute('aria-label',locatorAction.textContent+'：'+(group?(point?.label||group.title):places[place][0]));
    syncMobileControls();
  }
  /* @include src/map/national-view.js */
  function finishAtlasStartup(){
    if(!root.hasAttribute('data-atlas-loading')||nationalView.waiting()) return;
    // Keep the cover until the first national frame actually reaches the canvas.
    if(nationalView.opening())return;
    /* @mobile if(mobileAudioPending)return; */
    for(const node of root.querySelectorAll('.modes,.header-attribution,.atlas,#ha-appearance-toggle')) node.inert=false;
    root.removeAttribute('data-atlas-loading');
    delete window.atlasOpeningState;
    requestAnimationFrame(()=>requestAnimationFrame(queueRender));
  }
  let mapStartupMeasured=false;
  function markMapStartup(){
    if(mapStartupMeasured||!canvas.dataset.mode||root.hasAttribute('data-atlas-loading')||nationalView.locked()) return;
    mapStartupMeasured=true;
    if(canvas.dataset.mode==='webgl') performance.mark('atlas-map-interactive');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!performance.getEntriesByName('atlas-map-visible','mark').length) performance.mark('atlas-map-visible');
    }));
  }
  let labelSettleTimer;
  motion.addEventListener('change',()=>{
    const view=rendererCache.get(canvas);
    if(motion.matches){
      clearTimeout(labelSettleTimer);
      labelSettleTimer=undefined;
      if(flight) finishFlight();
      else if(view){
        // Discard outstanding inertia without applying it to a hand-turned view.
        const position=view.camera.position.clone(),target=view.orbit.target.clone();
        clearOrbitDamping(view);
        view.camera.position.copy(position);
        view.orbit.target.copy(target);
        view.camera.lookAt(target);
      }
    }
    if(view) view.orbit.enableDamping=!motion.matches;
    queueRender();
  });
  function holdMapLabels(){
    clearTimeout(labelSettleTimer);
    labelSettleTimer=setTimeout(()=>{
      labelSettleTimer=undefined;
      queueRender();
    },180);
  }
  root.addEventListener('atlas-themechange',queueRender);
  function queueRender(){
    /* @mobile if(window.atlasPaused)return; */
    if(mapView.hidden||frame!==undefined) return;
    frame=requestAnimationFrame(now=>{
      if(mapView.hidden){
        frame=undefined;
        return;
      }
      if(nationalView.awaitingFrame()){
        frame=undefined;
        queueRender();
        return;
      }
      nationalView.advance(now);
      const flying=Boolean(flight);
      const moveCamera=flying||nextPose;
      // Frame only what is visible above the dock. A new flight starts at the
      // last rendered crop, including when a reader switches chapters mid-zoom.
      const inset=chapterFacts.hidden||!compactSection.matches?0:chapterDock.offsetHeight;
      const width=canvas.clientWidth,height=canvas.clientHeight;
      if(width!==chapterFrame.width||height!==chapterFrame.height){
        // A portrait dock can be taller than the new landscape canvas.
        // Never fit the new viewport through a crop in the old coordinates.
        Object.assign(chapterFrame,{width,height,inset,insetFlight:null});
        if(flight) flight.fromInset=inset;
      }
      let controlsMoved=false;
      if(flight){
        const t=advanceMapTween(flight,now,flight.duration,82);
        const ease=flight.geographic?t*t*t*(10+t*(-15+6*t)):1-Math.pow(1-t,3);
        for(const key of Object.keys(camera)){
          camera[key]=flight.from[key]+(flight.to[key]-flight.from[key])*ease;
        }
        if(flight.localApproach) flight.focusEase=ease;
        if(flight.geographic){
          camera.zoom=flight.from.zoom*(flight.to.zoom/flight.from.zoom)**ease;
          if(flight.zoomArc){
            const arch=16*t*t*(1-t)*(1-t);
            camera.zoom*=flight.zoomArc**arch;
            camera.angle+=Math.max(0,flight.pitchCrest-(flight.from.angle+flight.to.angle)/2)*arch;
          }
        }
        if(!flight.departureFirstFrame&&((flight.departureCutoff&&camera.zoom<=flight.departureCutoff)||(flight.departureLatest&&t>=flight.departureLatest))) flight.departure=null;
        flight.departureFirstFrame=false;
        vertical=flight.fromVertical+(flight.toVertical-flight.fromVertical)*ease;
        chapterFrame.inset=flight.fromInset+(inset-flight.fromInset)*ease;
        chapterFrame.insetFlight=null;
        if(t===1) finishFlight();
      }else{
        // A pinch can cancel the camera flight before the dock has settled.
        // Finish just the framing, leaving heading and zoom under finger control.
        updateTerrainMix(chapterFrame,'inset',inset);
        if(!nextPose) controlsMoved=advanceOrbit(now);
      }
      nextPose=false;
      if(flight||controlsMoved) holdMapLabels();
      /* @mobile try{ */
      draw(moveCamera,labelSettleTimer!==undefined);
      /* @mobile }catch(error){frame=undefined;mobileHost.graphicsLost(error);return} */
      finishAtlasStartup();
      /* @mobile mobileHost.rendered(); */
      if(!scene.inert) markMapStartup();
      frame=undefined;
      const view=rendererCache.get(canvas);
      if(nationalView.locked()||flight||chapterFrame.insetFlight||controlsMoved||view?.rimMixFlight||view?.coreRevealFlight||view?.modelBlendFlight||view?.modelScaleFlight||view?.ridgeMixFlight||view?.shadeFading||view?.elevationHandoff) queueRender();
      if(flying&&!flight) saveNavigationSnapshot();
      else if(moveCamera||controlsMoved) scheduleNavigationSnapshot();
    });
  }
  root.querySelector('.map-help').addEventListener('toggle',queueRender);
  const mapResize=new ResizeObserver(()=>{
    mapLabelMeasures=new WeakMap();
    labelLayoutReady=false;
    queueRender();
  });
  mapResize.observe(scene);
  mapResize.observe(chapterDock);
  initializePlaceLocator();
  syncMobileControls();
  /* @include src/connections.js */
  /* @mobile filterOfflineReading(); */
  /* @include src/journal.js */
  /* @include src/explore.js */
  /* @include src/saved-places.js */
  /* @include src/saved-list.js */
  /* @include src/nearby.js */
  /* @include src/map/locator-neighbors.js */
  /* @include src/map/locator-groups.js */
  /* @mobile include session.js */
  initializeAtlasNavigation();
  nationalView.init();
  /* @include src/sheet.js */
  if(mapView.hidden) finishAtlasStartup();
  queueRender();
  /* @mobile include layout.js */
  /* @mobile include host.js */
}

window.atlasOpening.then(data=>{
  delete window.atlasOpening;
  if(!data) return;
  /* @mobile include compatibility.js */
  document.getElementById('ha-atlas-style').textContent=data.css;
  delete data.css;
  startAtlas(data);
}).catch(error=>{
  window.atlasOpeningFailed();
  console.error(error);
});
