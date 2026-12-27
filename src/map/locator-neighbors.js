let locatorNeighbors=null;
const locatorNearbyCache=new Map();
const locatorNeighborLimit=6;

function locatorImagery({id,entry,point:[lon,lat]}){
  // The link promises the satellite close-up, not a sightline or a pass profile.
  if(entry.member?.target||viewpointRelations[id]||passSaddles[id]) return null;
  const area=entry.member
    ?groupDetailArea(entry.member,landmarkGroups[entry.id])
    :closeupForPlace[id]||areaForPlace[id];
  const context=area?.startsWith('close-')&&satelliteData[area];
  return [context,satelliteData[placeCoreKey(id)]].find(image=>{
    if(!image) return false;
    const [west,south,east,north]=image.bounds;
    return lon>=west&&lon<=east&&lat>=south&&lat<=north;
  });
}

// At regional scale, prefer a group's namesake over a tiny feature beside
// it. Never substitute a group centroid for a landmark's actual coordinates.
function locatorNearbyItems(id){
  if(locatorNearbyCache.has(id)) return locatorNearbyCache.get(id);
  const origin=nearbyPoints.get(id);
  if(!origin) return [];
  const anchors=new Set();
  for(const [group,name] of Object.entries(groupNames)){
    const member=landmarkGroups[group]?.members.find(m=>!m.target&&m.label.startsWith(name));
    if(member) anchors.add(member.place||member.id);
  }
  const candidates=[];
  for(const item of nearbyPoints.values()){
    const km=surfaceDistance(origin.point,item.point);
    if(km>0&&km<=100&&locatorImagery(item)){
      candidates.push({item,km,anchor:anchors.has(item.id)});
    }
  }
  candidates.sort((a,b)=>b.anchor-a.anchor||a.km-b.km);
  const seen=new Set();
  const items=candidates.filter(({item})=>{
    const point=item.point.join(',');
    if(seen.has(point)) return false;
    seen.add(point);
    return true;
  });
  locatorNearbyCache.set(id,items);
  return items;
}

function locatorMarker(node,id,name,focus){
  const label=document.createElement('span');
  label.className='locator-name';
  label.textContent=mapPlaceName(id,name);
  const dot=document.createElement('span');
  dot.className=focus?'locator-focus-dot':'locator-neighbor-dot';
  if(!focus) dot.dataset.locatorDot=id;
  dot.setAttribute('aria-hidden','true');
  node.append(label,dot);
  return {node,label,dot};
}

function locatorLayer(name){
  const layer=document.createElement('div');
  layer.className='locator-landmarks';
  layer.hidden=true;
  layer.setAttribute('role','group');
  layer.setAttribute('aria-label',name);
  // A moving label may cross the pointer halfway through a wheel gesture.
  // Keep zoom on the canvas without disabling the landmark's click target.
  layer.addEventListener('wheel',event=>{
    if(canvas.dataset.mode!=='webgl'||event.metaKey) return;
    const {clientX,clientY,deltaY,deltaMode,ctrlKey}=event;
    const wheel=new WheelEvent('wheel',{clientX,clientY,deltaY,deltaMode,ctrlKey,cancelable:true});
    if(!canvas.dispatchEvent(wheel)) event.preventDefault();
  },{passive:false});
  return layer;
}

function prepareLocatorNeighbors(id){
  const origin=nearbyPoints.get(id);
  if(!origin) return;
  const layer=locatorLayer('附近地标');
  const focusButton=document.createElement('button');
  focusButton.type='button';
  focusButton.className='locator-focus';
  focusButton.setAttribute('aria-current','location');
  focusButton.setAttribute('aria-label','查看'+origin.entry.name+'卫星近景');
  focusButton.addEventListener('click',()=>setLocatorScale('local'));
  const focus=locatorMarker(focusButton,id,origin.entry.name,true);
  layer.append(focusButton);
  const neighbors=locatorNearbyItems(id).map(({item,km,anchor})=>{
    const node=nearbyLink(item);
    node.hidden=true;
    node.dataset.locatorNeighbor=item.id;
    const bearing=nearbyDirection(origin.point,item.point);
    const distance=straightDistanceText(km);
    node.setAttribute('aria-label','查看'+item.entry.name+'卫星近景，'+bearing+'，直线'+distance);
    layer.append(node);
    return {...locatorMarker(node,item.id,item.entry.name,false),id:item.id,anchor,coords:uv(...item.point)};
  });
  locatorNeighbors={layer,focus:{...focus,id},neighbors};
  pinHost.before(layer);
}

