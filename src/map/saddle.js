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
saddleControls.setAttribute('aria-label','垭口地图视图');
const saddleButtons=Object.fromEntries([
  ['saddle','鞍部读图'],['viewpoint','观景视角'],['photo','仅看卫星']
].map(([mode,label])=>{
  const button=saddleElement('button','',label);
  button.type='button';
  button.dataset.passView=mode;
  button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>setPassView(mode));
  saddleControls.append(button);
  return [mode,button];
}));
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
const saddleCross=saddleMapLine('saddle-cross');
const saddleRidge=saddleMapLine('saddle-ridge');
saddleGraphic.append(saddleMapSvg);
const saddleMarkers=['pass','a','b'].map(kind=>{
  const pin=saddleElement('span','saddle-marker');
  pin.dataset.kind=kind;
  const text=saddleElement('b');
  pin.append(saddleElement('i'),text);
  saddleGraphic.append(pin);
  return {pin,text,kind};
});
scene.append(saddleGraphic);

const saddleReading=saddleElement('aside','saddle-reading');
saddleReading.hidden=true;
saddleReading.setAttribute('aria-label','垭口地形说明');
const saddleTitle=saddleElement('h2');
const saddleIntro=saddleElement('p');
const saddleLegend=saddleElement('p','saddle-legend');
saddleLegend.append(saddleElement('span','saddle-key-ridge','绿实线沿山脊，两头高'),
  saddleElement('span','saddle-key-cross','金虚线横切山脊，两头低'));
const saddleProfile=saddleElement('figure','saddle-profile');
saddleProfile.hidden=true;
const saddleProfileSvg=saddleSvgElement('svg',{viewBox:'0 0 320 112','aria-hidden':'true'});
const saddleNumbers=saddleElement('figcaption');
saddleProfile.append(saddleProfileSvg,saddleNumbers);
const saddleFoot=saddleElement('p','saddle-foot');
const saddleLinks=saddleElement('p','saddle-links');
const saddleCoordinate=saddleElement('a','','地标位置');
const saddleDEM=saddleElement('a','','Copernicus GLO-30 高程网格');
saddleDEM.href='https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM';
saddleLinks.append(saddleCoordinate,saddleDEM);
saddleReading.append(saddleTitle,saddleIntro,saddleLegend,saddleProfile,saddleFoot,saddleLinks);
root.querySelector('#ha-place-facts').after(saddleReading);
let renderedSaddle;

function passViewFor(id,requested=null){
  if(!Object.hasOwn(passSaddles,id)) return null;
  if(!passSaddles[id]) return 'photo';
  const viewpoint=Object.hasOwn(viewpointRelations,id);
  if(requested==='saddle'||requested==='photo'||requested==='viewpoint'&&viewpoint) return requested;
  // Keep existing unqualified links to dual-use viewing stations scenic.
  // The 垭口 filter explicitly asks for the terrain view instead.
  return viewpoint?'viewpoint':'saddle';
}
function setPassView(mode){
  const id=state.place;
  if(!passSaddles[id]||state.passView===mode&&currentPlaceScale()==='local'||passViewFor(id,mode)!==mode) return;
  navigateAtlas(()=>{
    state.passView=mode;
    state.placeRelation=mode==='viewpoint';
    setPlaceScope();
  });
}
function currentSaddle(){
  return state.mode==='places'&&state.passView==='saddle'&&currentPlaceScale()==='local'?passSaddles[state.place]:null;
}
function saddleSide(point,center){
  const [x,z]=world(...point),[cx,cz]=world(...center);
  const direction=['北','东北','东','东南','南','西南','西','西北'];
  return direction[(Math.round(Math.atan2(x-cx,cz-z)*4/Math.PI)+8)%8];
}
function updateSaddleUI(){
  const id=state.mode==='places'?state.place:null;
  const isPass=Object.hasOwn(passSaddles,id);
  const data=passSaddles[id];
  const active=Boolean(currentSaddle());
  saddleControls.hidden=!data;
  saddleButtons.viewpoint.hidden=!currentViewpoint();
  saddleReading.hidden=!isPass||Boolean(data&&!active);
  for(const [mode,button] of Object.entries(saddleButtons)){
    button.setAttribute('aria-pressed',String(Boolean(data&&currentPlaceScale()==='local'&&mode===state.passView)));
  }
  if(!active) saddleGraphic.hidden=true;
  if(id===renderedSaddle) return;
  renderedSaddle=id;
  saddleProfile.hidden=true;
  saddleProfileSvg.replaceChildren();
  if(!isPass) return;
  saddleLegend.hidden=!data;
  saddleLinks.hidden=!data;
  saddleFoot.hidden=!data;
  if(!data){
    saddleTitle.textContent='看山口周边';
    saddleIntro.textContent='两侧山肩之间的低处就是鞍部。这里的高程网格间距约 30 米，难以辨清鞍部的具体位置。';
    return;
  }
  saddleTitle.textContent='垭口的两条地形剖面';
  saddleIntro.textContent='顺着山脊望去，垭口是两侧山肩之间的凹口。从谷底向上看，它又是翻山时要越过的高处。';
  saddleFoot.textContent=data.offset?'剖面中心在距图钉约 '+data.offset+' 米的鞍部低处。':'剖面穿过地图标出的垭口位置。';
  saddleCoordinate.href=catalogAdditions[id].source;
  const [pass,a,b]=saddleMarkers;
  pass.text.textContent=data.offset?'鞍部低处':'垭口 · 低处';
  a.text.textContent=saddleSide(data.ridge[0],data.center)+'侧山肩';
  b.text.textContent=saddleSide(data.ridge[1],data.center)+'侧山肩';
}
function saddlePose(id,annotated){
  const data=passSaddles[id];
  if(!data) return {values:[...uv(...geographicPlaces[id]),152,.86],angle:42};
  const center=annotated?data.center:geographicPlaces[id];
  const [x,z]=world(...center);
  // A fixed eye side from the source grid keeps orientation stable even
  // if the detailed tile has not yet loaded when the scene opens.
  const eye=world(...data.cross[data.eye]);
  const yaw=Math.atan2(eye[0]-x,eye[1]-z)+.27;
  const angle=40;
  const zoom=fitMapPoints([...data.ridge,...data.cross,geographicPlaces[id]],center,yaw,angle,annotated?307:248,
    {vertical:1.35,area:placeCoreKey(id),padY:compactSection.matches?42:67,padX:61});
  return {values:[...uv(...center),zoom,yaw],angle};
}

