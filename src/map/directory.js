const extraAliases={
  pearl:['卓玛拉措'],muge:['野人海'],
  gongga:['木雅贡嘎','贡嘎雪山'],
  siguniang:['四姑娘山','幺妹峰'],
  baishui:['白水1号冰川','白水一号冰川'],
  yulongcuo:['新路海','玉隆拉错','玉龙拉措'],
  milk:['牛奶海','俄绒措'],
  shudu:['属都湖','都湖'],
  kawagebo:['梅里雪山','卡瓦格博峰','梅里主峰','卡瓦博格']
};

/* @include content/pinyin.js */
function atlasSearchText(value){
  return String(value||'').normalize('NFKD').toLowerCase()
    .replace(/u\u0308/g,'v').replace(/[^\p{L}\p{N}]+/gu,'');
}

// Cache catalogue terms only, never arbitrary text from the search input.
const atlasSearchForms=new Map();
function atlasSpellings(term){
  let forms=atlasSearchForms.get(term);
  if(!forms){
    const syllables=Array.from(term,char=>atlasPinyin[char]||char);
    const full=syllables.join('');
    forms=full===term?[term]:[term,full,syllables.map(word=>word[0]).join('')];
    atlasSearchForms.set(term,forms);
  }
  return forms;
}
function atlasTermRank(term,query){
  if(!term) return Infinity;
  const forms=atlasSpellings(term);
  if(forms.includes(query)) return 0;
  if(forms.some(form=>form.startsWith(query))) return 1;
  return forms.some(form=>form.includes(query))?2:Infinity;
}

function atlasSearchRank(name,terms,query,formerName){
  if(!query) return 0;
  const title=atlasSearchText(name);
  const primary=atlasTermRank(title,query);
  if(primary===0) return primary;
  // The name used before a place was reclassified should still take
  // readers there, ahead of other entries prefixed with its township.
  if(formerName&&atlasTermRank(formerName,query)===0)return .5;
  // “八宿” prefixes both 八宿县城 and 八宿 · 邦达镇. Prefer the
  // matching short name of the county seat in either spelling.
  const local=name.split(' · ').at(-1);
  if(local!==name&&atlasTermRank(atlasSearchText(local),query)===0) return .5;
  if(primary===1) return terms.some(term=>atlasTermRank(term,query)===0) ? .5 : 1;
  let rank=primary===2?3:Infinity;
  for(const term of terms){
    if(term===title) continue;
    const match=atlasTermRank(term,query);
    if(match===0) return 2;
    rank=Math.min(rank,match+3);
  }
  return rank;
}

/* @include content/exploration-trails.js */
function lakeTerms(kinds){
  return kinds.includes('lake')?['湖泊']:[];
}
function memberCategories(member){
  return [...new Set([member.kind,...(member.categories||[]),...(member.kind==='lake'?['site']:[])])];
}

const localPlaceTerms=Object.fromEntries(Object.entries(places).map(([id,[name]])=>[
  id,[name,landmarkGeography[id]?.[0],...(catalogAdditions[id]?.aliases||[]),...(extraAliases[id]||[]),...lakeTerms(landmarkCategories[id])].filter(Boolean).map(atlasSearchText)
]));
// A member that already has a standalone destination still needs its shorter map name.
for(const group of Object.values(landmarkGroups)){
  for(const member of group.members){
    if(!member.place)continue;
    const [name,kind]=places[member.place];
    member.label??=name;
    member.kind??=viewpointRelations[member.place]?'viewpoint':kind;
    localPlaceTerms[member.place].push(...[member.label,...(member.aliases||[])].map(atlasSearchText));
  }
}

for(const [value,[label]] of Object.entries(types)){
  category.add(new Option(label,value));
}

const groupKindLabel='群景';
const groupNames={
  yala:'雅拉',gongga:'贡嘎',siguniang:'四姑娘山',yading:'亚丁',zoige:'若尔盖',
  sanjiangyuan:'三江源',xindu:'新都桥','genie-south':'格聂',meili:'梅里',yulong:'玉龙',
  jiuzhai:'九寨沟','danba-valley':'丹巴','tagong-basin':'塔公','muge-lakes':'木格措',
  'huanglong-pools':'黄龙','songpan-valley':'松潘',bipeng:'毕棚沟',
  'lixiao':'理小路','dege-valley':'德格','litang-basin':'理塘','cuopu':'措普沟','jianchuan':'剑川','shaxi':'沙溪','xizhou-shore':'喜洲','heqing-basin':'鹤庆','dulong-valley':'独龙江','benzilan-valley':'奔子栏','cizhong-valley':'茨中','midui-valley':'米堆沟','palung-valley':'玉普与松宗','gangtuo-valley':'岗托与龚垭','gangtuo-crossing':'岗托两桥','baizha-valley':'白扎与巴麦','xiaojin-valley':'小金与沃日','lugu-lake':'泸沽湖','chola-crossing':'雀儿山公路','baima-roads':'白马雪山公路','dulong-tunnel':'独龙江隧道','zagunao':'杂谷脑河','yezhi-valley':'叶枝','zhubalong':'竹巴龙','zongla':'宗拉山','chenggan':'称杆乡','jiaduo':'甲桑卡与吉多','riwoche-town':'类乌齐镇','sangduo-valley':'达日通至扎西贡','eluozhen-bend':'加林与俄洛','diexi-upper-bank':'沙湾村与大海子','diexi-banks':'叠溪两岸','baila-valley':'上下白腊海','shuimo-valley':'水磨沟口','chenduo-valley':'称多','yushu-valley':'玉树','karuo-valley':'昌都',
  'mangkang-valley':'芒康','yuqu':'左贡','banda-valley':'邦达','rawok':'然乌',
  'yanjing':'盐井','lijiang-basin':'丽江','hutiao-villages':'虎跳峡','sanba':'白地',
  'jiantang':'香格里拉','nixi-valley':'尼西','deqin-valley':'德钦','pihe-valley':'匹河',
  'fugong-valley':'福贡','shiyueliang-valley':'石月亮','bing-villages':'丙中洛'
};
function groupDestination(id){
  const name=groupNames[id]||landmarkGroups[id].shortName;
  return name?name+groupKindLabel:landmarkGroups[id].title;
}
// A named destination can share its name with one stop (泸沽湖).
// Keep the whole view ahead of the individual stops on an exact lookup.
function groupSearchRank(id,group,terms,query){
  const name=groupNames[id]||group.shortName;
  if(query&&name&&group.title.startsWith(name+' · ')&&atlasTermRank(name,query)===0)return -.5;
  return atlasSearchRank(group.title,terms,query);
}
const groupDirectoryEntries=Object.entries(landmarkGroups).map(([id,group])=>({
  id,group,terms:[group.title,groupDestination(id),...group.aliases].map(atlasSearchText)
}));
// Shared-terrain members can be found by name without duplicating the
// standalone catalogue or putting every summit in the all-landmarks feed.
const groupDirectoryMembers=groupDirectoryEntries.flatMap(({id,group})=>
  group.members.filter(member=>!member.place).map(member=>({
    id,group,member,terms:[member.label,...(member.aliases||[]),...lakeTerms(memberCategories(member))].map(atlasSearchText)
  })));
