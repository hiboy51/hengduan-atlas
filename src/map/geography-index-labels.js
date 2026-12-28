/* @include content/geography-index-labels.js */
/* @include content/river-reaches.js */
// Only use an explicitly reviewed pair, never the nearest river.
function riverReachFor(from,river=null){
  return riverReaches.find(item=>item.from===from&&(!river||river===item.river)&&
    Object.hasOwn(places,item.from)&&Object.hasOwn(places,item.to));
}
// Short tributaries have their own geometry. They are available only at a
// reviewed starting point and never enter the six-river index or locator.
const tributaryTone='#78deed';
const tributaryPitch=80;
function currentTributary(){
  const reach=state.reach&&riverReachFor(state.reach,state.indexRiver);
  return reach?.paths?reach:null;
}
function overviewRiver(id,from){
  if(!id)return;
  const main=principalRivers.find(([key])=>key===id);
  if(main)return main;
  const local=riverReachFor(from,id);
  if(local?.paths)return [id,local.name,local.lead,geographicPlaces[from]];
}
function currentGeographyLabels(ridge=state.ridge,river=state.indexRiver){
  if(state.mode!=='story'||state.story!=='overview'||state.extent) return [];
  const reach=river&&!ridge&&riverReachFor(state.reach,river);
  if(reach)return [reach.from,reach.to].map((place,i)=>({place,label:reach.labels[i]}));
  const candidates=ridge?geographyIndexLabels.ranges[ridge]:geographyIndexLabels.rivers[river];
  return (candidates||[]).filter(({group,anchor,place})=>
    group?Object.hasOwn(landmarkGroups,group)&&geographicPlaces[anchor]:places[place]&&geographicPlaces[place]);
}
function appendGeographyIndexLabels(){
  const entries=currentGeographyLabels();
  const tone=state.ridge?mountainRanges[state.ridge].color:
    ridgeRiverPalette[principalRivers.findIndex(([id])=>id===state.indexRiver)]||tributaryTone;
  for(const {group,anchor,place,label} of entries){
    const [lon,lat]=geographicPlaces[anchor||place];
    const link=document.createElement('a');
    link.className='range-context geography-index-map-label';
    link.href=group?groupHash(group):'#place='+encodeURIComponent(place);
    link.dataset.longitude=lon;
    link.dataset.latitude=lat;
    link.dataset.geographyLabel=group||place;
    link.dataset.geographyKind=group?'group':'place';
    link.style.setProperty('--context-label-tone',tone);
    link.hidden=true;
    link.textContent=label;
    link.addEventListener('click',event=>handleAtlasLink(event,()=>group?openLandmarkGroup(group):showPlace(place)));
    rangeLabels.append(link);
  }
  return entries;
}
function riverReachPoints(reach){
  // The anchors are real places. The intervening vertices frame the mapped
  // bends, without drawing a straight route between the two endpoints.
  const ends=[reach.from,reach.to].map(place=>geographicPlaces[place]);
  const points=[...ends];
  if(reach.paths){
    // Include both upstream arms, even when the town lies near the junction.
    points.push(...reach.paths.flat());
  }else{
    const line=principalRiverPaths[reach.river][0];
    const [start,end]=ends.map(([lon,lat])=>{
      const d=([x,y])=>((x-lon)*longitudeScale)**2+((y-lat)*latitudeScale)**2;
      return line.reduce((best,p,i)=>d(p)<d(line[best])?i:best,0);
    });
    points.push(...line.slice(start,end+1));
  }
  const center=[0,1].map(i=>{
    const values=points.map(p=>p[i]);
    return (Math.min(...values)+Math.max(...values))/2;
  });
  return {ends,points,center};
}
function riverReachPose(reach){
  const {ends,points,center}=riverReachPoints(reach);
  // In a short landscape view the chapter title and the two endpoint
  // labels occupy a sizeable fraction of the height. Allow for both.
  const short=compactSection.matches&&canvas.clientHeight<320;
  const zoom=fitMapPoints(points,center,0,reach.paths?tributaryPitch:72,reach.paths?108:5.6,{
    model:true,vertical:reach.paths?1:overviewVertical,padX:reach.paths?40:84,padY:108
  });
  if(short)center[1]+=(ends[0][1]-ends[1][1])*(reach.paths?-.4:.18);
  return [...uv(...center),zoom,0];
}
function indexRiverPose(id,point){
  const reach=riverReachFor(state.reach,id);
  if(reach)return riverReachPose(reach);
  const locations=currentGeographyLabels(null,id);
  const primary=locations[0];
  if(!primary) return [...uv(...point),2.31,0];
  const target=geographicPlaces[primary.anchor||primary.place];
  // Keep the documented river reach in the shot when it is close enough; if
  // not, establish around the relevant landmark rather than an empty reach.
  const [px,pz]=world(...point),[tx,tz]=world(...target);
  const separation=Math.hypot(tx-px,tz-pz);
  const center=point.map((value,index)=>separation>180?target[index]:value*.58+target[index]*.42);
  return [...uv(...center),2.31,0];
}
