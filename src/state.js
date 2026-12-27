// The URL identifies the destination. History state restores the view at that destination.
let navigationInProgress=false;
let navigationSaveTimer;
let navigationDepth=0;
// Sibling ranges and rivers share the overview they were opened from.
let overviewDepth=null;
// A dialog and the article beneath it can have the same URL. Keep a small
// description of the screen we left, never a recursive chain of snapshots.
let backTarget=null;
let lastGroupMember=null;
const mapReturn=root.querySelector('[data-place-return]');
const overviewReturn=root.querySelector('[data-nav-overview]');
const contextNavigation=mapReturn.parentElement;
const mobileReturn=root.querySelector('.mobile-place-rail [data-place-directory]');
const mobileTopic=root.querySelector('.mobile-place-rail [data-mode=columns]');
const narrowNavigation=matchMedia('(max-width:365px)');
function geographicFocus(){
  return ridgeMapScene()&&Boolean(state.ridge||state.indexRiver);
}
function navigationPlaceName(id){
  return places[id][0].split(' · ').at(-1).replace(/观景台$/,'');
}
function currentDestination(){
  if(exploreDialog.open&&savedList.active())return {explore:true,name:'我的清单'};
  if(exploreDialog.open) return {explore:true,name:exploreInput.value.trim()?'搜索结果':explorePhoto?'实拍筛选':exploreBrowse?'地标列表':'探索'};
  if(!columnView.hidden) return columnArticle?{name:'正文',article:columnArticle,section:columnSection}:{name:'专题目录',directory:true};
  const scope=state.placeContext?'全局位置':'';
  if(state.group) return {name:(selectedGroupMember()?.label||groupDestination(state.group))+scope,group:state.group,member:state.groupMember};
  if(state.place) return {name:navigationPlaceName(state.place)+scope};
  if(state.preview) return {name:state.preview.name};
  if(state.mode==='places') return {name:'地标目录'};
  if(state.ridge) return {name:rangeSegment()?.name||mountainRanges[state.ridge].name.split('—').at(-1)};
  if(state.indexRiver) return {name:principalRivers.find(([id])=>id===state.indexRiver)[1]};
  return {name:{overview:'总览',relief:'地势',rivers:'三江并流'}[state.story]};
}
function primaryLabel(){
  if(navigationDepth){
    if(!columnView.hidden&&backTarget?.article&&backTarget.article===columnArticle){
      return backTarget.section?'回第'+backTarget.section+'节':'回文章';
    }
    return '回'+(backTarget?.name||'上一页');
  }
  if(!columnView.hidden) return state.place?'看'+navigationPlaceName(state.place):'地图导览';
  if(geographicFocus()) return rangeSegment()?.parent||'总览';
  return state.place||state.preview||state.group?'地标目录':'地图导览';
}
function setPrimary(button,visible){
  button.hidden=!visible;
  button.toggleAttribute('data-primary-back',visible);
  if(!visible) return;
  const text=primaryLabel();
  let label=text;
  if(narrowNavigation.matches){
    label=({'回搜索结果':'回搜索','地标目录':'目录','回专题目录':'回专题','回地标目录':'回目录'})[text]||text;
    if(label.startsWith('回')&&label.length>4) label=label.slice(1);
  }
  button.textContent=label;
  button.setAttribute('aria-label',text);
  button.toggleAttribute('data-direct',!navigationDepth);
  button.toggleAttribute('data-directory-link',!navigationDepth&&text==='地标目录');
}
function syncOverviewReturn(){
  const compact=compactSection.matches;
  const focus=geographicFocus()&&columnView.hidden;
  const placesView=state.mode==='places'&&columnView.hidden;
  const onMap=focus&&compact&&mapView.dataset.mobileView!=='reading';
  const target=onMap?mapIntro:contextNavigation;
  if(overviewReturn.parentElement!==target) target.prepend(overviewReturn);
  setPrimary(overviewReturn,focus);
  setPrimary(mapReturn,placesView&&!compact);
  setPrimary(mobileReturn,placesView&&compact);
  mobileTopic.textContent=narrowNavigation.matches?'专题':'专题专栏';
}
function labelReturnButtons(){
  syncOverviewReturn();
  setPrimary(journalBack,!columnView.hidden);
  journalIndex.hidden=!columnArticle||Boolean(backTarget?.directory);
  syncGroupUI();
  syncExplorationExits();
}
narrowNavigation.addEventListener('change',labelReturnButtons);

