
(() => {
  const root = document.getElementById('hengduan-atlas');
  const canvas = root.querySelector('canvas');
  const scene = root.querySelector('.scene');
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
    if(active&&(mapView.hidden||scene.inert)){
      if(fullscreenPanel.parentNode!==fullscreenRescue) fullscreenRescue.append(fullscreenPanel);
    }else if(fullscreenPanel.parentNode!==fullscreenHome.parentNode) fullscreenHome.after(fullscreenPanel);
    const name=active?'退出全屏':'全屏地图';
    fullscreenButton.querySelector('.map-fullscreen-label').textContent=name;
    fullscreenButton.setAttribute('aria-label',name);
    fullscreenButton.title=name;
    fullscreenButton.dataset.active=String(active);
    if(returningFocus){
      const nextFocus=mapView.hidden?(columnArticle?columnHeading:columnDirectoryHeading):mobileReadingButton;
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
  const labelControls=scene.querySelectorAll('.map-brand,.map-discovery,.map-status,.map-help,.map-fullscreen,.compass,.place-locator,.map-facts,.section-marker,.viewpoint-controls,.saddle-controls,.group-controls,.group-return');
  const mapLabelPlacements=new WeakMap();
  let labelLayoutReady=false;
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
  const placeFacts = root.querySelector('#ha-place-facts');
  const example = root.querySelector('#ha-example');
  const tag = root.querySelector('#ha-tag');
  const action = root.querySelector('#ha-action');
  const range = root.querySelector('#ha-level');
  const rangeLabel = root.querySelector('.level-control');
  const riverSelect = root.querySelector('#ha-river');
  const riverLabel = root.querySelector('.river-control');
  function syncSceneControls(story){
    const isSection=story==='relief',isRiver=story==='rivers';
    root.querySelector('.map-facts').hidden=!isSection&&!isRiver;
    rangeLabel.hidden=!isSection;
    root.querySelector('#ha-profile').hidden=!isSection;
    riverLabel.hidden=!isRiver;
    example.hidden=!isSection;
    if(isSection){
      root.querySelector('#ha-level-name').textContent='剖面位置';
      range.value=state.amount*100;
      example.textContent=amountText('relief',state.amount,state.river,state.area);
    }
    if(isRiver) riverSelect.value=state.river;
  }
  range.addEventListener('input',()=>{
    state.amount=Number(range.value)/100;
    syncSceneControls(state.mode==='story'?state.story:places[state.place][5]);
    queueRender();
  });
  riverSelect.addEventListener('change',()=>{
    state.river=riverSelect.value;
    syncSceneControls(state.mode==='story'?state.story:places[state.place][5]);
    queueRender();
  });
/* @include content/catalog.js *//* @include-line content/extra-landmarks.js */
for(const [id,entry] of Object.entries(catalogAdditions)){
  places[id]=[entry.name,entry.type,0,0,entry.description,entry.story];
}
/* @include-line content/landmark-categories.js */
const landmarkCategories=Object.fromEntries(Object.entries(places).map(([id,[,type]])=>
  [id,[type,...(landmarkExtraCategories[id]||[])]]
));
function landmarkCategoryText(id){
  return landmarkCategories[id].map(type=>types[type][0]).join(' · ');
}
/* @include-line content/peak-elevations.js */
/* @include-line content/landmark-geography.js */
const principalRivers=[["367","岷江","长江上游支流，大渡河在乐山汇入岷江。",[103.57,31.47]],["309","大渡河","经川西高山峡谷，在乐山汇入岷江。",[102.19,29.63]],["540","雅砻江","在攀枝花汇入金沙江；上游部分河段分隔大雪山与沙鲁里山。",[101.1,29.62]],["15","金沙江","长江上游，在宜宾与岷江汇合后，干流通常称长江。",[99.03,29.61]],["40","澜沧江","中国境内河段称澜沧江，出境后称湄公河，最终注入南海。",[98.59,28.26]],["146","怒江","出境后的河流称萨尔温江，流向安达曼海。",[98.8,27.83]]];
const ridgeRiverPalette=['#efd0ff','#88daff','#a6e679','#ffd063','#4fe8d3','#81aaff'];
/* @include-line data/vectors/principal-rivers.js */
const researchAreaAnchors=[["北缘","昌都—德格—马尔康—若尔盖",[102.96,33.58],"若尔盖"],["西缘","类乌齐—察隅—腾冲",[98.5,25.02],"腾冲"],["南缘","保山—南涧—攀枝花—寻甸以北",[101.72,26.58],"攀枝花"],["东缘","文县—北川—都江堰—天全—永善—会泽以西",[103.62,31.0],"都江堰"]];
/* @include content/sources.js */function sceneCaption(story,amount,riverId){
  if(story==='relief') return '剖切位置 · '+Math.round(amount*100)+'%（示意区间）';
  if(story==='climate') return '高度带 · '+['河谷','山地森林','高山植被','冰雪带'][Math.min(3,Math.floor(amount*4))]+'（概念示意）';
  if(story==='ice') return '冰川末端 · '+(amount<.5?'阶段一':'阶段二')+'（概念示意）';
  if(story==='rivers'&&riverId!=='all') return ['怒江','澜沧江','金沙江'][Number(riverId)]+' · 示意河道';
  return chapters[story][3];
}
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
/* @include-line data/terrain/gongga-group-elevation.js */
/* @include-line data/imagery/gongga-group-satellite.js */
for(const id in gonggaGroupElevation){
  if(id.startsWith('core-')){
    detailElevation[id]=gonggaGroupElevation[id];
    detailSatellite[id]=gonggaGroupSatellite[id];
  }
}
Object.assign(demSource,expandedElevation,detailElevation,gonggaGroupElevation);
Object.assign(satelliteData,expandedSatellite,detailSatellite,gonggaGroupSatellite);
/* @include-line data/terrain/ridge-colors.js */
/* @include src/map/terrain.js */
const geographicPlaces={
  tiger:[100.1141,27.1922],bing:[98.63212,28.00184],salt:[98.59337,29.04726],
  gongga:[101.87906,29.59585],siguniang:[102.902,31.1064],kawagebo:[98.683,28.436],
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
  tiger:[32,-.65],bing:[26,.2],gongga:[24,.85],hailuo:[33,1.0],
  siguniang:[22,.36],kawagebo:[25,1.08],mingyong:[32,.92],
  milk:[30,.45],yulong:[26,.83],baishui:[32,.84],salt:[6,.23],shudu:[6,.39],yulongcuo:[6,.14]
};
function placeCamera(id){
  const original=sceneForPlace[id];
  const key=closeupForPlace[id];
  const nominal=original?.[0]||48;
  const zoom=detailElevation['core-'+id]?180:key?Math.max(53,Math.min(75,nominal*2.2)):nominal;
  const preset=[zoom,id==='five-flower-lake'?0:original?.[1]??.34];
  return [places[id][2],places[id][3],...preset];
}
chapters.overview[7]=[...uv(100.32,29.71),1.11,0];
chapters.relief[7]=[...uv(100.0,28.58),1.7,.07];
chapters.rivers[7]=[...uv(99.58,28.1),2.18,.04];
chapters.climate[7]=placeCamera('gongga');
chapters.life[7]=placeCamera('milk');
chapters.people[7]=[...uv(98.86,28.87),2.9,.12];
chapters.ice[7]=placeCamera('hailuo');
chapters.overview[3]='拖动环绕，滚轮或双指缩放，右键或双指移动平移。点「全屏地图」可专注探索山河。';
chapters.relief[3]='移动剖切线，比较这条真实地形剖面上的低谷与高峰。';
chapters.rivers[3]='选择河流，突出区域尺度的真实河道。';
chapters.climate[3]='移动滑块可高亮指定海拔。植被和雪线还会随坡向、地点及季节变化。';
chapters.life[3]='俯视亚丁的高山谷地与湖盆。';
chapters.people[3]='古道、盐井专题使用真实地形作为空间背景。';
chapters.ice[3]='冰蓝色线条是开放街图收录的冰川轮廓。';
chapters.relief[2]='河流沿山谷向下侵蚀，而构造活动塑造地表高低。拖动剖切线，从真实高程读取谷底、两侧山岭与局部高差。';
places.hailuo[4]='贡嘎山东坡的冰川观测案例。打开俯视图观察冰川边缘，再以侧视看冰川穿过的高山谷地。';
function terrainSourceText(area,real=false){
  return area.label+' · 网格约 '+(area.step>=1000?(area.step/1000).toFixed(1)+' 公里':area.step+' 米')+(real?' · 高程 1×':'');
}
function amountText(story,amount,selectedRiver,areaId){
  if(story==='relief'){
    const [min,max]=drawProfile(null,getArea(areaId||'regional'),amount);
    return '剖面海拔约 '+min.toLocaleString('zh-CN')+'–'+max.toLocaleString('zh-CN')+' 米';
  }
  if(story==='climate') return '高亮海拔 '+Math.round((1.8+amount*3.7)*1000).toLocaleString('zh-CN')+' 米';
  if(story==='rivers'&&selectedRiver!=='all') return channels[Number(selectedRiver)].name+' · 河流中心线';
  return chapters[story][3];
}

  const state={mode:'story',story:'overview',place:null,preview:null,ridge:null,amount:.5,river:'all',area:'regional',extent:false,indexRiver:null,placeContext:false,placeRelation:false,group:null,groupMember:null,groupDetail:false,groupDirection:false,groupReturn:null};
  const [startU,startV,startZoom,startYaw]=chapters.overview[7];
  const overviewAngle=72;
  const camera={u:startU,v:startV,zoom:startZoom,yaw:startYaw,angle:overviewAngle};
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let flight;
  let frame;
  let nextPose=false;
  const overviewVertical=2.5;
  let vertical=overviewVertical;
  function presetVertical(){
    if(state.group) return 1.1;
    if(state.place) return state.placeContext?overviewVertical:1.1;
    if(overviewScene()) return overviewVertical;
    if(state.ridge) return 2.42;
    const nominal=chapters[state.mode==='story'?state.story:'overview'][7][2];
    return Math.max(1.12,5.8/Math.sqrt(nominal));
  }
  function detailCoreId(){
    const id='core-'+state.place;
    return detailElevation[id]?.parent===state.area?id:null;
  }
  function fly(values,animate=true,angle=defaultViewingAngle(),duration=680,geographic=false){
    const view=rendererCache.get(canvas);
    if(view){
      view.controlTime=0;
      const damping=view.orbit.enableDamping;
      view.orbit.enabled=false;
      view.orbit.enableDamping=false;
      view.orbit.update();
      view.orbit.enableDamping=damping;
      view.orbit.enabled=true;
    }
    nextPose=true;
    const [u,v,zoom,yaw]=values;
    const targetYaw=geographic?camera.yaw+Math.atan2(Math.sin(yaw-camera.yaw),Math.cos(yaw-camera.yaw)):yaw;
    const target={u,v,zoom,yaw:targetYaw,angle:Math.max(29,angle)};
    const targetVertical=presetVertical();
    if(!animate || motion.matches){
      Object.assign(camera,target);
      vertical=targetVertical;
      flight=null;
    }else{
      flight={from:{...camera},to:target,start:performance.now(),duration,geographic,fromVertical:vertical,toVertical:targetVertical};
    }
    queueRender();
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
        name.textContent=place[0];
        const labels=document.createElement('small');
        labels.className='place-result-type';
        labels.textContent=landmarkCategoryText(id);
        button.append(name,labels);
      }else{
        button.textContent=place[0];
      }
    }
    button.addEventListener('click',()=>{
      const linked=kind==='pin'&&overviewScene()&&groupLinksForPlace(id);
      if(linked&&['gongga','siguniang','yala'].includes(id)) openLandmarkGroup(linked[0]);
      else showPlace(id);
      title.focus({preventScroll:true});
    });
    return button;
  }
  title.tabIndex=-1;
/* @include-line data/imagery/photographs.js */
/* @include content/exhibits.js */const placePhoto={tiger:'river',gongga:'gongga',hailuo:'glacier',milk:'yading',kawagebo:'meili'};
const placeNotes={
  tiger:'虎跳峡在金沙江切过玉龙雪山与哈巴雪山之间的河段。地图里的青色线是河道中心线，橙线是可移动的剖切线。沿剖面比较谷底和两侧山脊，可以直观地读出峡谷高差。',
  bing:'退到俯视看怒江的转弯，再切到斜视辨认两侧谷坡。地标指向怒江第一湾观景台附近。',
  salt:'盐井古盐田靠近澜沧江谷地。沿河谷观察聚落、耕地与通行地点的空间关系，再回到茶马古道章节理解区域路网。',
  gongga:'贡嘎山是大雪山山系中突出的高峰。近景可以同时看山脊和东侧的支谷，再转到海螺沟观察冰川轮廓。',
  siguniang:'幺妹峰是四姑娘山峰群中的主峰。把视角转过山脊，比较峰脊两侧沟谷的方向与开阔程度。',
  kawagebo:'卡瓦格博是梅里雪山的主要峰体。观察近景里从高处山脊向澜沧江方向延伸的坡面与支谷。',
  yulong:'玉龙雪山与虎跳峡处在同一块近景高程中。缩小视角，可同时阅读主峰和金沙江谷地。',
  milk:'牛奶海位于亚丁的高山湖盆。地图中的湖岸线与实拍正好互补：俯视看轮廓，照片看湖面周围的坡地。',
  shudu:'属都湖位于普达措一带。俯视时可辨认湖泊轮廓和周围谷地，当前此处使用区域地形。',
  yulongcuo:'玉隆拉措又名新路海。此处可以从区域尺度看湖泊与周围高山谷地的位置关系。',
  hailuo:'海螺沟是贡嘎山东坡的一条山谷冰川。冰蓝边线表示开放街图收录的冰川范围，可沿冰舌所在的谷地寻找高低差。',
  mingyong:'明永冰川位于梅里雪山一侧。切到俯视查看轮廓，再转成低空视角了解冰舌下方的谷地走势。',
  baishui:'白水一号冰川位于玉龙雪山东侧。可先辨认主脊和冰川所在地标，再转到金沙江峡谷比较两类山地景观。'
};

const mediaDialog=root.querySelector('#ha-media');
const diagramParts={
  life:{
    title:'山脊、深谷与生境',
    caption:'概念剖面。高山生境可能被低海拔河谷分隔，低处河谷也可以成为其他物种的迁移通道。',
    labels:['高山草甸','河谷与水体','高山碎石坡']
  },
  climate:{
    title:'从谷底到冰雪带',
    caption:'以山地高度带作机制示意，各带边界会随水热条件与坡向而变。',
    labels:['河谷','山地森林','高山植被','冰雪带']
  },
  people:{
    title:'沿河与翻山',
    caption:'路径原理图。沿河路线受河道及谷壁限制，翻山路线往往要寻找坡度较缓的山口。',
    labels:['谷地通道','渡点','山口']
  },
  ice:{
    title:'冰川怎样流动',
    caption:'机制示意。冰体沿谷地向下运动；冰川末端在一段时期内仍可能向上游退缩。',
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
  const data=photographs[key];
  if(!data) return null;
  const figure=document.createElement('figure');
  figure.className='photo';
  const action=document.createElement('button');
  action.type='button';
  action.setAttribute('aria-label','查看实拍：'+data.caption);
  const img=document.createElement('img');
  img.alt=data.alt;
  img.src=data.src;
  img.decoding='async';
  action.append(img);
  action.addEventListener('click',()=>{
    if(state.group){if(selectedGroupMember()&&!state.groupDetail) openGroupDetail();else showPlace(null);return;}
    const shown=mediaDialog.querySelector('img');
    shown.src=data.src;shown.alt=data.alt;
    mediaDialog.querySelector('.media-caption').textContent=data.caption+' · '+data.author;
    mediaDialog.querySelector('.media-link').href=data.url;
    mediaDialog.showModal();
  });
  const caption=document.createElement('figcaption');
  const original=document.createElement('a');
  original.href=data.url;original.textContent=data.author+' · 原图';
  const licence=document.createElement('a');
  licence.href=data.licenseUrl;licence.textContent=data.license;
  caption.append(data.caption+'。',original,' · ',licence,' · 网页缩图');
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
    const link=document.createElement('a');link.href=href;link.textContent=text;
    footer.append(link);
  }
  return footer;
}
const rangeOrder=["minshan","qionglai","daxue","shaluli","yunling","nu","gaoligong"];
const rangeLabels=root.querySelector('.range-labels');
const extentButton=root.querySelector('.extent-button');
function toggleResearchExtent(){
  if(!overviewScene()) showStory('overview');
  state.extent=!state.extent;
  state.indexRiver=null;
  extentButton.setAttribute('aria-pressed',String(state.extent));
  prepareRangeMarkers();
  if(state.extent){
    fly([...uv(100.5,29.34),compactSection.matches?.77:.93,0],true,82);
    scrollToMapOnMobile();
  }else frameMap(chapters.overview[7]);
}
extentButton.addEventListener('click',toggleResearchExtent);
function highlightNamedRiver(id,point){
  if(!principalRivers.some(item=>item[0]===id)||!point) return;
  if(!navigationInProgress) return navigateAtlas(()=>highlightNamedRiver(id,point));
  if(!overviewScene()||mapView.hidden) showStory('overview');
  if(state.extent){
    state.extent=false;
    extentButton.setAttribute('aria-pressed','false');
    prepareRangeMarkers();
  }
  state.indexRiver=id;
  for(const label of root.querySelectorAll('.range-river-toggle')){
    label.setAttribute('aria-pressed',String(label.dataset.river===id));
  }
  fly([...uv(...point),2.31,0],true,72);
  scrollToMapOnMobile();
}
function appendGeographyGuide(host,inFocus=false){
  const guide=document.createElement('div');
  guide.className=inFocus?'geography-guide range-comparison':'geography-guide';
  guide.setAttribute('aria-label','七脉六江');
  const extra=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='查看全部七脉六江';
  extra.className='full-geography';
  extra.append(summary);
  const remaining=document.createElement('div');
  remaining.className='geography-guide';
  extra.append(remaining);
  for(let index=0;index<rangeOrder.length;index++){
    const id=rangeOrder[index];
    const mountain=makeRangeButton(id,'list');
    mountain.classList.add('range-index-link');
    const row=inFocus||index<4?guide:remaining;
    row.append(mountain);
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
      row.append(button);
    }
  }
  host.append(guide);
  if(!inFocus) host.append(extra);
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
  link.textContent='查看论文图 1 的研究区范围';
  link.href=sources.limits[1];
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
function selectRiversForRange(id){
  const entry=mountainRanges[id];
  const [lon,lat]=entry.center;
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
  appendGeographyGuide(host,true);
  for(const [name,copy] of entry.sections){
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
    const link=document.createElement('a');
    link.href=href;link.textContent=name;
    reference.append(link);
  }
  host.append(reference);
}
function prepareRangeMarkers(){
  labelLayoutReady=false;
  rangeLabels.replaceChildren();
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
    for(const id of rangeOrder){
      rangeLabels.append(makeRangeButton(id,'map'));
    }
    for(const [name,lon,lat] of overviewRiverLabels){
      const river=principalRivers.find(([,riverName])=>riverName===name);
      const label=document.createElement(river?'button':'span');
      label.className='range-context map-river overview-river';
      label.textContent=name;
      if(river) label.style.setProperty('--river-label-tone',ridgeRiverPalette[principalRivers.indexOf(river)]);
      if(river){
        label.type='button';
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
    const keySpot=rangeKeySpot(entry);
    const locations=[keySpot,...entry.anchors.filter(anchor=>anchor!==keySpot),...selectRiversForRange(id)];
    for(const [name,lon,lat,type] of locations){
      const isPeak=type==='peak'||type==='range'||(type==='site'&&rangeLandmarks[name]);
      const node=document.createElement(isPeak?'button':'span');
      node.className=isPeak?'range-context map-anchor':type==='river'?'range-context map-river focus-river':'range-context';
      node.textContent=name;
      node.dataset.longitude=lon;
      node.dataset.latitude=lat;
      if(isPeak){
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
  const controls=[...labelControls,groupControls,groupReturnButton];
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
function positionRegionLabels(projected,w,h,visible,occupied){
  for(const {node,position} of regionLabels){
    node.hidden=!visible;
    if(node.hidden) continue;
    const coords=uv(...position);
    const [x,y]=projected(...coords);
    if(x<0||x>w||y<0||y>h){node.hidden=true;continue;}
    const width=node.offsetWidth,height=node.offsetHeight;
    const offsets=[[0,0],[0,-24],[0,24],[22,0],[-22,0],[0,-48],[0,48],[30,-26],[-30,-26],[42,0],[-42,0]];
    const nearestTop=Math.round(clamp(y-height/2,72,h-height-59));
    const box=offsets.map(([dx,dy])=>{
      const left=Math.round(clamp(x-width/2+dx,10,w-width-10));
      const top=nearestTop+dy;
      return {left,right:left+width,top,bottom:top+height};
    }).find(candidate=>candidate.top>=72&&candidate.bottom<=h-59&&labelFits(candidate,occupied,8));
    node.hidden=!box;
    if(!box) continue;
    placeMapLabel(node,coords,x,y,box.left,box.top);
    occupied.push(box);
  }
}
function positionRangeMarkers(projected,w,h,occupied,reduceRiverLabels){
  for(const node of rangeLabels.children){
    const id=node.dataset.mountain;
    const entry=mountainRanges[id];
    const coords=uv(...(entry?entry.label:[+node.dataset.longitude,+node.dataset.latitude]));
    const [x,y]=projected(...coords);
    const secondaryRiver=reduceRiverLabels&&node.dataset.inlandTributary==='true';
    node.hidden=secondaryRiver||x<3||x>w-3||y<63||y>h-65;
    if(node.hidden) continue;
    const width=node.offsetWidth,height=node.offsetHeight;
    const overviewRiver=node.classList.contains('overview-river');
    const [dx,dy]=entry?entry.shift:overviewRiver?[0,0]:[0,node.classList.contains('map-anchor')?-21:-14];
    const px=x-width/2+dx,py=y-height/2+dy;
    const shifts=overviewRiver?[
      [0,0],[0,17],[0,-17],[15,0],[-15,0],[0,34],[0,-34],[15,22],[-15,22],
      [15,-22],[-15,-22],[25,38],[-25,38],[25,-38],[-25,-38],[0,60],[0,-60]
    ]:[[0,0],[0,-24],[0,24],[-18,0],[18,0],[0,-49],[0,49],[-22,-28],[22,28],[0,-76],[0,76]];
    const position=shifts.map(([ox,oy])=>[clamp(px+ox,7,w-width-7),clamp(py+oy,64,h-height-73)])
      .find(([left,top])=>labelFits({left,right:left+width,top,bottom:top+height},occupied,compactSection.matches?8:5));
    if(!position){node.hidden=true;continue;}
    const [left,top]=position.map(Math.round);
    placeMapLabel(node,coords,x,y,left,top);
    occupied.push({left,right:left+width,top,bottom:top+height});
  }
}
const mobileViewButtons=[...root.querySelectorAll('[data-mobile-view]')];
const mobileReadingButton=mobileViewButtons.find(button=>button.dataset.mobileView==='reading');
const readingPanel=root.querySelector('#ha-reading-panel');
function setMobileView(view){
  mapView.dataset.mobileView=view;
  const reading=compactSection.matches&&view==='reading';
  scene.inert=reading;
  readingPanel.inert=compactSection.matches&&!reading;
  for(const button of mobileViewButtons){
    button.setAttribute('aria-pressed',String(button.dataset.mobileView===view));
  }
  syncFullscreen();
}
for(const button of mobileViewButtons){
  button.addEventListener('click',()=>{
    setMobileView(button.dataset.mobileView);
    scheduleNavigationSnapshot();
  });
}
function scrollToMapOnMobile(){
  setMobileView('map');
  if(compactSection.matches&&atlasScrollTop()) scrollAtlasTo(0);
}
function showMountainRange(id){
  if(!Object.hasOwn(mountainRanges,id)) return;
  if(!navigationInProgress) return navigateAtlas(()=>showMountainRange(id));
  openMap();
  clearLandmarkGroup();
  state.preview=null;
  state.mode='story';
  state.story='overview';
  state.ridge=id;
  state.area=demSource['range-'+id]?'range-'+id:id==='qionglai'?'siguniang':'regional';
  state.extent=false;
  state.indexRiver=null;
  state.place=null;
  state.river='all';
  renderDetails();
  frameMap(rangePosition(id));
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
  const [name,lon,lat]=anchor;
  if(rangeLandmarks[name]){
    showPlace(rangeLandmarks[name]);
    return;
  }
  fly([...uv(lon,lat),4.8,mountainRanges[id].center[3]-.18],true,52);
}

function renderPlaceFacts(place){
  placeFacts.hidden=!place;
  placeFacts.replaceChildren();
  if(!place) return;
  const [name,basin,note,range]=landmarkGeography[place]||[places[place][0]];
  const peak=peakElevations[place];
  if(peak){
    const [elevation,source,url,official]=peak;
    const info=document.createElement('div');
    info.className='summit-elevation';
    const caption=document.createElement('span');
    caption.textContent=official?'公布峰顶高程':'资料记载峰顶海拔';
    const value=document.createElement('strong');
    value.textContent=elevation+' 米';
    const citation=document.createElement('a');
    citation.href=url;
    citation.textContent=official&&source.match(/20[0-9]{2}/)?source.match(/20[0-9]{2}/)[0]+' 年公告':source;
    citation.setAttribute('aria-label',source);
    citation.title=source;
    info.append(caption,value,citation);
    placeFacts.append(info);
  }
  const identity=document.createElement('div');
  identity.className='place-geography';
  const label=range?makeRangeButton(range,'inline'):document.createElement('strong');
  label.textContent=name;
  identity.append(label);
  for(const line of [basin,peak?'':note].filter(Boolean)){
    const paragraph=document.createElement('p');
    paragraph.textContent=line;
    identity.append(paragraph);
  }
  placeFacts.append(identity);
}
const readingCover=root.querySelector('.reading-cover');
const chapterCovers={overview:'meili',relief:'river'};
let currentCover;

function updateReadingCover(){
  const key=state.ridge?null:state.mode==='story'?chapterCovers[state.story]:placePhoto[state.place];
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
      observe.innerHTML='<h2>在近景里看什么</h2><p>切到俯瞰看主脊与冰川谷的走向，再用侧览比较山脊和谷底的高差。</p>';
      host.append(observe);
    }
    const photo=placePhoto[place]!==currentCover?imageFigure(placePhoto[place]):null;
    if(photo) host.append(photo);
    const addition=catalogAdditions[place];
    if(addition){
      const references=document.createElement('footer');
      references.className='article-references';
      const heading=document.createElement('h2');
      heading.textContent='资料来源';
      const link=document.createElement('a');
      link.href=addition.source;
      link.textContent=addition.source.includes('openstreetmap.org')?'OpenStreetMap · 地图定位':addition.name+' · 地理资料';
      references.append(heading,link);
      if(addition.backgroundSource){
        const background=document.createElement('a');
        background.href=addition.backgroundSource;
        background.textContent='地理与遗产资料';
        references.append(background);
      }
      host.append(references);
    }else host.append(referenceList([story]));
    return;
  }
  if(story==='overview'){
    const guide=document.createElement('section');
    guide.id='ha-river-guide';
    guide.className='article-passage overview-guide';
    guide.innerHTML='<h2>从东到西看七脉六江</h2><p>选一组山河，观察山脊与两侧河谷的位置。</p>';
    appendGeographyGuide(guide);
    const landmark=document.createElement('section');
    landmark.className='featured-landmark';
    landmark.innerHTML='<p class="tag">代表地标</p><h2>贡嘎山</h2><p>大雪山主峰 · 7508.9 米</p>';
    const visit=makeButton('gongga','list');
    visit.classList.add('primary');
    visit.textContent='查看卫星近景';
    visit.setAttribute('aria-label','查看贡嘎山卫星近景');
    landmark.append(visit);
    host.append(guide,landmark);
  }
  article.sections.forEach(([name,copy],index)=>{
    const section=document.createElement('section');
    section.className='article-passage';
    const heading=document.createElement('h2'); heading.textContent=name;
    const paragraph=document.createElement('p');
    paragraph.textContent=copy;
    section.append(heading,paragraph);host.append(section);
    if(story==='overview'&&name==='横断山脉在哪里') appendResearchExtent(section);

    if(index===article.imageAfter&&article.image!==currentCover){
      const photo=imageFigure(article.image);
      if(photo) host.append(photo);
    }
  });
  host.append(referenceList(article.references));
}

const mapView=root.querySelector('#ha-map-view');
const columnView=root.querySelector('#ha-column-view');
/* @include content/column-library.js */
const legacyTopics=['climate','life','people','ice'];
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
const columnSequence=columnTopics.flatMap(topic=>columnLibrary[topic].articles.map(article=>[topic,article.id]));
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

function articleForLandmark(id){
  if(!id) return null;
  const linked=columnSequence.find(([topic,articleId])=>
    columnLibrary[topic].articles.some(article=>article.id===articleId&&article.place===id)
  );
  if(linked) return linked;
  const topic=places[id]?.[5];
  if(!legacyTopics.includes(topic)) return null;
  const key=compatibleTopic(topic);
  return [key,columnLibrary[key].articles[0]?.id];
}

function compatibleTopic(key){
  if(Object.hasOwn(columnLibrary,key)) return key;
  if(!legacyTopics.includes(key)) return null;
  return columnTopics.find(topic=>columnLibrary[topic].articles.some(article=>places[article.place]?.[5]===key))||columnTopics[0];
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
  root.dataset.view=mapView.hidden?'columns':state.mode;
  root.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===root.dataset.view)));
}

function openMap(){
  if(!mapView.hidden) return false;
  mapView.hidden=false;
  columnView.hidden=true;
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
  columnSection=article&&/^[1-9]\d*$/.test(sectionId)&&Number(sectionId)<=article.sections.length?String(sectionId):null;
  flight=null;
  mapView.hidden=true;
  columnView.hidden=false;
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
  columnHeading.textContent=article.title;
  root.querySelector('#ha-column-deck').textContent=article.summary;
  const cover=root.querySelector('#ha-column-cover');
  const image=imageFigure(article.image||placePhoto[article.place]);
  cover.replaceChildren(...(image?[image]:[]));
  cover.hidden=!image;

  const body=root.querySelector('#ha-column-body');
  body.replaceChildren();
  columnOutline.replaceChildren();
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
  for(const [label,url] of article.sources){
    const link=document.createElement('a');
    link.href=url;
    link.textContent=label;
    sourceList.append(link);
  }
  const place=Object.hasOwn(places,article.place)?article.place:null;
  columnExample.hidden=!place;
  if(place){
    columnExample.href='#'+new URLSearchParams({place});
    columnExample.dataset.place=place;
    columnExample.textContent='在地图上看'+places[place][0];
  }
  const related=topic.articles.filter(item=>item.id!==article.id);
  columnRelated.hidden=!related.length;
  columnRelatedList.replaceChildren(...related.map(item=>columnEntry(topicKey,item)));

  if(columnSection) focusColumnSection(columnSection,false);
  else {
    scrollAtlasTo(0);
    columnHeading.focus({preventScroll:true});
  }
}

columnDirectoryLink.addEventListener('click',event=>handleAtlasLink(event,()=>openColumn(columnTopic)));
columnExample.addEventListener('click',event=>handleAtlasLink(event,()=>{
  if(Object.hasOwn(places,columnExample.dataset.place)) showPlace(columnExample.dataset.place);
}));

/* @include src/map/place-lookup.js */
const placeQuery=root.querySelector('#ha-place-query');
const placeCount=root.querySelector('#ha-place-count');
const searchClear=root.querySelector('.atlas-search-clear');
const searchEmpty=root.querySelector('.atlas-empty');
const lookupForm=root.querySelector('#ha-lookup-form');
const lookupQuery=root.querySelector('#ha-lookup-query');
const lookupResults=root.querySelector('#ha-lookup-results');
const lookupStatus=root.querySelector('.atlas-lookup-status');
const lookupSection=root.querySelector('.atlas-lookup');
/* @include src/map/groups.js */
const previewPin=document.createElement('span');
previewPin.className='pin atlas-preview-pin';
previewPin.hidden=true;
const extraAliases={
  yulongcuo:['新路海','玉隆拉错','玉龙拉措'],
  milk:['牛奶海','俄绒措'],
  shudu:['属都湖','都湖'],
  kawagebo:['卡瓦格博峰','梅里主峰','卡瓦博格']
};

function atlasSearchText(value){
  return String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
}

const localPlaceTerms=Object.fromEntries(Object.entries(places).map(([id,[name]])=>[
  id,[name,landmarkGeography[id]?.[0],...(catalogAdditions[id]?.aliases||[]),...(extraAliases[id]||[])].filter(Boolean).map(atlasSearchText)
]));

for(const [value,[label]] of Object.entries(types)){
  category.add(new Option(label,value));
}

function renderLandmarkDirectory(){
  const query=atlasSearchText(placeQuery.value);
  const items=Object.keys(places).filter(id=>
    (category.value==='all'||landmarkCategories[id].includes(category.value))&&
    (!query||localPlaceTerms[id].some(term=>term.includes(query)))
  );
  if(query){
    const rank=id=>localPlaceTerms[id].includes(query)?0:localPlaceTerms[id].some(term=>term.startsWith(query))?1:2;
    items.sort((a,b)=>rank(a)-rank(b));
  }
  placeCount.textContent='找到 '+items.length+' 处地标';
  searchClear.hidden=!placeQuery.value;
  renderGroupDirectory(query);
  searchEmpty.hidden=Boolean(items.length||(!groupDirectory.hidden));
  stopList.replaceChildren(...items.map(id=>makeButton(id,'directory')));
  const homePins=['gongga','tiger','milk','kawagebo','salt','bing'];
  const featured=category.value==='all'&&!query?items.filter(id=>homePins.includes(id)):items.slice(0,24);
  pinHost.replaceChildren(...featured.map(id=>makeButton(id,'pin')));
  queueRender();
}

placeQuery.addEventListener('input',()=>{
  renderLandmarkDirectory();
  scheduleNavigationSnapshot();
});
category.addEventListener('change',()=>{
  renderLandmarkDirectory();
  scheduleNavigationSnapshot();
});
searchClear.addEventListener('click',()=>{
  placeQuery.value='';
  placeQuery.focus();
  renderLandmarkDirectory();
  scheduleNavigationSnapshot();
});
root.querySelector('.atlas-search').addEventListener('submit',event=>{
  event.preventDefault();
  if(placeQuery.value.trim()&&!groupDirectory.hidden) groupDirectory.querySelector('a')?.click();
  else stopList.querySelector('button')?.click();
});
placeQuery.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'&&stopList.firstElementChild){
    event.preventDefault();
    stopList.firstElementChild.focus();
  }
});
stopList.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
  const focused=event.target.closest('button');
  if(!focused) return;
  event.preventDefault();
  if(event.key==='ArrowDown') (focused.nextElementSibling||focused).focus();
  else if(event.key==='ArrowUp') (focused.previousElementSibling||placeQuery).focus();
  else (event.key==='Home'?stopList.firstElementChild:stopList.lastElementChild).focus();
});

