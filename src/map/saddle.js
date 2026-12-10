// The saddle coordinate is catalog OSM node 634139253. The two unnamed
// shoulders are study points chosen on the local Copernicus GLO-30 grid.
/* @include-line content/saddle-data.js */
const saddleNS='http://www.w3.org/2000/svg';
const saddleElement=(tag,style,text)=>{
  const node=document.createElement(tag);
  if(style) node.className=style;
  if(text) node.textContent=text;
  return node;
};
const saddleSvgElement=(tag,attributes={})=>{
  const node=document.createElementNS(saddleNS,tag);
  for(const [key,value] of Object.entries(attributes)) node.setAttribute(key,value);
  return node;
};

const saddleControls=saddleElement('div','saddle-controls');
saddleControls.hidden=true;
saddleControls.setAttribute('role','group');
saddleControls.setAttribute('aria-label','折多山鞍部读图');
let saddleReadEnabled=true;
const saddleButtons=['鞍部读图','仅看卫星'].map((label,index)=>{
  const button=saddleElement('button','',label);
  button.type='button';
  button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>{
    saddleReadEnabled=index===0;
    setPlaceScope(false);
  });
  saddleControls.append(button);
  return button;
});
scene.append(saddleControls);

const saddleGraphic=saddleElement('div','saddle-graphic');
saddleGraphic.hidden=true;
saddleGraphic.setAttribute('aria-hidden','true');
const saddleMapSvg=saddleSvgElement('svg');
function saddleMapLine(name){
  const shadow=saddleSvgElement('path',{class:'saddle-line-under '+name+'-under'});
  const line=saddleSvgElement('path',{class:name});
  saddleMapSvg.append(shadow,line);
  return [shadow,line];
}
const saddleRoad=saddleMapLine('saddle-road');
const saddleRidge=saddleMapLine('saddle-ridge');
saddleGraphic.append(saddleMapSvg);
const saddleMarkers=[
  ['pass','垭口 · 低处'],
  ['north','北侧山肩'],
  ['south','南侧山肩'],
  ['road','G318 越岭示意']
].map(([kind,name])=>{
  const pin=saddleElement('span','saddle-marker');
  pin.dataset.kind=kind;
  const dot=saddleElement('i');
  const text=saddleElement('b','',name);
  pin.append(dot,text);
  saddleGraphic.append(pin);
  return {pin,text,kind};
});
scene.append(saddleGraphic);

const saddleReading=saddleElement('aside','saddle-reading');
saddleReading.hidden=true;
saddleReading.setAttribute('aria-label','折多山垭口地形说明');
const saddleTitle=saddleElement('h2','','折多山：两侧高，中间低');
const saddleIntro=saddleElement('p','','顺山脊看，北、南两侧的山肩都高于垭口；换到横穿山脊的方向，地面从垭口往两侧下降。这种一个方向凹、另一个方向凸的地形，就是鞍部。');
const saddleLegend=saddleElement('p','saddle-legend');
saddleLegend.append(saddleElement('span','saddle-key-ridge','浅绿色实线：山肩与鞍部对照'),
  saddleElement('span','saddle-key-road','金色虚线：G318 越岭方向示意'));
const saddleProfile=saddleElement('figure','saddle-profile');
saddleProfile.hidden=true;
const saddleProfileSvg=saddleSvgElement('svg',{viewBox:'0 0 320 72','aria-hidden':'true'});
const saddleNumbers=saddleElement('figcaption');
saddleProfile.append(saddleProfileSvg,saddleNumbers);
const saddleFoot=saddleElement('p','saddle-foot','山肩是高程取样位置，不是命名峰顶；金色虚线不是公路轨迹，也不表示可通行。');
const saddleLinks=saddleElement('p','saddle-links');
for(const [name,url] of Object.entries(zheduoSaddle.sources)){
  const link=saddleElement('a','',name);
  link.href=url;
  saddleLinks.append(link);
}
saddleReading.append(saddleTitle,saddleIntro,saddleLegend,saddleProfile,saddleFoot,saddleLinks);
root.querySelector('#ha-place-facts').after(saddleReading);

function isSaddlePlace(){
  return state.mode==='places'&&state.place==='zheduo-pass';
}
function currentSaddle(){
  return isSaddlePlace()&&saddleReadEnabled&&!state.placeContext;
}
function updateSaddleUI(){
  const visible=isSaddlePlace();
  if(!visible) saddleReadEnabled=true;
  saddleControls.hidden=!visible;
  saddleReading.hidden=!visible;
  saddleButtons.forEach((button,index)=>button.setAttribute('aria-pressed',
    String(visible&&!state.placeContext&&(index===0)===saddleReadEnabled)));
  if(!currentSaddle()) saddleGraphic.hidden=true;
}
function saddlePose(){
  // Project the shoulders across the taller (phone) view rather than across
  // its short horizontal axis. 300 zoom leaves safe space around both ends.
  return [...uv(...geographicPlaces['zheduo-pass']),300,0];
}

