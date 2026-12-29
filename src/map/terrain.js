const areaCache=new Map();
const sightlineSurrounds=new Map(Object.values(viewpointRelations)
  .filter(view=>view.surroundArea).map(view=>[view.area,view.surroundArea]));
const rendererCache=new WeakMap();
const areaForStory={climate:'gongga',ice:'gongga',life:'yading'};
const areaForPlace={tiger:'tiger',bing:'bing',gongga:'gongga',hailuo:'gongga',siguniang:'siguniang',kawagebo:'meili',mingyong:'meili',milk:'yading',yulong:'tiger',baishui:'tiger'};
/* @include-line data/terrain/closeup-index.js */
/* @include-line data/terrain/satellite-rims.js */
/* @include-line data/imagery/satellite-rims.js */
/* @include-line data/imagery/satellite-rims.json */
const terrainFov=.7;
const latitudeScale=111.32;
const longitudeScale=111.32*Math.cos(29.1*Math.PI/180);
const world=(lon,lat)=>[(lon-100.5)*longitudeScale,(29.1-lat)*latitudeScale];
const coords=(x,z)=>[100.5+x/longitudeScale,29.1-z/latitudeScale];
function decodeLayerBytes(encoded){
  if(encoded instanceof Uint8Array) return encoded;
  if(Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded);
  const binary=atob(encoded),bytes=new Uint8Array(binary.length);
  for(let i=0;i<bytes.length;i++) bytes[i]=binary.charCodeAt(i);
  return bytes;
}
function regularGrid(id,spec,sample){
  const {w,h}=spec;
  const [west,south,east,north]=spec.bounds;
  const [x0,z0]=world(west,north),[x1,z1]=world(east,south);
  return {id,w,h,sample,x0,z0,x1,z1,dx:(x1-x0)/(w-1),dz:(z1-z0)/(h-1)};
}
/* @include src/map/terrain-footprint.js */
function getArea(id){
  const rimId=sightlineSurrounds.get(id)||id;
  if(rimId!==id) terrainLayerReady(rimId);
  if(!areaCache.has(id)){
    const spec=demSource[id];
    if(!spec||!terrainLayerReady(id)) return getArea('regional');
    const bytes=decodeLayerBytes(spec.height);
    const sample=new Int16Array(spec.w*spec.h);
    const view=new DataView(bytes.buffer);
    for(let index=0;index<sample.length;index++) sample[index]=view.getInt16(index*2,true);
    const area={...spec,...regularGrid(id,spec,sample)};
    area.footprint=imageFootprint(area);
    areaCache.set(id,area);
  }
  // A sightline shares its outer grid with the original mountain sheet.
  // The station and summit must remain visible while that request is pending.
  const area=areaCache.get(id);
  const outer=satelliteRims[rimId];
  if(outer&&!area.rim){
    const elevation=Int16Array.from(decodeLayerBytes(outer.grid),v=>outer.base+v*outer.unit);
    const rim=area.rim=regularGrid('rim-'+id,outer,elevation);
    rim.feather=.92*Math.min(area.x0-rim.x0,rim.x1-area.x1,area.z0-rim.z0,rim.z1-area.z1);
    rim.image=rimImagery[rimId];
    rim.credit=rimId;
  }
  return area;
}
const region=getArea('regional');
/* @include-line data/terrain/context.js */
function getOverviewContext(){
  const id='overview-context';
  if(areaCache.has(id)) return areaCache.get(id);
  const axisX=overviewContextData.longitude.map(lon=>world(lon,29.1)[0]);
  const axisZ=overviewContextData.latitude.map(lat=>world(100.5,lat)[1]);
  // Match the original regional grid exactly where the coverage overlaps.
  const west=axisX.findIndex(x=>x>=region.x0-.00003);
  const north=axisZ.findIndex(z=>z>=region.z0-.00003);
  for(let col=0;col<region.w;col++) axisX[west+col]=region.x0+col*region.dx;
  for(let row=0;row<region.h;row++) axisZ[north+row]=region.z0+row*region.dz;
  const bytes=decodeLayerBytes(overviewContextData.height);
  const data=new DataView(bytes.buffer);
  const sample=Float32Array.from({length:axisX.length*axisZ.length},
    (_,i)=>Math.max(0,data.getInt16(i*2,true))*.001);
  const area={id,axisX,axisZ,sample,w:axisX.length,h:axisZ.length,
    x0:axisX[0],z0:axisZ[0],x1:axisX.at(-1),z1:axisZ.at(-1)};
  areaCache.set(id,area);
  return area;
}
function metres(area,x,z){
  const c=Math.max(0,Math.min(area.w-1,(x-area.x0)/area.dx));
  const r=Math.max(0,Math.min(area.h-1,(z-area.z0)/area.dz));
  const a=Math.min(area.w-2,Math.floor(c)),b=Math.min(area.h-2,Math.floor(r));
  const h=area.sample,index=b*area.w+a;
  const tx=c-a,tz=r-b;
  return (h[index]*(1-tx)+h[index+1]*tx)*(1-tz)+(h[index+area.w]*(1-tx)+h[index+area.w+1]*tx)*tz;
}
function inArea(area,x,z){return x>=area.x0&&x<=area.x1&&z>=area.z0&&z<=area.z1;}
function terrainEdgeWeight(area,x,z,width){
  if(area.footprint?.corridor) return surveyWeight(area,x,z);
  const u=clamp(Math.min(x-area.x0,area.x1-x)/width,0,1);
  const v=clamp(Math.min(z-area.z0,area.z1-z)/width,0,1);
  if(area.rim||area.feather) return u*u*(3-2*u)*v*v*(3-2*v);
  const t=Math.min(u,v);
  return t*t*(3-2*t);
}
function patchFeather(area){
  return area.feather??clamp(Math.min(area.x1-area.x0,area.z1-area.z0)*.19,2.6,10);
}
function coreFeather(area){
  return clamp(Math.min(area.x1-area.x0,area.z1-area.z0)*.28,.65,2.1);
}
function meshHeight(area,x,z){
  const value=metres(area,x,z);
  if(area===region) return value;
  const blend=terrainEdgeWeight(area,x,z,patchFeather(area));
  // Attach to the exact rendered parent triangles, not a separate bilinear DEM.
  if(blend===1) return value;
  const base=area.rim?triangleHeight(area.rim,x,z):overviewVectorHeight(getOverviewContext(),x,z)*1000;
  return value*blend+base*(1-blend);
}
/* @include src/map/shaders.js */const channels=[
  {name:'怒江',color:[.39,.79,.98,1]},
  {name:'澜沧江',color:[.34,.95,.76,1]},
  {name:'金沙江',color:[.98,.77,.43,1]}
];
function activeArea(options,zoom,pose,previous){
  if(options.group||options.scenic) return getArea(options.area);
  if(options.focusRange&&zoom>=2.37&&demSource['range-'+options.focusRange]) return getArea('range-'+options.focusRange);
  const x=region.x0+(region.x1-region.x0)*pose.u,z=region.z0+(region.z1-region.z0)*pose.v;
  if(options.area?.startsWith('close-')){
    return zoom>=18&&terrainLayerReady(options.area)?getArea(options.area):region;
  }
  if(previous&&previous!==region&&!previous.id.startsWith('range-')&&zoom>=9.25){
    const padding=1.9;
    if(x>=previous.x0-padding&&x<=previous.x1+padding&&z>=previous.z0-padding&&z<=previous.z1+padding) return previous;
  }
  if(zoom<10.25) return region;
  if(options.area&&options.area!=='regional'){
    const bounds=demSource[options.area]?.bounds;
    const [lon,lat]=coords(x,z);
    if(bounds&&lon>=bounds[0]&&lon<=bounds[2]&&lat>=bounds[1]&&lat<=bounds[3]) return getArea(options.area);
  }
  const [longitude,latitude]=coords(x,z);
  for(const name of Object.keys(demSource)){
    if(name==='regional'||name.startsWith('range-')||isLocalTile(name)) continue;
    const [lo,so,hi,no]=demSource[name].bounds;
    if(longitude>=lo&&longitude<=hi&&latitude>=so&&latitude<=no) return getArea(name);
  }
  return region;
}
function backgroundElevation(x,z){
  return inArea(region,x,z)?metres(region,x,z):overviewVectorHeight(getOverviewContext(),x,z)*1000;
}
function currentElevation(area,x,z){
  if(area.rim&&!inArea(area,x,z)&&inArea(area.rim,x,z)) return triangleHeight(area.rim,x,z);
  return inArea(area,x,z)?meshHeight(area,x,z):backgroundElevation(x,z);
}
function triangleHeight(area,x,z,sample=meshHeight){
  const u=clamp((x-area.x0)/area.dx,0,area.w-1),v=clamp((z-area.z0)/area.dz,0,area.h-1);
  const column=Math.min(area.w-2,Math.floor(u)),row=Math.min(area.h-2,Math.floor(v));
  const x0=area.x0+column*area.dx,z0=area.z0+row*area.dz;
  const fx=u-column,fz=v-row;
  const upperRight=sample(area,x0+area.dx,z0),lowerLeft=sample(area,x0,z0+area.dz);
  if(fx+fz<=1) return sample(area,x0,z0)*(1-fx-fz)+upperRight*fx+lowerLeft*fz;
  return sample(area,x0+area.dx,z0+area.dz)*(fx+fz-1)+upperRight*(1-fz)+lowerLeft*(1-fx);
}
function coreHeightDelta(area,parent,x,z){
  const weight=terrainEdgeWeight(area,x,z,coreFeather(area));
  return weight?(metres(area,x,z)-triangleHeight(parent,x,z))*weight:0;
}
function sceneElevation(detail,core,weight,x,z){
  if(!core||!inArea(core,x,z)) return detail!==region&&!inArea(detail.rim||detail,x,z)
    ?overviewVectorHeight(getOverviewContext(),x,z)*1000:currentElevation(detail,x,z);
  return triangleHeight(detail,x,z)+coreHeightDelta(core,detail,x,z)*weight;
}
const nightTerrain=()=>root.dataset.theme==='dark';
function drawProfile(canvas,amount){
  const profile=profileAt(amount);
  const values=profile.values.map(point=>point.height);
  // Keep the vertical scale fixed as the reader moves the transect.
  const min=0,max=7600;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(w&&h){
    const d=Math.min(devicePixelRatio||1,2);
    canvas.width=w*d;canvas.height=h*d;
    const ctx=canvas.getContext('2d');
    ctx.scale(d,d);
    const py=metre=>7+(h-18)*(max-metre)/Math.max(1,max-min);
    const px=i=>9+(w-18)*i/(values.length-1);
    ctx.beginPath();
    values.forEach((v,i)=>i?ctx.lineTo(px(i),py(v)):ctx.moveTo(px(i),py(v)));
    ctx.lineTo(w-9,h-7);ctx.lineTo(9,h-7);ctx.closePath();
    const night=nightTerrain(),paper=compactSection.matches&&!night;
    const shade=ctx.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,night?'#a6e3f1':paper?'#d8ad68':'#d1ac75');
    shade.addColorStop(1,night?'#234869':paper?'#40796b':'#2c645e');
    ctx.fillStyle=shade;ctx.fill();
    ctx.beginPath();
    values.forEach((v,i)=>i?ctx.lineTo(px(i),py(v)):ctx.moveTo(px(i),py(v)));
    ctx.strokeStyle=paper?'#1f5147':'#ffe0a3';ctx.lineWidth=1.25;ctx.stroke();
    profile.marks.forEach((mark,index)=>{
      const x=px(profile.values.indexOf(mark)),y=py(mark.height);
      ctx.fillStyle=index===1?'#93e1ee':'#ffda94';
      ctx.strokeStyle='#183835';
      ctx.beginPath();ctx.arc(x,y,paper?2.35:3.5,0,Math.PI*2);ctx.fill();ctx.stroke();
    });
    canvas.setAttribute('aria-label','自西向东，'+profile.marks.map((p,i)=>['沙鲁里山','雅砻江谷','大雪山'][i]+'约'+Math.round(p.height/100)*100+'米').join('，'));
  }
}
/* @include src/map/atlas-mask.js */
// The 2D atlas has no GPU or extra texture. Each elevation stop contains a
// shaded RGB triplet followed by the RGB triplet of its sunlit slope.
const flatTints=[
  [0,44,98,99,111,176,153],[3200,41,73,91,195,214,166],
  [4380,58,87,114,255,207,139],[5120,115,154,181,255,227,179],
  [5900,175,210,222,255,252,238]
];
const nightTints=[
  [0,13,32,55,44,87,119],[3200,13,32,55,44,87,119],
  [4380,18,45,70,65,119,152],[5120,39,77,108,147,207,230],
  [5900,52,99,133,217,246,255]
];
function flatAtlasPixel(data,index,z,rise,run,tints){
  const sun=clamp(.51+1.92*(.77*rise+.57*run),0,1);
  let j=1;
  while(j<tints.length-1&&z>tints[j][0]) j++;
  const a=tints[j-1],b=tints[j];
  const fraction=clamp((z-a[0])/(b[0]-a[0]),0,1);
  for(let k=1;k<=3;k++){
    const shadow=a[k]+fraction*(b[k]-a[k]);
    const bright=a[k+3]+fraction*(b[k+3]-a[k+3]);
    data[index+k-1]=shadow+sun*(bright-shadow);
  }
  data[index+3]=255;
}
function mapFallback(canvas,area,model,range,bottomInset){
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  const night=nightTerrain();
  const flatPaper=night?[17,41,65]:[222,219,194];
  const tints=night?nightTints:flatTints;
  const key=model?'atlasRelief':'relief';
  let image=area[key];
  const mask=model?atlasMaskFor(canvas,range):null;
  if(!image||image.night!==night||(model&&area.lastRange!==range)){
    if(model) area.lastRange=range;
    image=document.createElement('canvas');
    image.night=night;
    image.width=area.w;image.height=area.h;
    const dest=image.getContext('2d');
    const img=dest.createImageData(area.w,area.h);
    const dx=2000*(area.x1-area.x0)/(area.w-1),dy=2000*(area.z1-area.z0)/(area.h-1);
    for(let row=0;row<area.h;row++) for(let col=0;col<area.w;col++){
      const i=row*area.w+col,z=area.sample[i];
      const a=area.sample[i-Math.min(col,1)],b=area.sample[i+Math.min(area.w-col-1,1)];
      if(model||night){
        const north=area.sample[row?i-area.w:i],south=area.sample[row+1<area.h?i+area.w:i];
        const x=area.x0+col*dx/2000,y=area.z0+row*dy/2000;
        const inside=model&&!area.id.startsWith('close-')?flatMaskSample(mask.bytes,0,mask.bounds,x,y):1;
        const selected=model&&range?flatMaskSample(mask.bytes,1,mask.ridgeBounds,x,y):0;
        const shade=.18+.82*Math.max(inside,selected);
        flatAtlasPixel(img.data,i*4,z,shade*(b-a)/dx,shade*(south-north)/dy,tints);
        if(!model) continue;
        const grey=img.data[i*4+1];
        for(let k=0;k<3;k++){
          const c=img.data[i*4+k];
          const paper=c+(1-shade)*(flatPaper[k]-c)*.74;
          img.data[i*4+k]=range?
            (.46*paper+.4*grey)*(1-selected)+selected*(c*.4+(55+.83*grey)*range.rgb[k]*.74):paper;
        }
        continue;
      }
      const shadow=Math.max(.53,Math.min(1.3,1+(b-a)/(area.step*1.5)));
      const t=Math.max(0,Math.min(1,(z-950)/5400));
      img.data.set([Math.round((49+179*t)*shadow),Math.round((92+143*t)*shadow),Math.round((75+154*t)*shadow),255],i*4);
    }
    dest.putImageData(img,0,0);area[key]=image;
  }
  const height=canvas.height*Math.max(1,canvas.clientHeight-bottomInset)/canvas.clientHeight;
  const focus=range&&rangeSegment();
  const reach=model&&overviewScene()&&!state.extent&&state.indexRiver&&riverReachFor(state.reach,state.indexRiver);
  let scale=Math.min(canvas.width/image.width,height/image.height)*(focus?2.3:1);
  let cx=.5,cy=.5,targetY=height/2;
  const road=selectedGroup()?.road&&!state.placeContext&&!groupCloseup();
  const saddle=currentSaddle();
  if(saddle||reach||road){
    // Use the same bends, portals and off-road stops as the perspective view.
    const {points,center}=saddle?saddleExtent(passLandmark(),saddle):road?scenicRoadExtent(state.group):riverReachPoints(reach);
    const [gx,gz]=world(...center);
    const px=image.width/(area.x1-area.x0),py=image.height/(area.z1-area.z0);
    const dx=2*Math.max(...points.map(p=>Math.abs(world(...p)[0]-gx)))*px;
    const dy=2*Math.max(...points.map(p=>Math.abs(world(...p)[1]-gz)))*py;
    const ratio=canvas.height/canvas.clientHeight;
    const top=(road||saddle?Math.min(96,canvas.clientHeight*.22):compactSection.matches?mapIntro.offsetHeight+30:104)*ratio;
    const bottom=(road||saddle?Math.min(90,canvas.clientHeight*.17):compactSection.matches?32:102)*ratio;
    const gutter=road?Math.min(144,canvas.clientWidth*.25):reach?.paths?80:144;
    scale=Math.min(Math.max(1,canvas.width-gutter*ratio)/dx,Math.max(1,height-top-bottom)/dy);
    if(saddle)scale=Math.min(scale,Math.min(canvas.width,height)*.66/Math.max(dx,dy));
    cx=(gx-area.x0)/(area.x1-area.x0);
    cy=(gz-area.z0)/(area.z1-area.z0);
    targetY=(top+height-bottom)/2;
  }
  const w=image.width*scale,h=image.height*scale;
  let x=canvas.width/2-w*cx,y=targetY-h*cy;
  if(saddle){
    if(w>canvas.width)x=clamp(x,canvas.width-w,0);
    if(h>height)y=clamp(y,height-h,0);
  }
  if(focus){
    // Crop the relief, rivers and labels in the same geographic frame.
    const [,lon,lat]=range.anchors.find(([name])=>name===focus.anchor);
    const [gx,gz]=world(lon,lat);
    if(w>canvas.width) x=clamp(canvas.width/2-w*(gx-area.x0)/(area.x1-area.x0),canvas.width-w,0);
    if(h>height) y=clamp(height/2-h*(gz-area.z0)/(area.z1-area.z0),height-h,0);
  }
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(model){
    // Composite the province lines through the geographic mask before
    // laying in the relief. Only fade a sheet edge where it meets a gutter.
    ctx.save();
    drawFlatProvinceLayer(ctx,area,x,y,w,h,canvas.width/canvas.clientWidth,mask);
    ctx.globalCompositeOperation='destination-over';
    ctx.drawImage(image,x,y,w,h);
    if(x>.5||y>.5){
      const gradient=x>.5?ctx.createLinearGradient(x,0,x+w,0):ctx.createLinearGradient(0,y,0,y+h);
      gradient.addColorStop(0,'transparent');
      gradient.addColorStop(.075,'black');
      gradient.addColorStop(.925,'black');
      gradient.addColorStop(1,'transparent');
      ctx.globalCompositeOperation='destination-in';
      ctx.fillStyle=gradient;
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    ctx.globalCompositeOperation='destination-over';
    ctx.fillStyle='rgb('+flatPaper.join(',')+')';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.restore();
  }else ctx.drawImage(image,x,y,w,h);
  canvas.dataset.provinceLines=String(model?provincialBoundaries.paths.length:0);
  canvas.dataset.mode='relief';
  return (u,v)=>{
    const gx=region.x0+(region.x1-region.x0)*u,gz=region.z0+(region.z1-region.z0)*v;
    return [(x+w*(gx-area.x0)/(area.x1-area.x0))*canvas.clientWidth/canvas.width,(y+h*(gz-area.z0)/(area.z1-area.z0))*canvas.clientHeight/canvas.height];
  };
}
const T=globalThis.Hengduan3D;
/* @include src/map/province-boundaries.js */
const areaBounds=area=>[area.x0,area.z0,area.x1,area.z1];
const noClip=[0,0,0,0];
function opticalBounds(asset){
  const [west,south,east,north]=asset.bounds;
  return [...world(west,north),...world(east,south)];
}
const wideOpticalBounds=opticalBounds(satelliteData['overview-context']);
const baseOpticalBounds=opticalBounds(satelliteData.regional);
const ridgeColorBounds=opticalBounds(overviewReliefData);
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function terrainMaterial(config={}){
  const values={
    night:false,
    surveyMask:null,surveyMode:0,coreMask:null,hasCoreMask:0,stationMask:null,hasStationMask:0,
    rimOptical:null,rimBounds:noClip,rimMix:0,rimFeather:0,
    detailShade:null,shadeBlend:0,localRelief:0,chapterWash:0,travelLod:0,exaggeration:1,clipArea:noClip,tint:noClip,contour:0,distanceHint:1,activeHeight:0,scanMode:0,softLight:0,
    stationOptical:null,stationOpticalBounds:noClip,hasStationOptical:0,lighting:null,baseLighting:null,overviewRelief:null,atlasMask:null,maskBounds:noClip,ridgeColorBounds:noClip,regionalBounds:areaBounds(region),localBlend:0,
    wideOptical:null,baseOptical:null,coreLimit:2.55,closeLimit:[22,22],closeOptical:null,closeOpticalBounds:noClip,hasCloseOptical:0,coreOptical:null,coreOpticalBounds:noClip,coreMix:0,geometryMix:0,wideOpticalBounds:noClip,baseOpticalBounds:noClip,photoMode:0,surfaceBounds:areaBounds(region),paperEdge:0,modelScene:0,contextSurface:0,ridgeBounds:noClip,focusTone:noClip
  };
  return new T.RawShaderMaterial({
    glslVersion:T.GLSL3,vertexShader:terrainVertex,fragmentShader:terrainFragment,side:T.DoubleSide,
    uniforms:Object.fromEntries(Object.entries(values).map(([name,value])=>[name,{value}])),
    defaultAttributeValues:{coreDelta:[0,0,0]},
    ...config
  });
}
function setUniforms(material,values){
  for(const [name,value] of Object.entries(values)) material.uniforms[name].value=value;
}
function createRenderer(canvas){
  /* @web */
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  /* @end-web */
  /* @mobile const context=new URLSearchParams(location.search).get('flat')==='1'?null:canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true}); */
  if(!context) return null;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,preserveDrawingBuffer:true});
  /* @mobile if(renderer.debug)renderer.debug.onShaderError=()=>mobileHost.graphicsLost(new Error("WebGL shader failed")); */
  // Three queries this limit lazily. Query it before the first terrain draw
  // so the first satellite image need not wait for already queued GL work.
  const opticalAnisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  renderer.setClearColor(0x000000,0);
  const graph=new T.Scene();
  const ground=new T.Group(),vectors=new T.Group();
  graph.add(ground,vectors);
  const viewCamera=new T.PerspectiveCamera(terrainFov*180/Math.PI,1,.03,3400);
  viewCamera.position.set(0,790,580);
  const orbit=new T.OrbitControls(viewCamera,canvas);
  // Keep native OrbitControls mappings. Stop right-drag start and compatibility
  // mouse events at the canvas, not globally. Leave pointermove/up alone:
  // OrbitControls handles them on document after capturing the pointer.
  const keepRightGestureOnMap=event=>{
    const right=event.type==='mousemove'?Boolean(event.buttons&2):event.button===2;
    if(right&&(!event.pointerType||event.pointerType==='mouse')) event.stopPropagation();
  };
  for(const type of ['pointerdown','mousedown','mousemove','mouseup','contextmenu','auxclick']){
    canvas.addEventListener(type,keepRightGestureOnMap);
  }
  orbit.minPolarAngle=Math.PI/2-85*Math.PI/180;
  orbit.maxPolarAngle=Math.PI/2-12*Math.PI/180;
  orbit.rotateSpeed=.64;
  orbit.zoomSpeed=.82;
  orbit.dampingFactor=.12;
  orbit.zoomToCursor=true;
  orbit.screenSpacePanning=false;
  orbit.listenToKeyEvents(canvas);
  const view={renderer,graph,ground,vectors,camera:viewCamera,orbit,opticalAnisotropy,
    terrain:new Map(),images:new Map(),overlayKey:null,scale:1240,size:[],projection:null,detail:region,controlTime:0};
  orbit.addEventListener('end',()=>{
    if(view.locator) view.locator.remainder=1;
  });
  orbit.addEventListener('change',()=>{
    if(mapView.hidden||!orbit.enabled) return;
    // A tap on the terrain starts an orbit without moving it. Only an
    // actual rotation, pan or zoom takes control from a travelling camera.
    const locator=view.locator;
    if(locator){
      // The two events of a pinch arrive separately. Carry any clipped scale
      // into its partner until the next frame, so a constant-span pan at a
      // zoom stop cannot accidentally zoom in or out. Never save overshoot.
      const requested=orbit.getDistance()*locator.remainder;
      if(!Number.isFinite(requested)){
        nextPose=true;
        queueRender();
        return;
      }
      const distance=clamp(requested,locator.near,locator.far);
      locator.remainder=requested/distance;
      if(locator.remainder!==1) queueRender();
      viewCamera.position.sub(orbit.target).setLength(distance).add(orbit.target);
      if(flight) vertical=flight.toVertical;
      fitTerrainViewport(viewCamera,orbit,locator.aspect,locator,camera.zoom);
    }else{
      // Use the destination's declared coverage while its tile is still loading.
      // A local landmark can be beyond the edge of the regional DEM (e.g. Nuorilang).
      // The locator covers the northern headwaters beyond the main DEM.
      // Its first orbit update must not push a centred pin out of view.
      const bounds=state.mode==='places'&&currentPlaceScale()!=='local'?satelliteData.regional.bounds:
        satelliteScene()&&state.area?.startsWith('close-')?demSource[state.area]?.bounds:null;
      const [west,south,east,north]=bounds||demSource.regional.bounds;
      const [localX0,localZ0]=world(west,north),[localX1,localZ1]=world(east,south);
      // Inset each footprint before taking their union. A regional margin
      // alone is wider than half of some outlying valley tiles (Nangqen).
      const paddingX=(region.x1-region.x0)*.012,paddingZ=(region.z1-region.z0)*.012;
      const localPadX=Math.min(paddingX,(localX1-localX0)*.012);
      const localPadZ=Math.min(paddingZ,(localZ1-localZ0)*.012);
      const minX=Math.min(region.x0+paddingX,localX0+localPadX),maxX=Math.max(region.x1-paddingX,localX1-localPadX);
      const minZ=Math.min(region.z0+paddingZ,localZ0+localPadZ),maxZ=Math.max(region.z1-paddingZ,localZ1-localPadZ);
      const x=clamp(orbit.target.x,minX,maxX),z=clamp(orbit.target.z,minZ,maxZ);
      viewCamera.position.x+=x-orbit.target.x;
      viewCamera.position.z+=z-orbit.target.z;
      orbit.target.x=x;
      orbit.target.z=z;
    }
    flight=null;
    const {x,z}=orbit.target;
    const delta=viewCamera.position.clone().sub(orbit.target);
    const pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))*180/Math.PI;
    const rawYaw=Math.atan2(delta.x,delta.z);
    const yaw=camera.yaw+Math.atan2(Math.sin(rawYaw-camera.yaw),Math.cos(rawYaw-camera.yaw));
    const pose={
      u:(x-region.x0)/(region.x1-region.x0),
      v:(z-region.z0)/(region.z1-region.z0),
      zoom:locator?view.scale/delta.length():clamp(view.scale/Math.max(.1,delta.length()),state.extent?.24:.61,view.maxZoom),
      yaw,angle:clamp(pitch,12,85)
    };
    const moved=Object.keys(pose).some(key=>Math.abs(camera[key]-pose[key])>.00004);
    if(!moved) return;
    // A pan keeps the orbit target at its old height. Remember the offset
    // from the ground so that returning does not shift the image uphill.
    const ground=currentElevation(view.detail,x,z)*.001+(view.elevationHandoff?.value||0);
    pose.lift=orbit.target.y-ground*vertical;
    Object.assign(camera,pose);
    holdMapLabels();
    scheduleNavigationSnapshot();
    queueRender();
  });
  canvas.dataset.engine='three.js r'+T.REVISION;
  return view;
}
function makeReliefLight(area){
  let light=null;
  if(reliefLight[area.id]){
    const shadowBytes=decodeLayerBytes(reliefLight[area.id]);
    const lightData=new Uint8Array(area.w*area.h*4);
    for(let i=0,j=0;i<lightData.length;i+=4,j+=3){
      lightData[i]=shadowBytes[j];
      lightData[i+1]=shadowBytes[j+1];
      lightData[i+2]=shadowBytes[j+2];
      lightData[i+3]=255;
    }
    light=new T.DataTexture(lightData,area.w,area.h,T.RGBAFormat);
    light.minFilter=T.LinearFilter;
    light.magFilter=T.LinearFilter;
    light.needsUpdate=true;
  }
  return light;
}
function getBaseTerrainTextures(view){
  if(view.baseTerrainTextures) return view.baseTerrainTextures;
  const {height:encoded,w:width,h:height}=overviewReliefData;
  const overviewRelief=new T.DataTexture(decodeLayerBytes(encoded),width,height,T.RGBAFormat);
  overviewRelief.minFilter=T.LinearFilter;
  overviewRelief.magFilter=T.LinearFilter;
  overviewRelief.needsUpdate=true;
  return view.baseTerrainTextures={light:makeReliefLight(region),overviewRelief};
}
function gridAxis(area,horizontal){
  if(horizontal) return area.axisX||Array.from({length:area.w},(_,i)=>area.x0+i*area.dx);
  return area.axisZ||Array.from({length:area.h},(_,i)=>area.z0+i*area.dz);
}
function gridInterval(axis,value){
  let low=0,high=axis.length-1;
  while(high-low>1){
    const middle=(low+high)>>1;
    if(axis[middle]<=value) low=middle;
    else high=middle;
  }
  return low;
}
function meshValues(area,axes,positions,x,z,result){
  const [xs,zs]=axes;
  const a=gridInterval(xs,x),b=gridInterval(zs,z);
  const u=clamp((x-xs[a])/(xs[a+1]-xs[a]),0,1),v=clamp((z-zs[b])/(zs[b+1]-zs[b]),0,1);
  const start=(b*area.w+a)*5,next=start+area.w*5;
  for(let i=0;i<3;i++){
    const n=i===0?1:i+2;
    result[i]=u+v<=1
      ?positions[start+n]*(1-u-v)+positions[start+n+5]*u+positions[next+n]*v
      :positions[next+n+5]*(u+v-1)+positions[start+n+5]*(1-v)+positions[next+n]*(1-u);
  }
}
// Every parent grid/diagonal crossing on a child boundary becomes a vertex.
// Thus both sides interpolate the same piecewise planar edge even in a tilted view.
function terrainRim(area,axes){
  const edges=new Map();
  function side(horizontal,fixed,min,max,index,n){
    const along=axes[horizontal?0:1],across=axes[horizontal?1:0];
    const cell=gridInterval(across,fixed),fraction=(fixed-across[cell])/(across[cell+1]-across[cell]);
    const step=(max-min)/(n-1),seen=new Set();
    function push(value){
      const keyValue=Math.round(value*1e7);
      if(value<=min+1e-6||value>=max-1e-6||seen.has(keyValue)) return;
      seen.add(keyValue);
      const normalized=(value-min)/step;
      if(Math.abs(normalized-Math.round(normalized))*step<1e-6) return;
      const i=Math.floor(normalized),key=index(i)+'/'+index(i+1);
      if(!edges.has(key)) edges.set(key,[]);
      edges.get(key).push(horizontal?[value,fixed]:[fixed,value]);
    }
    for(let i=gridInterval(along,min);i<along.length-1&&along[i]<max;i++){
      push(along[i]);
      push(along[i]+(along[i+1]-along[i])*(1-fraction));
    }
  }
  const {x0,x1,z0,z1,w,h}=area;
  side(true,z0,x0,x1,i=>i,w);
  side(true,z1,x0,x1,i=>(h-1)*w+i,w);
  side(false,x0,z0,z1,i=>i*w,h);
  side(false,x1,z0,z1,i=>i*w+w-1,h);
  return edges;
}
/* @include src/map/terrain-blocks.js */
function disposeTerrainMesh(view,key){
  const old=view.terrain.get(key);
  if(!old)return;
  view.ground.remove(old.mesh);
  old.mesh.geometry.dispose();
  old.material.dispose();
  const footprint=areaCache.get(key)?.footprint;
  if(footprint?.texture){
    footprint.texture.dispose();
    footprint.texture=null;
  }
  view.terrain.delete(key);
}
function getMesh(view,area){
  const cached=view.terrain.get(area.id);
  if(cached){
    if(cached.rim===area.rim) return cached;
    // Match the boundary triangles to a late-arriving intermediate grid.
    disposeTerrainMesh(view,area.id);
  }
  const {w,h,axisX,axisZ,sample}=area;
  const parent=area.parent?getArea(area.parent):null;
  const base=axisX||area===region?null:parent||area.rim||getOverviewContext();
  const baseTile=base?getMesh(view,base):null;
  const baseAxes=baseTile?.axes;
  const baseVertices=baseTile?.vertices;
  const rim=base?terrainRim(area,baseAxes):new Map();
  const added=[...rim.values()].reduce((total,points)=>total+points.length,0);
  // Up to two corner triangles can have two split edges; reserve one fan vertex each.
  const size=w*h+added+(added?2:0);
  const coreDeltas=parent?new Float32Array(size*3):null;
  // Adjacent slopes use the same heights. Sample each grid point once,
  // including the parent triangle used by the core's height difference.
  const heights=axisX?null:new Float64Array(w*h);
  const deltas=parent?new Float64Array(w*h):null;
  if(heights) for(let row=0;row<h;row++) for(let col=0;col<w;col++){
    const x=area.x0+col*area.dx,z=area.z0+row*area.dz,i=row*w+col;
    const y=parent?triangleHeight(parent,x,z):meshHeight(area,x,z);
    heights[i]=y;
    if(parent) deltas[i]=(area.sample[i]-y)*terrainEdgeWeight(area,x,z,coreFeather(area));
  }
  const vertices=new Float32Array(size*5);
  const sampled=[0,0,0];
  const baseAt=(x,z)=>meshValues(base,baseAxes,baseVertices,x,z,sampled);
  for(let row=0;row<h;row++) for(let col=0;col<w;col++){
    const offset=row*w+col,v=offset*5;
    if(axisX){
      const left=Math.max(0,col-1),right=Math.min(w-1,col+1);
      const north=Math.max(0,row-1),south=Math.min(h-1,row+1);
      const gx=(sample[row*w+right]-sample[row*w+left])/(axisX[right]-axisX[left]);
      const gz=(sample[south*w+col]-sample[north*w+col])/(axisZ[south]-axisZ[north]);
      vertices[v]=axisX[col]; vertices[v+1]=sample[offset]; vertices[v+2]=axisZ[row];
      vertices[v+3]=gx; vertices[v+4]=gz;
    }else{
      const x=area.x0+col*area.dx,z=area.z0+row*area.dz;
      const edge=base?(parent?0:terrainEdgeWeight(area,x,z,patchFeather(area))):1;
      const outer=row===0||row===h-1||col===0||col===w-1;
      if(edge<1) baseAt(x,z);
      const y=base&&outer?sampled[0]:heights[offset]*.001;
      let dx=edge?(heights[col===w-1?offset:offset+1]-heights[col?offset-1:offset])*.0005/area.dx:0;
      let dz=edge?(heights[row===h-1?offset:offset+w]-heights[row?offset-w:offset])*.0005/area.dz:0;
      if(edge<1){
        dx=dx*edge+sampled[1]*(1-edge);
        dz=dz*edge+sampled[2]*(1-edge);
      }
      vertices[v]=x; vertices[v+1]=y; vertices[v+2]=z;
      vertices[v+3]=dx; vertices[v+4]=dz;
      if(parent){
        const d=offset*3;
        coreDeltas[d]=deltas[offset]*.001;
        coreDeltas[d+1]=((col===w-1?0:deltas[offset+1])-(col?deltas[offset-1]:0))*.0005/area.dx;
        coreDeltas[d+2]=((row===h-1?0:deltas[offset+w])-(row?deltas[offset-w]:0))*.0005/area.dz;
      }
    }
  }
  const indices=new Uint32Array((w-1)*(h-1)*6+added*3+(added?12:0));
  let i=0,vertex=w*h;
  function tri(a,b,c){
    indices[i++]=a;indices[i++]=b;indices[i++]=c;
  }
  function extra(a,b){
    const [lo,hi]=a<b?[a,b]:[b,a];
    const points=rim.get(lo+'/'+hi);
    if(!points) return [];
    return (a<b?points:[...points].reverse()).map(([x,z])=>{
      const index=vertex++;
      baseAt(x,z);
      vertices.set([x,sampled[0],z,sampled[1],sampled[2]],index*5);
      return index;
    });
  }
  function edgeTriangle(a,b,c){
    const ab=extra(a,b),bc=extra(b,c),ca=extra(c,a);
    if(!ab.length&&!bc.length&&!ca.length){tri(a,b,c);return;}
    if((!!ab.length+!!bc.length+!!ca.length)===1){
      const [anchor,edge]=ab.length?[c,[a,...ab,b]]:bc.length?[a,[b,...bc,c]]:[b,[c,...ca,a]];
      for(let n=1;n<edge.length;n++) tri(anchor,edge[n-1],edge[n]);
      return;
    }
    const center=vertex++,ring=[a,...ab,b,...bc,c,...ca];
    for(let component=0;component<5;component++){
      vertices[center*5+component]=(vertices[a*5+component]+vertices[b*5+component]+vertices[c*5+component])/3;
    }
    if(coreDeltas) for(let component=0;component<3;component++){
      coreDeltas[center*3+component]=(coreDeltas[a*3+component]+coreDeltas[b*3+component]+coreDeltas[c*3+component])/3;
    }
    for(let n=0;n<ring.length;n++) tri(center,ring[n],ring[(n+1)%ring.length]);
  }
  const blocks=[],side=32;
  for(let top=0;top<h-1;top+=side) for(let left=0;left<w-1;left+=side){
    const bottom=Math.min(top+side,h-1),right=Math.min(left+side,w-1);
    const start=i,firstExtra=vertex;
    for(let row=top;row<bottom;row++) for(let col=left;col<right;col++){
      const a=row*w+col,b=a+1,c=a+w,d=c+1;
      if(added&&(row===0||row===h-2||col===0||col===w-2)){
        edgeTriangle(a,c,b);edgeTriangle(b,c,d);
      }else{tri(a,c,b);tri(b,c,d);}
    }
    blocks.push(terrainBlock(vertices,coreDeltas,w,left,top,right,bottom,firstExtra,vertex,start,i-start));
  }
  const buffer=new T.InterleavedBuffer(vertices,5);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('gradient',new T.InterleavedBufferAttribute(buffer,2,3));
  geometry.setIndex(new T.BufferAttribute(indices.subarray(0,i),1));
  if(coreDeltas) geometry.setAttribute('coreDelta',new T.BufferAttribute(coreDeltas,3));
  const material=terrainMaterial({polygonOffset:area!==region,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  // One shared material, one draw per contiguous run of visible blocks.
  const mesh=new T.Mesh(geometry,[material]);
  mesh.frustumCulled=false;
  mesh.visible=false;
  view.ground.add(mesh);
  const tile={mesh,material,blocks,rim:area.rim,light:makeReliefLight(area),vertices,axes:[gridAxis(area,true),gridAxis(area,false)]};
  view.terrain.set(area.id,tile);
  if(isLocalTile(area.id)){
    const localIds=[...view.terrain.keys()].filter(isLocalTile);
    if(localIds.length>4){
      const id=localIds.find(id=>id!==area.id&&id!==base?.id&&id!==view.detail?.id&&id!==view.core?.id);
      for(const key of [id,'rim-'+id]) disposeTerrainMesh(view,key);
    }
  }
  return tile;
}
function isLocalTile(id){return id.startsWith('close-')||id.startsWith('core-');}
// Reserve the first texture upload for the approaching landmark. A far
// relief view cannot show optical imagery yet. Once close enough, keep a
// wide fallback if the local tile is unavailable or has not arrived.
function deferBackdrop(view,area){
  if(!flight) return false;
  if(area===region) return true;
  if(area.id!=='overview-context'||!state.area||!isLocalTile(state.area)) return false;
  const destination=view.images.get(state.area);
  return camera.zoom<5||Boolean(destination&&(destination.texture||!destination.settled));
}
function getOptical(view,area){
  /* @mobile if(offlineExpired.has(area.credit?'rim/'+area.credit:'tile/'+area.id))return null; */
  const imagery=area.image?area:satelliteData[area.id];
  if(!imagery?.image){
    if(imagery?.bundle) requestSceneLayer(imagery.bundle,({image})=>{
      if(typeof image!=='string') throw new Error('Incomplete satellite layer');
      imagery.image=image;
      getOptical(view,area);
    });
    return null;
  }
  if(!view.images.has(area.id)){
    const image=new Image();
    const entry={texture:null,settled:false};
    view.images.set(area.id,entry);
    const finish=()=>{
      entry.settled=true;
      const outer=area.id.startsWith('rim-');
      const local=[...view.images.entries()].filter(([id,item])=>{
        if(!item.settled||id===area.id) return false;
        if(outer) return id.startsWith('rim-')&&id!=='rim-'+state.area&&id!==view.detail?.rim?.id;
        return isLocalTile(id)&&id!==state.area;
      });
      if(local.length>=(outer?2:4)){
        const [id,old]=local[0];
        old.texture?.dispose();
        view.images.delete(id);
      }
      queueRender();
    };
    const upload=()=>{
      if(deferBackdrop(view,area)){
        entry.pending=upload;
        return;
      }
      const texture=new T.Texture(image);
      texture.flipY=false;
      texture.minFilter=T.LinearMipmapLinearFilter;
      texture.anisotropy=view.opticalAnisotropy;
      texture.needsUpdate=true;
      try{
        view.renderer.initTexture(texture);
        entry.texture=texture;
      }catch{
        texture.dispose();
      }
      finish();
    };
    image.addEventListener('load',async()=>{
      // Decode the two large backdrops off the rendering path where possible.
      if(!isLocalTile(area.id)&&image.decode) await image.decode().catch(()=>{});
      upload();
    },{once:true});
    image.addEventListener('error',finish,{once:true});
    image.src=imagery.image;
  }
  const entry=view.images.get(area.id);
  if(entry.pending&&!view.uploadScheduled&&!deferBackdrop(view,area)){
    const upload=entry.pending;
    entry.pending=null;
    view.uploadScheduled=true;
    requestAnimationFrame(()=>{
      view.uploadScheduled=false;
      upload();
    });
  }
  return entry.texture;
}
function satelliteScene(){
  // Keep the locator on the relief map even on the way out of a close-up.
  if(state.mode!=='places'||currentPlaceScale()!=='local') return false;
  if(state.group&&!groupCloseup()) return true;
  return Boolean(state.place||state.group)&&camera.zoom>=5;
}
function ridgeMapScene(){return state.mode==='story'&&state.story==='overview';}
/* @include src/map/load-indicator.js */
function terrainLayerReady(id){
  const asset=demSource[id];
  if(asset?.height) return true;
  if(asset?.bundle) requestSceneLayer(asset.bundle,({height,image,light,rim,rimImage})=>{
    if(typeof height!=='string'||typeof (isLocalTile(id)?image:light)!=='string') throw new Error('Incomplete terrain bundle');
    asset.height=height;
    if(rim) satelliteRims[id]=rim;
    if(rimImage) rimImagery[id]=rimImage;
    if(isLocalTile(id)) satelliteData[id].image=image;
    else reliefLight[id]=light;
  },isLocalTile(id));
  return false;
}
function overviewScene(){return ridgeMapScene()&&!state.ridge;}

function modelSurfaceHeight(x,z){
  const column=clamp((x-region.x0)/region.dx,0,region.w-1);
  const row=clamp((z-region.z0)/region.dz,0,region.h-1);
  const left=Math.min(region.w-2,Math.floor(column)),north=Math.min(region.h-2,Math.floor(row));
  const u=column-left,v=row-north,offset=north*region.w+left;
  const a=region.sample[offset],b=region.sample[offset+1],c=region.sample[offset+region.w],d=region.sample[offset+region.w+1];
  if(u+v<=1) return a*(1-u-v)+b*u+c*v;
  return d*(u+v-1)+b*(1-v)+c*(1-u);
}
function overviewVectorHeight(area,x,z){
  function interval(axis,value){
    let low=0,high=axis.length-1;
    while(high-low>1){
      const mid=(low+high)>>1;
      if(axis[mid]<=value) low=mid;
      else high=mid;
    }
    return low;
  }
  const left=interval(area.axisX,x),top=interval(area.axisZ,z);
  const u=clamp((x-area.axisX[left])/(area.axisX[left+1]-area.axisX[left]),0,1);
  const v=clamp((z-area.axisZ[top])/(area.axisZ[top+1]-area.axisZ[top]),0,1);
  const offset=top*area.w+left,source=area.sample;
  const a=source[offset],b=source[offset+1],c=source[offset+area.w],d=source[offset+area.w+1];
  if(u+v<=1) return a*(1-u-v)+b*u+c*v;
  return d*(u+v-1)+b*(1-v)+c*(1-u);
}

async function loadAtlasShade(){
  const image=new Image();
  image.fetchPriority='low';
  image.decoding='async';
  image.src=root.dataset.shade;
  await image.decode();
  return image;
}

// An automatic arrival needs a finished destination behind the cover. Normal
// visits still defer the optional shade until after the first interactive frame.
function atlasShade(view,options){
  if(!options.modelBlend) return 0;
  // Pin the visible surface for manual flights, including an image decoded
  // halfway through the flight. Resume its fade only on the regional map.
  if(nationalView.active()){
    view.shadeStart=null;
    return view.shadeWeight??0;
  }
  if(view.nextShade){
    view.shadeTexture=view.nextShade;
    view.nextShade=null;
    view.shadeWeight=root.hasAttribute('data-atlas-loading')?1:0;
    view.shadeStart=null;
  }
  if(view.shadeTexture){
    const now=performance.now();
    view.shadeStart??=now-view.shadeWeight*420;
    view.shadeWeight=motion.matches?1:clamp((now-view.shadeStart)/420,0,1);
    view.shadeFading=view.shadeWeight<1;
    return view.shadeWeight;
  }
  // A satellite deep link can briefly show the base map while imagery loads.
  if(options.model&&!options.warmSatellite&&!view.shadeRequested&&
      (nationalView.preparing()||!root.hasAttribute('data-atlas-loading'))){
    view.shadeRequested=true;
    const opening=window.atlasNational;
    const decoded=opening.shade||loadAtlasShade();
    opening.shade=null;
    decoded.then(image=>{
      if(!image)throw Error('Hillshade unavailable');
      const texture=new T.Texture(image);
      texture.flipY=false;
      texture.minFilter=T.LinearMipmapLinearFilter;
      texture.needsUpdate=true;
      view.nextShade=texture;
      queueRender();
    }).catch(()=>{view.shadeFailed=true;queueRender()});
  }
  return 0;
}

// Only ease texture filtering during a local flight that's missing frames.
// Reuse the previous approach's timings for the first frame of its return.
// A gesture, reduced motion or a settled camera always uses full filtering.
function localFlightFilter(view){
  if(!flight?.localApproach) return 0;
  const now=performance.now();
  if(flight.lastDraw!==undefined){
    const interval=Math.min(120,now-flight.lastDraw);
    view.motionGap=(view.motionGap??interval)*.7+interval*.3;
  }
  flight.lastDraw=now;
  if(view.motionGap>50) flight.travelLod=true;
  return Number(Boolean(flight.travelLod));
}
function renderTerrainSurfaces(view,detail,core,coreWeight,widePhoto,regionalPhoto,closePhoto,options,exaggeration,distance){
  const rootTile=getBaseTerrainTextures(view);
  view.shadeFading=false;
  const shadeBlend=atlasShade(view,options);
  view.renderer.domElement.dataset.shade=shadeBlend>0?'detail':'base';
  const showPhoto=(options.satellite||options.modelBlend<1)&&!options.scan;
  const context=getOverviewContext();
  const closeAsset=satelliteData[detail.id];
  const stationAsset=satelliteData[options.stationArea];
  const stationPhoto=showPhoto&&stationAsset&&options.stationArea!==detail.id&&terrainLayerReady(options.stationArea)
    ?getOptical(view,{id:options.stationArea}):null;
  view.renderer.domElement.dataset.stationImagery=stationPhoto?options.stationArea:'';
  view.renderer.domElement.dataset.imagery=showPhoto?(closePhoto?detail.id:widePhoto?(regionalPhoto?region.id:context.id):''):'';
  view.renderer.domElement.dataset.terrain=detail.id;
  view.renderer.domElement.dataset.regionalImagery=String(!!regionalPhoto);
  view.renderer.domElement.dataset.coreWeight=coreWeight.toFixed(3);
  view.renderer.domElement.dataset.coreFeather=core?(coreFeathers.get(core.id)??2.55).toFixed(5):'';
  view.renderer.domElement.dataset.core=core?.id||'';
  for(const item of view.terrain.values()) item.mesh.visible=false;
  const range=mountainRanges[options.focusRange];
  const mask=atlasMaskFor(view,range);
  if(!mask.texture){
    const tex=mask.texture=new T.DataTexture(mask.bytes,maskSize,maskSize,T.RGBAFormat);
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
  }
  // Retain the last ridge field during the reverse flight.
  const amount=updateTerrainMix(view,'ridgeMix',range?1:0);
  const focusTone=amount&&mask.range?[...mask.range.rgb,amount]:noClip;
  const corePhoto=core?getOptical(view,core):null;
  const footprint=closePhoto&&detail.footprint;
  const coreFootprint=corePhoto&&core.footprint;
  const stationFootprint=stationPhoto&&currentViewpoint()?.stationArea===options.stationArea?
    getArea(options.stationArea).footprint:null;
  const rim=detail.rim;
  const rimPhoto=showPhoto&&rim?.image?getOptical(view,rim):null;
  if(view.rim!==rim){
    view.rim=rim;
    view.rimMix=0;
    view.rimMixFlight=null;
  }
  const rimMix=updateTerrainMix(view,'rimMix',Number(!!rimPhoto));
  view.renderer.domElement.dataset.rimImagery=rimPhoto?rim.credit:'';
  const planes=terrainClipPlanes(view.camera,exaggeration);
  const travelLod=localFlightFilter(view);
  function display(area,clipArea){
    const tile=getMesh(view,area);
    const backdrop=area===context||area===detail.rim;
    selectTerrainBlocks(tile,planes);
    if(!tile.mesh.visible) return;
    setUniforms(tile.material,{
      night:nightTerrain(),
      detailShade:view.shadeTexture||rootTile.overviewRelief,shadeBlend,travelLod,
      localRelief:Number(options.reachArea===area.id),
      chapterWash:Number(options.overlay==='cut'||options.overlay==='rivers'),
      exaggeration,clipArea,distanceHint:distance,scanMode:Number(options.scan),softLight:Number(options.soft),
      activeHeight:options.overlay==='bands'?1.8+(options.amount??.5)*3.7:0,
      contour:options.lines?(detail===region?.5:.2):0,
      localBlend:options.model||backdrop?0:tile.light?1:-1,
      surfaceBounds:areaBounds(backdrop?region:area),paperEdge:0,modelScene:options.modelBlend,
      contextSurface:Number(backdrop),focusTone,
      atlasMask:mask.texture,maskBounds:mask.bounds,ridgeBounds:mask.ridgeBounds,
      lighting:tile.light||rootTile.light,baseLighting:rootTile.light,overviewRelief:rootTile.overviewRelief,ridgeColorBounds,
      baseOptical:regionalPhoto,wideOptical:widePhoto,wideOpticalBounds:widePhoto?wideOpticalBounds:noClip,baseOpticalBounds,
      rimOptical:rimPhoto,rimBounds:rimPhoto?areaBounds(rim):noClip,rimFeather:rim?.feather||0,rimMix:rimPhoto?rimMix:0,
      // Fade outside the surveyed corridor, including both ends of a sightline.
      surveyMask:footprintTexture(footprint),surveyMode:footprint?.corridor?-1:Number(!!footprint),
      coreMask:footprintTexture(coreFootprint),hasCoreMask:Number(!!coreFootprint),
      stationMask:footprintTexture(stationFootprint),hasStationMask:Number(!!stationFootprint),
      closeLimit:[closeAsset?.featherKm??22,closeAsset?.eastFeatherKm??22],
      closeOptical:closePhoto,closeOpticalBounds:closePhoto?opticalBounds(closeAsset):noClip,hasCloseOptical:Number(Boolean(closePhoto)),
      stationOptical:stationPhoto,stationOpticalBounds:stationPhoto?opticalBounds(stationAsset):noClip,hasStationOptical:Number(Boolean(stationPhoto)),
      coreOptical:corePhoto,coreLimit:coreFeathers.get(core?.id)??2.55,
      coreOpticalBounds:corePhoto?opticalBounds(satelliteData[core.id]):noClip,
      coreMix:corePhoto?coreWeight:0,
      geometryMix:area===core?coreWeight:0,
      photoMode:regionalPhoto?2:widePhoto||closePhoto?1:0
    });
  }
  // Let the matched surfaces overlap a few metres. Shader discard and
  // rasterization otherwise quantize the shared edge differently and can
  // leave a dotted one-pixel gap at oblique angles.
  const clipBounds=(tile,guard)=>[tile.x0+guard,tile.z0+guard,tile.x1-guard,tile.z1-guard];
  display(context,detail===region?noClip:clipBounds(detail.rim||detail,.065));
  if(detail.rim) display(detail.rim,clipBounds(detail,.065));
  if(detail!==region) display(detail,core?clipBounds(core,.018):noClip);
  if(core) display(core,noClip);
}
// Scale a manual pan separately from the default framing. The headwaters
// reach the centre at the near stop, so their offset cannot be a divisor.
function locatorOffset(zoom,{initial,offsetX,offsetZ,headwaters}){
  const ratio=clamp(zoom/initial,1,2.5);
  const pan=(.52+.48/ratio)/ratio;
  if(headwaters==null) return {x:offsetX*pan,z:offsetZ*pan,pan};
  const t=(ratio-1)/1.5;
  // Move east on screen before the southernmost points reach the inset.
  const shift=headwaters*2.5*(1-(1-t)**3);
  return {x:(offsetX*(1-t)+shift)/ratio,z:offsetZ*(1-t)/ratio,pan};
}
function locatorTarget(locator,target,previousZoom,distance,sinYaw,cosYaw,sin,cos){
  const {x,y,z,aspect,scale}=locator;
  const zoom=scale/distance,offset=locatorOffset(zoom,locator);
  const dy=y-target.y;
  let dx=x-target.x,dz=z-target.z;
  if(previousZoom&&Math.abs(zoom-previousZoom)>1e-10){
    // Relative steps compose. Rendering or restoring the same zoom leaves
    // the saved target alone, including a pan at either end of the range.
    const previous=locatorOffset(previousZoom,locator),step=offset.pan/previous.pan;
    dx=offset.x+(dx-previous.x)*step;
    dz=offset.z+(dz-previous.z)*step;
  }
  // Invert the perspective projection at the pin's actual surface height.
  // Bound its screen position after a turn, allowing the original off-centre
  // framing of peripheral landmarks until the zoom has brought them inward.
  const half=Math.tan(terrainFov/2);
  const edge=t=>(t*(distance-sin*dy)+cos*dy)/(sin+t*cos);
  const margin=half*.5;
  const home=clamp(offset.z,edge(-.78*half),edge(.78*half));
  const along=clamp(dx*sinYaw+dz*cosYaw,Math.min(edge(-margin),home),Math.max(edge(margin),home));
  const depth=distance-sin*dy-cos*along;
  const width=margin*Math.min(aspect,1.25)*depth;
  const right=clamp(dx*cosYaw-dz*sinYaw,Math.min(-width,offset.x),Math.max(width,offset.x));
  const shiftX=along*sinYaw+right*cosYaw,shiftZ=along*cosYaw-right*sinYaw;
  // Stop at the atlas coverage along the same line toward the landmark.
  // Clamping the two axes separately can move the pin back out on a turn.
  const [west,north,east,south]=baseOpticalBounds;
  const reach=(v,d,lo,hi)=>d===0?1:(v-(d>0?lo:hi))/d;
  const k=Math.min(1,reach(x,shiftX,west,east),reach(z,shiftZ,north,south));
  return {x:x-shiftX*k,z:z-shiftZ*k};
}
function fitTerrainViewport(camera3d,orbit,aspect,locator,previousZoom){
  const bounds=getOverviewContext(),target=orbit.target;
  const delta=camera3d.position.clone().sub(target);
  const yaw=Math.atan2(delta.x,delta.z);
  let angle=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
  let distance=locator?clamp(delta.length(),locator.near,locator.far):delta.length();
  let aim=target;
  const tangent=Math.tan(camera3d.fov*Math.PI/360);
  const sinYaw=Math.sin(yaw),cosYaw=Math.cos(yaw);
  function coversViewport(tilt,radius,trim=false){
    let left=-Infinity,right=Infinity;
    const sin=Math.sin(tilt),cos=Math.cos(tilt);
    if(locator) aim=locatorTarget(locator,target,previousZoom,radius,sinYaw,cosYaw,sin,cos);
    const eyeX=aim.x+sinYaw*cos*radius,eyeY=target.y+sin*radius,eyeZ=aim.z+cosYaw*cos*radius;
    for(const side of [-1,1]) for(const edge of [-1,1]){
      const vertical=edge*tangent,horizontal=side*tangent*aspect;
      const down=sin-vertical*cos;
      if(down<=.05) return false;
      const depth=eyeY/down;
      const forward=-cos-vertical*sin;
      const x=eyeX+depth*(sinYaw*forward+cosYaw*horizontal);
      const z=eyeZ+depth*(cosYaw*forward-sinYaw*horizontal);
      if(trim){
        const slide=(v,axis,lo,hi)=>{
          if(Math.abs(axis)<1e-8) return;
          const a=(lo+25-v)/axis,b=(hi-25-v)/axis;
          left=Math.max(left,Math.min(a,b));
          right=Math.min(right,Math.max(a,b));
        };
        slide(x,cosYaw,bounds.x0,bounds.x1);
        slide(z,-sinYaw,bounds.z0,bounds.z1);
      }else if(x<bounds.x0+25||x>bounds.x1-25||z<bounds.z0+25||z>bounds.z1-25) return false;
    }
    if(trim&&left<=right){
      const shift=clamp(0,left,right);
      aim.x+=cosYaw*shift;
      aim.z-=sinYaw*shift;
    }
    return true;
  }
  if(coversViewport(angle,distance)){
    if(!locator||Math.abs(aim.x-target.x)+Math.abs(aim.z-target.z)+Math.abs(distance-delta.length())<1e-8) return null;
  }else{
    const limit=85*Math.PI/180;
    while(angle<limit&&!coversViewport(angle,distance)) angle=Math.min(limit,angle+.04);
    if(locator&&!coversViewport(angle,distance)){
      // On a wide phone the backing sheet can set the outer zoom stop.
      // Solve distance and pan together so successive frames do not creep.
      let far=distance;
      distance=locator.near;
      for(let step=0;step<16;step++){
        const mid=(distance+far)/2;
        if(coversViewport(angle,mid)) distance=mid;
        else far=mid;
      }
      // At the closest stop on an ultrawide display, trim the pan by the
      // smallest screen-horizontal shift. This keeps the tilt-axis limit stable.
      if(!coversViewport(angle,distance)) coversViewport(angle,distance,true);
    }else for(let step=0;step<20&&!coversViewport(angle,distance);step++) distance*=.9;
  }
  target.x=aim.x;
  target.z=aim.z;
  const cos=Math.cos(angle);
  camera3d.position.set(target.x+sinYaw*cos*distance,target.y+Math.sin(angle)*distance,target.z+cosYaw*cos*distance);
  camera3d.lookAt(target);
  return {angle:angle*180/Math.PI,distance};
}
const terrainCameraScale=(w,h,modelScale)=>(1240+140*modelScale)*Math.max(1,h/w*1.025);
function headwatersFrame(width,height,scale,initial){
  if(compactSection.matches) return {scale,shift:0};
  // At the near stop Zaduo and Madoi define the west and east edges.
  // Fit them beside the inset, or above it on a tall, narrow map.
  const points=landmarkGroups.sanjiangyuan.members.map(member=>world(...groupMemberPoint(member)));
  const span=axis=>Math.max(...points.map(p=>p[axis]))-Math.min(...points.map(p=>p[axis]));
  const spanX=span(0);
  const limit=initial*2.5,focal=height/(2*Math.tan(terrainFov/2));
  const left=locatorControls.offsetLeft+locatorControls.offsetWidth+28;
  const right=width-22,top=locatorControls.offsetTop-28;
  const across=spanX*focal/Math.max(1,right-left);
  const above=span(1)*focal/Math.max(1,2*top-height);
  const distance=Math.max(scale/limit,Math.min(across,above));
  if(above<across) return {scale:distance*limit,shift:0};
  const west=spanX/2+(left-width/2)*distance/focal;
  const east=(right-width/2)*distance/focal-spanX/2;
  return {scale:distance*limit,shift:clamp(.045*(region.x1-region.x0),west,east)};
}
// Project each endpoint into a padded, centered rectangle at the requested tilt and heading.
function fitMapPoints(points,center,yaw,pitch,preferredZoom,{model=false,area='regional',vertical=1.1,padX=45,padY=68}={}){
  const w=canvas.clientWidth||390,h=canvas.clientHeight||480;
  const usableX=Math.max(w*.46,w-2*padX),usableY=Math.max(h*.48,h-2*padY);
  const tangent=Math.tan(terrainFov/2);
  const horizontal=tangent*usableX/h,verticalFov=tangent*usableY/h;
  const tilt=pitch*Math.PI/180,cos=Math.cos(tilt),sin=Math.sin(tilt);
  const sinYaw=Math.sin(yaw),cosYaw=Math.cos(yaw);
  const detail=getArea(area);
  const [cx,cz]=world(...center),cy=currentElevation(detail,cx,cz)*.001*vertical;
  const scale=terrainCameraScale(w,h,Number(model));
  let distance=scale/preferredZoom;
  for(const point of points){
    const [x,z]=world(...point);
    const ground=model&&inArea(region,x,z)?modelSurfaceHeight(x,z):currentElevation(detail,x,z);
    const y=(ground*.001+(model?.18:.034))*vertical-cy;
    const depth=(x-cx)*sinYaw+(z-cz)*cosYaw;
    const right=(x-cx)*cosYaw-(z-cz)*sinYaw;
    const up=y*cos-depth*sin;
    distance=Math.max(distance,sin*y+cos*depth+Math.max(Math.abs(right)/horizontal,Math.abs(up)/verticalFov)+.15);
  }
  return scale/distance;
}
function researchExtentRelief(locator=false){
  const id=locator?'locator-extent':'research-extent';
  if(areaCache.has(id)) return areaCache.get(id);
  const [wLon,sLat,eLon,nLat]=satelliteData.regional.bounds;
  const points=locator?[world(wLon,nLat),world(eLon,sLat)]:researchAreaAnchors.map(([, ,point])=>world(...point));
  const xs=points.map(([x])=>x),zs=points.map(([,z])=>z);
  const x0=Math.min(...xs)-98,x1=Math.max(...xs)+98,z0=Math.min(...zs)-120,z1=Math.max(...zs)+120;
  const step=4,w=Math.ceil((x1-x0)/step),h=Math.ceil((z1-z0)/step);
  const sample=Float32Array.from({length:w*h},(_,i)=>backgroundElevation(x0+i%w*(x1-x0)/(w-1),z0+Math.floor(i/w)*(z1-z0)/(h-1)));
  const area={id,w,h,step:step*1000,label:'区域底图',sample,x0,x1,z0,z1};
  areaCache.set(id,area);
  return area;
}
function updateCameraProjection(view,pose,width,height,detail,options,exaggeration){
  const camera3d=view.camera,orbit=view.orbit;
  const visibleHeight=Math.max(1,height-options.bottomInset);
  const aspect=width/visibleHeight;
  const scale=terrainCameraScale(width,visibleHeight,options.modelScale);
  const headwaters=options.locatorGroup==='sanjiangyuan'
    ?headwatersFrame(width,visibleHeight,scale,options.locatorCamera[2]):null;
  const previousScale=view.scale;
  view.scale=headwaters?.scale??scale;
  const move=options.moveCamera||!view.projection;
  const x=move?region.x0+(region.x1-region.x0)*pose.u:orbit.target.x;
  const z=move?region.z0+(region.z1-region.z0)*pose.v:orbit.target.z;
  const oldDetail=view.projectedDetail;
  const switched=Boolean(oldDetail&&oldDetail!==detail);
  const previous=view.elevationHandoff?.value||0;
  // Transfer the endpoint elevation, not the intervening peaks, across DEM changes.
  const approach=flight?.localApproach?flight:null;
  const focusX=approach?.focusX??x,focusZ=approach?.focusZ??z;
  const meshJump=switched?(currentElevation(detail,focusX,focusZ)-currentElevation(oldDetail,focusX,focusZ))*.001:0;
  if(approach&&switched) approach.focusEnd=currentElevation(detail,focusX,focusZ)*.001*approach.toVertical;
  if(motion.matches) view.elevationHandoff=null;
  else if(switched){
    const from=previous-meshJump;
    view.elevationHandoff=Math.abs(from)<.0002?null:{from,value:from,start:performance.now()};
  }
  if(view.elevationHandoff){
    const handoff=view.elevationHandoff,now=performance.now();
    const t=advanceMapTween(handoff,now,420,80);
    handoff.value=handoff.from*(1-t*t*(3-2*t));
    if(t===1) view.elevationHandoff=null;
  }
  const correction=view.elevationHandoff?.value||0;
  if(move){
    const elevation=approach
      ?approach.focusStart+(approach.focusEnd+correction*approach.toVertical-approach.focusStart)*approach.focusEase
      :(currentElevation(detail,x,z)*.001+correction)*exaggeration;
    const tilt=pose.angle*Math.PI/180;
    const distance=view.scale/pose.zoom;
    orbit.target.set(x,elevation+(pose.lift||0),z);
    camera3d.position.set(x+Math.sin(pose.yaw)*Math.cos(tilt)*distance,
      orbit.target.y+Math.sin(tilt)*distance,z+Math.cos(pose.yaw)*Math.cos(tilt)*distance);
    camera3d.lookAt(orbit.target);
  }else if(switched||correction!==previous){
    // Only carry the difference between the two DEMs; orbit and pan maintain
    // their live target and are not eased or reset on each frame.
    const delta=(meshJump+correction-previous)*exaggeration;
    camera3d.position.y+=delta;
    orbit.target.y+=delta;
    camera3d.lookAt(orbit.target);
  }
  if(!move&&(view.projection.aspect!==aspect||headwaters&&view.scale!==previousScale)){
    // Browser chrome and orientation change the scale used to interpret
    // orbit distance. Keep the live pan target and heading, so the next
    // rotation cannot feed a stale distance back into the saved zoom.
    camera3d.position.sub(orbit.target).setLength(view.scale/pose.zoom).add(orbit.target);
  }
  view.projectedDetail=detail;
  view.locator=null;
  if(options.locatorCamera){
    const [u0,v0,initial]=options.locatorCamera,[u,v]=options.focus;
    const x=region.x0+(region.x1-region.x0)*u,z=region.z0+(region.z1-region.z0)*v;
    const height=inArea(region,x,z)?modelSurfaceHeight(x,z):backgroundElevation(x,z);
    view.locator={initial,aspect,scale:view.scale,x,z,y:(height*.001+.18)*exaggeration,
      near:view.scale/(initial*2.5),far:view.scale/(initial*.8),remainder:1,
      headwaters:headwaters?.shift,
      offsetX:(u-u0)*(region.x1-region.x0),offsetZ:(v-v0)*(region.z1-region.z0)};
  }
  const locator=view.locator;
  // Leave room for both touch events. The locator enforces its own stops.
  orbit.minDistance=view.scale/view.maxZoom;
  orbit.maxDistance=view.scale/(locator||options.extent?.24:options.model?1.00:.91);
  orbit.zoomToCursor=!locator;
  // OrbitControls owns both the position and the focus point during a gesture.
  // Rendering may update the lens, but must not snap the focus to the terrain.
  // The reading sheet temporarily shortens the map. Its preview must not
  // constrain or overwrite the camera that belongs to the full map.
  const fitted=locator&&options.reading?null:fitTerrainViewport(camera3d,orbit,aspect,flight?null:locator,pose.zoom);
  const distance=fitted?.distance??camera3d.position.distanceTo(orbit.target);
  if(locator&&!flight&&fitted){
    const {x,z}=orbit.target;
    pose.u=(x-region.x0)/(region.x1-region.x0);
    pose.v=(z-region.z0)/(region.z1-region.z0);
    pose.lift=orbit.target.y-(currentElevation(detail,x,z)*.001+correction)*exaggeration;
  }
  if(fitted&&!flight){
    pose.angle=fitted.angle;
    pose.zoom=view.scale/distance;
  }
  const clipBand=Math.round(Math.log2(Math.max(distance,1))*8);
  const projection=view.projection;
  if(!projection||projection.aspect!==aspect||projection.crop!==visibleHeight/height||projection.model!==options.model||projection.clipBand!==clipBand){
    const clipDistance=2**(clipBand/8);
    camera3d.aspect=aspect;
    camera3d.near=Math.max(.035,clipDistance/520);
    camera3d.far=clipDistance+4300;
    // Keep the top of the frustum anchored and extend its bottom behind
    // the dock. The terrain and all projected annotations share this lens.
    if(visibleHeight<height) camera3d.setViewOffset(width,visibleHeight,0,0,width,height);
    else camera3d.clearViewOffset();
    view.projection={aspect,crop:visibleHeight/height,model:options.model,clipBand};
  }
  camera3d.updateMatrixWorld();
  orbit.maxPolarAngle=(90-(options.model?47:distance>430?44:options.scenic?25:29))*Math.PI/180;
  orbit.enableDamping=!locator&&!motion.matches;
  return distance;
}
function updateTerrainMix(view,key,target){
  const now=performance.now(),slot=key+'Flight';
  if(view[key]===undefined||motion.matches||root.hasAttribute('data-atlas-loading')){
    view[key]=target;
    view[slot]=null;
  }else if(target!==(view[slot]?.to??view[key])){
    view[slot]={from:view[key],to:target,start:now};
  }
  if(view[slot]){
    const tween=view[slot],{from,to}=tween;
    const t=advanceMapTween(tween,now,320,96);
    view[key]=from+(to-from)*t*t*(3-2*t);
    if(t===1){
      view[key]=to;
      view[slot]=null;
    }
  }
  return view[key];
}

function northCompassBearing(view){
  if(!view) return 0; // The flat relief fallback is always north-up.
  const position=view.camera.position,target=view.orbit.target;
  // A compass is an overhead reference: use the camera's horizontal heading.
  // A change in tilt, zoom or focus must not rotate the needle by itself.
  return Math.atan2(position.x-target.x,position.z-target.z)*180/Math.PI;
}

// A village can share a tile with a much larger feature. Use the active
// landmark's starting frame for both the rendered image and the orbit limit.
// Otherwise the first touch or Back can silently shrink a saved close-up.
function terrainZoomLimit({coreId,scenic}){
  if(!coreId) return scenic?175:108;
  const member=state.groupDetail||state.groupDirection?selectedGroupMember():null;
  const id=member?.place||member?.id||state.place||coreId.slice('core-'.length);
  const framing=lakeFraming[id];
  const requested=scenic?(currentViewpoint()||viewpointRelations[member?.place])?.zoom:
    member?.detailZoom??framing?.zoom??localFraming[id];
  return Math.max(requested??0,framing?.maxZoom??340);
}

function drawTerrain(canvas,camera,options={}){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h) return;
  const maxZoom=terrainZoomLimit(options);
  const zoom=clamp(camera.zoom,options.extent?.24:.61,maxZoom);
  if(!rendererCache.has(canvas)) rendererCache.set(canvas,createRenderer(canvas));
  const view=rendererCache.get(canvas);
  // Keep the outgoing texture alive through the blend and start the incoming wide tile during the flight.
  const needsPhoto=view&&!options.scan&&(options.satellite||options.warmSatellite||(view.modelBlend??1)<1);
  if(view&&options.warmSatellite&&options.area?.startsWith('close-')&&terrainLayerReady(options.area)){
    getOptical(view,{id:options.area});
  }
  // Fetch the two shared backdrops after the chosen valley on a cold visit.
  // Cached textures stay visible and failed foreground requests fall back.
  const parent=needsPhoto&&options.area?.startsWith('close-')?demSource[options.area]:null;
  const waitForParent=parent?.bundle&&!parent.height&&!pendingSceneLayers.get(parent.bundle)?.failed;
  const widePhoto=needsPhoto&&(!waitForParent||view.images.has('overview-context'))?getOptical(view,getOverviewContext()):null;
  const regionalPhoto=needsPhoto&&(zoom>=8||options.group&&(options.area===region.id||selectedGroup()?.road))&&
    (!waitForParent||view.images.has(region.id))?getOptical(view,region):null;
  if(options.scenic&&options.area!==options.departureArea) terrainLayerReady(options.area);
  const detail=options.departureArea?getArea(options.departureArea):
    options.reachArea&&(!view||zoom>=18)?getArea(options.reachArea):
    options.model&&!options.focusRange?region:activeArea(options,zoom,camera,options.moveCamera?null:view?.detail);
  if(view) view.detail=detail;
  if(!view){
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    const locator=options.model&&options.focus&&state.placeContext;
    // The flat renderer has a single backdrop. A narrow corridor would
    // leave the sides of the canvas empty on long routes.
    const longRoad=options.group&&selectedGroup()?.road&&!groupCloseup();
    let relief=locator?researchExtentRelief(true):options.extent?researchExtentRelief():longRoad?region:detail;
    const saddle=currentSaddle();
    if(saddle&&options.coreId&&terrainLayerReady(options.coreId)){
      const core=getArea(options.coreId);
      // Keep the wider hillshade if an endpoint is near a shared tile edge.
      if(saddleExtent(passLandmark(),saddle).points.every(p=>{
        const [x,z]=world(...p);
        return Math.min(x-core.x0,core.x1-x,z-core.z0,core.z1-z)>.6;
      }))relief=core;
    }
    canvas.dataset.terrain=relief.id;
    canvas.dataset.imagery=canvas.dataset.core=canvas.dataset.stationImagery=canvas.dataset.rimImagery='';
    const project=mapFallback(canvas,relief,options.model,mountainRanges[options.focusRange],options.bottomInset);
    nationalView.flat();
    return project;
  }
  canvas.dataset.mode='webgl';
  // A deep link can deliver the close-up well before the wide basemap.
  // Reveal it over the existing relief without waiting for unrelated terrain.
  const closePhoto=needsPhoto&&detail!==region&&satelliteData[detail.id]?getOptical(view,detail):null;
  options.modelBlend=updateTerrainMix(view,'modelBlend',options.model||(!widePhoto&&!closePhoto&&options.satellite)?1:0);
  options.modelScale=updateTerrainMix(view,'modelScale',options.model&&!options.focus?1:0);
  canvas.dataset.modelBlend=options.modelBlend.toFixed(3);
  view.maxZoom=maxZoom;
  // During cold startup there is no visible regional canvas to refresh.
  // Decode first, then submit just one fully shaded destination frame.
  if(nationalView.waiting()&&!view.nextShade&&!view.shadeTexture){
    atlasShade(view,options);
    return;
  }
  const limitedDevice=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
  const ratio=Math.min(devicePixelRatio||1,limitedDevice?1.25:window.innerWidth<=760?1.55:1.85);
  if(view.size[0]!==w||view.size[1]!==h||view.size[2]!==ratio){
    view.renderer.setPixelRatio(ratio);
    view.renderer.setSize(w,h,false);
    view.size=[w,h,ratio];
  }
  const exaggeration=options.exaggeration;
  const distance=updateCameraProjection(view,camera,w,h,detail,options,exaggeration);
  // The captured regional layer keeps its native frustum. Annotations use
  // the same temporary lens as the terrain they move across.
  view.drawCamera=nationalView.cameraForFrame(view,w,h);
  const progress=clamp((zoom-106)/38,0,1);
  const candidate=options.coreId&&detail.id===demSource[options.coreId].parent&&progress>0&&terrainLayerReady(options.coreId)?getArea(options.coreId):null;
  const core=candidate&&getOptical(view,candidate)?candidate:null;
  // A late tile must not introduce a full-strength texture and height step.
  if(core!==view.core){
    view.coreReveal=0;
    view.coreRevealFlight=null;
  }
  const reveal=core?updateTerrainMix(view,'coreReveal',1):0;
  const coreWeight=reveal*progress*progress*(3-2*progress);
  view.core=core;
  renderTerrainSurfaces(view,detail,core,coreWeight,widePhoto,regionalPhoto,closePhoto,options,exaggeration,distance);
  renderTerrainVectors(view,detail,zoom,options,core,coreWeight);
  view.vectors.scale.y=exaggeration;
  const count=updateProvinceLayer(view,detail,options.modelBlend,exaggeration,distance);
  if(canvas.dataset.provinceLines!==String(count)) canvas.dataset.provinceLines=String(count);
  if(!nationalView.render(view)) view.renderer.render(view.graph,view.camera);
  const point=new T.Vector3();
  const cameraSpace=new T.Vector3();
  return (u,v,onSurface=false)=>{
    const x=region.x0+(region.x1-region.x0)*u,z=region.z0+(region.z1-region.z0)*v;
    const groundHeight=options.model&&detail===region&&inArea(region,x,z)?modelSurfaceHeight(x,z):sceneElevation(detail,core,coreWeight,x,z);
    // Lifting a label by 34 m can take a small lake marker beyond its bank.
    const lift=options.satellite?(onSurface?0:.034):options.reachArea&&onSurface?0:.18;
    const y=(groundHeight*.001+lift)*exaggeration;
    point.set(x,y,z);
    if(cameraSpace.copy(point).applyMatrix4(view.drawCamera.matrixWorldInverse).z>=0){
      // A point behind the eye is not a visible pin. Keep its homogeneous
      // screen coordinates so a crossing sightline can end at the viewport.
      const hidden=[-10000,-10000],depth=-cameraSpace.z;
      const lens=view.drawCamera.projectionMatrix.elements;
      hidden.clip=[(.5*depth+.5*cameraSpace.x*lens[0])*w,(.5*depth-.5*cameraSpace.y*lens[5])*h,depth];
      return hidden;
    }
    point.project(view.drawCamera);
    return [(.5+.5*point.x)*w,(.5-.5*point.y)*h];
  };
}

function renderTerrainVectors(view,detail,zoom,options,core,coreWeight){
  const vectorTerrain=options.model?getOverviewContext():detail;
  const hasLakes=detail!==region||zoom>=3.5;
  const vectorWeight=Math.round(coreWeight*12)/12;
  const key=[detail.id,core?.id,vectorWeight,hasLakes,options.overlay,options.selectedRiver,options.model,options.focusRange,options.indexRiver].join('|');
  if(view.overlayKey===key) return;
  for(const item of [...view.vectors.children]){
    item.geometry.dispose();
    item.material.dispose();
    view.vectors.remove(item);
  }
  view.overlayKey=key;
  function addVector(positions,[r,g,b,alpha=1],triangles){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(positions),3));
    const color=new T.Color().setRGB(r,g,b,T.SRGBColorSpace);
    let item;
    if(triangles){
      geometry.setIndex(triangles);
      item=new T.Mesh(geometry,new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1}));
    }else{
      item=new T.Line(geometry,new T.LineBasicMaterial({color,toneMapped:false}));
    }
    item.renderOrder=2;
    view.vectors.add(item);
  }
  function line(points,color){
    if(points.length>=2) addVector(points.flat(),color);
  }
  function geographicLine(points,color,offset){
    let segment=[];
    for(const [lon,lat] of points){
      const [px,pz]=world(lon,lat);
      if(!inArea(region,px,pz)){
        line(segment,color);segment=[];
        continue;
      }
      segment.push([px,sceneElevation(detail,core,vectorWeight,px,pz)*.001+offset,pz]);
    }
    line(segment,color);
  }
  function ribbon(points,color,width=options.model?.52:.041,height=.026,spacing=options.model?.85:.09){
    const dense=[];
    for(let i=0;i<points.length-1;i++){
      const [ax,az]=world(...points[i]),[bx,bz]=world(...points[i+1]);
      const count=Math.min(40,Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/spacing)));
      for(let j=0;j<count;j++) dense.push([ax+(bx-ax)*j/count,az+(bz-az)*j/count]);
    }
    dense.push(world(...points[points.length-1]));
    let strip=[];
    function flush(){
      if(strip.length>=12){
        const triangles=[];
        for(let i=0;i<strip.length/3-2;i++) triangles.push(i,i+1,i+2);
        addVector(strip,color,triangles);
      }
      strip=[];
    }
    for(let i=0;i<dense.length;i++){
      const [px,pz]=dense[i];
      if(!inArea(vectorTerrain,px,pz)){flush();continue;}
      const [ax,az]=dense[Math.max(i-1,0)],[bx,bz]=dense[Math.min(i+1,dense.length-1)];
      const mag=Math.hypot(bx-ax,bz-az)||1;
      const normal=[(bz-az)/mag*width,(ax-bx)/mag*width];
      for(const side of [-1,1]){
        const x=px+normal[0]*side,z=pz+normal[1]*side;
        const highDetail=detail!==region&&inArea(detail,x,z);
        const elev=options.model&&!highDetail?overviewVectorHeight(vectorTerrain,x,z)+height:sceneElevation(detail,core,vectorWeight,x,z)*.001+height;
        strip.push(x,elev,z);
      }
    }
    flush();
  }
  if(!options.model&&detail===region){
    for(const entry of waterSource){
      const active=options.overlay==='rivers'&&(options.selectedRiver==='all'||Number(options.selectedRiver)===entry.id);
      if(!active) geographicLine(entry.coords,[.34,.72,.73,1],.10);
    }
  }
  if(detail!==region){
    for(const points of localWater[detail.id+'-river']||[]) ribbon(points,[.33,.82,.81,1]);
  }
  for(const [id,parts] of Object.entries(localWater)){
    if(!id.endsWith('-lake')||detail===region&&zoom<3.5) continue;
    for(const part of parts) geographicLine(part,[.48,.85,.86,1],detail===region?.08:.035);
  }
  if(options.overlay==='glacier'){
    for(const glacier of Object.values(iceSource)){
      geographicLine(glacier.outline,[.65,.92,1,1],.045);
    }
  }
}
