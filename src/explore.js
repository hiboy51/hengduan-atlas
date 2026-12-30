// Keep the map and the reader's original directory untouched while the sheet is open.
const exploreTrigger=root.querySelector('.head [data-mode="places"]');
const exploreDialog=document.createElement('dialog');
exploreDialog.id='atlas-explore';
exploreDialog.setAttribute('aria-labelledby','explore-heading');
exploreDialog.innerHTML=`
  <header>
    <h2 id="explore-heading">探索山河</h2>
    /* @include-line src/illustrations/theme-ridge.svg */
    <button type="button" data-dismiss>关闭<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3 3 10 10M13 3 3 13"/></svg></button>
  </header>
  <form role="search">
    <svg class="search-mark" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/></svg>
    <input type="search" maxlength="100" aria-label="搜索地标、游线或主题" enterkeyhint="search" placeholder="地名、拼音或首字母" autocomplete="off">
    <button type="button" data-clear hidden>清除</button>
  </form>
  <div class="explore-scroll">
    <div class="explore-tools">
      <button type="button" data-photo-toggle aria-controls="explore-photos" aria-expanded="false">实拍筛选</button>
      <button type="button" data-photo-clear aria-label="清空实拍筛选" hidden>清空筛选</button>
    </div>
    <div id="explore-photos" hidden></div>
    <nav class="explore-trails" aria-label="目的地、游线与主题"></nav>
    <div class="explore-types" aria-label="地标分类" role="group"></div>
    <div class="explore-summary">
      <span role="status"></span>
      <button type="button" data-stops-toggle aria-expanded="false" aria-controls="atlas-stops" hidden></button>
      <button type="button" data-reset>返回分类</button>
    </div>
    <div class="explore-results" id="atlas-stops"></div>
    <details><summary>图片来源与许可 · 版面裁切</summary></details>
  </div>`;
root.append(exploreDialog);
exploreTrigger.setAttribute('aria-controls',exploreDialog.id);
exploreTrigger.setAttribute('aria-haspopup','dialog');
exploreTrigger.setAttribute('aria-expanded','false');
const exploreInput=exploreDialog.querySelector('input');
const exploreScroll=exploreDialog.querySelector('.explore-scroll');
const exploreList=exploreDialog.querySelector('.explore-results');
const exploreTypes=exploreDialog.querySelector('.explore-types');
const exploreClear=exploreDialog.querySelector('[data-clear]');
const exploreReset=exploreDialog.querySelector('[data-reset]');
const stopToggle=exploreDialog.querySelector('[data-stops-toggle]');
const exploreLabels={all:'全部',...Object.fromEntries(Object.entries(types).map(([id,[name]])=>[id,id==='lake'?'湖泊':name])),cluster:groupKindLabel};
const exploreCovers={site:'tiger',peak:'kawagebo',lake:'five-flower-lake',ice:'hailuo',pass:'zheduo-pass',viewpoint:'feilai-view',town:'liuku',cluster:'jiuzhai-shuzheng'};
let exploreKind='all';
let exploreBrowse=false;
let explorePhoto=null;
let shortTrail=null;
let trailOrigin=null;
let lastExplore=null;
let freshExplore=false;

