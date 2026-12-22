// Index individual map positions once. Group overviews have no single pin.
const nearbyPoints=new Map();
for(const entry of exploreEntries){
  if(entry.group) continue;
  const id=entry.member?.id||entry.id;
  const point=entry.member?groupMemberPoint(entry.member):geographicPlaces[id];
  // A village or viewpoint may also be listed under the broad 景点 category.
  const kind=entry.kinds.find(type=>type!=='site')||'site';
  nearbyPoints.set(id,{id,entry,point,kind});
}

// Initial bearing from the same longitude/latitude pair as the distance.
function nearbyDirection([lng,lat],[otherLng,otherLat]){
  const radians=Math.PI/180;
  const from=lat*radians,to=otherLat*radians,delta=(otherLng-lng)*radians;
  const east=Math.sin(delta)*Math.cos(to);
  const north=Math.cos(from)*Math.sin(to)-Math.sin(from)*Math.cos(to)*Math.cos(delta);
  return ['北','东北','东','东南','南','西南','西','西北'][(Math.round(Math.atan2(east,north)*4/Math.PI)+8)%8];
}

function nearestLandmarks(id,sameKind,{includeLinked=false}={}){
  const origin=nearbyPoints.get(id);
  // A lake and its viewing spot may share a pin. Don't offer that position
  // twice or repeat a destination already linked in the reading panel.
  const seen=new Set([origin.point.join(',')]);
  if(!includeLinked){
    for(const [target] of placeConnections[id]||[]){
      seen.add(nearbyPoints.get(target).point.join(','));
    }
    const subject=viewpointRelations[id]?.target;
    if(subject&&nearbyPoints.has(subject))seen.add(nearbyPoints.get(subject).point.join(','));
  }
  const candidates=[];
  for(const item of nearbyPoints.values()){
    if(sameKind&&!item.entry.kinds.includes(origin.kind)) continue;
    const key=item.point.join(',');
    if(seen.has(key)) continue;
    seen.add(key);
    candidates.push({item,km:surfaceDistance(origin.point,item.point)});
  }
  return candidates.sort((a,b)=>a.km-b.km).slice(0,4);
}

function nearbyLink({id,entry}){
  const link=document.createElement('a');
  link.href=entry.member?groupHash(entry.id,id,!entry.member.target):'#place='+id;
  link.addEventListener('click',event=>handleAtlasLink(event,()=>openExploreDestination(entry,null,camera)));
  return link;
}

function addNearbyLandmarks(id){
  const origin=nearbyPoints.get(id);
  const nav=document.createElement('nav');
  nav.className='related-places';
  nav.setAttribute('aria-label','图集中的其他地标，按直线距离排序');
  const heading=document.createElement('h2');
  heading.textContent='地标由近到远';
  const toggle=document.createElement('button');
  toggle.type='button';
  toggle.dataset.nearbyKind='';
  toggle.textContent='只看'+(origin.kind==='lake'?'湖泊':types[origin.kind][0]);
  const list=document.createElement('ul');
  list.className='nearby-landmarks';
  function update(){
    toggle.setAttribute('aria-pressed',String(Boolean(state.nearbySameKind)));
    list.replaceChildren();
    for(const {item,km} of nearestLandmarks(id,state.nearbySameKind)){
      const li=document.createElement('li');
      const link=nearbyLink(item);
      link.className='nearby-landmark';
      link.dataset.nearby=item.id;
      const name=document.createElement('span');
      name.className='nearby-name';
      setGeographicText(name,item.entry.name);
      const distance=document.createElement('span');
      distance.className='nearby-distance';
      distance.textContent=nearbyDirection(origin.point,item.point)+' · 直线'+straightDistanceText(km);
      link.append(name,distance);
      li.append(link);
      list.append(li);
    }
  }
  toggle.addEventListener('click',()=>{
    state.nearbySameKind=!state.nearbySameKind;
    update();
    scheduleNavigationSnapshot();
  });
  update();
  nav.append(heading,toggle,list);
  placeFacts.append(nav);
}
