// Pair public observation sites with the mountain people come to recognize.
/* @include-line content/viewpoint-relations.js */
const viewpointControls=document.createElement('div');
viewpointControls.className='viewpoint-controls';
viewpointControls.hidden=true;
viewpointControls.setAttribute('role','group');
viewpointControls.setAttribute('aria-label','观景视角');
const viewpointButtons=['观景视角','查看观景点'].map((label,index)=>{
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  button.setAttribute('aria-pressed','false');
  button.addEventListener('click',()=>{
    const together=index===0;
    if(state.placeRelation===together&&!state.placeContext) return;
    state.placeRelation=together;
    setPlaceScope(false);
  });
  viewpointControls.append(button);
  return button;
});
scene.append(viewpointControls);
// Map-coordinate (great-circle) distance, not screen length, slope length or a route.
function surfaceDistance(first,second){
  const [lon1,lat1]=first.map(degrees=>degrees*Math.PI/180);
  const [lon2,lat2]=second.map(degrees=>degrees*Math.PI/180);
  const chord=Math.sin((lat2-lat1)/2)**2+Math.cos(lat1)*Math.cos(lat2)*Math.sin((lon2-lon1)/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(chord)));
}
function sightDistanceText(first,second){
  const km=surfaceDistance(first,second);
  return km<.01?'直线不足 10 米':km<1?'直线约 '+Math.round(km*100)*10+' 米':
    '直线约 '+Number(km.toFixed(km>=100?0:1))+' 公里';
}
function sightDistanceBadge(host){
  const badge=document.createElement('span');
  badge.className='sight-distance';
  badge.setAttribute('aria-hidden','true');
  badge.hidden=true;
  host.append(badge);
  return badge;
}
function drawSightDistance(badge,visible,[ax,ay],[bx,by],w,h,occupied){
  if(!visible||!badge.textContent){badge.hidden=true;return;}
  const length=Math.hypot(bx-ax,by-ay);
  if(length<.1){badge.hidden=true;return;}
  const nx=(by-ay)/length,ny=(ax-bx)/length;
  badge.hidden=false;
  const [width,height]=labelMeasure(badge);
  if(!width||!height){badge.hidden=true;return;}
  const gap=Math.abs(nx)*width/2+Math.abs(ny)*height/2+9;
  const offsets=length<36
    ?[0,23,48,74].flatMap(extra=>
      [[1,0],[-1,0],[1,.7],[-1,-.7],[1,-.7],[-1,.7],[0,1],[0,-1]].map(([i,j])=>
        [i*(Math.abs(bx-ax)/2+width/2+13+extra),j*(Math.abs(by-ay)/2+height/2+13+extra)]))
    :[[nx*gap,ny*gap],[-nx*gap,-ny*gap]];
  const candidates=(length<36?[.5]:[.5,.35,.65,.22,.78]).flatMap(t=>offsets.map(([dx,dy])=>
    [ax+(bx-ax)*t+dx,ay+(by-ay)*t+dy]));
  for(const [x,y] of candidates){
    const left=Math.round(x-width/2),top=Math.round(y-height/2);
    const rect={left,top,right:left+width,bottom:top+height};
    if(left<5||top<5||rect.right>w-5||rect.bottom>h-5||!labelFits(rect,occupied,5)) continue;
    badge.style.transform='translate3d('+left+'px,'+top+'px,0)';
    return;
  }
  // On a crowded frame the two endpoints take priority. The reading panel
  // still exposes the distance without adding another control.
  badge.hidden=true;
}
const viewpointGraphic=document.createElement('div');
viewpointGraphic.className='viewpoint-graphic';
viewpointGraphic.hidden=true;
viewpointGraphic.setAttribute('aria-hidden','true');
const viewpointSvg=document.createElementNS('http://www.w3.org/2000/svg','svg');
const viewpointLine=document.createElementNS('http://www.w3.org/2000/svg','line');
viewpointSvg.append(viewpointLine);
viewpointGraphic.append(viewpointSvg);
const viewpointLabels=['站位','主峰'].map(role=>{
  const pin=document.createElement('span');
  const text=document.createElement('b');
  const point=document.createElement('i');
  pin.className='viewpoint-marker';
  pin.dataset.kind=role;
  pin.append(point,text);
  viewpointGraphic.append(pin);
  return {pin,text};
});
const viewpointDistance=sightDistanceBadge(viewpointGraphic);
scene.append(viewpointGraphic);
const viewpointReading=document.createElement('aside');
viewpointReading.className='viewpoint-reading';
viewpointReading.hidden=true;
viewpointReading.setAttribute('aria-label','观景关系');
const viewpointReadingTitle=document.createElement('h2');
viewpointReadingTitle.textContent='观景方向';
const viewpointReadingText=document.createElement('p');
const viewpointReadingDistance=document.createElement('p');
viewpointReadingDistance.className='sight-distance-reading';
const viewpointReadingNote=document.createElement('small');
viewpointReadingNote.textContent='沿观景方向的地形示意，不是现场实景。';
const viewpointSource=document.createElement('a');
viewpointSource.textContent='观景资料';
const viewpointTarget=document.createElement('a');
viewpointTarget.addEventListener('click',event=>handleAtlasLink(event,()=>{
  const relation=currentViewpoint();
  if(relation) showPlace(relation.target);
}));
viewpointReading.append(viewpointReadingTitle,viewpointReadingText,viewpointReadingDistance,viewpointReadingNote,viewpointTarget,viewpointSource);
root.querySelector('#ha-place-facts').after(viewpointReading);

