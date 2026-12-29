// The Beijing cutoff is computed by material_dates.first_expired, including
// partial dates, inclusive endpoints and leap days. Do not age the APK itself.
const offlineExpired=(()=>{
  /* @mobile deadlines */
  const boundaries=Object.keys(firstExpired);
  const day=()=>new Date(Date.now()+8*3600000).toISOString().slice(0,10);
  const revision=()=>{
    const current=day();
    return boundaries.filter(date=>date<=current).length;
  };
  const initial=revision();
  let timer,reloading=false;
  function check(){
    clearTimeout(timer);
    if(reloading||document.hidden)return;
    if(initial!==revision()){
      // Rebuild the catalogues, history views and GPU texture cache together.
      // A changed clock within the same validity interval needs no reload.
      reloading=true;
      saveNavigationSnapshot();
      location.reload();
      return;
    }
    const midnight=86400000-(Date.now()+8*3600000)%86400000;
    timer=setTimeout(check,midnight+100);
  }
  window.addEventListener('pageshow',check);
  window.addEventListener('atlas:resume',check);
  document.addEventListener('visibilitychange',check);
  queueMicrotask(check);
  return new Set(boundaries.slice(0,initial).flatMap(date=>firstExpired[date]));
})();
const offlineStalePlaces=new Set();
const offlineMissingPhoto=key=>offlineExpired.has('landmark/'+key)||offlineExpired.has('story/'+key);
const offlineSourceExpired=key=>offlineExpired.has(sources[key]?.[1]);
function filterOfflineOverview(narrative,guide,landmark,scope){
  if(!offlineExpired.size)return;
  const stale=offlineSourceExpired;
  if(['salween','mekong','yangtze','shigu'].some(stale))narrative.remove();
  if(stale('ridgeDaxue')||stale('climate'))guide.querySelector('p')?.remove();
  if(stale('officialPeak'))landmark.querySelector('p:last-of-type')?.remove();
  if(stale('limits')||stale('seven'))scope.remove();
}
if(offlineExpired.size){
  // Filter before the search index, sight lines and photo buttons are built.
  for(const key of Object.keys(opening.landmarkPhotographs)){
    if(offlineExpired.has('landmark/'+key))delete opening.landmarkPhotographs[key];
  }
  for(const key of Object.keys(opening.viewpointRelations)){
    if(offlineExpired.has('view/'+key))delete opening.viewpointRelations[key];
  }
  for(const [key,item] of Object.entries(opening.catalogAdditions)){
    if(offlineExpired.has(item.backgroundSource)||offlineExpired.has(item.source)){
      item.description='';
      offlineStalePlaces.add(key);
      const geography=opening.landmarkGeography[key];
      if(geography)geography[2]='';
    }
    if(offlineExpired.has(item.travelSource))delete item.travelRole;
  }
  for(const catalog of [opening.peakElevations,opening.publishedLandmarkElevations]){
    for(const [key,item] of Object.entries(catalog)){
      if(!offlineExpired.has(item.url||item[2]))continue;
      delete catalog[key];
      delete opening.sampledLandmarkElevations[key];
    }
  }
  for(const range of Object.values(opening.mountainRanges)){
    if(range.links.some(([,url])=>offlineExpired.has(url))){
      for(const item of [range,range.focus].filter(Boolean)){
        item.lead='';
        item.sections=[];
      }
    }
  }
}
function filterOfflineColumns(){
  if(!offlineExpired.size)return;
  for(const key of Object.keys(photographs)){
    if(offlineExpired.has('story/'+key))delete photographs[key];
  }
  for(const [key,plate] of Object.entries(satellitePlates)){
    if(offlineExpired.has('tile/'+(plate.tile||key)))delete satellitePlates[key];
  }
  for(const topic of Object.values(columnLibrary)){
    topic.articles=topic.articles.filter(item=>!offlineExpired.has('article/'+item.id));
    for(const item of topic.articles){
      if(item.related)item.related=item.related.filter(key=>!offlineExpired.has('article/'+key));
    }
  }
}
function filterOfflineReading(){
  if(!offlineExpired.size)return;
  const stale=offlineSourceExpired;
  // Keep the original section numbers so an illustration cannot move to a
  // different paragraph when a source expires.
  const chapters={
    relief:[[],['relief'],['tiger'],['glacialValley']],
    rivers:[['salween','mekong','yangtze'],['riverSystems'],['rivers']]
  };
  for(const [chapter,sections] of Object.entries(chapters)){
    sections.forEach((keys,index)=>{
      if(keys.some(stale))delete atlasArticles[chapter].sections[index];
    });
  }
  if(stale('shigu'))atlasArticles.rivers.lead='';
  for(const [id,keys] of Object.entries({gongga:['officialPeak','climate'],tiger:['tiger','dryValley'],
    siguniang:['officialPeak'],salt:['people'],hailuo:['ice']})){
    if(keys.some(stale))offlineStalePlaces.add(id);
  }
  for(const id of offlineStalePlaces){
    delete geoPlaceNarrative[id];
    if(places[id])places[id][4]='';
    delete journeyGuide.cues[id];
  }
  for(const [id,links] of Object.entries(placeConnections)){
    const current=links.filter(([target])=>!offlineStalePlaces.has(target));
    if(!current.length||offlineStalePlaces.has(id))delete placeConnections[id];
    else placeConnections[id]=current;
  }
  for(const sections of Object.values(articleObservations)){
    for(const [section,[target]] of Object.entries(sections)){
      if(offlineStalePlaces.has(target))delete sections[section];
    }
  }
  for(const group of Object.values(landmarkGroups)){
    if(group.sources.some(([,url])=>offlineExpired.has(url)))group.lead='';
    for(const item of group.members){
      if(offlineExpired.has(item.elevationSource)){
        delete item.elevation;
        delete sampledLandmarkElevations[item.place||item.id];
      }
      if(offlineExpired.has(item.source)||offlineStalePlaces.has(item.place))delete item.note;
    }
  }
  for(const trail of travelTrails){
    for(const id of trail.stops.keys()){
      if(offlineExpired.has('stop/'+trail.key+'/'+id))trail.stops.delete(id);
    }
  }
  // A stop can remain valid on another itinerary in the same region.
  for(const region of regionalTrails){
    region.stops.clear();
    region.sections.clear();
    for(const title of region.routes){
      const route=travelTrails.find(trail=>trail.title===title);
      for(const [id,stop] of route.stops){
        const caption=title+' · '+stop.caption;
        if(!region.stops.has(id))region.stops.set(id,{caption,index:region.stops.size});
        region.sections.set(caption,{route,part:stop.caption});
      }
    }
  }
  journeyGuide.destinations=journeyGuide.destinations.filter(([id])=>!offlineExpired.has('guide/'+id));
  journeyGuide.routes=journeyGuide.routes.filter(key=>!offlineExpired.has('guide/trail:'+key));
  for(const [key,ids] of Object.entries(journeyGuide.stops)){
    journeyGuide.stops[key]=ids.split(' ').filter(id=>!offlineExpired.has('stop/'+key+'/'+id)).join(' ');
  }
}
