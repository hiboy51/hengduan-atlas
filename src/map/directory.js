const extraAliases={
  gongga:['木雅贡嘎','贡嘎雪山'],
  siguniang:['四姑娘山','幺妹峰'],
  baishui:['白水1号冰川','白水一号冰川'],
  yulongcuo:['新路海','玉隆拉错','玉龙拉措'],
  milk:['牛奶海','俄绒措'],
  shudu:['属都湖','都湖'],
  kawagebo:['梅里雪山','卡瓦格博峰','梅里主峰','卡瓦博格']
};

function atlasSearchText(value){
  return String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
}

const localPlaceTerms=Object.fromEntries(Object.entries(places).map(([id,[name]])=>[
  id,[name,landmarkGeography[id]?.[0],...(catalogAdditions[id]?.aliases||[]),...(extraAliases[id]||[])].filter(Boolean).map(atlasSearchText)
]));

for(const [value,[label]] of Object.entries(types)){
  category.add(new Option(label,value));
}

const groupDirectoryEntries=Object.entries(landmarkGroups).map(([id,group])=>({
  id,group,terms:[group.title,...group.aliases].map(atlasSearchText)
}));
// Shared-terrain members can be found by name without duplicating the
// standalone catalogue or putting every summit in the all-landmarks feed.
const groupDirectoryMembers=groupDirectoryEntries.flatMap(({id,group})=>
  group.members.filter(member=>!member.place).map(member=>({
    id,group,member,terms:[member.label,...(member.aliases||[])].map(atlasSearchText)
  })));
const groupedDirectoryPlaces=new Set(groupDirectoryEntries.flatMap(({group})=>
  group.members.map(member=>member.place).filter(Boolean)));

function groupDirectoryLink(id,group,member=null){
  const link=document.createElement('a');
  link.href=groupHash(id,member?.id);
  if(member) link.dataset.directoryMember=member.id;
  else link.dataset.directoryGroup=id;
  const label=document.createElement('span');
  setGeographicText(label,member?.label||group.title);
  const type=document.createElement('span');
  type.className='place-result-type';
  type.textContent=member?types[member.kind][0]+' · '+group.title:'景点 · 地标组';
  link.append(label,type);
  link.addEventListener('click',event=>handleAtlasLink(event,()=>openLandmarkGroup(id,member?.id)));
  return link;
}

function renderLandmarkDirectory(){
  const query=atlasSearchText(placeQuery.value);
  const items=Object.keys(places).filter(id=>
    (category.value==='all'||landmarkCategories[id].includes(category.value))&&
    (!query||localPlaceTerms[id].some(term=>term.includes(query)))
  );
  const showGroups=category.value==='all'||category.value==='site';
  const groups=showGroups?groupDirectoryEntries.filter(({terms})=>
    !query||terms.some(term=>term.includes(query))):[];
  const entries=groups.map(({id,group,terms})=>({
    node:groupDirectoryLink(id,group),terms,title:atlasSearchText(group.title),group:true
  }));
  for(const {id,group,member,terms} of groupDirectoryMembers){
    if(!query&&(category.value==='all'||category.value==='site'&&member.directoryUnderGroup)) continue;
    if(category.value!=='all'&&category.value!==member.kind) continue;
    if(query&&!terms.some(term=>term.includes(query))) continue;
    entries.push({node:groupDirectoryLink(id,group,member),terms,title:atlasSearchText(member.label),group:false});
  }

  for(const id of items){
    // Browse each collection once, but keep individual destinations in search
    // and in filters such as 山峰, 垭口 and 观景台.
    if(!query&&showGroups&&groupedDirectoryPlaces.has(id)) continue;
    if(query&&groups.some(({group,terms})=>group.entryPlace===id&&terms.includes(query))) continue;
    entries.push({node:makeButton(id,'directory'),terms:localPlaceTerms[id],title:atlasSearchText(places[id][0]),group:false});
  }
  if(query){
    const pinRank=id=>localPlaceTerms[id].includes(query)?0:localPlaceTerms[id].some(term=>term.startsWith(query))?1:2;
    items.sort((a,b)=>pinRank(a)-pinRank(b));
    const resultsRank=({terms,title,group})=>{
      if(title===query) return 0;
      if(terms.includes(query)) return group?2:1;
      return terms.some(term=>term.startsWith(query))?3:4;
    };
    entries.sort((a,b)=>resultsRank(a)-resultsRank(b));
  }
  placeCount.textContent=groups.length?'找到 '+entries.length+' 条结果':'找到 '+entries.length+' 处地标';
  searchClear.hidden=!placeQuery.value;
  searchEmpty.hidden=Boolean(entries.length);
  stopList.replaceChildren(...entries.map(entry=>entry.node));
  const homePins=['gongga','tiger','milk','kawagebo','salt','bing'];
  const featured=category.value==='all'&&!query?items.filter(id=>homePins.includes(id)):items.slice(0,24);
  pinHost.replaceChildren(...featured.map(id=>makeButton(id,'pin')));
  queueRender();
}

placeQuery.addEventListener('input',()=>{
  renderLandmarkDirectory();
  scheduleNavigationSnapshot();
});
category.addEventListener('change',()=>{
  renderLandmarkDirectory();
  scheduleNavigationSnapshot();
});
searchClear.addEventListener('click',()=>{
  placeQuery.value='';
  placeQuery.focus();
  renderLandmarkDirectory();
  scheduleNavigationSnapshot();
});
root.querySelector('.atlas-search').addEventListener('submit',event=>{
  event.preventDefault();
  stopList.firstElementChild?.click();
});
placeQuery.addEventListener('keydown',event=>{
  if(event.key==='ArrowDown'&&stopList.firstElementChild){
    event.preventDefault();
    stopList.firstElementChild.focus();
  }
});
stopList.addEventListener('keydown',event=>{
  if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key)) return;
  const focused=event.target.closest('button,a');
  if(!focused) return;
  event.preventDefault();
  if(event.key==='ArrowDown') (focused.nextElementSibling||focused).focus();
  else if(event.key==='ArrowUp') (focused.previousElementSibling||placeQuery).focus();
  else (event.key==='Home'?stopList.firstElementChild:stopList.lastElementChild).focus();
});