function saddleSamples([start,end],center){
  const segment=(a,b)=>Array.from({length:20},(_,i)=>a.map((value,j)=>value+(b[j]-value)*i/20));
  return [...segment(start,center),...segment(center,end),end];
}
function updateSaddleProfile(data){
  const id=placeCoreKey(state.place);
  if(!saddleProfile.hidden||!terrainLayerReady(id)) return;
  const dem=getArea(id);
  if(dem.id!==id) return;
  const traces=[data.ridge,data.cross].map(points=>saddleSamples(points,data.center).map(point=>triangleHeight(dem,...world(...point))));
  const all=traces.flat();
  const min=Math.min(...all)-8,max=Math.max(...all)+8;
  const lineTraces=traces.map(heights=>heights.map((h,i)=>[12+i*296/(heights.length-1),87-(h-min)*65/(max-min)]));
  saddleProfileSvg.append(saddleSvgElement('line',{x1:160,x2:160,y1:16,y2:97,class:'saddle-profile-center'}));
  for(const [i,xy] of lineTraces.entries()){
    saddleProfileSvg.append(saddleSvgElement('polyline',{points:xy.map(p=>p.map(n=>n.toFixed(1)).join(',')).join(' '),
      class:i===0?'saddle-profile-trace':'saddle-profile-cross'}));
  }
  const [,centerY]=lineTraces[0][20];
  saddleProfileSvg.append(saddleSvgElement('circle',{cx:160,cy:centerY,r:'4',class:'saddle-profile-pass'}));
  const at=(trace,i)=>Math.round(trace[i]/10)*10;
  const [ridge,cross]=traces;
  const side=p=>saddleSide(p,data.center);
  const distances=[data.ridge,data.cross].map(([a,b])=>Math.round(surfaceDistance(a,b)*1000/40));
  const step=distances[0]===distances[1]?distances[0]:distances.join('、');
  const describe=(title,ends,values)=>title+'（'+side(ends[0])+' → '+side(ends[1])+'）'+
    at(values,0)+' → '+at(values,20)+' → '+at(values,40)+' 米。';
  saddleNumbers.textContent='从左到右，'+describe('顺山脊',data.ridge,ridge)+
    describe('横切',data.cross,cross)+'高程取自 30 米网格，均为约值。剖面每隔约 '+step+' 米取一点。';
  saddleProfile.hidden=false;
}

function drawSaddle(projected,model){
  const data=currentSaddle();
  if(data) updateSaddleProfile(data);
  const visible=Boolean(data&&projected&&!model&&camera.zoom>=40);
  saddleGraphic.hidden=!visible;
  if(!visible) return false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  saddleMapSvg.setAttribute('viewBox','0 0 '+w+' '+h);
  const points={pass:data.center,a:data.ridge[0],b:data.ridge[1]};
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
  pathFor(saddleSamples(data.cross,data.center),saddleCross);
  pathFor(saddleSamples(data.ridge,data.center),saddleRidge);
  const occupied=mapLabelObstacles();
  saddleMarkers.forEach(({pin,text,kind})=>{
    const [x,y]=projected(...uv(...points[kind]));
    pin.hidden=x<5||x>w-5||y<5||y>h-5;
    if(pin.hidden) return;
    pin.style.transform='translate('+x+'px,'+y+'px)';
    text.hidden=false;
    const width=text.offsetWidth,height=text.offsetHeight;
    const offsets=kind==='pass'?[[-width/2,9],[11,4],[-width-11,4],[-width/2,-height-10]]:
      [[-width/2,-height-9],[10,-height-7],[-width-10,-height-7],[-width-10,9],[10,9],[-width/2,10]];
    const boxes=offsets.map(([dx,dy])=>{
      const left=clamp(x+dx,4,Math.max(4,w-width-4)),top=clamp(y+dy,4,Math.max(4,h-height-4));
      return {left,top,right:left+width,bottom:top+height};
    });
    const box=markerBox(text,boxes,occupied,3,w,h);
    text.hidden=!box;
    if(!box) return;
    occupied.push(box);
    text.style.transform='translate('+(box.left-x)+'px,'+(box.top-y)+'px)';
  });
  // Keep the independent catalog pin when the sampled saddle is offset.
  return !data.offset&&!saddleMarkers[0].pin.hidden;
}
