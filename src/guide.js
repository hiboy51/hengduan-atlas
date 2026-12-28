// The shortcuts open the same entries as the search results. A route pack
// supplies exactly one itinerary and never links outside its own inventory.
const trailNav=exploreDialog.querySelector('.explore-trails');
const classicButtons=new Map();
const otherTrails=document.createElement('div');
otherTrails.id='atlas-more-trails';
const moreTrails=document.createElement('button');
moreTrails.type='button';
moreTrails.setAttribute('aria-controls',otherTrails.id);
moreTrails.dataset.moreTrails='';
function showOtherTrails(open){
  otherTrails.hidden=!open;
  moreTrails.setAttribute('aria-expanded',String(open));
  moreTrails.textContent=open?'收起游线与主题':'更多游线与主题';
}
showOtherTrails(false);
function revealGuideItem(button){
  const {bottom}=button.getBoundingClientRect();
  const edge=exploreScroll.getBoundingClientRect().bottom;
  if(bottom>edge)exploreScroll.scrollTop+=bottom-edge+4;
}
moreTrails.addEventListener('click',event=>{
  showOtherTrails(otherTrails.hidden);
  if(!otherTrails.hidden){
    const first=otherTrails.querySelector('button');
    revealGuideItem(first);
    if(event.detail===0)first.focus({preventScroll:true});
  }
  saveNavigationSnapshot();
});

function guideSection(parent,label,toggle=null){
  const section=document.createElement('section'),title=document.createElement('h3');
  const grid=document.createElement('div');
  grid.className='guide-grid';
  title.textContent=label;
  section.append(title);
  if(toggle)section.append(toggle);
  section.append(grid);
  parent.append(section);
  return grid;
}
function trailButton(host,{title,key}){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.trail=title;
  button.textContent=title;
  button.addEventListener('click',()=>{
    trailOrigin={title,scroll:exploreScroll.scrollTop};
    shortTrail=!routePack&&journeyGuide.stops[key]?key:null;
    exploreInput.value=title;
    exploreKind='all';
    renderExplore();
    uiMotion.category(false);
    (stopToggle.hidden?exploreReset:stopToggle).focus({preventScroll:true});
    const first=exploreList.firstElementChild;
    if(first)revealGuideItem(first);
    saveNavigationSnapshot();
  });
  host.append(button);
}
if(routePack){
  trailButton(trailNav,travelTrails[0]);
}else{
  const placesGrid=guideSection(trailNav,'经典目的地');
  for(const [id,name] of journeyGuide.destinations){
    const entry=exploreEntries.find(item=>exploreStopId(item)===id);
    const button=document.createElement('button');
    button.type='button';
    button.dataset.featured=id;
    button.textContent=name;
    button.addEventListener('click',()=>visitExplore(entry));
    classicButtons.set(entry,button);
    placesGrid.append(button);
  }
  const routesGrid=guideSection(trailNav,'经典游线',moreTrails);
  const remaining=new Map(travelTrails.map(trail=>[trail.title,trail]));
  for(const key of journeyGuide.routes){
    const entry=travelTrails.find(trail=>trail.key===key);
    trailButton(routesGrid,entry);
    remaining.delete(entry.title);
  }
  for(const region of regionalTrails){
    const routes=region.routes.filter(title=>remaining.has(title));
    if(!routes.length)continue;
    const section=guideSection(otherTrails,region.title);
    for(const title of routes){
      trailButton(section,remaining.get(title));
      remaining.delete(title);
    }
  }
  if(remaining.size){
    const section=guideSection(otherTrails,'旅行主题');
    for(const route of remaining.values())trailButton(section,route);
  }
  trailNav.append(otherTrails);
}

stopToggle.addEventListener('click',()=>{
  const {trail}=exploreSearch(exploreInput.value);
  if(!trail)return;
  shortTrail=shortTrail===trail.key?null:trail.key;
  const scroll=exploreScroll.scrollTop;
  renderExplore();
  exploreScroll.scrollTop=scroll;
  stopToggle.focus({preventScroll:true});
  saveNavigationSnapshot();
});