function atlasRoute(){
  const route=new URLSearchParams();
  if(!columnView.hidden) return columnRoute(columnTopic,columnArticle,columnSection);
  if(state.group) return groupHash(state.group,state.groupMember,state.groupDetail,state.groupDirection);
  if(state.mode==='places'){
    if(state.preview) route.set('preview',state.preview.id);
    else if(state.place){
      route.set('place',state.place);
      if(state.passView&&state.passView!==passViewFor(state.place)) route.set('view',state.passView);
      if(!state.passView&&!state.placeRelation&&Object.hasOwn(viewpointRelations,state.place)) route.set('view','photo');
    }
    else {
      route.set('view','places');
      if(category.value!=='all') route.set('category',category.value);
      if(placeQuery.value.trim()) route.set('q',placeQuery.value.trim());
    }
  }else{
    route.set('story',state.story);
    if(state.ridge) route.set('range',state.ridge);
    if(rangeSegment()) route.set('segment',state.rangeSegment);
    if(state.indexRiver){
      route.set('river',state.indexRiver);
      if(state.reach) route.set('reach',state.reach);
    }
  }
  return '#'+route.toString();
}

function mapSceneKey(map){
  if(map.mode==='story') return JSON.stringify(['story',map.story,map.ridge,map.ridge&&map.rangeSegment,map.indexRiver,map.reach,Boolean(map.extent)]);
  if(map.group) return JSON.stringify(['group',map.group,map.groupMember,Boolean(map.groupDetail),Boolean(map.groupDirection),currentPlaceScale(map)]);
  if(map.place) return JSON.stringify(['place',map.place,currentPlaceScale(map),Boolean(map.placeRelation),map.passView]);
  if(map.preview) return JSON.stringify(['preview',map.preview.id]);
  return 'directory';
}

function currentMapPose(){
  // Automatic travel belongs to its destination. A gesture cancels the
  // flight, so snapshots then follow the reader's live camera instead.
  return {camera:{...(flight?.savedPose||flight?.to||camera)},vertical:flight?.toVertical??vertical};
}

// Map links are recreated when the reader returns. A section can point to
// the same place as another section, so retain both parts of the origin.
function readingLinkKey(node){
  if(!node) return null;
  if(node===columnExample) return 'example';
  if(node.matches('.trip-article')) return 'article';
  if(node.dataset.tripTarget) return (node.closest('.column-section')?.id||'place')+':'+node.dataset.tripTarget;
  if(node.dataset.groupSelect) return 'group:'+node.dataset.groupSelect;
  if(node.dataset.nearby) return 'nearby:'+node.dataset.nearby;
  return null;
}
function restoreReadingLink(key){
  if(!key||exploreDialog.open) return;
  const pane=columnView.hidden?readingPanel:columnView;
  if(pane.inert) return;
  const link=Array.from(pane.querySelectorAll('a,button')).find(node=>readingLinkKey(node)===key);
  if(!link) return;
  const bounds=pane.getBoundingClientRect(),box=link.getBoundingClientRect();
  if(box.height&&box.top<bounds.bottom&&box.bottom>bounds.top) link.focus({preventScroll:true});
}