function saddleSampledRidge(){
  const [north,south]=[zheduoSaddle.points.north,zheduoSaddle.points.south];
  const pass=geographicPlaces['zheduo-pass'];
  const samplesBetween=(a,b)=>Array.from({length:20},(_,i)=>a.map((value,j)=>value+(b[j]-value)*i/20));
  return [...samplesBetween(north,pass),...samplesBetween(pass,south),south];
}
function updateSaddleProfile(){
  const id='core-zheduo-pass';
  if(!saddleProfile.hidden||!terrainLayerReady(id)) return;
  const dem=getArea(id);
  if(dem.id!==id) return;
  const heights=saddleSampledRidge().map(point=>metres(dem,...world(...point)));
  const min=Math.min(...heights)-8,max=Math.max(...heights)+8;
  const xy=heights.map((h,i)=>[(8+i*304/(heights.length-1)).toFixed(1),(60-(h-min)*52/(max-min)).toFixed(1)]);
  const trace=xy.map(p=>p.join(',')).join(' ');
  saddleProfileSvg.append(saddleSvgElement('polygon',{points:'8,65 '+trace+' 312,65',class:'saddle-profile-fill'}),
    saddleSvgElement('polyline',{points:trace,class:'saddle-profile-trace'}));
  [0,20,40].forEach(i=>saddleProfileSvg.append(saddleSvgElement('circle',{cx:xy[i][0],cy:xy[i][1],r:'3.8',class:i===20?'saddle-profile-pass':''})));
  const at=i=>Math.round(heights[i]/10)*10;
  saddleNumbers.textContent='30 米高程网格取样（约）：北侧 '+at(0)+' 米 → 垭口 '+at(20)+' 米 → 南侧 '+at(40)+' 米';
  saddleProfile.hidden=false;
}

function drawSaddle(projected,model){
  if(isSaddlePlace()) updateSaddleProfile();
  const visible=Boolean(projected&&currentSaddle()&&!model&&camera.zoom>=95);
  saddleGraphic.hidden=!visible;
  if(!visible) return false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  saddleMapSvg.setAttribute('viewBox','0 0 '+w+' '+h);
  const pass=geographicPlaces['zheduo-pass'];
  const points={...zheduoSaddle.points,pass};
  function pathFor(path,nodes){
    let pen=false;
    const commands=path.map(point=>{
      const [x,y]=projected(...uv(...point));
      if(x===-10000||!Number.isFinite(x)||!Number.isFinite(y)){pen=false;return '';}
      const command=(pen?'L':'M')+x.toFixed(1)+' '+y.toFixed(1);
      pen=true;
      return command;
    }).join('');
    nodes.forEach(node=>node.setAttribute('d',commands));
  }
  pathFor([zheduoSaddle.west,pass,points.road],saddleRoad);
  pathFor(saddleSampledRidge(),saddleRidge);

  const occupied=mapLabelObstacles();
  saddleMarkers.forEach(({pin,text,kind})=>{
    const [x,y]=projected(...uv(...points[kind]));
    pin.hidden=x<5||x>w-5||y<5||y>h-5;
    if(pin.hidden) return;
    pin.style.transform='translate('+x+'px,'+y+'px)';
    const width=text.offsetWidth,height=text.offsetHeight;
    const offsets=kind==='south'?[[9,7],[-width-9,8],[-width/2,-height-10]]:
      kind==='north'?[[9,-height-7],[-width-9,-height-7],[-width/2,10]]:
        kind==='road'?[[-width/2,10],[-width-9,-height/2],[10,-height-9]]:[[-width-9,10],[10,-height-9],[-width/2,-height-10]];
    const boxes=offsets.map(([dx,dy])=>{
      const left=clamp(x+dx,4,Math.max(4,w-width-4)),top=clamp(y+dy,4,Math.max(4,h-height-4));
      return {left,top,right:left+width,bottom:top+height};
    });
    const box=boxes.find(candidate=>labelFits(candidate,occupied,3))||boxes[0];
    occupied.push(box);
    text.style.transform='translate('+(box.left-x)+'px,'+(box.top-y)+'px)';
  });
  return !saddleMarkers[0].pin.hidden;
}