function positionLocatorNeighbors(projected,[cx,cy],width,height,occupied){
  const {focus,neighbors}=locatorNeighbors;
  const compact=compactSection.matches;
  const previous=state.locatorLayout||[];
  // Save only visible IDs and offsets in history. Returning inside a threshold
  // band must reproduce the view we left, including which side the name used.
  const layout=[];
  const centers=[];
  function place(marker,x,y){
    const {node,label,dot,id,anchor}=marker;
    const primary=marker===focus;
    const old=previous.find(slot=>slot.id===id);
    // On a crowded phone, require more breathing room for each new link.
    // A slight turn should not expose it for just a frame or two.
    const margin=old?0:compact?Math.max(4,layout.length*2):4;
    const target={left:x-20,right:x+20,top:y-20,bottom:y+20};
    if(!primary){
      if(target.left<margin||target.right>width-margin||
         target.top<margin||target.bottom>height-margin) return false;
      const distance=Math.hypot(x-cx,y-cy);
      if(centers.some(([px,py])=>Math.hypot(x-px,y-py)<45+margin)) return false;
      // Reserve a dense district for its main point even just before it
      // clears the focus, so a close alternative doesn't flash up first.
      if(anchor&&distance>24) centers.push([x,y]);
      if(distance<(compact?44:54)+margin||!labelFits(target,occupied,old?0:3)) return false;
    }

    if(node.hidden&&!mapLabelMeasures.has(label)) node.hidden=false;
    const [w,h]=labelMeasure(label);
    const pad=Math.max(0,(44-h)/2);
    const left=[-w-14,-h/2],right=[14,-h/2];
    const above=[-w/2,-h-15],below=[-w/2,15];
    const sides=x<cx-12?[left,right]:[right,left];
    const positions=[];
    if(old&&old.w===w&&old.h===h) positions.push([old.dx,old.dy]);
    if(primary||compact&&y<cy){
      positions.push(above, [above[0]-Math.min(28,w/2-6),above[1]],
        [above[0]+Math.min(28,w/2-6),above[1]],below,...sides);
    }else positions.push(...sides,above,below);
    for(const [dx,dy] of sides) positions.push([dx,dy-10],[dx,dy+10]);
    for(const [dx,dy] of positions){
      const tx=x+dx,ty=y+dy;
      const box={left:tx,right:tx+w,top:ty-pad,bottom:ty+h+pad};
      if(box.left<3+margin||box.right>width-3-margin||box.top<margin||box.bottom>height-margin||
          !labelFits(box,occupied,margin)) continue;
      node.hidden=false;
      node.style.transform='translate3d('+tx+'px,'+ty+'px,0)';
      dot.style.transform='translate3d('+(-dx)+'px,'+(-dy)+'px,0)';
      occupied.push(target,box);
      if(!primary&&!anchor) centers.push([x,y]);
      layout.push({id,dx,dy,w,h});
      return true;
    }
    return false;
  }
  focus.node.hidden=!place(focus,cx,cy);
  // In a dense valley several sites may clear the same space in consecutive
  // frames. Give visible markers first refusal, including on history return.
  const priority=new Map(previous.map(({id},index)=>[id,index]));
  const rank=marker=>priority.get(marker.id)??previous.length;
  const ordered=previous.length?[...neighbors].sort((a,b)=>rank(a)-rank(b)):neighbors;
  for(const marker of ordered){
    const hidden=focus.node.hidden||layout.length>=1+locatorNeighborLimit||!place(marker,...projected(...marker.coords));
    if(marker.node.hidden!==hidden) marker.node.hidden=hidden;
  }
  return layout;
}

// These names belong to the river traces, not to the landmark links or the
// interactive overview. Try real points along the visible channel in turn.
const locatorRivers=document.createElement('div');
locatorRivers.className='locator-rivers';
locatorRivers.hidden=true;
riverTraces.after(locatorRivers);
const locatorRiverLabels=principalRivers.map(([id,name])=>{
  const node=document.createElement('span');
  node.className='locator-river';
  node.dataset.locatorRiver=id;
  node.textContent=name;
  locatorRivers.append(node);
  const [,lon,lat]=overviewRiverLabels.find(([label])=>label===name);
  return {node,id,preferred:uv(lon,lat)};
});

function positionLocatorRivers(projected,channels,width,height,occupied,layout){
  const water=[...channels.values()].flat();
  for(const {node,id,preferred} of locatorRiverLabels){
    const points=channels.get(id);
    if(!points.length){
      node.hidden=true;
      continue;
    }
    if(node.hidden&&!mapLabelMeasures.has(node)) node.hidden=false;
    const [w,h]=labelMeasure(node);
    const old=state.locatorLayout?.find(slot=>slot.river===id);
    function fit({x,y,i},side,keep){
      const left=x+[7,-w-7,-w/2,-w/2][side];
      const top=y+[-h/2,-h/2,6,-h-6][side];
      const right=left+w,bottom=top+h;
      const padding=keep?6:20;
      if(left<padding||top<padding||right>width-padding||bottom>height-padding||
        !labelFits({left,top,right,bottom},occupied,keep?4:10)) return false;
      // Keep lettering off the water, particularly where rivers run parallel.
      const clear=keep?1:3;
      if(water.some(p=>p.x>left-clear&&p.x<right+clear&&p.y>top-clear&&p.y<bottom+clear)) return false;
      node.hidden=false;
      node.style.transform='translate3d('+left+'px,'+top+'px,0)';
      occupied.push({left,top,right,bottom});
      layout.push({river:id,i,side});
      return true;
    }
    const retained=old&&points.find(point=>point.i===old.i);
    if(retained&&fit(retained,old.side,true)) continue;
    // If blocked, slide along the same bank before trying the other side.
    // Bias replacements away from the edge so they survive the next pan.
    const [px,py]=retained?[retained.x,retained.y]:projected(...preferred);
    for(const point of points){
      const {x,y}=point;
      const inset=Math.min(x,width-x,y,height-y);
      point.score=Math.hypot(x-px,y-py)+3*Math.max(0,74-inset);
    }
    points.sort((a,b)=>a.score-b.score);
    if(retained&&points.some(p=>Math.hypot(p.x-px,p.y-py)<80&&fit(p,old.side,false))) continue;
    node.hidden=!points.some(point=>[0,1,2,3].some(side=>fit(point,side,false)));
  }
}