function navigationSnapshot(){
  const background=atlasRoute(),trail=exploreRoute();
  return {
    ...(routePack?{pack:routePack.version}:{}),
    ...atlasPhotoViewer.snapshot(),
    route:trail||background,background:trail?background:null,depth:navigationDepth,overviewDepth,backTarget,lastGroupMember,
    sheet:root.dataset.sheet,explore:exploreSnapshot(),lastExplore,
    journalScroll:columnView.scrollTop,longRead:root.hasAttribute('data-long-read'),readingLink:readingLinkKey(document.activeElement),
    map:flight?.locatorReset?{...state,locatorLayout:null}:{...state},...currentMapPose(),
    sketch:overviewScene()&&!sectionPanel.hidden,mobileView:mapView.dataset.mobileView,
    query:placeQuery.value,category:category.value,
    topic:columnTopic,article:columnArticle,
    scroll:{window:atlasScrollTop(),panel:pendingPanelScroll??readingPanel.scrollTop,list:stopList.scrollTop}
  };
}

function saveNavigationSnapshot(){
  clearTimeout(navigationSaveTimer);
  if(navigationInProgress) return;
  const snapshot=navigationSnapshot();
  history.replaceState({atlas:snapshot},'',snapshot.route);
}

function scheduleNavigationSnapshot(){
  if(navigationInProgress) return;
  clearTimeout(navigationSaveTimer);
  navigationSaveTimer=setTimeout(saveNavigationSnapshot,180);
}

function navigateAtlas(apply,replace=false){
  if(navigationInProgress) return apply();
  const origin=document.activeElement;
  const keyboard=origin?.matches(':focus-visible')&&(exploreDialog.open||stopList.contains(origin)||readingLinkKey(origin));
  saveNavigationSnapshot();
  const source=visibleMapDeparture();
  const previous=atlasRoute();
  const destination=currentDestination();
  const previousPage=uiMotion.key();
  const previousSound=soundDestination();
  if(!exploreDialog.open&&previous.startsWith('#view=places')){
    lastExplore={query:placeQuery.value,kind:category.value,browse:true,scroll:0};
  }
  navigationInProgress=true;
  try{
    apply();
  }finally{
    navigationInProgress=false;
  }
  const route=atlasRoute();
  if(!geographicFocus()) overviewDepth=null;
  else if(previous==='#story=overview'&&!history.state?.atlas?.explore) overviewDepth=navigationDepth;
  if(!exploreDialog.open)atlasSound.enter(previousSound,soundDestination());
  if(source&&!mapView.hidden&&!scene.inert&&source.key!==mapSceneKey(state)){
    if(source.group&&(state.group===source.group||state.groupReturn?.id===source.group)) prepareGroupFlight();
    if(flight&&source.regional&&ridgeMapScene()) flight.regionalApproach=true;
    retainDeparture(source.terrain);
  }
  if(previous!==route||(history.state?.atlas?.explore&&!exploreSnapshot())){
    if(!replace){
      backTarget=destination;
      navigationDepth++;
    }
    if(!state.group||destination.group!==state.group) lastGroupMember=null;
    labelReturnButtons();
    if(keyboard&&columnView.hidden&&state.mode==='places'&&(state.place||state.group)){
      const heading=compactSection.matches?root.querySelector('#ha-mobile-place-type'):title;
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
    }
    if(replace) saveNavigationSnapshot();
    else history.pushState({atlas:navigationSnapshot()},'',route);
  }else{
    saveNavigationSnapshot();
  }
  uiMotion.changed(previousPage);
}

function returnToOverview(){
  if(!columnView.hidden||!geographicFocus()) return showStory('overview');
  const steps=navigationDepth-overviewDepth;
  if(Number.isInteger(overviewDepth)&&overviewDepth>=0&&steps>0&&steps<history.length){
    saveNavigationSnapshot();
    overviewReturn.disabled=true;
    history.go(-steps);
    return;
  }
  // Shared links and expired history may have no parent. Stay in the atlas and
  // avoid adding an overview → focus → overview loop on Back.
  navigateAtlas(()=>showStory('overview'),true);
}

function atlasBack(){
  if(navigationDepth>0){
    saveNavigationSnapshot();
    history.back();
  }else if(!columnView.hidden){
    if(state.place) showPlace(state.place);
    else showStory('overview');
  }else if(geographicFocus()){
    if(rangeSegment()) navigateAtlas(()=>showMountainRange(state.ridge),true);
    else returnToOverview();
  }else if(state.preview||state.place||state.group){
    showPlace(null);
  }else{
    showStory('overview');
  }
}