function lookupCandidateById(id){
  return lookupAtlasPlace(id).find(item=>item.id===id&&item.previewOnly)||null;
}

function renderLookupCandidates(query){
  lookupResults.replaceChildren();
  lookupStatus.textContent='';
  if(!query.trim()) return;
  const candidates=lookupAtlasPlace(query.trim());
  lookupStatus.textContent=candidates.length?'找到 '+candidates.length+' 个候选。':'离线地名数据中没有匹配项，可试试别名。';
  for(const candidate of candidates){
    const row=document.createElement('li');
    const button=document.createElement('button');
    button.type='button';
    button.className='atlas-lookup-candidate';
    const kind=candidate.kind==='range'?'山脉':candidate.kind==='river'?'河流':candidate.previewOnly?'参考定位':'地标';
    button.textContent=[candidate.name,kind,candidate.region].filter(Boolean).join(' · ');
    button.addEventListener('click',()=>{
      if(candidate.previewOnly){
        showLookupPreview(candidate);
      }else if(candidate.kind==='range'&&mountainRanges[candidate.id]){
        showMountainRange(candidate.id);
      }else if(candidate.kind==='river'){
        const point=candidate.point||principalRivers.find(item=>item[0]===candidate.id)?.[3];
        if(point) highlightNamedRiver(candidate.id,point);
      }else if(places[candidate.id]){
        showPlace(candidate.id);
      }
      title.focus({preventScroll:true});
    });
    row.append(button);
    lookupResults.append(row);
  }
}

