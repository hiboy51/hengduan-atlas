// A group overview has a centre, but no selected landmark to measure from.
let locatorNeighbors=null;
function prepareLocatorNeighbors(id){
  locatorNeighbors?.layer.remove();
  locatorNeighbors=null;
  if(!id) return;
  const origin=nearbyPoints.get(id);
  const layer=document.createElement('div');
  layer.className='locator-landmarks';
  layer.hidden=true;
  const lines=document.createElementNS(svgNS,'svg');
  lines.setAttribute('aria-hidden','true');
  const leaders=document.createElementNS(svgNS,'path');
  const dots=document.createElementNS(svgNS,'path');
  lines.append(leaders,dots);
  const focus=document.createElement('span');
  focus.className='locator-focus';
  focus.setAttribute('aria-current','location');
  focus.textContent=mapPlaceName(id,origin.entry.name);
  layer.append(lines,focus);
  // At this scale the reading panel may be closed. Keep nearby destinations
  // from the current trail in the pool and give them first choice of space.
  const linked=new Set((placeConnections[id]||[]).map(([target])=>target));
  linked.add(viewpointRelations[id]?.target);
  const neighbors=nearestLandmarks(id,false,{includeLinked:true})
    .sort((a,b)=>Number(linked.has(b.item.id))-Number(linked.has(a.item.id)))
    .map(({item,km})=>{
      const node=nearbyLink(item);
      node.dataset.locatorNeighbor=item.id;
      node.textContent=mapPlaceName(item.id,item.entry.name);
      const bearing=document.createElement('small');
      bearing.textContent=nearbyDirection(origin.point,item.point);
      const distance=straightDistanceText(km);
      const detail=document.createElement('small');
      detail.textContent='直线'+distance.replaceAll(' ','');
      node.append(bearing,detail);
      node.title=item.entry.name+' · '+bearing.textContent+' · 直线'+distance;
      node.setAttribute('aria-label','查看'+item.entry.name+'卫星近景，'+bearing.textContent+'，直线'+distance);
      layer.append(node);
      return {node,coords:uv(...item.point)};
    });
  locatorNeighbors={layer,leaders,dots,focus,neighbors};
  pinHost.before(layer);
}

function positionLocatorNeighbors(projected,[cx,cy],width,height,occupied,stack=false){
  const {focus,neighbors,leaders,dots}=locatorNeighbors;
  const projectedNeighbors=neighbors.map(({node,coords})=>{
    const [x,y]=projected(...coords);
    const near=Math.hypot(x-cx,y-cy)<14;
    const visible=x>=5&&x<=width-5&&y>=5&&y<=height-5;
    return {node,x,y,near,visible};
  });
  const anchors=projectedNeighbors.filter(p=>p.visible&&!p.near).map(({x,y})=>
    ({left:x-4,right:x+4,top:y-4,bottom:y+4}));
  let paths='',points='';
  const labels=[];
  function place(node,x,y,positions,w,h,reservePoints=true){
    for(const [px,py] of positions){
      const left=Math.round(clamp(px,7,width-w-7)),top=Math.round(clamp(py,7,height-h-7));
      const box={left,top,right:left+w,bottom:top+h};
      if(left<7||top<7||!labelFits(box,occupied,6)) continue;
      if(reservePoints&&!labelFits(box,anchors,3)) continue;
      const tx=clamp(x,left+4,box.right-4),ty=clamp(y,top+4,box.bottom-4);
      // Check the leader itself: a diagonal can clear a corner even
      // when its bounding rectangle overlaps the selected name.
      if(labels.some(box=>crossesLocatorLabel(x,y,tx,ty,box))) continue;
      paths+='M'+x+' '+y+'L'+tx+' '+ty;
      node.style.transform='translate3d('+left+'px,'+top+'px,0)';
      occupied.push(box);
      labels.push(box);
      return true;
    }
    return false;
  }
  focus.hidden=false;
  const [fw,fh]=labelMeasure(focus);
  const ends=[[cx-fw/2,cy-fh-17],[cx-fw/2,cy+17]];
  const sides=[[cx+17,cy-fh/2],[cx-fw-17,cy-fh/2]];
  const positions=stack?sides.concat(ends):ends.concat(sides);
  // A neighbouring dot must never displace the current name off the map.
  focus.hidden=!place(focus,cx,cy,positions,fw,fh)&&!place(focus,cx,cy,positions,fw,fh,false);
  let count=0;
  for(const {node,x,y,near,visible} of projectedNeighbors){
    node.hidden=focus.hidden||count>=(width<360?2:3)||!visible;
    if(node.hidden) continue;
    const [w,h]=labelMeasure(node);
    // Favour the outward side of each anchor. At atlas scale several
    // lakes can fall in one pixel, so fan their labels around the halo.
    const dx=x-cx,dy=y-cy;
    const side=dx<0?-1:1;
    const gap=near?34:14;
    const flank=sign=>[x+(sign>0?gap:-gap-w),y-h/2+(near?13:0)];
    const corner=(sign,above)=>{
      const offset=near?fw/2+18:gap;
      return [x+(sign>0?offset:-offset-w),y+(above?-h-11:15)];
    };
    const above=[x-w/2,y-h-gap],below=[x-w/2,y+gap];
    const vertical=dy<0?above:below;
    const along=sign=>[corner(sign,dy<0),flank(sign),corner(sign,dy>=0)];
    const choices=[...along(side),vertical,below,above,...along(-side)];
    if(Math.abs(dx)>Math.abs(dy)*1.6) choices.unshift(flank(side));
    if(stack||width>=360&&Math.abs(dy)>Math.abs(dx)*1.6) choices.unshift(vertical);
    // Several points in the same valley can be crowded into one small
    // sector. Reach past its first label before dropping another name.
    for(const sign of [side,-side]){
      const left=x+(sign>0?62:-62-w);
      choices.push([left,y-h/2],[left,y-h-13],[left,y+13],
        [x+(sign>0?15:-15-w),y-h-52],[x+(sign>0?15:-15-w),y+52]);
    }
    // Do not send a third close neighbour to the opposite side of the
    // focal pin just to fill a slot. Its bearing should still make sense.
    const slots=near&&count>=2?choices.filter(([left,top])=>{
      const mx=clamp(left,7,width-w-7)+w/2-cx,my=clamp(top,7,height-h-7)+h/2-cy;
      return dx*mx+dy*my>=0;
    }):choices;
    node.hidden=!place(node,x,y,slots,w,h);
    if(node.hidden) continue;
    count++;
    if(!near) points+='M'+x+' '+y+'h.01';
  }
  // Long names at large text sizes may only fit above and below the pin.
  // Retry once with the focal name on the side, keeping the other obstacles.
  if(width<360&&!stack&&count<2&&projectedNeighbors.filter(p=>p.visible).length>=2){
    occupied.length-=labels.length;
    return positionLocatorNeighbors(projected,[cx,cy],width,height,occupied,true);
  }
  leaders.setAttribute('d',paths);
  dots.setAttribute('d',points);
}

function crossesLocatorLabel(x,y,tx,ty,{left,top,right,bottom}){
  if(Math.max(x,tx)<=left||Math.min(x,tx)>=right||Math.max(y,ty)<=top||Math.min(y,ty)>=bottom) return false;
  // The segment overlaps both axes. It misses only if all four corners
  // are on the same side of the line through its endpoints.
  const side=(a,b)=>(tx-x)*(b-y)-(ty-y)*(a-x);
  const corners=[side(left,top),side(left,bottom),side(right,top),side(right,bottom)];
  return Math.min(...corners)<=0&&Math.max(...corners)>=0;
}