const groupedDirectoryPlaces=new Set(groupDirectoryEntries.flatMap(({group})=>
  group.members.map(member=>member.place).filter(Boolean)));

function groupDirectoryLink(id,group,member=null){
  const link=document.createElement('a');
  const saddle=Boolean(member&&passSaddles[member.id]);
  link.href=groupHash(id,member?.id,saddle,null,saddle?'saddle':null);
  if(member) link.dataset.directoryMember=member.id;
  else link.dataset.directoryGroup=id;
  const label=document.createElement('span');
  setGeographicText(label,member?.label||group.title);
  const type=document.createElement('span');
  type.className='place-result-type';
  type.textContent=member?types[member.kind][0]+' · '+group.title:'景点 · '+groupKindLabel;
  link.append(label,type);
  link.addEventListener('click',event=>handleAtlasLink(event,()=>openLandmarkGroup(id,member?.id,saddle,null,null,saddle?'saddle':null)));
  return link;
}

function renderLandmarkDirectory(){
  const query=atlasSearchText(placeQuery.value);
  // The compact directory and the exploration sheet share route membership
  // and order, but have different browsing and duplicate-group rules.
  const search=exploreSearch(placeQuery.value);
  const order=search.trail||search.filtered||search.road?new Map(exploreMatches(search).hits.map(({entry,rank})=>[exploreStopId(entry),rank])):null;
  const items=[];
  const entries=[];
  const showGroups=category.value==='all'||category.value==='site';
  const represented=new Set();
  let groupCount=0;
  if(showGroups){
    for(const {id,group,terms} of groupDirectoryEntries){
      const rank=order?order.get('group:'+id):groupSearchRank(id,group,terms,query);
      if(!Number.isFinite(rank)) continue;
      if(query&&group.entryPlace&&terms.some(term=>atlasTermRank(term,query)===0)) represented.add(group.entryPlace);
      entries.push({node:groupDirectoryLink(id,group),rank});
      groupCount++;
    }
  }
  for(const {id,group,member,terms} of groupDirectoryMembers){
    if(!query&&(category.value==='all'||category.value==='site'&&member.directoryUnderGroup)) continue;
    if(category.value!=='all'&&!memberCategories(member).includes(category.value)) continue;
    const rank=order?order.get(member.id):atlasSearchRank(member.label,terms,query);
    if(Number.isFinite(rank)) entries.push({node:groupDirectoryLink(id,group,member),rank});
  }
  for(const [id,[name]] of Object.entries(places)){
    if(category.value!=='all'&&!landmarkCategories[id].includes(category.value)) continue;
    const rank=order?order.get(id):atlasSearchRank(name,localPlaceTerms[id],query,catalogAdditions[id]?.formerName);
    if(!Number.isFinite(rank)) continue;
    items.push({id,rank});
    // In browsing mode a group represents its members. In a search only hide duplicate entry points.
    if((!query&&showGroups&&groupedDirectoryPlaces.has(id))||represented.has(id)) continue;
    entries.push({node:makeButton(id,'directory'),rank});
  }
  if(query){
    const byRank=(a,b)=>a.rank-b.rank;
    items.sort(byRank);
    entries.sort(byRank);
  }
  placeCount.textContent=groupCount?'找到 '+entries.length+' 条结果':'找到 '+entries.length+' 处地标';
  searchClear.hidden=!placeQuery.value;
  searchEmpty.hidden=Boolean(entries.length);
  stopList.replaceChildren(...entries.map(entry=>entry.node));
  const homePins=['gongga','tiger','milk','kawagebo','salt','bing'];
  const featured=category.value==='all'&&!query?items.filter(({id})=>homePins.includes(id)):items.slice(0,24);
  pinHost.replaceChildren(...featured.map(({id})=>makeButton(id,'pin')));
  queueRender();
}

let directoryComposing=false;
placeQuery.addEventListener('compositionstart',()=>{directoryComposing=true;});
placeQuery.addEventListener('compositionend',()=>{directoryComposing=false;});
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
  if(!directoryComposing) stopList.firstElementChild?.click();
});
placeQuery.addEventListener('keydown',event=>{
  if(event.isComposing||directoryComposing||event.keyCode===229) return;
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
