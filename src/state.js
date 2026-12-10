// The URL identifies the destination. History state restores the view at that destination.
let navigationInProgress=false;
let navigationSaveTimer;
let navigationDepth=0;
const mapReturn=root.querySelector('[data-place-return]');
const columnReturn=root.querySelector('#ha-column-return');

function labelReturnButtons(){
  mapReturn.textContent=navigationDepth>0?'‹ 返回来处':state.mode==='places'?'‹ 地标目录':'‹ 山系总览';
  columnReturn.textContent=navigationDepth>0?'‹ 返回来处':'‹ 地图导览';
}

function atlasRoute(){
  const route=new URLSearchParams();
  if(mapView.hidden) return columnRoute(columnTopic,columnArticle,columnSection);
  if(state.group) return groupHash(state.group,state.groupMember,state.groupDetail,state.groupDirection);
  if(state.mode==='places'){
    if(state.preview) route.set('preview',state.preview.id);
    else if(state.place) route.set('place',state.place);
    else {
      route.set('view','places');
      if(category.value!=='all') route.set('category',category.value);
      if(placeQuery.value.trim()) route.set('q',placeQuery.value.trim());
    }
  }else{
    route.set('story',state.story);
    if(state.ridge) route.set('range',state.ridge);
    if(state.indexRiver) route.set('river',state.indexRiver);
  }
  return '#'+route.toString();
}

function navigationSnapshot(){
  return {
    route:atlasRoute(),depth:navigationDepth,
    map:{...state},camera:{...camera},vertical,
    sketch:overviewScene()&&!sectionPanel.hidden,mobileView:mapView.dataset.mobileView,
    query:placeQuery.value,category:category.value,
    lookupQuery:lookupQuery.value,lookupOpened:lookupSection.open,lookupSearched:Boolean(lookupStatus.textContent),
    topic:columnTopic,article:columnArticle,
    scroll:{window:atlasScrollTop(),panel:root.querySelector('.panel').scrollTop,list:stopList.scrollTop}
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

function navigateAtlas(apply){
  if(navigationInProgress) return apply();
  saveNavigationSnapshot();
  const previous=atlasRoute();
  navigationInProgress=true;
  try{
    apply();
  }finally{
    navigationInProgress=false;
  }
  const route=atlasRoute();
  if(previous!==route){
    navigationDepth++;
    labelReturnButtons();
    history.pushState({atlas:navigationSnapshot()},'',route);
  }else{
    saveNavigationSnapshot();
  }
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

function restoreAtlasLocation(snapshot){
  clearTimeout(navigationSaveTimer);
  const route=new URLSearchParams(location.hash.slice(1));
  const validSnapshot=snapshot?.route===location.hash;
  navigationDepth=validSnapshot?snapshot.depth:0;
  navigationInProgress=true;
  try{
    columnTopic=validSnapshot&&Object.hasOwn(columnLibrary,snapshot.topic)?snapshot.topic:columnTopic;
    columnArticle=validSnapshot?snapshot.article:columnArticle;
    placeQuery.value=validSnapshot?snapshot.query:(route.get('q')||'').slice(0,100);
    const requestedCategory=validSnapshot?snapshot.category:route.get('category');
    category.value=Object.hasOwn(types,requestedCategory)?requestedCategory:'all';
    lookupQuery.value=validSnapshot?(snapshot.lookupQuery||''):'';
    lookupSection.open=Boolean(validSnapshot&&snapshot.lookupOpened);
    renderLookupCandidates(validSnapshot&&snapshot.lookupSearched?lookupQuery.value:'');
    const topic=route.get('topic'),place=route.get('place'),mountain=route.get('range'),river=route.get('river');
    const group=route.get('group');
    const preview=route.get('preview');
    const previewCandidate=preview&&(validSnapshot?snapshot.map.preview:lookupCandidateById(preview));
    if(topic&&compatibleTopic(topic)){
      openColumn(topic,route.get('article'),route.get('section'));
    }else if(group&&Object.hasOwn(landmarkGroups,group)){
      openLandmarkGroup(group,route.get('member'),route.get('detail')==='1',route.get('view')==='direction');
    }else if(previewCandidate){
      showLookupPreview(previewCandidate);
    }else if(place&&Object.hasOwn(places,place)){
      showPlace(place);
    }else if(route.get('view')==='places'){
      showPlace(null);
    }else if(mountain&&Object.hasOwn(mountainRanges,mountain)){
      showMountainRange(mountain);
    }else if(river&&principalRivers.some(item=>item[0]===river)){
      highlightNamedRiver(river,principalRivers.find(item=>item[0]===river)[3]);
    }else{
      const story=route.get('story');
      showStory(['overview','relief','rivers'].includes(story)?story:'overview');
    }

    if(validSnapshot){
      Object.assign(state,snapshot.map);
      if(!Object.hasOwn(snapshot.map,'placeRelation')) state.placeRelation=Boolean(currentViewpoint());
      Object.assign(camera,snapshot.camera);
      vertical=snapshot.vertical;
      flight=null;
      nextPose=true;
      if(!mapView.hidden){
        renderDetails();
        if(snapshot.mobileView==='map'||snapshot.mobileView==='reading') setMobileView(snapshot.mobileView);
        if(overviewScene()) setRidgeSection(Boolean(snapshot.sketch));
      }
      requestAnimationFrame(()=>{
        const {window:y,panel,list}=snapshot.scroll;
        scrollAtlasTo(y);
        root.querySelector('.panel').scrollTop=panel;
        stopList.scrollTop=list;
        if(columnView.hidden&&!state.place&&!state.preview&&!state.group&&state.mode==='places') placeQuery.focus({preventScroll:true});
      });
      queueRender();
    }
  }finally{
    navigationInProgress=false;
  }
  labelReturnButtons();
  if(!validSnapshot) saveNavigationSnapshot();
}

function initializeAtlasNavigation(){
  history.scrollRestoration='manual';
  addEventListener('popstate',event=>restoreAtlasLocation(event.state?.atlas));
  addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  root.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  root.querySelector('.panel').addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  stopList.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
  if(location.hash||history.state?.atlas) restoreAtlasLocation(history.state?.atlas);
  else {
    renderDetails();
    labelReturnButtons();
    saveNavigationSnapshot();
  }
}
