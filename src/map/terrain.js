const areaCache=new Map();
const rendererCache=new WeakMap();
const areaForStory={climate:'gongga',ice:'gongga',life:'yading'};
const areaForPlace={tiger:'tiger',bing:'bing',gongga:'gongga',hailuo:'gongga',siguniang:'siguniang',kawagebo:'meili',mingyong:'meili',milk:'yading',yulong:'tiger',baishui:'tiger'};
/* @include-line data/terrain/closeup-index.js */
const latitudeScale=111.32;
const longitudeScale=111.32*Math.cos(29.1*Math.PI/180);
const world=(lon,lat)=>[(lon-100.5)*longitudeScale,(29.1-lat)*latitudeScale];
const coords=(x,z)=>[100.5+x/longitudeScale,29.1-z/latitudeScale];
function decodeLayerBytes(encoded){
  if(Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded);
  const binary=atob(encoded),bytes=new Uint8Array(binary.length);
  for(let i=0;i<bytes.length;i++) bytes[i]=binary.charCodeAt(i);
  return bytes;
}
function getArea(id){
  if(!areaCache.has(id)){
    const spec=demSource[id];
    if(!spec||!terrainLayerReady(id)) return getArea('regional');
    const bytes=decodeLayerBytes(spec.height);
    const sample=new Int16Array(spec.w*spec.h);
    const view=new DataView(bytes.buffer);
    for(let index=0;index<sample.length;index++) sample[index]=view.getInt16(index*2,true);
    const [west,south,east,north]=spec.bounds;
    const [x0,z0]=world(west,north),[x1,z1]=world(east,south);
    areaCache.set(id,{...spec,id,sample,x0,z0,x1,z1,dx:(x1-x0)/(spec.w-1),dz:(z1-z0)/(spec.h-1)});
  }
  return areaCache.get(id);
}
const region=getArea('regional');
/* @include-line data/terrain/context.js */
/* @include-line data/vectors/overview-rivers.js */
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
function meshHeight(area,x,z){
  const value=metres(area,x,z);
  if(area===region) return value;
  const margin=Math.min(x-area.x0,area.x1-x,z-area.z0,area.z1-z);
  const blendWidth=clamp(Math.min(area.x1-area.x0,area.z1-area.z0)*.15,3.2,21);
  const t=clamp(margin/blendWidth,0,1);
  const blend=t*t*(3-2*t);
  return blend===1?value:value*blend+backgroundElevation(x,z)*(1-blend);
}
/* @include src/map/shaders.js */const channels=[
  {name:'怒江',color:[.39,.79,.98,1]},
  {name:'澜沧江',color:[.34,.95,.76,1]},
  {name:'金沙江',color:[.98,.77,.43,1]}
];
function activeArea(options,zoom,pose,previous){
  if(options.group) return getArea(options.area);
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
  return inArea(area,x,z)?meshHeight(area,x,z):backgroundElevation(x,z);
}
function triangleHeight(area,x,z){
  const u=clamp((x-area.x0)/area.dx,0,area.w-1),v=clamp((z-area.z0)/area.dz,0,area.h-1);
  const column=Math.min(area.w-2,Math.floor(u)),row=Math.min(area.h-2,Math.floor(v));
  const x0=area.x0+column*area.dx,z0=area.z0+row*area.dz;
  const fx=u-column,fz=v-row;
  const upperRight=meshHeight(area,x0+area.dx,z0),lowerLeft=meshHeight(area,x0,z0+area.dz);
  if(fx+fz<=1) return meshHeight(area,x0,z0)*(1-fx-fz)+upperRight*fx+lowerLeft*fz;
  return meshHeight(area,x0+area.dx,z0+area.dz)*(fx+fz-1)+upperRight*(1-fz)+lowerLeft*(1-fx);
}
function coreHeightDelta(area,parent,x,z){
  const margin=Math.min(x-area.x0,area.x1-x,z-area.z0,area.z1-z);
  const t=clamp(margin/1.15,0,1);
  if(!t) return 0;
  return (metres(area,x,z)-triangleHeight(parent,x,z))*t*t*(3-2*t);
}
function sceneElevation(detail,core,weight,x,z){
  if(!core||!inArea(core,x,z)) return currentElevation(detail,x,z);
  return triangleHeight(detail,x,z)+coreHeightDelta(core,detail,x,z)*weight;
}
function profileFor(area,amount){
  const margin=area===region?.08:.07;
  const z=area.z0+(area.z1-area.z0)*(.18+amount*.64);
  const x0=area.x0+(area.x1-area.x0)*margin,x1=area.x1-(area.x1-area.x0)*margin;
  const samples=Array.from({length:151},(_,i)=>{
    const x=x0+(x1-x0)*i/150;
    return [x,currentElevation(area,x,z)*.001,z];
  });
  return samples;
}
function drawProfile(canvas,area,amount){
  const samples=profileFor(area,amount);
  const values=samples.map(point=>point[1]*1000);
  const min=Math.floor(Math.min(...values)/100)*100,max=Math.ceil(Math.max(...values)/100)*100;
  if(!canvas) return [min,max];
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
    ctx.fillStyle='#477978';ctx.fill();
    ctx.beginPath();
    values.forEach((v,i)=>i?ctx.lineTo(px(i),py(v)):ctx.moveTo(px(i),py(v)));
    ctx.strokeStyle='#f4c592';ctx.lineWidth=1.5;ctx.stroke();
  }
  return [min,max];
}
function mapFallback(canvas,area){
  const ctx=canvas.getContext('2d');
  if(!ctx) return;
  let image=area.relief;
  if(!image){
    image=document.createElement('canvas');
    image.width=area.w;image.height=area.h;
    const dest=image.getContext('2d');
    const img=dest.createImageData(area.w,area.h);
    for(let row=0;row<area.h;row++) for(let col=0;col<area.w;col++){
      const i=row*area.w+col,z=area.sample[i];
      const a=area.sample[i-Math.min(col,1)],b=area.sample[i+Math.min(area.w-col-1,1)];
      const shadow=Math.max(.53,Math.min(1.3,1+(b-a)/(area.step*1.5)));
      const t=Math.max(0,Math.min(1,(z-950)/5400));
      img.data.set([Math.round((49+179*t)*shadow),Math.round((92+143*t)*shadow),Math.round((75+154*t)*shadow),255],i*4);
    }
    dest.putImageData(img,0,0);area.relief=image;
  }
  const scale=Math.min(canvas.width/image.width,canvas.height/image.height);
  const w=image.width*scale,h=image.height*scale,x=(canvas.width-w)/2,y=(canvas.height-h)/2;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,x,y,w,h);
  canvas.dataset.mode='relief';
  return (u,v)=>{
    const gx=region.x0+(region.x1-region.x0)*u,gz=region.z0+(region.z1-region.z0)*v;
    return [(x+w*(gx-area.x0)/(area.x1-area.x0))*canvas.clientWidth/canvas.width,(y+h*(gz-area.z0)/(area.z1-area.z0))*canvas.clientHeight/canvas.height];
  };
}
const T=globalThis.Hengduan3D;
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
    exaggeration:1,clipArea:noClip,tint:noClip,contour:0,distanceHint:1,activeHeight:0,scanMode:0,softLight:0,
    lighting:null,baseLighting:null,overviewRelief:null,ridgeColorBounds:noClip,regionalBounds:areaBounds(region),localBlend:0,
    wideOptical:null,baseOptical:null,closeOptical:null,closeOpticalBounds:noClip,hasCloseOptical:0,coreOptical:null,coreOpticalBounds:noClip,coreMix:0,wideOpticalBounds:noClip,baseOpticalBounds:noClip,photoMode:0,surfaceBounds:areaBounds(region),paperEdge:0,modelScene:0,contextSurface:0,focusAxis:noClip,focusTone:noClip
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
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!context) return null;
  const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true,preserveDrawingBuffer:true});
  renderer.setClearColor(0x000000,0);
  const graph=new T.Scene();
  const ground=new T.Group(),vectors=new T.Group();
  graph.add(ground,vectors);
  const viewCamera=new T.PerspectiveCamera(.7*180/Math.PI,1,.03,3400);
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
  const view={renderer,graph,ground,vectors,camera:viewCamera,orbit,
    terrain:new Map(),images:new Map(),overlayKey:null,scale:1240,size:[],projection:null,detail:region,controlTime:0};
  orbit.addEventListener('start',()=>{
    if(mapView.hidden) return;
    flight=null;
  });
  orbit.addEventListener('change',()=>{
    if(mapView.hidden||flight||!orbit.enabled) return;
    const paddingX=(region.x1-region.x0)*.012,paddingZ=(region.z1-region.z0)*.012;
    const local=satelliteScene()&&view.detail.id.startsWith('close-')?view.detail:region;
    const minX=Math.min(region.x0,local.x0)+paddingX,maxX=Math.max(region.x1,local.x1)-paddingX;
    const minZ=Math.min(region.z0,local.z0)+paddingZ,maxZ=Math.max(region.z1,local.z1)-paddingZ;
    const x=clamp(orbit.target.x,minX,maxX),z=clamp(orbit.target.z,minZ,maxZ);
    viewCamera.position.x+=x-orbit.target.x;
    viewCamera.position.z+=z-orbit.target.z;
    orbit.target.x=x;
    orbit.target.z=z;
    const delta=viewCamera.position.clone().sub(orbit.target);
    const pitch=Math.atan2(delta.y,Math.hypot(delta.x,delta.z))*180/Math.PI;
    const rawYaw=Math.atan2(delta.x,delta.z);
    const yaw=camera.yaw+Math.atan2(Math.sin(rawYaw-camera.yaw),Math.cos(rawYaw-camera.yaw));
    const pose={
      u:(x-region.x0)/(region.x1-region.x0),
      v:(z-region.z0)/(region.z1-region.z0),
      zoom:clamp(view.scale/Math.max(.1,delta.length()),.61,view.maxZoom),
      yaw,angle:clamp(pitch,12,85)
    };
    const moved=Object.keys(pose).some(key=>Math.abs(camera[key]-pose[key])>.00004);
    if(!moved) return;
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
function getMesh(view,area){
  if(view.terrain.has(area.id)) return view.terrain.get(area.id);
  const {w,h,axisX,axisZ,sample}=area;
  const parent=area.parent?getArea(area.parent):null;
  const coreDeltas=parent?new Float32Array(w*h*3):null;
  const surface=(x,z)=>parent?triangleHeight(parent,x,z):meshHeight(area,x,z);
  const vertices=new Float32Array(w*h*5);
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
      const y=surface(x,z)*.001;
      const dx=(surface(x+area.dx,z)-surface(x-area.dx,z))*.0005/area.dx;
      const dz=(surface(x,z+area.dz)-surface(x,z-area.dz))*.0005/area.dz;
      vertices[v]=x; vertices[v+1]=y; vertices[v+2]=z;
      vertices[v+3]=dx; vertices[v+4]=dz;
      if(parent){
        const delta=coreHeightDelta(area,parent,x,z)*.001;
        const deltaX=(coreHeightDelta(area,parent,x+area.dx,z)-coreHeightDelta(area,parent,x-area.dx,z))*.0005/area.dx;
        const deltaZ=(coreHeightDelta(area,parent,x,z+area.dz)-coreHeightDelta(area,parent,x,z-area.dz))*.0005/area.dz;
        const d=offset*3;
        coreDeltas[d]=delta; coreDeltas[d+1]=deltaX; coreDeltas[d+2]=deltaZ;
      }
    }
  }
  const indices=new Uint32Array((w-1)*(h-1)*6);
  for(let row=0,i=0;row<h-1;row++) for(let col=0;col<w-1;col++){
    const a=row*w+col,b=a+1,c=a+w,d=c+1;
    indices[i++]=a; indices[i++]=c; indices[i++]=b;
    indices[i++]=b; indices[i++]=c; indices[i++]=d;
  }
  const buffer=new T.InterleavedBuffer(vertices,5);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('gradient',new T.InterleavedBufferAttribute(buffer,2,3));
  geometry.setIndex(new T.BufferAttribute(indices,1));
  if(coreDeltas) geometry.setAttribute('coreDelta',new T.BufferAttribute(coreDeltas,3));
  const material=terrainMaterial({polygonOffset:area!==region,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;
  mesh.visible=false;
  view.ground.add(mesh);
  const tile={mesh,material,light:makeReliefLight(area)};
  view.terrain.set(area.id,tile);
  if(isLocalTile(area.id)){
    const localIds=[...view.terrain.keys()].filter(isLocalTile);
    if(localIds.length>4){
      const id=localIds[0];
      const old=view.terrain.get(id);
      view.ground.remove(old.mesh);
      old.mesh.geometry.dispose();
      old.material.dispose();
      view.terrain.delete(id);
    }
  }
  return tile;
}
function isLocalTile(id){return id.startsWith('close-')||id.startsWith('core-');}
function getOptical(view,area){
  const imagery=satelliteData[area.id];
  if(!imagery?.image){
    if(imagery?.bundle) requestSceneLayer(imagery.bundle,({image})=>{
      if(typeof image!=='string') throw new Error('Incomplete satellite layer');
      imagery.image=image;
    });
    return null;
  }
  if(!view.images.has(area.id)){
    const image=new Image();
    const entry={texture:null,settled:false};
    view.images.set(area.id,entry);
    const finish=()=>{
      entry.settled=true;
      const local=[...view.images.entries()].filter(([id,item])=>isLocalTile(id)&&id!==area.id&&id!==state.area&&item.settled);
      if(local.length>=4){
        const [id,old]=local[0];
        old.texture?.dispose();
        view.images.delete(id);
      }
      queueRender();
    };
    image.addEventListener('load',()=>{
      const texture=new T.Texture(image);
      texture.flipY=false;
      texture.minFilter=T.LinearMipmapLinearFilter;
      texture.anisotropy=Math.min(8,view.renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate=true;
      try{
        view.renderer.initTexture(texture);
        entry.texture=texture;
      }catch{
        texture.dispose();
      }
      finish();
    },{once:true});
    image.addEventListener('error',finish,{once:true});
    image.src=satelliteData[area.id].image;
  }
  return view.images.get(area.id).texture;
}
function satelliteScene(){return state.mode==='places'&&Boolean(state.group||state.place&&camera.zoom>=5);}
function ridgeMapScene(){return state.mode==='story'&&state.story==='overview';}
const pendingSceneLayers=new Map();
function requestSceneLayer(bundle,install){
  if(pendingSceneLayers.has(bundle)) return;
  pendingSceneLayers.set(bundle,'loading');
  const download=()=>fetch(bundle).then(response=>{
    if(!response.ok) throw new Error('Map layer '+response.status);
    return response.json();
  });
  const early=window.atlasInitialLayer;
  if(early?.bundle===bundle) delete window.atlasInitialLayer;
  const response=early?.bundle===bundle?early.response.then(payload=>payload??download()):download();
  response.then(payload=>{
    install(payload);
    pendingSceneLayers.delete(bundle);
    queueRender();
  }).catch(()=>{
    pendingSceneLayers.set(bundle,'failed');
    queueRender();
  });
}
window.addEventListener('online',()=>{
  for(const [bundle,status] of pendingSceneLayers){
    if(status==='failed') pendingSceneLayers.delete(bundle);
  }
  queueRender();
});
function terrainLayerReady(id){
  const asset=demSource[id];
  if(asset?.height) return true;
  if(asset?.bundle) requestSceneLayer(asset.bundle,({height,image,light})=>{
    if(typeof height!=='string'||typeof (isLocalTile(id)?image:light)!=='string') throw new Error('Incomplete terrain bundle');
    asset.height=height;
    if(isLocalTile(id)) satelliteData[id].image=image;
    else reliefLight[id]=light;
  });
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

function renderTerrainSurfaces(view,detail,core,coreWeight,widePhoto,regionalPhoto,options,exaggeration,distance){
  const rootTile=getBaseTerrainTextures(view);
  const showPhoto=options.satellite&&!options.scan;
  const context=getOverviewContext();
  const closeAsset=satelliteData[detail.id];
  const closePhoto=showPhoto&&detail!==region&&closeAsset?getOptical(view,detail):null;
  view.renderer.domElement.dataset.imagery=closePhoto?detail.id:widePhoto?(regionalPhoto?region.id:context.id):'';
  view.renderer.domElement.dataset.terrain=detail.id;
  view.renderer.domElement.dataset.core=core?.id||'';
  for(const item of view.terrain.values()) item.mesh.visible=false;
  const range=mountainRanges[options.focusRange];
  const focusAxis=range?[...world(...range.trace[0]),...world(...range.trace.at(-1))]:noClip;
  const focusTone=range?[...range.rgb,1]:noClip;
  function display(area,clipArea){
    const tile=getMesh(view,area);
    const backdrop=area===context;
    tile.mesh.visible=true;
    setUniforms(tile.material,{
      exaggeration,clipArea,distanceHint:distance,scanMode:Number(options.scan),softLight:Number(options.soft),
      activeHeight:options.overlay==='bands'?1.8+(options.amount??.5)*3.7:0,
      contour:options.lines?(detail===region?.5:.2):0,
      localBlend:options.model||backdrop?0:tile.light?1:-1,
      surfaceBounds:areaBounds(backdrop?region:area),paperEdge:0,modelScene:Number(options.model||(!widePhoto&&showPhoto)),
      contextSurface:Number(backdrop),focusAxis,focusTone,
      lighting:tile.light||rootTile.light,baseLighting:rootTile.light,overviewRelief:rootTile.overviewRelief,ridgeColorBounds,
      baseOptical:regionalPhoto,wideOptical:widePhoto,wideOpticalBounds,baseOpticalBounds,
      closeOptical:closePhoto,closeOpticalBounds:closePhoto?areaBounds(detail):noClip,hasCloseOptical:Number(Boolean(closePhoto)),
      coreOptical:area===core?getOptical(view,core):null,
      coreOpticalBounds:area===core?areaBounds(core):noClip,
      coreMix:area===core?coreWeight:0,
      photoMode:widePhoto?(regionalPhoto?2:1):0
    });
  }
  display(context,detail===region?noClip:[detail.x0+.22,detail.z0+.22,detail.x1-.22,detail.z1-.22]);
  if(detail!==region) display(detail,core?areaBounds(core):noClip);
  if(core) display(core,noClip);
}
function fitTerrainViewport(camera3d,orbit,aspect){
  const bounds=getOverviewContext(),target=orbit.target;
  const delta=camera3d.position.clone().sub(target);
  const yaw=Math.atan2(delta.x,delta.z);
  let angle=Math.atan2(delta.y,Math.hypot(delta.x,delta.z));
  let distance=delta.length();
  const tangent=Math.tan(camera3d.fov*Math.PI/360);
  const sinYaw=Math.sin(yaw),cosYaw=Math.cos(yaw);
  function coversViewport(tilt,radius){
    const sin=Math.sin(tilt),cos=Math.cos(tilt);
    const eyeX=target.x+sinYaw*cos*radius,eyeY=target.y+sin*radius,eyeZ=target.z+cosYaw*cos*radius;
    for(const side of [-1,1]) for(const edge of [-1,1]){
      const vertical=edge*tangent,horizontal=side*tangent*aspect;
      const down=sin-vertical*cos;
      if(down<=.05) return false;
      const depth=eyeY/down;
      const forward=-cos-vertical*sin;
      const x=eyeX+depth*(sinYaw*forward+cosYaw*horizontal);
      const z=eyeZ+depth*(cosYaw*forward-sinYaw*horizontal);
      if(x<bounds.x0+25||x>bounds.x1-25||z<bounds.z0+25||z>bounds.z1-25) return false;
    }
    return true;
  }
  if(coversViewport(angle,distance)) return null;
  const limit=85*Math.PI/180;
  while(angle<limit&&!coversViewport(angle,distance)) angle=Math.min(limit,angle+.04);
  for(let step=0;step<20&&!coversViewport(angle,distance);step++) distance*=.9;
  const cos=Math.cos(angle);
  camera3d.position.set(target.x+sinYaw*cos*distance,target.y+Math.sin(angle)*distance,target.z+cosYaw*cos*distance);
  camera3d.lookAt(target);
  return {angle:angle*180/Math.PI,distance};
}
function updateCameraProjection(view,pose,width,height,detail,options,exaggeration){
  const camera3d=view.camera,orbit=view.orbit;
  const aspect=width/height;
  view.scale=(options.model&&!options.focus?1380:1240)*Math.max(1,height/width*1.025);
  if(options.moveCamera||!view.projection){
    const x=region.x0+(region.x1-region.x0)*pose.u,z=region.z0+(region.z1-region.z0)*pose.v;
    const elevation=currentElevation(detail,x,z)*.001*exaggeration;
    const tilt=pose.angle*Math.PI/180;
    const distance=view.scale/pose.zoom;
    orbit.target.set(x,elevation,z);
    camera3d.position.set(x+Math.sin(pose.yaw)*Math.cos(tilt)*distance,
      elevation+Math.sin(tilt)*distance,z+Math.cos(pose.yaw)*Math.cos(tilt)*distance);
    camera3d.lookAt(orbit.target);
  }
  // OrbitControls owns both the position and the focus point during a gesture.
  // Rendering may update the lens, but must not snap the focus to the terrain.
  const fitted=fitTerrainViewport(camera3d,orbit,aspect);
  const distance=fitted?.distance??camera3d.position.distanceTo(orbit.target);
  if(fitted&&!flight){
    pose.angle=fitted.angle;
    pose.zoom=view.scale/distance;
  }
  const clipBand=Math.round(Math.log2(Math.max(distance,1))*8);
  const projection=view.projection;
  if(!projection||projection.aspect!==aspect||projection.model!==options.model||projection.clipBand!==clipBand){
    const clipDistance=2**(clipBand/8);
    camera3d.aspect=aspect;
    camera3d.near=Math.max(.035,clipDistance/520);
    camera3d.far=clipDistance+4300;
    camera3d.updateProjectionMatrix();
    view.projection={aspect,model:options.model,clipBand};
  }
  camera3d.updateMatrixWorld();
  orbit.minDistance=view.scale/view.maxZoom;
  orbit.maxDistance=view.scale/(options.model?1.00:.91);
  orbit.maxPolarAngle=(90-(options.model?47:distance>430?44:29))*Math.PI/180;
  orbit.enableDamping=!motion.matches;
  return distance;
}
function drawTerrain(canvas,camera,options={}){
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(!w||!h) return;
  const maxZoom=options.coreId?340:108;
  const zoom=clamp(camera.zoom,.61,maxZoom);
  if(!rendererCache.has(canvas)) rendererCache.set(canvas,createRenderer(canvas));
  const view=rendererCache.get(canvas);
  const satellite=view&&options.satellite&&!options.scan;
  const widePhoto=satellite?getOptical(view,getOverviewContext()):null;
  const regionalPhoto=satellite&&zoom>=8?getOptical(view,region):null;
  const detail=options.model&&!options.focusRange?region:activeArea(options,zoom,camera,options.moveCamera?null:view?.detail);
  if(view) view.detail=detail;
  if(!view){
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    return mapFallback(canvas,detail);
  }
  canvas.dataset.mode='webgl';
  view.maxZoom=maxZoom;
  const limitedDevice=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4;
  const ratio=Math.min(devicePixelRatio||1,limitedDevice?1.25:window.innerWidth<=760?1.55:1.85);
  if(view.size[0]!==w||view.size[1]!==h||view.size[2]!==ratio){
    view.renderer.setPixelRatio(ratio);
    view.renderer.setSize(w,h,false);
    view.size=[w,h,ratio];
  }
  const exaggeration=options.exaggeration;
  const distance=updateCameraProjection(view,camera,w,h,detail,options,exaggeration);
  const progress=clamp((zoom-106)/38,0,1);
  const candidate=options.coreId&&detail.id===demSource[options.coreId].parent&&progress>0&&terrainLayerReady(options.coreId)?getArea(options.coreId):null;
  const core=candidate&&getOptical(view,candidate)?candidate:null;
  const coreWeight=core?progress*progress*(3-2*progress):0;
  view.core=core;
  renderTerrainSurfaces(view,detail,core,coreWeight,widePhoto,regionalPhoto,options,exaggeration,distance);
  renderTerrainVectors(view,detail,zoom,options,core,coreWeight);
  view.vectors.scale.y=exaggeration;
  view.renderer.render(view.graph,view.camera);
  const point=new T.Vector3();
  const cameraSpace=new T.Vector3();
  return (u,v)=>{
    const x=region.x0+(region.x1-region.x0)*u,z=region.z0+(region.z1-region.z0)*v;
    const groundHeight=options.model&&detail===region&&inArea(region,x,z)?modelSurfaceHeight(x,z):sceneElevation(detail,core,coreWeight,x,z);
    const y=(groundHeight*.001+(options.satellite?.034:.18))*exaggeration;
    point.set(x,y,z);
    if(cameraSpace.copy(point).applyMatrix4(view.camera.matrixWorldInverse).z>=0) return [-10000,-10000];
    point.project(view.camera);
    return [(.5+.5*point.x)*w,(.5-.5*point.y)*h];
  };
}

function renderTerrainVectors(view,detail,zoom,options,core,coreWeight){
  const vectorTerrain=options.model?getOverviewContext():detail;
  const hasLakes=detail!==region||zoom>=3.5;
  const vectorWeight=Math.round(coreWeight*12)/12;
  const key=[detail.id,core?.id,vectorWeight,hasLakes,options.overlay,options.selectedRiver,options.model,options.focusRange,options.indexRiver,options.overlay==='cut'?options.amount:''].join('|');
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
  if(options.overlay==='cut'){
    line(profileFor(detail,options.amount??.5).map(([x,y,z])=>[x,y+.13,z]),[1,.65,.33,1]);
  }
  if(options.overlay==='glacier'){
    for(const glacier of Object.values(iceSource)){
      geographicLine(glacier.outline,[.65,.92,1,1],.045);
    }
  }
}