// Old copies of the atlas can still share chapter and section URLs. Resolve
// them before selecting a background map or restoring an obsolete scroll offset.
function readingDestination(route){
  const topic=compatibleTopic(route.get('topic'));
  if(!topic&&!routePack) return route;
  const id=route.get('article'),section=route.get('section');
  const story=(key,part)=>articlesById.has(key)?new URLSearchParams(columnRoute(articlesById.get(key).topic,key,part).slice(1)):route;
  switch(id){
    case 'what-is-hengduan':return story('lakes-and-pools',3);
    case 'mountains-rise-rivers-cut':return story('river-capture-evidence',4);
    case 'lancang-confluence':return story('jiegu-valleys',section==='1'?2:3);
    case 'anatomy-of-a-pass':return story('banda-road',3);
    case 'mountain-biodiversity':return story('pedicularis-buzz',1);
    case 'how-to-read-snowline':return story('hailuogou-monitoring',section==='2'?2:1);
    case 'glacial-landforms':return story('hailuogou-monitoring',1);
    case 'mountain-slope-climate':return new URLSearchParams({place:'tiger'});
    case 'parallel-rivers-protection':return new URLSearchParams({story:'rivers'});
    case 'muge-lakes':return new URLSearchParams({place:section==='1'?'qisehai':'muge'});
    case 'yading-meadows':return new URLSearchParams(section==='2'?{place:'chonggu'}:
      {group:'yading',member:'luorong',detail:'1'});
  }
  if(articlesById.has(id)&&articlesById.get(id).topic!==route.get('topic'))return story(id,section);
  return route;
}

// A single-file pack must never navigate into an unbundled scene.
function packedDestination(route){
  if(!routePack)return route;
  const directory=()=>new URLSearchParams({trail:routePack.key});
  const place=route.get('place'),group=route.get('group'),member=route.get('member');
  if(route.has('category')){
    const kind=route.get('category');
    if(route.get('view')==='places'&&!Array.from(category.options).some(option=>option.value===kind))return directory();
    if((route.has('trail')||route.has('photo'))&&!Object.hasOwn(exploreLabels,kind))return directory();
  }
  if(place&&!Object.hasOwn(places,place)){
    const entry=groupDirectoryMembers.find(item=>item.member.id===place);
    if(!entry)return directory();
    const detail=!entry.member.target||route.get('view')==='photo';
    return new URLSearchParams(groupHash(entry.id,place,detail,route.get('view')!=='terrain').slice(1));
  }
  if(group&&!Object.hasOwn(landmarkGroups,group)){
    const alternative=routePack.aliases[group+'/'+member];
    if(!alternative)return directory();
    const target=new URLSearchParams({place:alternative});
    if(viewpointRelations[alternative]&&(route.get('detail')==='1'||route.get('view')==='terrain'))target.set('view','photo');
    return target;
  }
  if(group&&member&&!landmarkGroups[group].members.some(item=>item.id===member))return directory();
  if(route.has('reach')&&!riverReachFor(route.get('reach'),route.get('river')))return directory();
  if(route.has('topic')&&!Object.hasOwn(columnLibrary,compatibleTopic(route.get('topic'))))return directory();
  if(route.has('article')&&!articlesById.has(route.get('article')))return directory();
  if(route.has('trail')&&route.get('trail')!==routePack.key)return directory();
  return route;
}

