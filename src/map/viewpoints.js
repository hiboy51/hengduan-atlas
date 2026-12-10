// Pair public observation sites with the mountain people come to recognize.
/* @include-line content/viewpoint-relations.js */
const viewpointControls=document.createElement('div');
viewpointControls.className='viewpoint-controls';
viewpointControls.hidden=true;
viewpointControls.setAttribute('role','group');
viewpointControls.setAttribute('aria-label','观景视角');
const viewpointButtons=['同框看雪山','观景点细节'].map((label,index)=>{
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
scene.append(viewpointGraphic);
const viewpointReading=document.createElement('aside');
viewpointReading.className='viewpoint-reading';
viewpointReading.hidden=true;
viewpointReading.setAttribute('aria-label','观景关系');
const viewpointReadingTitle=document.createElement('h2');
viewpointReadingTitle.textContent='站在哪，看哪座山';
const viewpointReadingText=document.createElement('p');
const viewpointReadingNote=document.createElement('small');
viewpointReadingNote.textContent='图线说明方位，不是路线；卫星图不代表现场能见度。';
const viewpointSource=document.createElement('a');
viewpointSource.textContent='观景资料';
const viewpointTarget=document.createElement('a');
viewpointTarget.addEventListener('click',event=>handleAtlasLink(event,()=>{
  const relation=currentViewpoint();
  if(relation) showPlace(relation.target);
}));
viewpointReading.append(viewpointReadingTitle,viewpointReadingText,viewpointReadingNote,viewpointTarget,viewpointSource);
root.querySelector('#ha-place-facts').after(viewpointReading);

function currentViewpoint(){
  return state.mode==='places'&&Object.hasOwn(viewpointRelations,state.place)?viewpointRelations[state.place]:null;
}
function updateViewpointUI(){
  const relation=currentViewpoint();
  viewpointControls.hidden=!relation;
  viewpointReading.hidden=!relation;
  if(!relation){
    viewpointGraphic.hidden=true;
    return;
  }
  viewpointButtons[0].setAttribute('aria-pressed',String(!state.placeContext&&state.placeRelation===true));
  viewpointButtons[1].setAttribute('aria-pressed',String(!state.placeContext&&state.placeRelation!==true));
  viewpointLabels[0].text.textContent='站位 · '+relation.label;
  viewpointLabels[1].text.textContent='主峰 · '+places[relation.target][0];
  viewpointReadingText.textContent=relation.explanation;
  viewpointTarget.href='#'+new URLSearchParams({place:relation.target});
  viewpointTarget.textContent='在地图上看'+places[relation.target][0];
  viewpointSource.href=relation.source;
}

function viewpointPose(id, target){
  const [,,a,b]=places[id], [,,c,d]=places[target];
  const [x,z]=world(...geographicPlaces[id]),[px,pz]=world(...geographicPlaces[target]);
  const yaw=Math.atan2(px-x,pz-z)+Math.PI/2;
  const distance=Math.hypot(px-x,pz-z);
  return [(a+c)/2,(b+d)/2,clamp(385/Math.max(1,distance),18.5,86),yaw];
}
function drawViewpoint(projected,model){
  const relation=currentViewpoint();
  const enabled=relation&&state.placeRelation===true&&!state.placeContext&&!model;
  viewpointGraphic.hidden=!enabled;
  if(!enabled) return false;
  const w=canvas.clientWidth,h=canvas.clientHeight;
  const points=[state.place,relation.target].map(id=>projected(...places[id].slice(2,4)));
  const inside=points.map(([x,y])=>x>=4&&x<=w-4&&y>=4&&y<=h-4);
  viewpointLine.style.visibility=inside.every(Boolean)?'visible':'hidden';
  viewpointLine.setAttribute('x1',points[0][0]);
  viewpointLine.setAttribute('y1',points[0][1]);
  viewpointLine.setAttribute('x2',points[1][0]);
  viewpointLine.setAttribute('y2',points[1][1]);
  const occupied=mapLabelObstacles();
  viewpointLabels.forEach(({pin,text},index)=>{
    pin.hidden=!inside[index];
    if(pin.hidden) return;
    const [x,y]=points[index];
    pin.style.transform='translate('+x+'px,'+y+'px)';
    const width=text.offsetWidth,height=text.offsetHeight;
    const left=clamp(x-width/2,5,Math.max(5,w-5-width));
    const tops=[y-height-9,y+10,y-2*height-15,y+height+15]
      .map(top=>clamp(top,5,Math.max(5,h-height-5)));
    const boxes=tops.map(top=>({left,top,right:left+width,bottom:top+height}));
    const box=boxes.find(candidate=>labelFits(candidate,occupied,4))||boxes[0];
    occupied.push(box);
    text.style.transform='translate('+(box.left-x)+'px,'+(box.top-y)+'px)';
  });
  return true;
}