// Both exits open the existing dialog. Browsing other options is reversible
// until the reader actually chooses a new destination.
function explorationExit(host){
  const nav=document.createElement('nav');
  nav.className='exploration-exit';
  nav.setAttribute('aria-label','重新出发');
  for(const fresh of [false,true]){
    const button=document.createElement('button');
    button.type='button';
    button.dataset.exploreExit=fresh?'fresh':'resume';
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls',exploreDialog.id);
    button.textContent=fresh?'探索其他风景':'';
    button.addEventListener('click',()=>openExplore(fresh));
    nav.append(button);
  }
  host.append(nav);
  return nav;
}
const placeExit=explorationExit(readingPanel);
const articleExit=explorationExit(columnContent);
function syncExplorationExits(){
  savedList.sync();
  placeExit.hidden=!(state.mode==='places'&&(state.place||state.group||state.preview));
  const query=lastExplore?.query.trim();
  const shortQuery=query&&Array.from(query).length>14?Array.from(query).slice(0,13).join('')+'…':query;
  const label=lastExplore?.list?'继续查看清单':query?'继续查找「'+shortQuery+'」':lastExplore?.photo?'继续筛选实拍':lastExplore?.browse?
    '继续浏览'+(lastExplore.kind==='all'?'全部地标':exploreLabels[lastExplore.kind]):'';
  for(const nav of [placeExit,articleExit]){
    const resume=nav.firstElementChild;
    // The primary action already restores these results, including scroll.
    resume.hidden=!label||Boolean(backTarget?.explore);
    resume.title=query||'';
    resume.textContent=label;
  }
}
let selectedResult=null;
let composing=false;
function resultKey(entry){
  return entry.member?'member:'+entry.id+'/'+entry.member.id:(entry.group?'group:':'place:')+entry.id;
}
const exploreEntries=Object.entries(places).map(([id,[name]])=>{
  const [area,region]=landmarkGeography[id]||[];
  const target=viewpointRelations[id]?.target;
  const subject=target&&places[target]?.[0];
  const sections=groupLinksForPlace(id).map(({member})=>atlasSearchText(member.section));
  const role=catalogAdditions[id]?.travelRole;
  const terms=[...new Set([...localPlaceTerms[id],atlasSearchText(role),atlasSearchText(region),atlasSearchText(subject),...sections])];
  return {id,name,terms,kinds:landmarkCategories[id],note:subject?'可望'+subject:role||region||area};
});
for(const {id,member,group,terms} of groupDirectoryMembers){
  exploreEntries.push({id,member,name:member.label,terms:[...terms,atlasSearchText(group.title),atlasSearchText(member.section)],kinds:memberCategories(member),note:group.title});
}
for(const {id,group,terms} of groupDirectoryEntries){
  exploreEntries.push({id,group,name:group.title,terms,kinds:['site','cluster'],note:groupKindLabel});
}

// Only catalogue spellings go into the indexes. A village must be a settlement
// named as such, not a bridge or viewpoint with a village in its address.
const exploreFilterTerms={
  village:['村庄','村寨','村子','乡村'],town:['聚居地','聚落','村镇'],
  site:['景点'],peak:['山峰'],pass:['垭口','山口'],ice:['冰川'],
  viewpoint:['观景台','观景点'],cluster:['群景'],lake:['湖泊','海子']
};
const exploreFilters=new Map();
for(const [kind,terms] of Object.entries(exploreFilterTerms)){
  for(const term of terms)for(const spelling of atlasSpellings(term)){
    if(!exploreFilters.has(spelling))exploreFilters.set(spelling,kind);
  }
}
const exploreNames=new Set();
for(const entry of exploreEntries){
  const names=entry.group?entry.terms:[entry.name,entry.name.split(' · ').at(-1)];
  for(const name of names)for(const form of atlasSpellings(atlasSearchText(name)))exploreNames.add(form);
}
function exploreStopId(entry){
  return entry.group?'group:'+entry.id:entry.member?.id||entry.id;
}
// Precompute the spellings of the small, fixed route vocabulary. Keep
// "海子" as a category when another route is supplied in the same search.
// Older searches and shared links use the former headings, including the
// route prefix in a regional list. Keep the current heading as the key.
const previousTrailParts=new Map([
  ['从镇子往湖的下游','从然乌镇向西找出水口'],
  ['从香达到甲桑卡','从香达经甲桑卡到吉多'],
  ['澜沧江下游支线','顺澜沧江南下到茨中'],
  ['回桥头向北进镇','回到桥头，往西北进镇']
]);
const exploreRoutes=[...regionalTrails,...travelTrails].flatMap(trail=>{
  const parts=new Map();
  const captions=trail.sections?.keys()||new Set(Array.from(trail.stops.values(),s=>s.caption));
  for(const caption of captions){
    if(!caption)continue;
    for(const text of atlasSpellings(atlasSearchText(caption)))parts.set(text,caption);
    for(const [old,title] of previousTrailParts){
      if(caption===title||caption.endsWith(' · '+title)){
        for(const text of atlasSpellings(atlasSearchText(caption.replace(title,old))))parts.set(text,caption);
      }
    }
  }
  const names=trail.terms||[trail.title];
  const parent=regionalTrails.find(region=>region.routes.includes(trail.title));
  const titles=parent&&!trail.title.startsWith(parent.title)?[...names,parent.title+trail.title,trail.title+parent.title]:names;
  return titles.flatMap(name=>atlasSpellings(name).map(text=>({text,trail,parts,alias:name!==trail.title})));
}).sort((a,b)=>Number(exploreFilters.has(a.text))-Number(exploreFilters.has(b.text))||
  b.text.length-a.text.length||Number(a.alias)-Number(b.alias));

