// Keep the column reader in the same grid as the terrain canvas.
root.querySelector('.atlas').append(columnView);
const journalTools=document.createElement('div');
journalTools.className='journal-tools';
const journalBack=document.createElement('button');
const journalExpand=document.createElement('button');
const journalIndex=document.createElement('button');
journalBack.type=journalExpand.type=journalIndex.type='button';
journalIndex.textContent='专题目录';
journalBack.addEventListener('click',atlasBack);
journalIndex.addEventListener('click',()=>openColumn(columnTopic));
journalExpand.addEventListener('click',()=>{
  root.toggleAttribute('data-long-read');
  syncJournalSize();
  uiMotion.sheet(columnView,root.hasAttribute('data-long-read'));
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
  // Keep the reader's chosen height when following an article or its index.
  // Leaving the journal for the map already resets this flag in openMap().
  setMobileView('map');
  columnView.hidden=false;
  columnView.scrollTop=0;
  journalIndex.hidden=!columnArticle;
  syncJournalSize();
}
function placeArticle(id){
  return articlesByPlace.get(id);
}
function tripButton([target,label,view]){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label+'\u00a0→';
  button.dataset.tripTarget=target;
  button.addEventListener('click',()=>{
    // Reuse a reader's framing only if the paragraph points to the same view.
    // At a pass the saddle, the site and the distant peak share a place ID.
    const requested=passViewFor(target,view)??(Object.hasOwn(viewpointRelations,target)?view??'viewpoint':null);
    const current=state.passView??(state.placeRelation?'viewpoint':'photo');
    if(!columnView.hidden&&state.place===target&&currentPlaceScale()==='local'&&(!requested||requested===current)){
      navigateAtlas(()=>{
        openMap();
        setMobileView('map');
        // Viewpoints and passes can intentionally replace the ordinary pin.
        if(closeupAnchor.hidden&&!state.placeRelation&&!state.passView){
          setPlaceScope(target,null,camera);
        }
      });
      return;
    }
    const local=groupDirectoryMembers.find(entry=>entry.member.id===target);
    const valley=lakeFraming[state.place||groupCloseup()?.id]?.valley;
    const from=currentPlaceScale()==='local'&&valley&&valley===lakeFraming[target]?.valley?camera:null;
    if(local) openLandmarkGroup(local.id,target,!local.member.target,null,from);
    else showPlace(target,from,requested);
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
  placeFacts.append(next);
}

// Only studies that report a spread for each sample get an error bar.
function fieldChartFigure({observations,source,caption,limit,step,decimals,note,sourceLabel,referenceValue,licenseUrl}){
  const figure=document.createElement('figure');
  figure.className='field-chart';
  const title=document.createElement('figcaption');
  title.textContent=caption;
  figure.append(title);
  for(const [label,value,error] of observations){
    const row=document.createElement('div');
    const date=document.createElement('strong');
    date.textContent=typeof label==='number'?label+' 年':label;
    const number=document.createElement('span');
    number.textContent=value.toFixed(decimals);
    const track=document.createElement('div');
    track.className='field-track';
    track.setAttribute('aria-hidden','true');
    track.style.setProperty('--estimate',100*value/limit+'%');
    if(error!==undefined){
      number.append(' ± '+error.toFixed(decimals));
      track.classList.add('with-spread');
      track.style.setProperty('--error',100*error/limit+'%');
    }
    if(referenceValue!==undefined){
      const marker=document.createElement('i');
      marker.style.left=100*referenceValue/limit+'%';
      track.append(marker);
    }
    row.append(date,number,track);
    figure.append(row);
  }
  const axis=document.createElement('div');
  axis.className='field-scale';
  const ticks=Math.round(limit/step);
  for(let i=0;i<=ticks;i++){
    const label=document.createElement('span');
    label.textContent=String(Number((i*step).toPrecision(10)));
    label.style.left=(100*i/ticks)+'%';
    axis.append(label);
  }
  const explanation=document.createElement('small');
  explanation.textContent=note;
  const link=document.createElement('a');
  link.textContent=sourceLabel;
  link.href=source[1];
  link.target='_blank';
  link.rel='noopener noreferrer';
  figure.append(axis,explanation,link);
  if(licenseUrl){
    const license=link.cloneNode(false);
    license.href=licenseUrl;
    const version=new URL(licenseUrl).pathname.split('/').filter(Boolean).at(-1);
    license.textContent='CC BY '+version;
    figure.append(license);
  }
  return figure;
}