function currentViewpoint(){
  return state.mode==='places'&&Object.hasOwn(viewpointRelations,state.place)?viewpointRelations[state.place]:null;
}
function updateViewpointUI(){
  const relation=currentViewpoint();
  const unified=Boolean(passSaddles[state.place]);
  viewpointControls.hidden=!relation||unified;
  viewpointReading.hidden=!relation||(unified&&state.passView!=='viewpoint');
  if(!relation){
    viewpointGraphic.hidden=true;
    return;
  }
  viewpointButtons[0].setAttribute('aria-pressed',String(!state.placeContext&&state.placeRelation===true));
  viewpointButtons[1].setAttribute('aria-pressed',String(!state.placeContext&&state.placeRelation!==true));
  viewpointLabels[0].text.textContent='观景点 · '+relation.label;
  const name=relation.subject||places[relation.target][0];
  viewpointLabels[1].text.textContent=name;
  viewpointReadingText.textContent=relation.explanation;
  const distance=sightDistanceText(geographicPlaces[state.place],observationTarget(relation));
  if(viewpointDistance.textContent!==distance){
    viewpointDistance.textContent=distance;
    mapLabelMeasures.delete(viewpointDistance);
  }
  viewpointReadingDistance.textContent=distance+'，不是行走距离。';
  viewpointReadingNote.textContent=relation.regional?'用区域地形显示观景方向，远处与近处的影像精度不同。':'沿观景方向的地形示意，不是现场实景。';
  viewpointTarget.hidden=!relation.target;
  if(relation.target){
    viewpointTarget.href='#'+new URLSearchParams({place:relation.target});
    viewpointTarget.textContent='在地图上看'+places[relation.target][0];
  }
  viewpointSource.href=relation.source;
}

function observationTarget(relation){return relation.point||geographicPlaces[relation.target];}
function observationPose(station,subject,settings={}){
  const [x,z]=world(...station),[tx,tz]=world(...subject);
  const span=Math.hypot(tx-x,tz-z);
  // Look from the station side towards the terrain people come to see.
  // A modest elevated offset is intentional: this is a satellite view, not a photo from eye height.
  const yaw=Math.atan2(x-tx,z-tz)+(settings.sideOffset??0)*Math.PI/180;
  const weight=Math.min(.60,settings.center??.56);
  const center=station.map((coordinate,index)=>coordinate*(1-weight)+subject[index]*weight);
  const angle=settings.angle??27;
  const preferred=settings.zoom??clamp(790/Math.max(1,span),6,settings.maxZoom??160);
  const zoom=fitMapPoints([station,subject],center,yaw,angle,preferred,{area:settings.area,padY:compactSection.matches?48:76});
  return {values:[...uv(...center),zoom,yaw],angle};
}
function viewpointPose(id,relation){
  return observationPose(geographicPlaces[id],observationTarget(relation),relation);
}
function drawViewpoint(projected,model){
  const relation=currentViewpoint();
  const enabled=relation&&state.placeRelation===true&&!state.placeContext&&!model;
  viewpointGraphic.hidden=!enabled;
  if(!enabled) return false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const points=[geographicPlaces[state.place],observationTarget(relation)].map(point=>projected(...uv(...point)));
  const inside=points.map(([x,y])=>x>=4&&x<=w-4&&y>=4&&y<=h-4);
  const separation=Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1]);
  viewpointGraphic.classList.toggle('short-sightline',separation<18);
  const lineVisible=inside.every(Boolean)&&separation>4;
  viewpointLine.style.visibility=lineVisible?'visible':'hidden';
  viewpointLine.setAttribute('x1',points[0][0]);
  viewpointLine.setAttribute('y1',points[0][1]);
  viewpointLine.setAttribute('x2',points[1][0]);
  viewpointLine.setAttribute('y2',points[1][1]);
  const occupied=mapLabelObstacles();
  for(const index of [1,0]){
    const {pin,text}=viewpointLabels[index];
    pin.hidden=!inside[index];
    if(pin.hidden) continue;
    const [x,y]=points[index];
    pin.style.transform='translate('+x+'px,'+y+'px)';
    text.hidden=false;
    const width=text.offsetWidth,height=text.offsetHeight;
    const boxes=[[x-width/2,y-height-9],[x-width/2,y+10],[x-width-10,y-height/2],[x+10,y-height/2],
      [x-width/2,y-2*height-15],[x-width/2,y+height+15]].map(([left,top])=>{
      left=clamp(left,5,Math.max(5,w-5-width));
      top=clamp(top,5,Math.max(5,h-height-5));
      return {left,top,right:left+width,bottom:top+height};
    });
    const box=boxes.find(candidate=>labelFits(candidate,occupied,4));
    text.hidden=!box;
    if(!box) continue;
    const placed=box;
    occupied.push(placed);
    text.style.transform='translate('+(placed.left-x)+'px,'+(placed.top-y)+'px)';
  }
  drawSightDistance(viewpointDistance,lineVisible,points[0],points[1],w,h,occupied);
  return true;
}