function routeTerms(parts,left,right){
  // Recognize the complete spellings on either side of the route, including
  // spaced syllables and headings containing road numbers.
  const rest=left+right;
  if(!rest)return [];
  if(parts.has(rest))return [{section:parts.get(rest)}];
  if(exploreFilters.has(rest))return [{kind:exploreFilters.get(rest)}];
  for(const [word,kind] of exploreFilters){
    const part=rest.startsWith(word)?rest.slice(word.length):rest.endsWith(word)?rest.slice(0,-word.length):'';
    if(part&&parts.has(part)&&(!left||!right||word===left||word===right))return [{section:parts.get(part)},{kind}];
  }
  return null;
}
// A road number can also be an established alias of a longer journey.
// Keep its original stops and put the matching road map above them.
const roadAliases=new Map();
for(const {id,group,terms} of groupDirectoryEntries){
  if(group.road)for(const term of terms)for(const spelling of atlasSpellings(term))roadAliases.set(spelling,id);
}
function exploreSearch(value){
  const query=atlasSearchText(value);
  const whole=findTrail(query);
  let road=roadAliases.get(query);
  if(!whole)for(const word of atlasSpellings(groupKindLabel)){
    const name=query.endsWith(word)?query.slice(0,-word.length):query.startsWith(word)?query.slice(word.length):'';
    if(!roadAliases.has(name))continue;
    road=roadAliases.get(name);
    const trail=findTrail(name);
    if(trail)return {query:name,trail,road,tests:[{kind:'cluster'}],filtered:true};
    break;
  }
  if(whole||road||!query)return {query,trail:whole,road,tests:[],filtered:false};
  const named=exploreNames.has(query);
  const words=value.split(/\s+/).map(atlasSearchText).filter(Boolean);
  // A qualified road search uses its actual stops, not every place whose
  // section heading happens to mention the requested landmark.
  if(!named)for(const [name,id] of roadAliases){
    const rest=query.startsWith(name)?query.slice(name.length):query.endsWith(name)?query.slice(0,-name.length):'';
    if(!rest)continue;
    const kind=exploreFilters.get(rest);
    if(!kind){
      if(words[0]!==name&&words.at(-1)!==name)continue;
      // Keep existing route sections such as G317 另看旧垭口.
      if(!landmarkGroups[id].members.some(({place})=>
        Number.isFinite(atlasSearchRank(places[place][0],localPlaceTerms[place],rest))))continue;
    }
    return {query:name,road:id,trail:findTrail(name),tests:[{word:rest,kind}],filtered:true};
  }
  let fallback;
  for(const {text,trail,parts} of exploreRoutes){
    const i=query.indexOf(text);
    if(i<0)continue;
    const left=query.slice(0,i),right=query.slice(i+text.length);
    const tests=routeTerms(parts,left,right);
    if(tests&&(!named||tests.some(test=>test.kind==='cluster'))){
      const selected=tests.find(test=>test.section);
      const section=trail.sections?.get(selected?.section);
      if(section)selected.section=section.part;
      return {query,trail:section?.route||trail,tests,filtered:true};
    }
    if(named||fallback||left&&right)continue;
    // Unrecognized fragments require a real word boundary. A partial
    // pinyin match inside a longer place name must never activate a route.
    let n=0;
    const offset=left?left.length:text.length;
    for(let k=0;k<words.length-1;k++){
      n+=words[k].length;
      if(n===offset)fallback={trail,words:left?words.slice(0,k+1):words.slice(k+1)};
    }
  }
  if(named)return {query,tests:[],filtered:false};
  const terms=fallback?.words||(exploreFilters.has(query)?[query]:words);
  const tests=terms.map(word=>{
    const short=!fallback&&terms.length===1&&/^[a-z]{1,3}$/.test(word);
    return {word,kind:short?null:exploreFilters.get(word)};
  });
  return {query,trail:fallback?.trail,tests,filtered:tests.some(test=>test.kind)};
}

