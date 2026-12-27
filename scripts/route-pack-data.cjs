// Resolve the atlas's own catalogue objects without loading a terrain page.
// Returns a plan for every journey. No binary resources or filesystem writes.
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const contents=['catalog','extra-landmarks','travel-groups','other-peak-groups','gongga-group',
  'exploration-trails','column-library','viewpoint-relations','river-reaches','sight-profiles'];
const groups=read('src/map/groups.js').split('function groupMemberPoint(');
if(groups.length!==2)throw Error('Cannot identify the landmark group catalogue');
const input=[...contents.map(name=>read('content/'+name+'.js')),groups[0],read('src/connections.js')];
const {places,catalogAdditions,landmarkGroups,travelTrails,regionalTrails,columnLibrary,
  placeConnections,articleObservations,viewpointRelations,riverReaches,sightProfiles}=vm.runInNewContext(input.join('\n')+
  '\n;({places,catalogAdditions,landmarkGroups,travelTrails,regionalTrails,columnLibrary,'+
  'placeConnections,articleObservations,viewpointRelations,riverReaches,sightProfiles})');
const standalone=new Set([...Object.keys(places),...Object.keys(catalogAdditions)]);
const groupOnly=new Map();
const groupsById=Object.entries(landmarkGroups);
for(const [group,record] of groupsById){
  for(const member of record.members){
    if(member.place)continue;
    if(standalone.has(member.id)||groupOnly.has(member.id))throw Error('Ambiguous member '+member.id);
    groupOnly.set(member.id,group);
  }
}
const regional=new Set(regionalTrails.flatMap(region=>region.routes));
const subset=(obj,keys)=>Object.fromEntries(Object.entries(obj).filter(([k])=>keys.has(k)));

function plan(trail,includeLinks){
  const points=new Set(),groups=new Set(),extras=new Set(),stops=[...trail.stops.keys()];
  function addGroup(id){
    if(groups.has(id))return;
    const group=landmarkGroups[id];
    if(!group)throw Error('Unknown group '+id);
    groups.add(id);
    for(const member of group.members)addPoint(member.place||member.id);
  }
  function addPoint(id){
    if(points.has(id))return;
    if(!standalone.has(id)&&!groupOnly.has(id))throw Error('Unknown route destination '+id);
    points.add(id);
    if(groupOnly.has(id))addGroup(groupOnly.get(id));
    const subject=viewpointRelations[id]?.target;
    if(subject)addPoint(subject);
  }
  for(const stop of stops){
    if(stop.startsWith('group:'))addGroup(stop.slice(6));
    else addPoint(stop);
  }
  // Only a route's own entries select a column. Its map observations may
  // point further afield and must be complete, without pulling in new topics.
  const seeds=new Set(points),articles=new Set(),library={},references=new Set();
  for(const [topic,section] of Object.entries(columnLibrary)){
    const selected=section.articles.filter(a=>a.entry.some(id=>seeds.has(id)));
    if(!selected.length)continue;
    library[topic]={...section,articles:selected.map(a=>({...a}))};
    for(const article of selected){
      articles.add(article.id);
      if(article.place)addPoint(article.place);
      for(const [id] of article.angquFigure?.stations||[])addPoint(id);
      if(article.fieldProfile){
        const {key}=article.fieldProfile;
        addPoint(key);
        for(const id of Object.keys(sightProfiles[key].stations))addPoint(id);
      }
      for(const [id] of Object.values(articleObservations[article.id]||{}))addPoint(id);
      for(const [id] of Object.values(article.fieldReferences||{}))references.add(id);
    }
  }
  if(includeLinks)for(const id of seeds){
    for(const [target] of placeConnections[id]||[])addPoint(target);
    for(const reach of riverReaches)if(reach.from===id)addPoint(reach.to);
  }
  for(const [id,group] of groupsById){
    if(group.members.every(m=>points.has(m.place||m.id)))addGroup(id);
  }
  const aliases={};
  for(const [id,group] of groupsById){
    if(groups.has(id))continue;
    for(const member of group.members){
      if(member.place&&points.has(member.place))aliases[id+'/'+member.id]=member.place;
    }
  }
  const destinations=[...points].filter(id=>standalone.has(id));
  for(const id of points)if(!seeds.has(id))extras.add(id);
  const reaches=riverReaches.filter(pair=>points.has(pair.from)&&points.has(pair.to));
  const omitted={places:{},articles:{},reaches:riverReaches.filter(pair=>points.has(pair.from)&&!points.has(pair.to))};
  const readingEntrances=new Set();
  for(const section of Object.values(library)){
    for(const a of section.articles){
      a.entry=a.entry.filter(id=>points.has(id));
      for(const id of a.entry)readingEntrances.add(id);
      const outside=(a.related||[]).filter(id=>!articles.has(id));
      if(outside.length)omitted.articles[a.id]=outside;
      a.related=(a.related||[]).filter(id=>articles.has(id));
    }
  }
  const links={};
  for(const [id,pairs] of Object.entries(subset(placeConnections,points))){
    const inside=pairs.filter(([target])=>points.has(target));
    // A member may have an article or a reach but no in-pack onward stop.
    if(inside.length||readingEntrances.has(id)||reaches.some(pair=>pair.from===id))links[id]=inside;
    const outside=pairs.filter(([target])=>!points.has(target)).map(([target])=>target);
    if(outside.length)omitted.places[id]=outside;
  }
  const groupData=subset(landmarkGroups,groups);
  for(const [id,group] of Object.entries(groupData)){
    if(group.itinerary)groupData[id]={...group,itinerary:group.itinerary.filter(([,target])=>points.has(target))};
  }
  return {
    key:trail.key,title:trail.title,ordinary:regional.has(trail.title),stops,
    places:destinations,members:[...points].filter(id=>groupOnly.has(id)),groups:groupData,
    aliases,extras:[...extras],omitted,links,library,reaches,observations:subset(articleObservations,articles),
    references:[...references],views:subset(viewpointRelations,points),
  };
}
process.stdout.write(JSON.stringify(travelTrails.map(trail=>plan(trail,process.argv.includes('--with-links')))));
