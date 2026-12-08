
(() => {
  const root = document.getElementById('hengduan-atlas');
  const canvas = root.querySelector('canvas');
  const scene = root.querySelector('.scene');
  const presets=root.querySelectorAll('[data-preset]');
  const category = root.querySelector('#ha-category');
  const filter = root.querySelector('.filter');
  const stopList = root.querySelector('.stop-list');
  const pinHost = root.querySelector('.pins');
  const regionLabels=[
    ['青藏高原东缘',98.86,31.97],
    ['川西',102.78,30.48],
    ['滇西北',100.12,26.27]
  ].map(([text,lon,lat])=>{
    const node=document.createElement('span');
    node.textContent=text;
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
  const zoom=key?Math.max(53,Math.min(75,nominal*2.2)):nominal;
  const preset=[zoom,original?.[1]??.34];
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

  const state={mode:'story',story:'overview',place:null,ridge:null,amount:.5,river:'all',area:'regional',preset:'home',extent:false,indexRiver:null};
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
    if(satelliteScene()) return 1.1;
    if(overviewScene()) return overviewVertical;
    if(state.ridge) return 2.42;
    const nominal=chapters[state.mode==='story'?state.story:'overview'][7][2];
    return Math.max(1.12,5.8/Math.sqrt(nominal));
  }
  function fly(values,animate=true,angle=defaultViewingAngle()){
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
    const target={u,v,zoom,yaw,angle:Math.max(29,angle)};
    const targetVertical=presetVertical();
    if(!animate || motion.matches){
      Object.assign(camera,target);
      vertical=targetVertical;
      flight=null;
    }else{
      flight={from:{...camera},to:target,start:performance.now(),fromVertical:vertical,toVertical:targetVertical};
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
      button.textContent=place[0];
    }
    button.addEventListener('click',()=>{
      showPlace(id);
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
    clearPreset();
    fly([...uv(100.5,29.34),compactSection.matches?.77:.93,0],true,82);
    scrollToMapOnMobile();
  }else setPreset('home');
}
extentButton.addEventListener('click',toggleResearchExtent);
function highlightNamedRiver(id,point){
  if(state.ridge) showStory('overview');
  if(state.extent){
    state.extent=false;
    extentButton.setAttribute('aria-pressed','false');
    prepareRangeMarkers();
  }
  state.indexRiver=id;
  for(const label of root.querySelectorAll('.range-river-toggle')){
    label.setAttribute('aria-pressed',String(label.dataset.river===id));
  }
  clearPreset();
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
  if(kind==='map'){node.className='range-marker';node.hidden=true;}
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
      const marker=makeRangeButton(id,'map');
      marker.dataset.overviewLabel=id==='shaluli'?'mobile':['minshan','gaoligong'].includes(id)?'desktop':'zoom';
      rangeLabels.append(marker);
    }
    for(const [name,lon,lat] of overviewRiverLabels){
      const river=principalRivers.find(([,riverName])=>riverName===name);
      const label=document.createElement(river?'button':'span');
      label.className='range-context map-river overview-river';
      label.dataset.overviewLabel=['雅砻江','澜沧江'].includes(name)?'desktop':'zoom';
      label.textContent=name;
      if(river){
        label.type='button';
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
function positionRangeMarkers(projected,w,h){
  const occupied=[];
  const brief=overviewScene()&&!state.extent&&!state.indexRiver&&camera.zoom<1.65;
  for(const node of rangeLabels.children){
    const priority=node.dataset.overviewLabel;
    if(brief&&(priority==='zoom'||priority==='desktop'&&compactSection.matches)){
      node.hidden=true;
      continue;
    }
    const id=node.dataset.mountain;
    const entry=mountainRanges[id];
    const coords=entry?entry.label:[+node.dataset.longitude,+node.dataset.latitude];
    const [x,y]=projected(...uv(...coords));
    node.hidden=x<3||x>w-3||y<63||y>h-65;
    if(node.hidden) continue;
    const width=node.offsetWidth,height=node.offsetHeight;
    const overviewRiver=node.classList.contains('overview-river');
    const [dx,dy]=entry?entry.shift:overviewRiver?[0,0]:[0,node.classList.contains('map-anchor')?-21:-14];
    const px=x-width/2+dx,py=y-height/2+dy;
    const shifts=overviewRiver?[
      [0,0],[0,17],[0,-17],[15,0],[-15,0],[0,34],[0,-34],[15,22],[-15,22],
      [15,-22],[-15,-22],[25,38],[-25,38],[25,-38],[-25,-38],[0,60],[0,-60]
    ]:[0,30,-30,62,-62,91,-91].map(delta=>[0,delta]);
    const position=shifts.map(([ox,oy])=>[clamp(px+ox,7,w-width-7),clamp(py+oy,64,h-height-73)])
      .find(([left,top])=>occupied.every(other=>
        left+width+5<=other.left||left-5>=other.right||top+height+4<=other.top||top-4>=other.bottom));
    if(!position){node.hidden=true;continue;}
    const [left,top]=position.map(Math.round);
    node.style.transform='translate3d('+left+'px,'+top+'px,0)';
    occupied.push({left,right:left+width,top,bottom:top+height});
  }
  return occupied;
}
function scrollToMapOnMobile(){
  if(compactSection.matches&&scene.getBoundingClientRect().top<-24) window.scrollTo(0,0);
}
function showMountainRange(id){
  if(!mountainRanges[id]) return;
  openMap();
  state.mode='story';
  state.story='overview';
  state.ridge=id;
  state.area=demSource['range-'+id]?'range-'+id:id==='qionglai'?'siguniang':'regional';
  state.extent=false;
  state.indexRiver=null;
  state.place=null;
  state.river='all';
  renderDetails();
  setPreset('home',rangePosition(id));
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
  markPreset(null);
  fly([...uv(lon,lat),4.8,mountainRanges[id].center[3]-.18],true,52);
}

function renderPlaceFacts(place){
  placeFacts.hidden=!place;
  placeFacts.replaceChildren();
  if(!place) return;
  const [name,basin,note,range]=landmarkGeography[place];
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
      link.textContent=addition.name+' · 地理资料';
      references.append(heading,link);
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
const columnTopics=['climate','life','people','ice'];
const columnHeading=root.querySelector('#ha-column-title');
const columnBodies={
  climate:{read:'读剖面时先找谷底和山顶，再看高度变化。若沿两条不同坡面上山，先比较同一海拔处的日照与水分条件。'},
  life:{read:'先找出两片高山生境，再看它们之间经过什么环境。对适应低温的高山物种和沿河迁移的物种，同一条峡谷可能起不同作用。'},
  people:{read:'沿图中的河流走，找出转折点、渡点和山口。沿河可以减少爬升，过河或翻山则要寻找适合通行的位置。'},
  ice:{read:'顺着箭头看冰体从积累区流向消融区。冰的运动方向和冰川末端的位置变化可以同时不同。'}
};
let columnTopic=columnTopics[0];
let mapScroll=0;
function highlightBrowseMode(){
  root.dataset.view=mapView.hidden?'columns':state.mode;
  root.querySelectorAll('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===root.dataset.view)));
}
function openMap(){
  if(!mapView.hidden) return false;
  mapView.hidden=false;
  columnView.hidden=true;
  highlightBrowseMode();
  window.scrollTo(0,mapScroll);
  queueRender();
  return true;
}
function openColumn(key){
  const topic=exhibits[key];
  if(!topic||!columnBodies[key]) return;
  if(!mapView.hidden){
    mapScroll=window.scrollY;
    flight=null;
    mapView.hidden=true;
    columnView.hidden=false;
  }
  columnTopic=key;
  highlightBrowseMode();
  columnView.querySelectorAll('[data-column]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.column===key)));
  root.querySelector('#ha-column-topic').textContent=chapters[key][0];
  columnHeading.textContent=key==='ice'?'冰川为何退缩':chapters[key][1];
  root.querySelector('#ha-column-deck').textContent=topic.deck;
  const cover=root.querySelector('#ha-column-cover');
  cover.replaceChildren(diagramFigure(key));
  const body=root.querySelector('#ha-column-body');
  const contents=root.querySelector('#ha-column-outline');
  body.replaceChildren();
  contents.replaceChildren();
  topic.blocks.forEach(([heading,copy],index)=>{
    const section=document.createElement('section');
    section.className='column-section';
    section.id='ha-'+key+'-'+(index+1);
    const title=document.createElement('h2');title.textContent=heading;
    const paragraph=document.createElement('p');paragraph.textContent=key==='ice'&&index===2?copy.replace('本图的冰川轮廓来自开放街图，作为位置参考。','带有观测日期的轮廓可以用来定位冰川末端。要比较年代变化，还需要一致的测量口径。'):copy;
    section.append(title,paragraph);
    const outline=document.createElement('a');
    outline.href='#'+section.id;
    outline.textContent=heading;
    outline.addEventListener('click',event=>{
      event.preventDefault();
      section.scrollIntoView({block:'start',behavior:motion.matches?'auto':'smooth'});
    });
    contents.append(outline);
    body.append(section);
  });
  root.querySelector('#ha-column-observation').textContent=columnBodies[key].read;
  const source=root.querySelector('#ha-column-source');
  source.href=sources[key][1];
  source.textContent=sources[key][0];
  const next=columnTopics[(columnTopics.indexOf(key)+1)%columnTopics.length];
  const nextButton=root.querySelector('#ha-column-next');
  nextButton.dataset.nextTopic=next;
  nextButton.textContent='阅读'+chapters[next][0];
  window.scrollTo(0,0);
  columnHeading.focus({preventScroll:true});
}
columnView.querySelectorAll('[data-column]').forEach(button=>button.addEventListener('click',()=>openColumn(button.dataset.column)));
root.querySelector('#ha-column-return').addEventListener('click',()=>{
  openMap();
  root.querySelector('[data-mode="'+state.mode+'"]').focus({preventScroll:true});
});
root.querySelector('#ha-column-next').addEventListener('click',event=>openColumn(event.currentTarget.dataset.nextTopic));

  function renderDetails(){
    highlightBrowseMode();
    root.dataset.chapter=state.mode==='story'&&!state.ridge?state.story:'';
    updateReadingCover();
    renderPlaceFacts(state.mode==='places'?state.place:null);
  root.querySelectorAll('[data-story]').forEach(button=>button.setAttribute('aria-pressed',String(state.mode==='story' && button.dataset.story===state.story)));
    const browsing=state.mode==='places'&&!state.place;
    const showingPlace=state.mode==='places'&&Boolean(state.place);
    root.querySelector('.place-directory').hidden=!browsing;
    root.querySelector('.related-places').hidden=!showingPlace;
    root.querySelector('.mobile-reading-actions').hidden=!overviewScene();
    root.querySelector('#ha-mobile-place-type').textContent=showingPlace?types[places[state.place][1]][0]:'全部地标';
    filter.hidden=stopList.hidden=root.querySelector('#ha-place-count').hidden=!browsing;
    root.querySelector('.panel').scrollTop=0;
    pinHost.replaceChildren();
    stopList.replaceChildren();
    root.querySelector('.range-back').hidden=!state.ridge&&!showingPlace;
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
      if(state.story==='overview'){
        ['siguniang','gongga','kawagebo','milk','tiger'].forEach(id=>pinHost.append(makeButton(id,'pin')));
      }
      return;
    }
    const items=Object.keys(places).filter(id=>category.value==='all'||places[id][1]===category.value);
    root.querySelector('#ha-place-count').textContent=items.length+' 处地标';
    items.forEach(id=>stopList.append(makeButton(id,'list')));
    const overviewPins=['gongga','tiger','milk','kawagebo','salt','bing'];
    const pins=(category.value==='all'?items.filter(id=>overviewPins.includes(id)||id===state.place):items);
    pins.forEach(id=>pinHost.append(makeButton(id,'pin')));
    if(!state.place){
      tag.textContent='地标探索';
      title.textContent='在地图上选一处';
      description.textContent='选择景点、山峰、湖泊海子或冰川，镜头会移到相应场景。';
      renderAtlasArticle(null,null);
      action.textContent='回到地图导览';
      syncSceneControls(null);
      return;
    }
    const [name,type,,,body,related]=places[state.place];
    tag.textContent=types[type][0]+' / '+landmarkGeography[state.place][0];
    title.textContent=name;
    description.textContent=geoPlaceNarrative[state.place]||body;
    renderAtlasArticle(related,state.place);
    const article=columnTopics.includes(related);
    action.textContent=article?'阅读专题':'继续读这一章';
    syncSceneControls(null);
  }
  function showStory(key){
    if(columnTopics.includes(key)){openColumn(key);return;}
    openMap();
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
    setPreset('home',chapters[key][7]);
    scrollToMapOnMobile();
  }
  function showPlace(id){
    openMap();
    const place=places[id];
    state.mode='places';
    state.place=id;
    state.ridge=null;
    state.extent=false;
    state.indexRiver=null;
    state.area=closeupForPlace[id]||areaForPlace[id]||'regional';
    state.amount=place?.[5]==='ice'?0:.5;
    state.river='all';
    if(id && category.value!=='all' && category.value!==place[1]) category.value='all';
    renderDetails();
    scrollToMapOnMobile();
    setPreset('home',id?placeCamera(id):chapters.overview[7]);
  }
  root.querySelector('.range-back').addEventListener('click',()=>showStory('overview'));
  root.querySelectorAll('[data-place-directory]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.placeDirectory) category.value=button.dataset.placeDirectory;
    showPlace(null);
  }));
  root.querySelectorAll('[data-story]').forEach(button=>button.addEventListener('click',()=>showStory(button.dataset.story)));
  root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.mode==='columns'){
      openColumn(columnTopic);
      return;
    }
    const restored=openMap();
    if(button.dataset.mode==='places'){
      if(!restored||state.mode!=='places') showPlace(state.place);
    }else if(!restored){
      showStory(state.story);
    }
  }));
  category.addEventListener('change',()=>showPlace(state.place && (category.value==='all'||places[state.place][1]===category.value)?state.place:null));
  action.addEventListener('click',()=>{
    if(state.ridge){
      focusRangeSpot(state.ridge);
      return;
    }
    if(state.mode==='places'){
      showStory(state.place?places[state.place][5]:state.story);
      return;
    }
    const next=chapters[state.story][5];
    if(next.startsWith('place:')) showPlace(next.slice(6));
    else showStory(next);
  });
  function defaultViewingAngle(){
    return state.ridge?Math.max(47,mountainRanges[state.ridge].viewAngle):overviewScene()?overviewAngle:state.place||state.area!=='regional'?45:56;
  }
  function markPreset(name){
    state.preset=name;
    presets.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.preset===name)));
  }
  function clearPreset(){
    if(state.preset) markPreset(null);
  }
  function setPreset(name,values){
    const standard=()=>state.ridge?rangePosition(state.ridge):state.place?placeCamera(state.place):chapters[state.mode==='places'?'overview':state.story][7];
    const base=values||standard();
    let pose=base;
    let angle=defaultViewingAngle();
    if(name==='above'){
      pose=[base[0],base[1],base[2]*.93,0];
      angle=84;
    }
    if(name==='across'){
      pose=[base[0],base[1],base[2]*1.05,base[3]+1.10];
      angle=overviewScene()?49:base[2]<3?48:35;
    }
    markPreset(name);
    fly(pose,true,angle);
  }
  presets.forEach(button=>button.addEventListener('click',()=>setPreset(button.dataset.preset)));
  const compass=root.querySelector('.compass');
  compass.addEventListener('click',()=>{
    clearPreset();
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
  const fullscreenButton=root.querySelector('.terrain-fullscreen');
  const isExpanded=()=>document.fullscreenElement===scene||scene.classList.contains('terrain-expanded');
  function reflectFullscreen(){
    const expanded=isExpanded();
    syncRidgeSectionPlacement(expanded);
    fullscreenButton.setAttribute('aria-pressed',String(expanded));
    fullscreenButton.textContent=expanded?'退出全屏':'全屏';
    queueRender();
  }
  async function closeFullscreen(){
    scene.classList.remove('terrain-expanded');
    if(document.fullscreenElement===scene) await document.exitFullscreen();
    reflectFullscreen();
  }
  fullscreenButton.addEventListener('click',async()=>{
    if(isExpanded()){
      await closeFullscreen();
      return;
    }
    try{
      if(!document.fullscreenEnabled||!scene.requestFullscreen) throw new Error('Fullscreen API unavailable');
      await scene.requestFullscreen();
    }catch{
      scene.classList.add('terrain-expanded');
    }
    reflectFullscreen();
  });
  document.addEventListener('fullscreenchange',reflectFullscreen);
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&scene.classList.contains('terrain-expanded')) closeFullscreen();
  });

  let lastProfile='';
  function setReadout(id,value){
    const node=root.querySelector(id);
    if(node.textContent!==value) node.textContent=value;
  }
  function draw(moveCamera){
    const story=state.mode==='story'?state.story:state.place?places[state.place][5]:null;
    const place=state.place && places[state.place];
    const model=!satelliteScene();
    setReadout('#ha-map-kind',model?'模拟地形':'卫星近景');
    setReadout('#ha-map-credit',model?'高程 · Mapzen Terrain Tiles　 河流 · Natural Earth / OpenStreetMap':'近景影像 · EOX / Copernicus Sentinel-2（2016）　 高程 · Mapzen Terrain Tiles');
    setReadout('#ha-reading-credit',model?'高程 · Mapzen Terrain Tiles':'近景影像 · EOX / Copernicus Sentinel-2 · 2016');
    scene.dataset.model=String(model);
    scene.dataset.range=state.ridge||'';
    scene.dataset.satellite=String(!model);
    root.querySelector('#ha-satellite-credit').hidden=model;
    const projected=drawTerrain(canvas,camera,{
      area:state.area,focusRange:state.ridge,indexRiver:state.indexRiver,model,satellite:!model,lines:false,scan:false,soft:false,moveCamera,exaggeration:vertical,
      overlay:state.mode==='story'?chapters[story][6]:place?.[1]==='ice'?'glacier':null,
      amount:state.amount,
      selectedRiver:state.river,
      focus:place?[place[2],place[3]]:undefined
    });
    if(!projected) return;
    if(overviewScene()&&!sectionPanel.hidden){
      updateSectionMap(projected,canvas.clientWidth,canvas.clientHeight);
    }
    const detail=rendererCache.get(canvas)?.detail||region;
    for(const {node,position} of regionLabels){
      const [x,y]=projected(...uv(...position));
      node.hidden=!overviewScene()||compactSection.matches||camera.zoom<1.65||camera.zoom>2.9||x<62||x>canvas.clientWidth-53||y<132||y>canvas.clientHeight-47;
      if(!node.hidden) node.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
    }
    compass.querySelector('i').style.transform='rotate('+(-camera.yaw*180/Math.PI)+'deg)';
    drawRiverTraces(state.mode==='story'&&story==='rivers',ridgeMapScene()&&!state.extent,projected,canvas.clientWidth,canvas.clientHeight);
    const closeupVisible=canvas.dataset.imagery?.startsWith('close-');
    root.querySelector('#ha-closeup-credit').hidden=model||!closeupVisible;
    const opticalScale=canvas.dataset.imagery&&satelliteData[canvas.dataset.imagery]?.step;
    const wantsPhoto=!model;
    const opticalLabel=opticalScale?' · 影像约 '+opticalScale+' 米':wantsPhoto&&canvas.dataset.mode==='webgl'?' · 无卫星影像':'';
    setReadout('#ha-grid',model?(detail===region?'主区网格约 2.2 公里':terrainSourceText(detail))+(canvas.dataset.mode==='webgl'?' · 垂直 ×'+vertical.toFixed(1):' · 2D 坡影'):terrainSourceText(detail)+(canvas.dataset.mode==='relief'?' · 2D 坡影':'')+opticalLabel);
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
    const pins=Array.from(pinHost.querySelectorAll('.pin')).sort((a,b)=>pinPriority(b)-pinPriority(a));
    const occupied=positionRangeMarkers(projected,canvas.clientWidth,canvas.clientHeight);
    for(const button of pins){
      const [, ,u,v]=places[button.dataset.place];
      const [x,y]=projected(u,v);
      const width=button.offsetWidth;
      const height=button.offsetHeight;
      const left=Math.max(4,Math.min(x-12,canvas.clientWidth-width-4));
      const top=Math.max(58,Math.min(y-height/2,canvas.clientHeight-height-66));
      const box={left,top,right:left+width,bottom:top+height};
      const overlaps=occupied.some(other=>left<other.right+5&&box.right>other.left-5&&top<other.bottom+4&&box.bottom>other.top-4);
      const [gx,gz]=world(...geographicPlaces[button.dataset.place]);
      const outside=x<0||x>canvas.clientWidth||y>canvas.clientHeight||(detail!==region&&!inArea(detail,gx,gz));
      button.classList.toggle('occluded',(overlaps||outside)&&button.dataset.place!==state.place);
      if(!button.classList.contains('occluded')){
        occupied.push(box);
        button.style.transform='translate3d('+left+'px,'+top+'px,0)';
      }
    }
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
  let preloadingSatellite=false;
  let satelliteWaiting=false;
  function queueRender(){
    if(mapView.hidden||frame!==undefined) return;
    frame=requestAnimationFrame(now=>{
      if(mapView.hidden){
        frame=undefined;
        return;
      }
      const view=rendererCache.get(canvas);
      if(view&&satelliteScene()&&!satelliteTexturesReady(view,state.area)){
        satelliteWaiting=true;
        scene.setAttribute('aria-busy','true');
        scene.querySelector('.closeup-loading').hidden=false;
        view.orbit.enabled=false;
        frame=undefined;
        return;
      }
      if(satelliteWaiting){
        satelliteWaiting=false;
        scene.removeAttribute('aria-busy');
        scene.querySelector('.closeup-loading').hidden=true;
        if(view) view.orbit.enabled=true;
        if(flight) flight.start=now;
      }
      const moveCamera=Boolean(flight)||nextPose;
      let controlsMoved=false;
      if(flight){
        const t=Math.min(1,(now-flight.start)/680);
        const ease=1-Math.pow(1-Math.max(0,t),3);
        for(const key of Object.keys(camera)){
          camera[key]=flight.from[key]+(flight.to[key]-flight.from[key])*ease;
        }
        vertical=flight.fromVertical+(flight.toVertical-flight.fromVertical)*ease;
        if(t===1) flight=null;
      }else if(!nextPose){
        controlsMoved=advanceOrbit(now);
      }
      nextPose=false;
      draw(moveCamera);
      frame=undefined;
      if(!preloadingSatellite){
        const renderer=rendererCache.get(canvas);
        if(renderer){
          preloadingSatellite=true;
          const preload=()=>satelliteTexturesReady(renderer);
          if('requestIdleCallback' in window) window.requestIdleCallback(preload,{timeout:300});
          else window.setTimeout(preload,0);
        }
      }
      if(flight||controlsMoved) queueRender();
    });
  }
  new ResizeObserver(queueRender).observe(scene);
  renderDetails();
  queueRender();
})();
