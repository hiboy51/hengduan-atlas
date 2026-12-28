// The search index and the reading panel must agree, including shared
// photos, supplemental links and the river photograph at Tiger Leaping Gorge.
function stationPhotos(id){
  const place=landmarkPhotographs[id]||(id==='tiger'?photographs.river:null);
  // e.g. jinsha-bend-view names a separate station overlooking jinsha-bend.
  const view=Object.hasOwn(viewpointRelations,id+'-view')?null:landmarkPhotographs[id+'-view'];
  const both=Boolean(place&&(place.alsoObservation||place.url===view?.url));
  const references=Object.hasOwn(landmarkExternalPhotos,id)
    ?landmarkExternalPhotos[id].filter(item=>item.supplement||(!both&&
      (item.role==='both'?!view||!place:item.role==='observation'?!view:!place)))
    :[];
  return {place,view,both,references};
}
const photoRoles={any:'不限',place:'地点照',observation:'观景照'};
const photoMedia={inline:'图集内',has:'全部来源',links:'仅外链',none:'无实拍'};
function photoSelection(role,media){
  if(!Object.hasOwn(photoRoles,role)||!Object.hasOwn(photoMedia,media))return null;
  return {role,media};
}
function photoMatches(entry,{role,media}){
  // Groups have no single station or viewpoint. Never count a member twice.
  if(entry.group)return false;
  const id=entry.member?.place||entry.member?.id||entry.id;
  if(role==='observation'&&!entry.kinds.includes('viewpoint')&&!viewpointRelations[id]&&!entry.member?.target)return false;
  const {place,view,both,references}=stationPhotos(id);
  const inline=Boolean(both||(role!=='observation'&&place)||(role!=='place'&&view));
  const linked=references.some(item=>role==='any'||item.role===role||item.role==='both');
  switch(media){
    case 'inline':return inline;
    case 'links':return !inline&&linked;
    case 'none':return !inline&&!linked;
    default:return inline||linked;
  }
}
