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
    if(state.placeRelation===together&&currentPlaceScale()==='local') return;
    state.placeRelation=together;
    setPlaceScope();
    // A copied link should match the selected view even during the flight.
    saveNavigationSnapshot();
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
function straightDistanceText(km){
  return km<.01?'不足 10 米':km<1?'约 '+Math.round(km*100)*10+' 米':
    '约 '+Number(km.toFixed(km>=100?0:1))+' 公里';
}
function sightDistanceText(first,second){
  return '直线'+straightDistanceText(surfaceDistance(first,second));
}
function sightDistanceBadge(host){
  const badge=document.createElement('span');
  badge.className='sight-distance';
  badge.setAttribute('aria-hidden','true');
  badge.hidden=true;
  host.append(badge);
  return badge;
}
// Clip before perspective division, including views with one endpoint behind the eye.
function sightSegment(a,b,w,h){
  if(!a||!b) return null;
  const start=a.clip||[a[0],a[1],1],end=b.clip||[b[0],b[1],1];
  const planes=([x,y,z])=>[x,y,w*z-x,h*z-y,z-1e-8];
  const from=planes(start),to=planes(end);
  let low=0,high=1;
  for(let i=0;i<from.length;i++){
    if(from[i]<0&&to[i]<0) return null;
    if(from[i]<0) low=Math.max(low,from[i]/(from[i]-to[i]));
    if(to[i]<0) high=Math.min(high,from[i]/(from[i]-to[i]));
  }
  if(low>high) return null;
  function at(t){
    const [x,y,z]=start.map((v,i)=>v+(end[i]-v)*t);
    return [x/z,y/z];
  }
  return [at(low),at(high)];
}
// Keep the line clear even when the station label is wider than the valley.
function reserveSightline(a,b,w,h,occupied){
  const segment=sightSegment(a,b,w,h);
  if(!segment) return null;
  const [[ax,ay],[bx,by]]=segment;
  const steps=Math.max(1,Math.ceil(Math.hypot(bx-ax,by-ay)/8));
  for(let i=0;i<=steps;i++){
    const x=ax+(bx-ax)*i/steps,y=ay+(by-ay)*i/steps;
    occupied.push({left:x-4,right:x+4,top:y-4,bottom:y+4});
  }
  return segment;
}
function drawSightline(line,badge,a,b,w,h,occupied,segment=reserveSightline(a,b,w,h,occupied)){
  line.style.visibility=segment?'visible':'hidden';
  if(!a||!b||!badge.textContent){badge.hidden=true;return;}
  const [[ax,ay],[bx,by]]=segment||[[w/2,0],[w/2,0]];
  if(segment){
    line.setAttribute('x1',ax);line.setAttribute('y1',ay);
    line.setAttribute('x2',bx);line.setAttribute('y2',by);
  }
  const length=Math.hypot(bx-ax,by-ay);
  badge.hidden=false;
  // Text zoom can change the badge without resizing the map.
  const width=badge.offsetWidth,height=badge.offsetHeight;
  const mx=(ax+bx)/2,my=(ay+by)/2;
  const rect=(x,y)=>{
    const left=clamp(x-width/2,5,Math.max(5,w-width-5));
    const top=clamp(y-height/2,5,Math.max(5,h-height-5));
    return {left,top,right:left+width,bottom:top+height};
  };
  const side=length<36?[0,-height-14]:[(by-ay)/length,(ax-bx)/length];
  const gap=length<36?1:Math.abs(side[0])*width/2+Math.abs(side[1])*height/2+9;
  const boxes=[];
  for(const t of length<36?[.5]:[.5,.35,.65,.22,.78]){
    for(const sign of [1,-1]) boxes.push(rect(ax+(bx-ax)*t+sign*side[0]*gap,ay+(by-ay)*t+sign*side[1]*gap));
  }
  for(const sign of [1,-1]){
    boxes.push(rect(mx,my+sign*(height*2+18)),rect(mx+sign*(width+12),my));
  }
  let box=segment&&markerBox(badge,boxes,occupied,5,w,h);
  if(!box){
    // With a crowded or offscreen line keep a compact, non-interactive key.
    const free=[];
    for(let y=height/2+8;y<h;y+=height+6){
      for(const x of [w/2,width/2+8,w-width/2-8]) free.push(rect(x,y));
    }
    box=free.find(r=>labelFits(r,occupied,3))||rect(mx,my);
  }
  badge.classList.toggle('sight-key',length<10);
  occupied.push(box);
  badge.style.transform='translate3d('+box.left+'px,'+box.top+'px,0)';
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
viewpointReadingNote.textContent='近景和远景的影像分辨率不同。';
let viewpointSource=document.createElement('span');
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
  viewpointButtons[0].setAttribute('aria-pressed',String(currentPlaceScale()==='local'&&state.placeRelation===true));
  viewpointButtons[1].setAttribute('aria-pressed',String(currentPlaceScale()==='local'&&state.placeRelation!==true));
  viewpointLabels[0].text.textContent='观景点 · '+relation.label;
  const name=relation.subject||places[relation.target][0];
  if(viewpointLabels[1].text.textContent!==name)markerSlots.delete(viewpointLabels[1].text);
  viewpointLabels[1].text.textContent=name;
  viewpointReadingText.textContent=relation.explanation;
  const distance=sightDistanceText(geographicPlaces[state.place],observationTarget(relation));
  if(viewpointDistance.textContent!==distance){
    viewpointDistance.textContent=distance;
  }
  viewpointReadingDistance.textContent=distance+(relation.regional?' · 区域地形示意':' · 地形示意');
  viewpointReadingNote.hidden=!relation.regional;
  viewpointTarget.hidden=!relation.target;
  if(relation.target){
    viewpointTarget.href='#'+new URLSearchParams({place:relation.target});
    viewpointTarget.textContent='在地图上看'+places[relation.target][0];
  }
  const citation=sourceReference(relation.source,'观景资料');
  viewpointSource.replaceWith(citation);
  viewpointSource=citation;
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
function drawViewpoint(projected){
  const relation=currentViewpoint();
  const enabled=relation&&state.placeRelation===true&&currentPlaceScale()==='local';
  viewpointGraphic.hidden=!enabled;
  if(!enabled) return false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const points=[geographicPlaces[state.place],observationTarget(relation)].map(point=>projected(...uv(...point)));
  const inside=points.map(([x,y])=>x>=4&&x<=w-4&&y>=4&&y<=h-4);
  const separation=Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1]);
  viewpointGraphic.classList.toggle('short-sightline',separation<18);
  const occupied=mapLabelObstacles();
  const segment=reserveSightline(points[0],points[1],w,h,occupied);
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
    // Keep the centre of a river bend clear when its bars run along the line of sight.
    const side=index===1&&relation.subjectSide;
    const preferred=side==='left'?2:side==='right'?3:-1;
    const box=markerBox(text,boxes,occupied,4,w,h,preferred);
    text.hidden=!box;
    if(!box) continue;
    const placed=box;
    occupied.push(placed);
    text.style.transform='translate('+(placed.left-x)+'px,'+(placed.top-y)+'px)';
  }
  drawSightline(viewpointLine,viewpointDistance,points[0],points[1],w,h,occupied,segment);
  return true;
}
