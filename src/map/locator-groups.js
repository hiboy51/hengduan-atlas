// The title describes a whole group. Only its members have point markers.
// Other groups are reached directly through their names, at the geographic
// centers of their own extents, even across the atlas for isolated groups.
function prepareLocatorGroups(group){
  const layer=locatorLayer('群景位置');
  layer.classList.add('locator-groups');
  const current=landmarkGroups[group];
  const origin=geographyOfGroup(current).center;
  layer.classList.toggle('wide-group',Boolean(current.regionalScale));
  function marker(id){
    const focus=id===group;
    const node=document.createElement(focus?'button':'a');
    const label=document.createElement('span');
    label.className='locator-name';
    node.dataset.locatorGroup=id;
    if(focus){
      node.type='button';
      node.className='locator-focus';
      node.setAttribute('aria-current','location');
      node.setAttribute('aria-label','飞回'+groupDestination(id));
      node.addEventListener('click',()=>setLocatorScale('local'));
      label.textContent=groupDestination(id);
    }else{
      node.href=groupHash(id);
      node.setAttribute('aria-label','欣赏'+groupDestination(id));
      node.addEventListener('click',event=>handleAtlasLink(event,()=>openLandmarkGroup(id)));
      const icon=document.createElementNS(svgNS,'svg');
      icon.setAttribute('viewBox','0 0 15 14');
      icon.setAttribute('aria-hidden','true');
      const path=document.createElementNS(svgNS,'path');
      path.setAttribute('d','M1 11.5 6.2 2.5 11.4 11.5 Z M8.4 6.3 10.4 4.2 14.3 11.5 11 11.5');
      icon.append(path);
      label.append(icon,groupNames[id]||landmarkGroups[id].shortName);
    }
    node.append(label);
    layer.append(node);
    const data=landmarkGroups[id];
    const center=geographyOfGroup(data).center;
    return {node,label,id,km:surfaceDistance(origin,center),coords:uv(...center),
      points:data.members.map(member=>uv(...groupMemberPoint(member)))};
  }
  const focus=marker(group);
  const neighbors=Object.keys(landmarkGroups).filter(id=>id!==group).map(marker);
  const members=current.members.map(({id},i)=>{
    const node=document.createElement('span');
    node.dataset.locatorMember=id;
    node.setAttribute('aria-hidden','true');
    layer.append(node);
    return {node,id,coords:focus.points[i]};
  });
  locatorNeighbors={layer,group,focus,neighbors,members};
  pinHost.before(layer);
}