function matchesExploreTerm(entry,stop,{word,kind,section}){
  if(section)return stop.caption===section;
  if(kind==='village'){
    if(!entry.kinds.includes('town'))return false;
    const names=[entry.name,...(entry.member?.aliases||catalogAdditions[entry.id]?.aliases||[])];
    return names.some(name=>/[村寨](?:$|）| · )/.test(name))&&!/[乡镇]$/.test(entry.name);
  }
  if(kind)return entry.kinds.includes(kind);
  return Number.isFinite(atlasSearchRank(entry.name,entry.terms,word))||
    Boolean(stop?.caption&&Number.isFinite(atlasTermRank(atlasSearchText(stop.caption),word)));
}
function exploreMatches({query,trail,road,tests,filtered},kind='all',photo=null){
  const hits=[];
  let otherHits=0;
  const along=road&&!tests.some(t=>t.kind==='cluster')&&
    (filtered||photo||!['all','cluster'].includes(kind));
  const members=along&&landmarkGroups[road].members;
  for(const entry of exploreEntries){
    let rank,stop;
    if(members){
      rank=members.findIndex(m=>m.place===exploreStopId(entry));
      if(rank<0||!tests.every(t=>matchesExploreTerm({...entry,terms:localPlaceTerms[entry.id]},null,t)))continue;
      stop={index:rank,caption:members[rank].section};
    }else if(trail||filtered){
      stop=entry.group&&entry.id===road?{index:-1,caption:entry.group.road}:trail?.stops.get(exploreStopId(entry));
      if(trail&&!stop)continue;
      if(!tests.every(test=>matchesExploreTerm(entry,stop,test)))continue;
      rank=stop?.index??0;
    }else{
      rank=entry.group?groupSearchRank(entry.id,entry.group,entry.terms,query)
        :atlasSearchRank(entry.name,entry.terms,query,catalogAdditions[entry.id]?.formerName);
      if(entry.id===road||entry.id==='seda-town'&&atlasTermRank('色达',query)===0)rank=0;
      if(!Number.isFinite(rank)&&tests.length>1&&tests.every(test=>matchesExploreTerm(entry,null,test)))rank=6;
      if(!Number.isFinite(rank))continue;
    }
    if(photo&&!photoMatches(entry,photo))continue;
    if(kind!=='all'&&!entry.kinds.includes(kind)){otherHits++;continue;}
    hits.push({entry,rank,stop});
  }
  if(query)hits.sort((a,b)=>a.rank-b.rank);
  return {hits,otherHits};
}