lookupForm.addEventListener('submit',event=>{
  event.preventDefault();
  renderLookupCandidates(lookupQuery.value);
  scheduleNavigationSnapshot();
});

function showLookupPreview(candidate){
  if(!candidate?.previewOnly||!candidate.point?.every(Number.isFinite)) return;
  if(!navigationInProgress) return navigateAtlas(()=>showLookupPreview(candidate));
  openMap();
    clearLandmarkGroup();
  state.mode='places';
  state.place=null;
  state.ridge=null;
  state.preview=candidate;
  state.extent=false;
  state.indexRiver=null;
  state.area='regional';
  state.river='all';
  renderDetails();
  fly([...uv(...candidate.point),3.8,0],true,67);
  scrollToMapOnMobile();
}

function renderLookupPreview(){
  const candidate=state.preview;
  tag.textContent='参考定位'+(candidate.region?' / '+candidate.region:'');
  title.textContent=candidate.name;
  description.textContent='此点用于对照区域位置。地图使用区域模拟地形。';
  renderAtlasArticle(null,null);
  if(candidate.source?.startsWith('https://')){
    const source=document.createElement('a');
    source.href=candidate.source;
    source.textContent='参考定位资料';
    const reading=root.querySelector('#ha-knowledge');
    reading.hidden=false;
    reading.append(source);
  }
  previewPin.textContent=candidate.name;
  pinHost.append(previewPin);
  action.textContent='返回地名查找';
  syncSceneControls(null);
}