function restoreAtlasLocation(snapshot,initial=false){
  const previousPage=initial?null:uiMotion.key();
  const back=snapshot?.depth<navigationDepth;
  clearTimeout(navigationSaveTimer);
  const requested=new URLSearchParams(location.hash.slice(1));
  let route=packedDestination(readingDestination(requested));
  if(routePack&&snapshot?.pack!==routePack.version)snapshot=null;
  // A tab left open on the old three-scale map can reload on this version.
  // Restore the saved close-up instead of interpreting a valley pose as one.
  if(snapshot?.map&&Object.hasOwn(snapshot.map,'placeNearby')){
    const {placeNearby,locatorPoses,...map}=snapshot.map;
    const localPose=locatorPoses?.local;
    snapshot=placeNearby&&!localPose?null:{
      ...snapshot,map:{...map,localPose,locatorLayout:null},...(placeNearby?localPose:{})
    };
  }
  if(snapshot?.map?.groupDetail){
    const map=snapshot.map,group=landmarkGroups[map.group];
    const member=group?.members.find(item=>item.id===map.groupMember);
    // Reframe an old detail link saved on the group's wider sheet.
    if(!member||map.area!==groupDetailArea(member,group))snapshot=null;
  }
  const validSnapshot=route===requested&&snapshot?.route===location.hash;
  const samePage=!initial&&validSnapshot&&!snapshot.explore&&snapshot.route===atlasRoute()&&snapshot.depth===navigationDepth;
  if(!initial&&mediaDialog.open){
    atlasPhotoViewer.dismiss(samePage);
    if(samePage&&!snapshot.media)return;
  }
  if(samePage&&snapshot.media&&!exploreDialog.open&&atlasPhotoViewer.reopen(snapshot.media))return;
  const shared=validSnapshot?null:sharedExplore(route);
  const outside=routePack&&shared&&route!==requested;
  if(validSnapshot&&snapshot.background&&snapshot.explore)route=new URLSearchParams(snapshot.background.slice(1));
  if(shared)route=new URLSearchParams();
  overviewReturn.disabled=false;
  overviewDepth=validSnapshot?snapshot.overviewDepth??null:null;
  backTarget=validSnapshot?snapshot.backTarget:null;
  lastGroupMember=validSnapshot?snapshot.lastGroupMember:null;
  // Closing the dialog over the same route must not rebuild the map or the article.
  if(validSnapshot&&exploreDialog.open&&!snapshot.explore&&snapshot.route===atlasRoute()){
    navigationDepth=snapshot.depth;
    restoreExplore(null);
    saveNavigationSnapshot();
    labelReturnButtons();
    return;
  }
  if(validSnapshot&&Object.hasOwn(snapshot,'lastExplore')) lastExplore=snapshot.lastExplore;
  const source=visibleMapDeparture();
  navigationDepth=validSnapshot?snapshot.depth:0;
  navigationInProgress=true;
  try{
    columnTopic=validSnapshot&&Object.hasOwn(columnLibrary,snapshot.topic)?snapshot.topic:columnTopic;
    columnArticle=validSnapshot?snapshot.article:columnArticle;
    placeQuery.value=validSnapshot?snapshot.query:(route.get('q')||'').slice(0,100);
    const requestedCategory=validSnapshot?snapshot.category:route.get('category');
    category.value=Array.from(category.options).some(option=>option.value===requestedCategory)?requestedCategory:'all';
    const topic=route.get('topic'),place=route.get('place'),mountain=route.get('range'),river=route.get('river');
    const group=route.get('group');
    const preview=route.get('preview');
    const previewCandidate=preview&&(validSnapshot?snapshot.map.preview:referencePreviewById(preview));
    if(topic&&compatibleTopic(topic)){
      const article=columnLibrary[compatibleTopic(topic)].articles.find(item=>item.id===route.get('article'));
      // A shared article link has no previous map to supply its geographic context.
      if(validSnapshot){
        // Restore the article's geographic context before evaluating its inline map links.
        Object.assign(state,snapshot.map);
        renderDetails();
      }else{
        if(article?.place&&places[article.place]) showPlace(article.place);
        else renderDetails();
      }
      openColumn(topic,route.get('article'),route.get('section'));
    }else if(group&&Object.hasOwn(landmarkGroups,group)){
      openLandmarkGroup(group,route.get('member'),route.get('detail')==='1',route.get('view')!=='terrain');
    }else if(previewCandidate){
      showReferencePreview(previewCandidate);
    }else if(place&&Object.hasOwn(places,place)){
      showPlace(place,null,route.get('view'));
    }else if(route.get('view')==='places'){
      showPlace(null);
    }else if(mountain&&Object.hasOwn(mountainRanges,mountain)){
      showMountainRange(mountain,route.get('segment'));
    }else if(river&&principalRivers.some(item=>item[0]===river)){
      // River focus reuses the overview. A fresh shared link has no rendered overview yet.
      if(initial&&!validSnapshot) renderDetails();
      highlightNamedRiver(river,principalRivers.find(item=>item[0]===river)[3],route.get('reach'));
    }else{
      const story=route.get('story');
      showStory(['overview','relief','rivers'].includes(story)?story:'overview');
    }

    if(validSnapshot){
      Object.assign(state,snapshot.map);
      if(!Object.hasOwn(snapshot.map,'passView')&&state.place){
        state.passView=passViewFor(state.place,route.get('view'));
        if(state.passView) state.placeRelation=state.passView==='viewpoint';
      }
      if(!Object.hasOwn(snapshot.map,'placeRelation')&&!state.passView) state.placeRelation=Boolean(currentViewpoint());
      Object.assign(camera,snapshot.camera);
      vertical=snapshot.vertical;
      flight=null;
      nextPose=true;
      if(columnView.hidden){
        renderDetails();
        if(snapshot.mobileView==='map'||snapshot.mobileView==='reading') setMobileView(snapshot.mobileView);
        if(snapshot.sheet)root.dataset.sheet=snapshot.sheet;
        if(overviewScene()) setRidgeSection(Boolean(snapshot.sketch));
        // Let the mobile sheet observer pair the title and handle before
        // restoring the scroll offset, still ahead of the first terrain frame.
        if(snapshot.sheet) queueMicrotask(()=>positionReadingPanel(snapshot.scroll.panel));
        else positionReadingPanel(snapshot.scroll.panel);
        stopList.scrollTop=snapshot.scroll.list;
      }
      if(source&&!mapView.hidden&&!scene.inert&&source.key!==mapSceneKey(state)) restoreMapFlight(snapshot.camera,snapshot.vertical,source);
      requestAnimationFrame(()=>{
        if(!columnView.hidden){
          root.toggleAttribute('data-long-read',Boolean(snapshot.longRead));
          syncJournalSize();
          columnView.scrollTop=snapshot.journalScroll||0;
        }
        scrollAtlasTo(snapshot.scroll.window);
        if(back) restoreReadingLink(snapshot.readingLink);
        if(columnView.hidden&&!state.place&&!state.preview&&!state.group&&state.mode==='places') placeQuery.focus({preventScroll:true});
      });
      queueRender();
    }else if(source&&!mapView.hidden&&!scene.inert&&source.key!==mapSceneKey(state)) retainDeparture(source.terrain);
    if(flight&&source?.regional&&ridgeMapScene()) flight.regionalApproach=true;
  }finally{
    navigationInProgress=false;
  }
  labelReturnButtons();
  restoreExplore(validSnapshot?snapshot.explore:shared);
  if(validSnapshot&&snapshot.media&&!snapshot.explore)atlasPhotoViewer.reopen(snapshot.media);
  if(outside)exploreDialog.querySelector('[role=status]').textContent='这份离线图集里没有这一项。请从「'+routePack.title+'」重新选。';
  if(!validSnapshot) saveNavigationSnapshot();
  if(!initial) uiMotion.changed(previousPage,back);
}

function initializeAtlasNavigation(){
  history.scrollRestoration='manual';
  if(routePack)document.title=routePack.title+' · 穿行横断离线图集';
  if(routePack&&!location.hash)history.replaceState(null,'','#trail='+routePack.key);
  addEventListener('popstate',event=>restoreAtlasLocation(event.state?.atlas));
  addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  root.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  root.querySelector('.panel').addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  stopList.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  if(location.hash||history.state?.atlas) restoreAtlasLocation(history.state?.atlas,true);
  else {
    renderDetails();
    labelReturnButtons();
    saveNavigationSnapshot();
  }
}
