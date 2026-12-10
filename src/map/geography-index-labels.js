/* @include content/geography-index-labels.js */
function currentGeographyLabels(ridge=state.ridge,river=state.indexRiver){
  if(state.mode!=='story'||state.story!=='overview'||state.extent) return [];
  const candidates=ridge?geographyIndexLabels.ranges[ridge]:geographyIndexLabels.rivers[river];
  return (candidates||[]).filter(({group,anchor,place})=>
    group?Object.hasOwn(landmarkGroups,group)&&geographicPlaces[anchor]:geographicPlaces[place]);
}
function appendGeographyIndexLabels(){
  const entries=currentGeographyLabels();
  const tone=state.ridge?mountainRanges[state.ridge].color:ridgeRiverPalette[principalRivers.findIndex(([id])=>id===state.indexRiver)];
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
function indexRiverPose(id,point){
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