// A direct lookup or a filter always searches the whole journey. Old shared
// addresses keep their original list. Only an explicit short view opts in.
function mainStops(search,kind,photo){
  return kind==='all'&&!photo&&!search.road&&!search.tests.length&&search.trail&&journeyGuide.stops[search.trail.key];
}
// Links carry only known route keys, category names and section headings.
// Free-form input and the map behind the dialog stay in this tab's history.
function exploreRoute(){
  if(!exploreDialog.open)return null;
  const search=exploreSearch(exploreInput.value),{trail,tests}=search;
  if(!trail&&(!explorePhoto||exploreInput.value.trim()))return null;
  const route=new URLSearchParams(trail?{trail:trail.key}:{});
  if(search.road)route.set('road',search.query);
  if(trail&&shortTrail===trail.key&&mainStops(search,exploreKind,explorePhoto))route.set('stops','main');
  for(const {kind,section} of tests){
    if(kind&&!route.has('filter'))route.set('filter',kind);
    else if(section&&!route.has('part'))route.set('part',section);
    else return null;
  }
  if(exploreKind!=='all')route.set('category',exploreKind);
  if(explorePhoto){
    route.set('photo',explorePhoto.role);
    route.set('media',explorePhoto.media);
  }
  return '#'+route;
}
function sharedExplore(route){
  if(['topic','place','group','preview','view','range','river','story','article'].some(key=>route.has(key)))return null;
  const trail=[...travelTrails,...regionalTrails].find(item=>item.key===route.get('trail'));
  const photo=photoSelection(route.get('photo'),route.get('media'));
  if(!trail&&(route.has('trail')||!photo))return null;
  const category=route.get('category'),filter=route.get('filter');
  const part=route.get('part')?.split(' · ').map(name=>previousTrailParts.get(name)||name).join(' · ');
  const road=route.get('road');
  const terms=trail?[roadAliases.has(road)&&findTrail(road)===trail?road:trail.title]:[];
  if(trail&&part&&(trail.sections?.has(part)||Array.from(trail.stops.values()).some(s=>s.caption===part)))terms.push(part);
  if(trail&&Object.hasOwn(exploreFilterTerms,filter))terms.push(exploreFilterTerms[filter][0]);
  const shortTrail=route.get('stops')==='main'&&trail&&journeyGuide.stops[trail.key]&&
    !category&&!photo&&terms.length===1?trail.key:null;
  return {query:terms.join(' '),kind:Object.hasOwn(exploreLabels,category)?category:'all',photo,browse:true,scroll:0,shortTrail};
}
function exploreSnapshot(){
  if(!exploreDialog.open) return null;
  return {fresh:freshExplore,selected:selectedResult,query:exploreInput.value,kind:exploreKind,
    shortTrail,trailOrigin,moreTrails:!otherTrails.hidden,
    photo:explorePhoto,photoOpen:!photoOptions.hidden,browse:exploreBrowse,...savedList.snapshot()};
}
function restoreExplore(saved){
  if(!saved||mapView.hidden){
    if(exploreDialog.open){
      if(!freshExplore) lastExplore=exploreSnapshot();
      uiMotion.stop();
      exploreDialog.close();
      savedList.close();
      if(document.activeElement===document.body) exploreTrigger.focus({preventScroll:true});
      composing=false;
    }
    syncExplorationExits();
    exploreTrigger.setAttribute('aria-expanded','false');
    return;
  }
  freshExplore=Boolean(saved.fresh);
  selectedResult=saved.selected||null;
  exploreInput.value=saved.query;
  exploreKind=saved.kind;
  exploreBrowse=saved.browse;
  shortTrail=saved.shortTrail||null;
  trailOrigin=saved.trailOrigin||null;
  showOtherTrails(Boolean(saved.moreTrails));
  explorePhoto=photoSelection(saved.photo?.role,saved.photo?.media);
  photoOptions.hidden=!saved.photoOpen;
  savedList.prepare(saved);
  renderExplore();
  if(!exploreDialog.open){
    exploreDialog.showModal();
    uiMotion.explore();
  }
  exploreTrigger.setAttribute('aria-expanded','true');
  savedList.restore(saved);
  const previous=!saved.list&&(exploreList.querySelector('[aria-current=true]')||
    trailNav.querySelector('[aria-current=true]'));
  if(previous){
    const row=previous.getBoundingClientRect(),list=exploreScroll.getBoundingClientRect();
    if(row.top<list.bottom&&row.bottom>list.top) previous.focus({preventScroll:true});
  }
}
// Both search results and nearby links open the same camera and map route.
// Only the dialog should replace the remembered search selection.
function openExploreDestination(entry,kind,continuation=null){
  if(entry.member||entry.group){
    const detail=Boolean(entry.member&&!entry.member.target);
    const view=detail&&!continuation&&passSaddles[entry.member.id]?'saddle':null;
    openLandmarkGroup(entry.id,entry.member?.id,detail,null,detail?continuation:null,view);
    return;
  }
  const view=kind==='pass'?'saddle':kind==='viewpoint'?'viewpoint':null;
  const preserve=!viewpointRelations[entry.id]&&!Object.hasOwn(passSaddles,entry.id)&&entry.id!=='five-flower-lake';
  showPlace(entry.id,preserve?{yaw:camera.yaw,angle:camera.angle}:null,view);
}
function visitExplore(entry){
  selectedResult=resultKey(entry);
  navigateAtlas(()=>{
    freshExplore=false;
    restoreExplore(null);
    openExploreDestination(entry,exploreKind);
  });
}
const photoToggle=exploreDialog.querySelector('[data-photo-toggle]');
const photoClear=exploreDialog.querySelector('[data-photo-clear]');
const photoOptions=exploreDialog.querySelector('#explore-photos');
function syncPhotoOptions(){
  const {role='any',media}=explorePhoto||{};
  photoToggle.setAttribute('aria-expanded',String(!photoOptions.hidden));
  photoToggle.textContent=explorePhoto?
    [role!=='any'&&photoRoles[role],photoMedia[media]].filter(Boolean).join(' · '):'实拍筛选';
  photoToggle.setAttribute('aria-label',explorePhoto?'实拍筛选，'+photoToggle.textContent:'实拍筛选');
  photoClear.hidden=!explorePhoto;
  for(const option of photoOptions.querySelectorAll('button')){
    option.setAttribute('aria-pressed',String(option.dataset.role===role||
      Boolean(media&&option.dataset.media===media)));
  }
}
for(const [dimension,label,options] of [['role','照片',photoRoles],['media','查看',photoMedia]]){
  const group=document.createElement('div'),title=document.createElement('span');
  group.setAttribute('role','group');
  group.setAttribute('aria-label',label);
  title.textContent=label;
  group.append(title);
  for(const [key,name] of Object.entries(options)){
    const button=document.createElement('button');
    button.type='button';
    button.dataset[dimension]=key;
    button.textContent=name;
    button.addEventListener('click',()=>{
      if(button.getAttribute('aria-pressed')==='true')return;
      explorePhoto={role:'any',media:'inline',...explorePhoto,[dimension]:key};
      shortTrail=null;
      renderExplore();
      saveNavigationSnapshot();
    });
    group.append(button);
  }
  photoOptions.append(group);
}
photoToggle.addEventListener('click',()=>{
  photoOptions.hidden=!photoOptions.hidden;
  syncPhotoOptions();
  saveNavigationSnapshot();
});
photoClear.addEventListener('click',()=>{
  explorePhoto=null;
  photoOptions.hidden=true;
  renderExplore();
  photoToggle.focus({preventScroll:true});
  saveNavigationSnapshot();
});
function renderExplore(){
  const search=exploreSearch(exploreInput.value),{query}=search;
  const browsing=exploreBrowse||Boolean(query)||Boolean(explorePhoto);
  syncPhotoOptions();
  exploreClear.hidden=!exploreInput.value;
  exploreDialog.classList.toggle('explore-browsing',browsing);
  trailNav.hidden=browsing;
  exploreDialog.querySelector('.explore-scroll > details').hidden=browsing;
  for(const button of exploreTypes.children){
    if(button.dataset.kind==='all')button.hidden=!browsing;
    button.setAttribute('aria-pressed',String(browsing&&button.dataset.kind===exploreKind));
  }
  exploreList.replaceChildren();
  exploreScroll.scrollTop=0;
  const status=exploreDialog.querySelector('[role=status]');
  exploreReset.textContent=browsing?'返回分类':'全部地标';
  stopToggle.hidden=true;
  for(const [entry,button] of classicButtons){
    if(!browsing&&resultKey(entry)===selectedResult)button.setAttribute('aria-current','true');
    else button.removeAttribute('aria-current');
  }
  if(!browsing){
    status.textContent='';
    return;
  }
  const {hits,otherHits}=exploreMatches(search,exploreKind,explorePhoto);
  const main=mainStops(search,exploreKind,explorePhoto);
  const compact=main&&shortTrail===search.trail.key;
  const keep=compact?new Set(main.split(' ')):null;
  if(main){
    stopToggle.hidden=false;
    stopToggle.setAttribute('aria-expanded',String(!compact));
    stopToggle.textContent=compact?'查看全部 '+hits.length+' 处':'只看主要站点';
  }
  status.textContent=hits.length?'找到 '+hits.length+' 条结果':'没找到结果';
  if(keep)status.textContent='主要站点 · '+keep.size+' 处';
  if(!hits.length){
    if(explorePhoto&&(exploreKind==='cluster'||search.tests.some(test=>test.kind==='cluster'))){
      exploreList.textContent='实拍按地标收录。清空实拍筛选，就能查看群景。';
    }else if((query||explorePhoto)&&otherHits){
      const retry=document.createElement('button');
      retry.type='button';
      retry.textContent=(query?'在全部分类中搜索「'+exploreInput.value+'」':'查看全部分类')+' · '+otherHits+' 条';
      retry.addEventListener('click',()=>exploreTypes.querySelector('[data-kind=all]').click());
      exploreList.append(retry);
    }else exploreList.textContent=explorePhoto?'换个筛选条件，或清空实拍筛选再试。':'换个地名、别名或拼音首字母再试。';
  }
  for(const {entry,stop} of hits){
    if(keep&&!keep.has(exploreStopId(entry)))continue;
    const row=document.createElement('button');
    if(resultKey(entry)===selectedResult) row.setAttribute('aria-current','true');
    row.type='button';
    row.dataset.destination=entry.member?.id||entry.id;
    const name=document.createElement('strong'),caption=document.createElement('small');
    // Keep the place name verbatim, but let the distinctive part stand out
    // when several results share the same valley or mountain.
    const split=entry.name.lastIndexOf(' · ');
    if(split!==-1){
      const region=document.createElement('span');
      region.textContent=entry.name.slice(0,split+3);
      name.append(region,entry.name.slice(split+3));
    }else name.textContent=entry.name;
    const kind=exploreKind==='all'?entry.kinds[0]:exploreKind;
    caption.textContent=keep&&stop?.caption?(journeyGuide.cues[exploreStopId(entry)]||stop.caption):
      entry.group&&stop?[stop.caption,groupKindLabel,entry.group.members.length+' 处'].filter(Boolean).join(' · '):
      kind==='cluster'?entry.group.members.length+' 处地标':[stop?.caption||exploreLabels[kind],stop?.caption?.startsWith('望')?exploreLabels[kind]:entry.note].filter(Boolean).join(' · ');
    row.append(name,caption);
    row.addEventListener('click',()=>visitExplore(entry));
    exploreList.append(row);
  }
}
/* @include src/guide.js */
for(const [kind,label] of Object.entries(exploreLabels)){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.kind=kind;
  if(kind!=='all'){
    const count=document.createElement('small');
    count.className='category-size';
    count.textContent=exploreEntries.filter(entry=>entry.kinds.includes(kind)).length+' 项';
    count.setAttribute('aria-hidden','true');
    button.append(count);
  }
  /* @web */
  const photo=landmarkPhotographs[exploreCovers[kind]]||satellitePlate(exploreCovers[kind]);
  /* @end-web */
  /* @mobile const key=exploreCovers[kind];
  const photo=offlineMissingPhoto(key)?null:landmarkPhotographs[key]||satellitePlate(key); */
  if(photo){
    const image=document.createElement('img');
    image.alt=photo.alt;
    image.setAttribute('aria-hidden','true');
    image.loading='lazy';
    image.src=photo.src;
    button.append(image);
    const credit=document.createElement('div');
    const attribution=photo.satellite?'卫星图 · '+photo.author:
      photo.author+' · '+photoSourceLabel(photo)+' · '+photo.takenOn+photoCopyNote(photo);
    for(const [caption,url] of [[label+' · '+attribution,photo.url],[photo.license,photo.licenseUrl]]){
      const link=document.createElement('a');
      link.textContent=caption;
      /* @web */
      link.href=url;
      link.target='_blank';
      link.rel='noopener noreferrer';
      /* @end-web */
      /* @mobile offlineCredit(link,url); */
      credit.append(link,' ');
    }
    exploreDialog.querySelector('details').append(credit);
  }
  const name=document.createElement('span');
  name.textContent=label;
  button.append(name);
  button.addEventListener('click',()=>{
    const change=exploreKind!==kind||!exploreBrowse;
    exploreKind=kind;
    exploreBrowse=true;
    shortTrail=null;
    renderExplore();
    if(change) uiMotion.category(false);
    scheduleNavigationSnapshot();
  });
  exploreTypes.append(button);
}
function openExplore(fresh=false){
  if(mapView.hidden||exploreDialog.open) return;
  saveNavigationSnapshot();
  restoreExplore(!fresh&&lastExplore?lastExplore:{fresh,query:'',kind:'all',browse:false,scroll:0});
  navigationDepth++;
  const snapshot=navigationSnapshot();
  history.pushState({atlas:snapshot},'',snapshot.route);
}
function dismissExplore(){
  if(navigationDepth)return history.back();
  // A shared trail opened in a new tab has no preceding atlas entry.
  restoreExplore(null);
  saveNavigationSnapshot();
  labelReturnButtons();
}
exploreTrigger.addEventListener('click',event=>{
  event.stopImmediatePropagation();
  openExplore();
},true);
exploreDialog.addEventListener('keydown',event=>{
  if(composing||event.isComposing||event.altKey||event.ctrlKey||event.metaKey)return;
  const row=event.target.closest('[data-destination]');
  if(row&&(event.key==='Home'||event.key==='End')){
    event.preventDefault();
    (event.key==='Home'?exploreList.firstElementChild:exploreList.lastElementChild).focus();
    return;
  }
  const next=event.key==='ArrowDown'?(row?row.nextElementSibling:
    event.target===exploreInput&&exploreList.querySelector('[data-destination]')):
    event.key==='ArrowUp'&&row&&(row.previousElementSibling||exploreInput);
  if(next){event.preventDefault();next.focus();}
});
exploreInput.addEventListener('compositionstart',()=>{composing=true;});
exploreInput.addEventListener('compositionend',()=>{
  composing=false;
  shortTrail=null;
  trailOrigin=null;
  renderExplore();
  scheduleNavigationSnapshot();
});
exploreInput.addEventListener('input',event=>{
  if(composing||event.isComposing) return;
  uiMotion.stop();
  shortTrail=null;
  trailOrigin=null;
  renderExplore();
  scheduleNavigationSnapshot();
});
exploreClear.addEventListener('click',()=>{
  exploreInput.value='';
  shortTrail=null;
  trailOrigin=null;
  renderExplore();
  exploreInput.focus();
  scheduleNavigationSnapshot();
});
exploreReset.addEventListener('click',()=>{
  const origin=trailOrigin;
  shortTrail=null;
  trailOrigin=null;
  exploreBrowse=!exploreDialog.classList.contains('explore-browsing');
  explorePhoto=null;
  photoOptions.hidden=true;
  exploreKind='all';
  exploreInput.value='';
  renderExplore();
  uiMotion.category(!exploreBrowse);
  if(origin&&!exploreBrowse){
    exploreScroll.scrollTop=origin.scroll;
    const route=[...trailNav.querySelectorAll('[data-trail]')].find(n=>n.dataset.trail===origin.title);
    route?.focus({preventScroll:true});
    route?.scrollIntoView({block:'nearest',behavior:'instant'});
  }
  scheduleNavigationSnapshot();
});
exploreDialog.querySelector('form').addEventListener('submit',event=>{
  event.preventDefault();
  if(!composing) exploreList.querySelector('[data-destination]')?.click();
});
exploreScroll.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
exploreDialog.addEventListener('cancel',event=>{
  event.preventDefault();
  dismissExplore();
});
exploreDialog.querySelector('[data-dismiss]').addEventListener('click',dismissExplore);
exploreDialog.addEventListener('click',event=>{
  if(event.target!==exploreDialog) return;
  const rect=exploreDialog.getBoundingClientRect();
  if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom) dismissExplore();
});