function positionLocatorGroups(projected,w,h,occupied){
  const {group,focus,neighbors,members}=locatorNeighbors;
  const compact=compactSection.matches;
  const wide=landmarkGroups[group].regionalScale;
  const previous=state.locatorLayout||[];
  const layout=[];
  const controls=occupied.slice();
  const box=(x,y,width,height)=>({left:x-width/2,right:x+width/2,top:y-height/2,bottom:y+height/2});
  const fits=(b,margin,gap)=>b.left>=margin&&b.top>=margin&&b.right<=w-margin&&b.bottom<=h-margin&&labelFits(b,occupied,gap);
  function move(node,x,y){
    node.style.transform='translate3d('+x+'px,'+y+'px,0)';
    if(node.hidden) node.hidden=false;
  }
  // Measure in one batch, including labels hidden at the last size.
  for(const {node,label} of [focus,...neighbors]){
    if(node.hidden&&!mapLabelMeasures.has(label)) node.hidden=false;
  }
  const points=members.map(marker=>{
    const [x,y]=projected(...marker.coords);
    return {...marker,x,y,bounds:box(x,y,12,12)};
  });
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  let span=0,first;
  for(const [i,a] of points.entries()){
    for(let j=i+1;j<points.length;j++){
      const d=distance(a,points[j]);
      if(d>span){span=d;first=a;}
    }
  }
  // Keep previously separated points through small reversals. Add the most
  // isolated remaining member first, never a synthetic cluster center.
  const dots=[];
  const oldDots=previous.filter(slot=>slot.member);
  if(span>=(oldDots.length?23:25)){
    const gap=wide?22:10.5;
    const clearance=p=>Math.min(...dots.map(other=>distance(p,other)));
    for(const {member} of oldDots){
      const p=points.find(point=>point.id===member);
      if(p&&fits(p.bounds,3,2)&&clearance(p)>=gap*.84) dots.push(p);
    }
    const candidates=points.filter(p=>fits(p.bounds,compact?8:12,6));
    if(!dots.length&&candidates.length) dots.push(candidates.includes(first)?first:candidates[0]);
    while(dots.length){
      let best,score=gap;
      for(const p of candidates){
        const d=clearance(p);
        if(d>=score){best=p;score=d;}
      }
      if(!best) break;
      dots.push(best);
    }
    if(dots.length<2) dots.length=0;
  }
  const [cx,cy]=projected(...focus.coords);
  const [fw,fh]=labelMeasure(focus.label);
  const target=Math.max(fh,44);
  // At large type a title can be wider than the margin reserved by the
  // camera. Keep the full title in view without moving any member point.
  const insetX=clamp(cx,fw/2+6,w-fw/2-6)-cx;
  const insetY=clamp(cy,target/2+6,h-target/2-6)-cy;
  const offsets=[[insetX,insetY]];
  if(dots.length){
    if(wide) offsets.push([28,0],[-28,0],[0,-17],[0,17],[0,-32],[0,32],[24,-24],[-24,-24],[28,25],[-28,25],[0,-56],[0,56]);
    for(const extra of [0,10,20]){
      const dx=fw/2+15+extra,dy=span/2+target/2+14+extra;
      // Indices describe the same side even when panning across the centre.
      offsets.push([dx,0],[-dx,0],[0,-dy],[0,dy]);
    }
  }
  const dotBoxes=dots.map(dot=>dot.bounds);
  const old=previous.find(slot=>slot.group===group);
  const focusBox=([dx,dy])=>box(cx+dx,cy+dy,fw,target);
  const clear=(offset,keep=false)=>{
    const b=focusBox(offset);
    return fits(b,keep?2:4,keep?2:4)&&labelFits(b,dotBoxes,keep?1:4);
  };
  const held=offsets[old?.side];
  let offset;
  if(held&&clear(held,true)) offset=held;
  if(wide&&clear(offsets[0])&&labelFits(focusBox(offsets[0]),dotBoxes,10)) offset=offsets[0];
  if(!offset&&!compact&&!wide&&dots.length&&clear(offsets[3])) offset=offsets[3];
  if(!offset) offset=offsets.find(candidate=>clear(candidate));
  // In a cramped viewport the title takes precedence over revealing dots.
  if(!offset){
    dots.length=0;
    offset=offsets[0];
    for(const obstacle of controls){
      if(labelFits(focusBox(offset),[obstacle],4)) continue;
      const candidates=[[insetX,obstacle.bottom+target/2+4-cy],[insetX,obstacle.top-target/2-4-cy],
        [obstacle.right+fw/2+4-cx,insetY],[obstacle.left-fw/2-4-cx,insetY]];
      const nearest=candidates.sort(([x,y],[u,v])=>Math.hypot(x,y)-Math.hypot(u,v))
        .find(candidate=>fits(focusBox(candidate),4,4));
      if(nearest){offset=nearest;break;}
    }
  }
  const title=focusBox(offset);
  move(focus.node,title.left,cy+offset[1]-fh/2);
  occupied.push(title);
  layout.push({group,side:offsets.indexOf(offset)});
  for(const p of points){
    if(!dots.includes(p)) p.node.hidden=true;
    else move(p.node,p.x,p.y);
  }
  for(const p of dots){
    occupied.push(p.bounds);
    layout.push({member:p.id});
  }

  // A label that still fits yields its place only to a substantially closer
  // group. Otherwise adjacent groups take turns in the last available slot.
  const visible=new Set(previous.map(slot=>slot.group));
  const rank=marker=>marker.km*(visible.has(marker.id) ? .72 : 1);
  const ordered=[...neighbors].sort((a,b)=>rank(a)-rank(b));
  let remaining=compact?3:4;
  for(const {node,label,id,coords,points} of ordered){
    const [x,y]=projected(...coords);
    const [width,height]=labelMeasure(label);
    const hit=box(x,y,width,Math.max(44,height));
    const keep=visible.has(id);
    const margin=keep?3:compact?8:12;
    if(!remaining||!fits(hit,margin,keep?1:compact?8:4)||!keep&&!labelFits(hit,controls,8)||!points.some(point=>{
      const [px,py]=projected(...point);
      return px>=0&&px<w&&py>=0&&py<h;
    })){
      if(!node.hidden) node.hidden=true;
      continue;
    }
    move(node,hit.left,y-height/2);
    occupied.push(hit);
    layout.push({group:id});
    remaining--;
  }
  return layout;
}
