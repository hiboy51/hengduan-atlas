// The URL identifies the destination. History state restores the view at that destination.
let navigationInProgress=false;
let navigationSaveTimer;
let navigationDepth=0;
// Sibling ranges and rivers share the overview they were opened from.
let overviewDepth=null;
let fromArticle=false;
const mapReturn=root.querySelector('[data-place-return]');
const overviewReturn=root.querySelector('[data-nav-overview]');
const mapKey=scene.querySelector('.map-key-strip');
const columnReturn=root.querySelector('#ha-column-return');

function geographicFocus(){
  return ridgeMapScene()&&Boolean(state.ridge||state.indexRiver);
}

function syncOverviewReturn(){
  const focus=geographicFocus();
  const segment=rangeSegment();
  const contextual=focus||state.place||state.preview||state.group;
  // The reading panel and the map use one control. A distinct back button
  // only makes sense when going back one step leads somewhere else.
  mapReturn.hidden=!!segment||!contextual||(focus&&(!navigationDepth||overviewDepth===navigationDepth-1));
  overviewReturn.hidden=!contextual;
  const onMap=focus&&!(compactSection.matches&&mapView.dataset.mobileView==='reading');
  const target=onMap?(compactSection.matches?mapIntro:mapKey):mapReturn.parentElement;
  const parent=segment?'回'+segment.parent:'回总览';
  overviewReturn.textContent=target===mapKey?parent:focus?'‹ '+parent:'山系总览';
  if(overviewReturn.parentElement===target) return;
  if(target===mapIntro) mapIntro.append(overviewReturn);
  else if(target===mapKey) mapKey.prepend(overviewReturn);
  else mapReturn.after(overviewReturn);
}

function labelReturnButtons(){
  syncOverviewReturn();
  const back=fromArticle?'‹ 返回正文':'‹ 返回来处';
  root.querySelector('.mobile-place-rail [data-place-directory]').textContent=navigationDepth?back:'‹ 地标目录';
  mapReturn.textContent=navigationDepth>0?back:state.mode==='places'?'‹ 地标目录':'‹ 山系总览';
  columnReturn.textContent=navigationDepth>0?'‹ 返回来处':'‹ 地图导览';
}

function atlasRoute(){
  const route=new URLSearchParams();
  if(!columnView.hidden) return columnRoute(columnTopic,columnArticle,columnSection);
  if(state.group) return groupHash(state.group,state.groupMember,state.groupDetail,state.groupDirection);
  if(state.mode==='places'){
    if(state.preview) route.set('preview',state.preview.id);
    else if(state.place){
      route.set('place',state.place);
      if(state.passView&&state.passView!==passViewFor(state.place)) route.set('view',state.passView);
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
    if(state.indexRiver) route.set('river',state.indexRiver);
  }
  return '#'+route.toString();
}

function mapSceneKey(map){
  if(map.mode==='story') return JSON.stringify(['story',map.story,map.ridge,map.ridge&&map.rangeSegment,map.indexRiver,Boolean(map.extent)]);
  if(map.group) return JSON.stringify(['group',map.group,map.groupMember,Boolean(map.groupDetail),Boolean(map.groupDirection),Boolean(map.placeContext)]);
  if(map.place) return JSON.stringify(['place',map.place,Boolean(map.placeContext),Boolean(map.placeRelation),map.passView]);
  if(map.preview) return JSON.stringify(['preview',map.preview.id]);
  return 'directory';
}

function navigationSnapshot(){
  // Automatic travel belongs to its destination. A gesture cancels the
  // flight, so snapshots then follow the reader's live camera instead.
  return {
    route:atlasRoute(),depth:navigationDepth,overviewDepth,fromArticle,
    sheet:root.dataset.sheet,explore:exploreSnapshot(),lastExplore,
    journalScroll:columnView.scrollTop,longRead:root.hasAttribute('data-long-read'),
    map:{...state},camera:{...(flight?.savedPose||flight?.to||camera)},vertical:flight?.toVertical??vertical,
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
  saveNavigationSnapshot();
  const source=visibleMapDeparture();
  const previous=atlasRoute();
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
    fromArticle=columnView.hidden&&previous.startsWith('#topic=')&&previous.includes('&article=');
    if(!replace) navigationDepth++;
    labelReturnButtons();
    if(replace) saveNavigationSnapshot();
    else history.pushState({atlas:navigationSnapshot()},'',route);
  }else{
    saveNavigationSnapshot();
  }
  uiMotion.changed(previousPage);
}

function returnToOverview(){
  if(!geographicFocus()) return showStory('overview');
  if(rangeSegment()){
    if(navigationDepth>0){
      saveNavigationSnapshot();
      return atlasBack();
    }
    return navigateAtlas(()=>showMountainRange(state.ridge),true);
  }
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
    history.back();
  }else if(!mapView.hidden&&(state.preview||state.place||state.group)){
    showPlace(null);
  }else{
    showStory('overview');
  }
}

function restoreAtlasLocation(snapshot,initial=false){
  const previousPage=initial?null:uiMotion.key();
  const back=snapshot?.depth<navigationDepth;
  clearTimeout(navigationSaveTimer);
  const route=new URLSearchParams(location.hash.slice(1));
  const validSnapshot=snapshot?.route===location.hash;
  overviewReturn.disabled=false;
  overviewDepth=validSnapshot?snapshot.overviewDepth??null:null;
  fromArticle=validSnapshot&&Boolean(snapshot.fromArticle);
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
    category.value=Object.hasOwn(types,requestedCategory)?requestedCategory:'all';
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
      highlightNamedRiver(river,principalRivers.find(item=>item[0]===river)[3]);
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
        // Restore the text before the first (potentially slow) terrain frame.
        positionReadingPanel(snapshot.scroll.panel);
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
        if(columnView.hidden&&!state.place&&!state.preview&&!state.group&&state.mode==='places') placeQuery.focus({preventScroll:true});
      });
      queueRender();
    }else if(source&&!mapView.hidden&&!scene.inert&&source.key!==mapSceneKey(state)) retainDeparture(source.terrain);
    if(flight&&source?.regional&&ridgeMapScene()) flight.regionalApproach=true;
  }finally{
    navigationInProgress=false;
  }
  labelReturnButtons();
  restoreExplore(validSnapshot?snapshot.explore:null);
  if(!validSnapshot) saveNavigationSnapshot();
  if(!initial) uiMotion.changed(previousPage,back);
}

function initializeAtlasNavigation(){
  history.scrollRestoration='manual';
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
