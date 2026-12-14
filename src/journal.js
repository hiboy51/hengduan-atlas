// Keep the column reader in the same grid as the terrain canvas.
root.querySelector('.atlas').append(columnView);
const journalTools=document.createElement('div');
journalTools.className='journal-tools';
const journalBack=document.createElement('button');
const journalExpand=document.createElement('button');
const journalIndex=document.createElement('button');
journalBack.type=journalExpand.type=journalIndex.type='button';
journalIndex.textContent='专题目录';
journalBack.addEventListener('click',()=>{
  if(!navigationDepth&&state.place)showPlace(state.place);
  else atlasBack();
});
journalIndex.addEventListener('click',()=>openColumn(columnTopic));
journalExpand.addEventListener('click',()=>{
  root.toggleAttribute('data-long-read');
  syncJournalSize();
  scheduleNavigationSnapshot();
});
journalTools.append(journalBack,journalIndex,journalExpand);
columnView.prepend(journalTools);
columnView.addEventListener('scroll',scheduleNavigationSnapshot,{passive:true});
root.addEventListener('atlas-sheet-change',scheduleNavigationSnapshot);
function syncJournalSize(){
  const full=root.hasAttribute('data-long-read');
  journalExpand.textContent=full?'分屏':'展开';
  journalExpand.setAttribute('aria-expanded',String(full));
}
function displayJournal(){
  root.dataset.journal='open';
  root.removeAttribute('data-long-read');
  setMobileView('map');
  columnView.hidden=false;
  columnView.scrollTop=0;
  journalIndex.hidden=!columnArticle;
  journalBack.textContent=navigationDepth||history.state?.atlas?'‹ 返回来处':'‹ 查看地图';
  syncJournalSize();
}
function placeArticle(id){
  if(['zimei-pass','yaha-pass','gongga'].includes(id))return ['climate','how-to-read-snowline'];
  if(id==='hailuo')return ['ice','hailuogou-monitoring'];
  if(['huanglong','jiuzhai-shuzheng','jiuzhai-five-color'].includes(id))return ['wetlands','lakes-and-pools'];
  if(id==='lashihai')return ['wetlands','seasonal-wetlands'];
  if(id==='jiuzhai')return ['ranges','what-is-hengduan'];
  if(id==='jiuzhai-panda')return ['wetlands','five-flower-water'];
  return columnSequence.find(([topic,key])=>columnLibrary[topic].articles.some(a=>a.id===key&&a.place===id));
}
function tripButton([target,label]){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label+' →';
  button.dataset.tripTarget=target;
  button.addEventListener('click',()=>{
    if(!columnView.hidden&&state.place===target&&!state.placeContext){
      navigateAtlas(()=>{openMap();setMobileView('map')});
      return;
    }
    const local=groupDirectoryMembers.find(entry=>entry.member.id===target);
    if(local) openLandmarkGroup(local.id,target,!local.member.target);
    else showPlace(target,null,viewpointRelations[target]?'viewpoint':null);
  });
  return button;
}
function addConnections(id){
  const links=placeConnections[id];
  if(!links)return;
  const next=document.createElement('nav');
  next.className='continue-trip';
  next.setAttribute('aria-label','沿地图继续探索');
  next.append(...links.map(tripButton));
  const article=placeArticle(id);
  if(article){
    const [topic,key]=article;
    const read=document.createElement('button');
    read.type='button';
    read.className='trip-article';
    read.textContent='专题 · '+columnLibrary[topic].articles.find(a=>a.id===key).title;
    read.addEventListener('click',()=>openColumn(topic,key));
    next.append(read);
  }
  placeFacts.hidden=false;
  const photo=placeFacts.querySelector('figure.photo');
  if(photo)photo.after(next);
  else placeFacts.append(next);
}
