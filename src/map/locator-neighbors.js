let locatorNeighbors=null;
const locatorNearbyCache=new Map();

function locatorImagery({id,entry,point:[lon,lat]}){
  // A member with a viewing target opens in the group's observation view.
  if(entry.member?.target) return null;
  const area=entry.member
    ?entry.member.area||landmarkGroups[entry.id].area
    :closeupForPlace[id]||areaForPlace[id];
  const context=area?.startsWith('close-')&&satelliteData[area];
  return [context,satelliteData[placeCoreKey(id)]].find(image=>{
    if(!image) return false;
    const [west,south,east,north]=image.bounds;
    return lon>=west&&lon<=east&&lat>=south&&lat<=north;
  });
}

function locatorGroupSection({id,entry}){
  if(entry.member) return entry.member.section&&entry.id+'/'+entry.member.section;
  const linked=groupLinksForPlace(id);
  const section=linked?.[1].members.find(member=>member.place===id)?.section;
  return section&&linked[0]+'/'+section;
}

function locatorNearbyItems(id){
  if(locatorNearbyCache.has(id)) return locatorNearbyCache.get(id);
  const origin=nearbyPoints.get(id);
  const imagery=origin&&locatorImagery(origin);
  if(!imagery) return [];
  const [west,south,east,north]=imagery.bounds;
  const span=surfaceDistance([west,south],[east,north]);
  const section=locatorGroupSection(origin);
  const linked=new Set((placeConnections[id]||[]).map(([target])=>target));
  linked.add(viewpointRelations[id]?.target);
  const candidates=[];
  for(const item of nearbyPoints.values()){
    if(!locatorImagery(item)) continue;
    const km=surfaceDistance(origin.point,item.point);
    if(km===0) continue;
    const sameSection=Boolean(section&&section===locatorGroupSection(item));
    // A named valley or lake section can span adjacent optical tiles.
    const limit=sameSection?span:Math.min(30,span);
    if(km<=limit) candidates.push({item,km,priority:linked.has(item.id)?2:Number(sameSection)});
  }
  candidates.sort((a,b)=>b.priority-a.priority||a.km-b.km);
  const seen=new Set();
  const items=[];
  for(const {item,km} of candidates){
    const point=item.point.join(',');
    if(seen.has(point)) continue;
    seen.add(point);
    items.push({item,km});
    if(items.length===3) break;
  }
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

function prepareLocatorNeighbors(id){
  locatorNeighbors?.layer.remove();
  locatorNeighbors=null;
  const origin=nearbyPoints.get(id);
  if(!origin) return;
  const layer=document.createElement('div');
  layer.className='locator-landmarks';
  layer.hidden=true;
  layer.setAttribute('role','group');
  layer.setAttribute('aria-label','附近地标');
  const focusButton=document.createElement('button');
  focusButton.type='button';
  focusButton.className='locator-focus';
  focusButton.setAttribute('aria-current','location');
  focusButton.setAttribute('aria-label','查看'+origin.entry.name+'卫星近景');
  focusButton.addEventListener('click',()=>setLocatorScale('local'));
  const focus=locatorMarker(focusButton,id,origin.entry.name,true);
  layer.append(focusButton);
  const neighbors=locatorNearbyItems(id).map(({item,km})=>{
    const node=nearbyLink(item);
    node.dataset.locatorNeighbor=item.id;
    const bearing=nearbyDirection(origin.point,item.point);
    const distance=straightDistanceText(km);
    node.setAttribute('aria-label','查看'+item.entry.name+'卫星近景，'+bearing+'，直线'+distance);
    layer.append(node);
    return {...locatorMarker(node,item.id,item.entry.name,false),coords:uv(...item.point)};
  });
  locatorNeighbors={layer,focus,neighbors};
  pinHost.before(layer);
}

function positionLocatorNeighbors(projected,[cx,cy],width,height,occupied){
  const {focus,neighbors}=locatorNeighbors;
  const radius=12;
  const dotBox=(x,y,r)=>({left:x-r,right:x+r,top:y-r,bottom:y+r});
  const points=[];
  // Reserve click targets before fitting names. A name may yield in a crowded
  // view while its point remains at the same map coordinate.
  const targets=[{...focus,x:cx,y:cy,focus:true},...neighbors.map(marker=>{
    const [x,y]=projected(...marker.coords);
    return {...marker,x,y,focus:false};
  })];
  for(const marker of targets){
    const {node,x,y,focus:isFocus}=marker;
    node.hidden=!(x>=5&&x<=width-5&&y>=5&&y<=height-5)||
      (!isFocus&&(!labelFits(dotBox(x,y,5),occupied,0)||!labelFits(dotBox(x,y,3),points,0)));
    if(node.hidden){
      mapLabelPlacements.delete(node);
      continue;
    }
    points.push(dotBox(x,y,radius));
  }
  occupied.push(...points);
  for(const {node,label,dot,x,y,coords,focus:isFocus} of targets){
    if(node.hidden) continue;
    label.hidden=false;
    const [w,h]=labelMeasure(label);
    const gap=radius+2;
    const left=[x-w-gap,y-h/2],right=[x+gap,y-h/2];
    const above=[x-w/2,y-h-gap],below=[x-w/2,y+gap];
    const sides=x<cx?[left,right]:[right,left];
    const positions=isFocus?[above,below,...sides]:[...sides,above,below];
    // Slide along an edge while the name still sits beside its own dot.
    const dy=Math.min(18,h/2-4),dx=Math.min(18,w/2-4);
    for(const [px,py] of sides) positions.push([px,py-dy],[px,py+dy]);
    for(const [px,py] of [above,below]) positions.push([px-dx,py],[px+dx,py]);
    // A wide name can just graze a second point level with the focus.
    if(isFocus) positions.push([below[0],below[1]+8],[above[0],above[1]-8]);
    const box=stableLabelBox(node,x,y,[5,width-5],[5,height-5],w,h,occupied,1,positions);
    label.hidden=!box;
    const tx=box?.left??x,ty=box?.top??y;
    if(box){
      placeMapLabel(node,coords,x,y,tx,ty);
      occupied.push(box);
    }else{
      mapLabelPlacements.delete(node);
      node.style.transform='translate3d('+tx+'px,'+ty+'px,0)';
    }
    dot.style.transform='translate3d('+(x-tx)+'px,'+(y-ty)+'px,0)';
  }
}