/* @include src/state.js */
  const nearbyList=root.querySelector('.nearby-landmarks');
  const nearbyNote=root.querySelector('.nearby-note');
  const nearbyDirectory=root.querySelector('.nearby-directory');

  function landmarkDistance(first,second){
    const [lon1,lat1]=geographicPlaces[first].map(degrees=>degrees*Math.PI/180);
    const [lon2,lat2]=geographicPlaces[second].map(degrees=>degrees*Math.PI/180);
    const chord=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin((lon2-lon1)/2)**2;
    return 12742*Math.asin(Math.min(1,Math.sqrt(chord)));
  }

  function renderNearbyLandmarks(id){
    nearbyDirectory.open=false;
    if(!id){
      nearbyList.replaceChildren();
      return;
    }
    const type=places[id][1];
    const nearest=Object.keys(places).filter(candidate=>candidate!==id&&landmarkCategories[candidate].includes(type))
      .map(candidate=>({candidate,distance:landmarkDistance(id,candidate)}))
      .sort((a,b)=>a.distance-b.distance||a.candidate.localeCompare(b.candidate)).slice(0,4);
    nearbyNote.textContent=nearest.length?'按直线距离排序':'暂无同类地标';
    nearbyList.replaceChildren(...nearest.map(({candidate,distance})=>{
      const li=document.createElement('li');
      const button=makeButton(candidate,'list');
      const name=document.createElement('span');
      const label=document.createElement('span');
      button.className='nearby-landmark';
      button.removeAttribute('aria-pressed');
      name.className='nearby-name';
      name.textContent=places[candidate][0];
      label.className='nearby-distance';
      label.textContent=distance<.01?'不足 10 米':distance<1?'约 '+(Math.round(distance*100)*10)+' 米'
        :distance.toLocaleString('zh-CN',{maximumFractionDigits:distance<100?1:0})+' 公里';
      button.replaceChildren(name,label);
      li.append(button);
      return li;
    }));
  }

  function renderDetails(){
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
    mobileReadingButton.textContent=browsing?'地标目录':state.group?'聚落详情':showingPlace||state.preview?'地标详情':'章节讲解';
    setMobileView(browsing?'reading':'map');
    root.querySelector('.place-directory').hidden=!browsing;
    root.querySelector('.related-places').hidden=!showingPlace;
    renderNearbyLandmarks(showingPlace?state.place:null);
    root.querySelector('.mobile-reading-actions').hidden=!overviewScene();
    root.querySelector('#ha-mobile-place-type').textContent=state.group?landmarkGroups[state.group].title:showingPlace?landmarkCategoryText(state.place):'全部地标';
    filter.hidden=stopList.hidden=root.querySelector('#ha-place-count').hidden=!browsing;
    root.querySelector('.panel').scrollTop=0;
    pinHost.replaceChildren();
    stopList.replaceChildren();
    const contextual=state.ridge||showingPlace||state.preview||state.indexRiver||state.group;
    root.querySelector('.range-back').hidden=!contextual;
    root.querySelector('[data-nav-overview]').hidden=!contextual;
    prepareRangeMarkers();
    sectionLaunch.hidden=!overviewScene();
    extentButton.hidden=!overviewScene();
    extentButton.setAttribute('aria-pressed',String(state.extent));
    if(!overviewScene()) setRidgeSection(false);
    if(state.ridge){
      const entry=mountainRanges[state.ridge];
      tag.textContent=entry.segment;
      title.textContent=entry.name;
      description.textContent=entry.lead;
      const reading=root.querySelector('#ha-knowledge');
      reading.hidden=false;
      reading.replaceChildren();
      appendRangeReading(reading,state.ridge);
      const [spotName]=rangeKeySpot(entry);
      action.textContent=rangeLandmarks[spotName]?'进入'+spotName+'卫星近景':'聚焦'+spotName;
      syncSceneControls(null);
      return;
    }
    if(state.mode==='story'){
      const [label,,,,cta]=chapters[state.story];
      const article=atlasArticles[state.story];
      tag.textContent=label;
      title.textContent=article.title;
      description.textContent=article.lead;
      renderAtlasArticle(state.story,null);
      action.textContent=state.story==='overview'?'继续阅读三江并流':cta;
      syncSceneControls(state.story);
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
      renderGroupReading();
      syncSceneControls(null);
      return;
    }
    if(state.preview){
      renderLookupPreview();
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
      description.textContent='搜索名称、别名，或按类别筛选。选择地标后，地图会移到相应位置。';
      renderAtlasArticle(null,null);
      action.textContent='回到地图导览';
      syncSceneControls(null);
      return;
    }
    const [name,,,,body,related]=places[state.place];
    tag.textContent=landmarkCategoryText(state.place)+' / '+(landmarkGeography[state.place]?.[0]||name);
    title.textContent=name;
    description.textContent=geoPlaceNarrative[state.place]||body;
    renderAtlasArticle(related,state.place);
    const article=articleForLandmark(state.place);
    if(state.area==='regional'){
      const note=document.createElement('p');
      note.className='atlas-coverage';
      note.textContent='此地标暂无专用近景，当前为区域卫星底图。';
      placeFacts.append(note);
    }
    action.textContent=article?'阅读专题':'继续读这一章';
    syncSceneControls(null);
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
    state.indexRiver=null;
    state.amount=key==='ice'?0:.5;
    state.river='all';
    state.place=null;
    renderDetails();
    frameMap(chapters[key][7]);
    scrollToMapOnMobile();
  }
  function placeRegionCamera(id){
    const [u,v]=places[id].slice(2,4);
    return [startU*.6+u*.4,startV*.6+v*.4,1.04,0];
  }
  function setPlaceScope(regional,previous=null,departure=null){
    state.placeContext=regional;
    updateViewpointUI();
    updateSaddleUI();
    const id=state.place;
    const saddle=currentSaddle();
    if(regional){
      fly(placeRegionCamera(id),true,82,1050,true);
    }else{
      const relationship=state.placeRelation&&currentViewpoint();
      const values=saddle?saddlePose():relationship?viewpointPose(id,relationship.target):placeCamera(id);
      if(state.area==='regional') values[2]=Math.min(values[2],7.5);
      const angle=saddle?76:relationship?65:id==='five-flower-lake'?76:defaultViewingAngle();
      if(previous&&previous!==id&&!motion.matches&&camera.zoom>14){
        const [u,v]=values;
        const distance=landmarkDistance(previous,id);
        const approachZoom=clamp(1240/(9+distance*1.5),2.6,98);
        const local=distance<25;
        const midpoint=local?[(u+camera.u)/2,(v+camera.v)/2]:[u,v];
        fly([...midpoint,Math.min(approachZoom,camera.zoom),local?camera.yaw:0],true,local?64:78,local?410:610,true);
        if(flight){
          flight.departure=departure;
          flight.onArrival=()=>fly(values,true,angle,local?650:1060,true);
        }
      }else fly(values,!root.hasAttribute('data-atlas-loading'),angle,1100,true);
    }
    updatePlaceLocator();
    scheduleNavigationSnapshot();
  }

  function showPlace(id){
    if(id!=null&&!Object.hasOwn(places,id)) return;
    if(!navigationInProgress) return navigateAtlas(()=>showPlace(id));
    openMap();
    clearLandmarkGroup();
    state.preview=null;
    const previous=state.place;
    const view=rendererCache.get(canvas);
    const departure=previous&&view?{area:view.detail.id,core:view.core?.id}:null;
    const place=places[id];
    state.mode='places';
    state.place=id;
    state.placeContext=false;
    state.placeRelation=Object.hasOwn(viewpointRelations,id);
    state.ridge=null;
    state.extent=false;
    state.indexRiver=null;
    const candidate=closeupForPlace[id]||areaForPlace[id];
    const bounds=candidate&&demSource[candidate]?.bounds;
    const location=geographicPlaces[id];
    const covered=Boolean(bounds&&location&&location[0]>=bounds[0]&&location[1]>=bounds[1]&&
      location[0]<=bounds[2]&&location[1]<=bounds[3]&&satelliteData[candidate]);
    state.area=covered?candidate:'regional';
    state.amount=place?.[5]==='ice'?0:.5;
    state.river='all';
    if(id && category.value!=='all' && !landmarkCategories[id].includes(category.value)) category.value='all';
    renderDetails();
    if(compactSection.matches&&atlasScrollTop()) scrollAtlasTo(0);
    if(id) setPlaceScope(false,previous,departure);
    else frameMap(chapters.overview[7]);
  }
  mapReturn.addEventListener('click',atlasBack);
  columnReturn.addEventListener('click',atlasBack);
  root.querySelector('[data-nav-overview]').addEventListener('click',()=>showStory('overview'));
  root.querySelectorAll('[data-place-directory]').forEach(button=>button.addEventListener('click',()=>{
    const next=button.dataset.placeDirectory;
    if(!next&&(state.place||state.preview||state.group)){atlasBack();return;}
    navigateAtlas(()=>{
      if(next) category.value=next;
      showPlace(null);
    });
    placeQuery.focus({preventScroll:true});
  }));
  root.querySelectorAll('[data-story]').forEach(button=>button.addEventListener('click',()=>showStory(button.dataset.story)));
  root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.mode==='columns') openColumn(columnTopic);
    else if(button.dataset.mode==='places') showPlace(null);
    else showStory('overview');
  }));
  action.addEventListener('click',()=>{
    if(state.group){if(selectedGroupMember()&&!state.groupDetail) openGroupDetail();else showPlace(null);return;}
    if(state.ridge){
      focusRangeSpot(state.ridge);
      return;
    }
    if(state.mode==='places'){
      if(state.preview){atlasBack();return;}
      const article=articleForLandmark(state.place);
      if(article) openColumn(...article);
      else showStory(state.place?places[state.place][5]:'overview');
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
    fly(pose,true,defaultViewingAngle());
  }
  const compass=root.querySelector('.compass');
  compass.addEventListener('click',()=>{
    const north=camera.yaw-Math.atan2(Math.sin(camera.yaw),Math.cos(camera.yaw));
    fly([camera.u,camera.v,camera.zoom,north],true,camera.angle);
  });

  const riverTraces=root.querySelector('.river-traces');
  const riverKey=root.querySelector('.river-key');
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
  const ridgeRiverGroup=document.createElementNS(svgNS,'g');
  riverTraces.append(chapterRiverGroup,ridgeRiverGroup);
  const ridgeRiverPaths=principalRivers.map(([id],index)=>({
    id,...riverOverlayPaths(ridgeRiverPalette[index],principalRiverPaths[id],ridgeRiverGroup)
  }));
  const riverPaths=channels.map(({name},id)=>{
    const label=document.createElement('span');
    label.style.setProperty('--river-color',riverColors[id]);
    label.textContent=name;
    riverKey.append(label);
    return {label,id:String(id),...riverOverlayPaths(riverColors[id],waterSource.filter(entry=>entry.id===id).map(entry=>entry.coords),chapterRiverGroup)};
  });
  function drawRiverTraces(chapter,atlas,projected,width,height){
    riverTraces.toggleAttribute('hidden',!chapter&&!atlas);
    chapterRiverGroup.style.display=chapter?'':'none';
    ridgeRiverGroup.style.display=atlas?'':'none';
    riverKey.hidden=!chapter;
    if(!chapter&&!atlas) return;
    riverTraces.setAttribute('viewBox','0 0 '+width+' '+height);
    const paths=atlas?ridgeRiverPaths:riverPaths;
    const selection=atlas?state.indexRiver:state.river;
    paths.forEach(({id,label,pair,data})=>{
      const active=selection===null||selection==='all'||selection===id;
      if(label) label.style.opacity=active?'1':'.58';
      if(atlas){
        pair[0].setAttribute('stroke-width',selection===id?'6.0':'3.3');
        pair[1].setAttribute('stroke-width',selection===id?'3.15':'1.65');
        for(const path of pair) path.style.opacity=active?'1':'.40';
      }
      let commands='';
      for(const points of data){
        let previous=null;
        for(const point of points){
          const [x,y]=projected(...point);
          if(x===-10000){previous=null;continue;}
          const next=x.toFixed(1)+' '+y.toFixed(1);
          if(previous) commands+='L'+next;
          else commands+='M'+next;
          previous=next;
        }
      }
      for(const path of pair){
        path.setAttribute('d',active||atlas?commands:'');
      }
    });
  }
  const mobileControlSlots=[
    ['.place-locator','.mobile-camera-tools'],
    ['.camera-actions','.mobile-camera-tools'],
    ['.map-facts','.mobile-context-tools'],
    ['.viewpoint-controls','.mobile-context-tools'],
    ['.saddle-controls','.mobile-context-tools'],
    ['.group-controls','.mobile-context-tools'],
    ['.group-return','.mobile-context-tools']
  ].map(([control,slot])=>{
    const node=scene.querySelector(control);
    const marker=document.createComment('Desktop '+control);
    node.before(marker);
    return {node,marker,slot:root.querySelector(slot)};
  });
  function syncMobileControls(){
    const docked=compactSection.matches;
    for(const {node,marker,slot} of mobileControlSlots){
      if(docked&&node.parentNode!==slot) slot.append(node);
      if(!docked&&node.parentNode!==scene) marker.after(node);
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
  function draw(moveCamera,cameraInMotion){
    const story=state.mode==='story'?state.story:state.place?places[state.place][5]:null;
    const place=state.place && places[state.place];
    const group=selectedGroup();
    const model=!satelliteScene();
    updatePlaceLocator();
    const departure=flight?.departure;
    const coreId=departure?departure.core:detailCoreId();
    scene.dataset.model=String(model);
    scene.dataset.range=state.ridge||'';
    scene.dataset.group=group?state.group:'';
    scene.dataset.groupMember=group?state.groupMember||'':'';
    scene.dataset.satellite=String(!model);
    root.querySelector('#ha-satellite-credit').hidden=model;
    const projected=drawTerrain(canvas,camera,{
      area:departure?.area||state.area,group:Boolean(group),focusRange:state.ridge,indexRiver:state.indexRiver,model,satellite:!model,lines:false,scan:false,soft:false,moveCamera,exaggeration:vertical,
      overlay:state.mode==='story'?chapters[story][6]:place?.[1]==='ice'?'glacier':null,
      amount:state.amount,
      selectedRiver:state.river,
      focus:place?[place[2],place[3]]:undefined,
      coreId
    });
    drawGroupMarkers(projected);
    const saddleDisplayed=drawSaddle(projected,model);
    if(!projected){viewpointGraphic.hidden=true;return;}
    const relationDisplayed=drawViewpoint(projected,model)||saddleDisplayed;
    if(overviewScene()&&!sectionPanel.hidden){
      updateSectionMap(projected,canvas.clientWidth,canvas.clientHeight);
    }
    const rendered=rendererCache.get(canvas);
    const detail=rendered?.detail||region;
    const core=rendered?.core;
    const mapKind=state.preview?'参考定位':model?(place?'全局位置':'模拟地形')
      :group?(state.groupDetail?'聚落局部':'卫星中景'):core?'高清卫星近景':canvas.dataset.imagery?.startsWith('close-')?'卫星近景':'区域卫星图';
    setReadout('#ha-map-kind',mapKind);
    root.querySelector('#ha-core-credit').hidden=!(core||detail.source==='copernicus-glo30');
    const currentImagery=satelliteData[core?.id||canvas.dataset.imagery];
    const coreDate=currentImagery?.acquired;
    const coreSceneCredit=root.querySelector('#ha-core-scene-credit');
    coreSceneCredit.hidden=!coreDate;
    if(coreDate){
      const date=root.querySelector('#ha-core-date');
      if(date.textContent!==coreDate){
        date.textContent=coreDate;
        date.dateTime=coreDate;
      }
      const link=root.querySelector('#ha-core-sentinel-link');
      if(link.getAttribute('href')!==currentImagery.source) link.href=currentImagery.source;
    }
    compass.querySelector('i').style.transform='rotate('+(-camera.yaw*180/Math.PI)+'deg)';
    drawRiverTraces(state.mode==='story'&&story==='rivers',(ridgeMapScene()&&!state.extent)||(place&&model),projected,canvas.clientWidth,canvas.clientHeight);
    const closeupVisible=canvas.dataset.imagery?.startsWith('close-');
    root.querySelector('#ha-closeup-credit').hidden=model||!closeupVisible||Boolean(currentImagery?.acquired);
    const imageryCredit=coreDate?'卫星影像 · Sentinel-2 · '+coreDate:closeupVisible?'近景影像 · EOX / Copernicus Sentinel-2 · 2016':'区域影像 · NASA Blue Marble';
    const elevationCredit=(core||detail.source==='copernicus-glo30')?'高程 · Copernicus GLO-30 / Mapzen Terrain Tiles':'高程 · Mapzen Terrain Tiles';
    setReadout('#ha-map-credit',model?'高程 · Mapzen Terrain Tiles　 河流 · Natural Earth / OpenStreetMap':imageryCredit+'　 '+elevationCredit);
    setReadout('#ha-reading-credit',model?'高程 · Mapzen Terrain Tiles':imageryCredit);
    const opticalScale=satelliteData[core?.id||canvas.dataset.imagery]?.step;
    const wantsPhoto=!model;
    const opticalLabel=opticalScale?' · 影像约 '+opticalScale+' 米':wantsPhoto&&canvas.dataset.mode==='webgl'?' · 正在准备影像':'';
    setReadout('#ha-grid',model?(detail===region?'主区网格约 2.2 公里':terrainSourceText(detail))+(canvas.dataset.mode==='webgl'?' · 垂直 ×'+vertical.toFixed(1):' · 2D 坡影'):terrainSourceText(core||detail)+(canvas.dataset.mode==='relief'?' · 2D 坡影':'')+opticalLabel);
    const [longitude,latitude]=coords(region.x0+(region.x1-region.x0)*camera.u,region.z0+(region.z1-region.z0)*camera.v);
    setReadout('#ha-reading',latitude.toFixed(3)+'° N · '+longitude.toFixed(3)+'° E'+(!model&&canvas.dataset.mode==='webgl'?' · 垂直 ×'+vertical.toFixed(1):''));
    if(state.mode==='story'&&story==='relief'){
      const chart=root.querySelector('#ha-profile');
      const key=[detail.id,state.amount,chart.clientWidth,chart.clientHeight].join('|');
      if(lastProfile!==key){
        drawProfile(chart,detail,state.amount);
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
    let closeupBox;
    if(state.place){
      const [,,u,v]=places[state.place];
      const [x,y]=projected(u,v);
      closeupAnchor.hidden=relationDisplayed||x<5||x>canvas.clientWidth-5||y<5||y>canvas.clientHeight-5;
      if(!closeupAnchor.hidden){
        closeupAnchor.style.transform='translate3d('+x+'px,'+y+'px,0)';
        closeupBox={left:x-8,right:x+8,top:y-8,bottom:y+8};
      }
    }
    if(cameraInMotion&&labelLayoutReady){
      // During camera motion, keep the existing visibility and move each label with its anchor.
      moveMapLabels(projected);
      return;
    }
    const regionalOverview=overviewScene()&&!state.extent&&!state.indexRiver;
    const occupied=mapLabelObstacles();
    if(closeupBox) occupied.push(closeupBox);
    const pins=Array.from(pinHost.querySelectorAll('button.pin')).sort((a,b)=>pinPriority(b)-pinPriority(a));
    const regionOrientation=model&&((overviewScene()&&!state.extent&&!state.indexRiver&&camera.zoom<=2.9)||
      (place&&state.placeContext&&camera.zoom<=2.9));
    positionRegionLabels(projected,canvas.clientWidth,canvas.clientHeight,regionOrientation,occupied);
    const reduceRiverLabels=regionalOverview&&compactSection.matches&&camera.zoom<1.65;
    positionRangeMarkers(projected,canvas.clientWidth,canvas.clientHeight,occupied,reduceRiverLabels);
    const zoomTier=camera.zoom<1.65?0:camera.zoom<2.8?1:camera.zoom<4.6?2:3;
    const labelBudget=compactSection.matches?5:10;
    let overviewPins=0;
    for(const button of pins){
      const tier=Number(button.dataset.overviewTier||0);
      button.hidden=Boolean(tier&&(state.extent||state.indexRiver||tier>zoomTier||overviewPins>=labelBudget));
      if(button.hidden) continue;
      const [, ,u,v]=places[button.dataset.place];
      const [x,y]=projected(u,v);
      const width=button.offsetWidth;
      const height=button.offsetHeight;
      const left=Math.max(4,Math.min(x-12,canvas.clientWidth-width-4));
      const top=Math.max(58,Math.min(y-height/2,canvas.clientHeight-height-66));
      const box={left,top,right:left+width,bottom:top+height};
      const overlaps=!labelFits(box,occupied);
      const [gx,gz]=world(...geographicPlaces[button.dataset.place]);
      const outside=x<0||x>canvas.clientWidth||y<0||y>canvas.clientHeight||(detail!==region&&!inArea(detail,gx,gz));
      button.classList.toggle('occluded',overlaps||outside);
      if(!button.classList.contains('occluded')){
        if(tier) overviewPins++;
        occupied.push(box);
        placeMapLabel(button,[u,v],x,y,left,top);
      }
    }
    labelLayoutReady=true;
  }
  function advanceOrbit(now){
    const view=rendererCache.get(canvas);
    if(!view) return false;
    const orbit=view.orbit;
    const damping=orbit.dampingFactor;
    const elapsed=view.controlTime?now-view.controlTime:1000/60;
    if(orbit.enableDamping) orbit.dampingFactor=1-(1-damping)**clamp(elapsed*60/1000,.5,4);
    const changed=orbit.update();
    orbit.dampingFactor=damping;
    view.controlTime=changed?now:0;
    return changed;
  }
  const placeLocator=root.querySelector('.place-locator');
  const locatorDot=placeLocator.querySelector('.locator-dot');
  const locatorAction=placeLocator.querySelector('.locator-action');
  let locatorPlace,locatorScope;
  function locatorPoint([lon,lat]){
    return [11+(lon-96.1)*11.05, 8+(34-lat)*9.6];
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
    placeLocator.addEventListener('click',()=>{if(state.place) setPlaceScope(!state.placeContext);});
  }
  function updatePlaceLocator(){
    const place=state.place;
    const regional=Boolean(state.placeContext&&place);
    if(place===locatorPlace&&regional===locatorScope) return;
    locatorPlace=place;
    locatorScope=regional;
    placeLocator.hidden=!place;
    scene.dataset.placeScope=place?(regional?'region':'local'):'';
    if(!place) return;
    const [x,y]=locatorPoint(geographicPlaces[place]);
    locatorDot.setAttribute('cx',x);
    locatorDot.setAttribute('cy',y);
    locatorAction.textContent=regional?'飞回卫星近景':'查看全局位置';
    placeLocator.setAttribute('aria-label',locatorAction.textContent+'：'+places[place][0]);
  }
  function finishAtlasStartup(){
    if(!root.hasAttribute('data-atlas-loading')) return;
    for(const node of root.querySelectorAll('.modes,.header-attribution,.atlas')) node.inert=false;
    root.removeAttribute('data-atlas-loading');
  }
  let mapStartupMeasured=false;
  function markMapStartup(){
    if(mapStartupMeasured||!canvas.dataset.mode) return;
    mapStartupMeasured=true;
    if(canvas.dataset.mode==='webgl') performance.mark('atlas-map-interactive');
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!performance.getEntriesByName('atlas-map-visible','mark').length) performance.mark('atlas-map-visible');
    }));
  }
  let labelSettleTimer;
  function holdMapLabels(){
    clearTimeout(labelSettleTimer);
    labelSettleTimer=setTimeout(()=>{
      labelSettleTimer=undefined;
      queueRender();
    },180);
  }
  function queueRender(){
    if(mapView.hidden||frame!==undefined) return;
    frame=requestAnimationFrame(now=>{
      if(mapView.hidden){
        frame=undefined;
        return;
      }
      const moveCamera=Boolean(flight)||nextPose;
      let controlsMoved=false;
      if(flight){
        const t=clamp((now-flight.start)/flight.duration,0,1);
        const ease=flight.geographic?t*t*(3-2*t):1-Math.pow(1-t,3);
        for(const key of Object.keys(camera)){
          camera[key]=flight.from[key]+(flight.to[key]-flight.from[key])*ease;
        }
        if(flight.geographic){
          camera.zoom=flight.from.zoom*(flight.to.zoom/flight.from.zoom)**ease;
        }
        vertical=flight.fromVertical+(flight.toVertical-flight.fromVertical)*ease;
        if(t===1){
          const arrive=flight.onArrival;
          flight=null;
          arrive?.();
        }
      }else if(!nextPose){
        controlsMoved=advanceOrbit(now);
      }
      nextPose=false;
      if(flight||controlsMoved) holdMapLabels();
      draw(moveCamera,labelSettleTimer!==undefined);
      finishAtlasStartup();
      if(!scene.inert) markMapStartup();
      frame=undefined;
      if(flight||controlsMoved) queueRender();
      if(moveCamera||controlsMoved) scheduleNavigationSnapshot();
    });
  }
  root.querySelector('.map-help').addEventListener('toggle',queueRender);
  new ResizeObserver(()=>{
    labelLayoutReady=false;
    queueRender();
  }).observe(scene);
  initializePlaceLocator();
  syncMobileControls();
  initializeAtlasNavigation();
  if(mapView.hidden) finishAtlasStartup();
  queueRender();
})();
