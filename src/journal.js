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
  if(['erdaoqiao','sinanda','bipeng-gate','zhuangfang','liangtaigou','leishenwang','lixiao-east','lixiao-west','daerpu','xianghua','jiesi','daba','chenmazi'].includes(id))return ['people','lixiao-road'];
  if(['yushu','jiegu-temple','nangqen'].includes(id))return ['rivers','jiegu-valleys'];
  if(['bing-town','nu-shimen','wuli','qiunatong'].includes(id))return ['people','nujiang-villages'];
  if(['lugu','lige-peninsula','lige-lookout','gemu-peak','lugu-dacaohai','lugu-walking-bridge'].includes(id))return ['wetlands','lugu-shores'];
  if(['banda-town','yela-pass','nujiang-bends'].includes(id))return ['people','banda-road'];
  if(id==='yanyuan-basin')return ['ranges','mountains-rise-rivers-cut'];
  if(id==='meilong-mouth')return ['conservation','mountain-flood-chain'];
  if(['sanjiang-angsai','qamdo-town','zhuka-village'].includes(id))return ['rivers','lancang-confluence'];
  if(['cuopu-lake','cuopu-sisters','cuopu-temple'].includes(id))return ['wetlands','cuopu-sisters'];
  if(['siguniang','siguniang-da','siguniang-er','siguniang-san','maobiliang','siguniang-changping'].includes(id))return ['ranges','siguniang-ridge'];
  if(['muge','qisehai'].includes(id))return ['wetlands','muge-lakes'];
  if(['luorong','chonggu'].includes(id))return ['life','yading-meadows'];
  if(['zimei-pass','yaha-pass','gongga'].includes(id))return ['climate','how-to-read-snowline'];
  if(id==='hailuo')return ['ice','hailuogou-monitoring'];
  if(['huanglong','huanglong-five-color','zhengyan-pools','jiuzhai-shuzheng','jiuzhai-five-color'].includes(id))return ['wetlands','lakes-and-pools'];
  if(['yajiang','jianziwan-bends-view'].includes(id))return ['people','anatomy-of-a-pass'];
  if(id==='jiuzhai')return ['ranges','what-is-hengduan'];
  if(id==='jiuzhai-panda')return ['wetlands','five-flower-water'];
  return columnSequence.find(([topic,key])=>columnLibrary[topic].articles.some(a=>a.id===key&&a.place===id));
}
function tripButton([target,label]){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label+'\u00a0→';
  button.dataset.tripTarget=target;
  button.addEventListener('click',()=>{
    if(!columnView.hidden&&state.place===target&&currentPlaceScale()==='local'){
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
    else showPlace(target,from,viewpointRelations[target]?'viewpoint':null);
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

// A shared zero baseline, with the published uncertainty drawn around each estimate.
function glacierAreaFigure({observations,source}){
  const figure=document.createElement('figure');
  figure.className='ice-area';
  const title=document.createElement('figcaption');
  title.textContent='海螺沟冰缘裸地面积 · 平方公里';
  figure.append(title);
  const limit=Math.ceil(Math.max(...observations.map(([,value,error])=>value+error))*2)/2;
  for(const [year,value,error] of observations){
    const row=document.createElement('div');
    const date=document.createElement('strong');
    date.textContent=year+' 年';
    const number=document.createElement('span');
    number.textContent=value.toFixed(2)+' ± '+error.toFixed(2);
    const track=document.createElement('div');
    track.className='area-track';
    track.setAttribute('aria-hidden','true');
    track.style.setProperty('--estimate',100*value/limit+'%');
    track.style.setProperty('--error',100*error/limit+'%');
    row.append(date,number,track);
    figure.append(row);
  }
  const axis=document.createElement('div');
  axis.className='area-scale';
  for(let tick=0;tick<=limit;tick+=.5){
    const label=document.createElement('span');
    label.textContent=String(tick);
    axis.append(label);
  }
  const note=document.createElement('small');
  note.textContent='青色条表示估算面积，红线标出论文给出的误差范围。';
  const link=document.createElement('a');
  link.textContent='数据来源 · Earth Surface Dynamics，2022，图 4';
  link.href=source[1];
  link.target='_blank';
  link.rel='noopener';
  figure.append(axis,note,link);
  return figure;
}

// Horizontal bars share a zero baseline. Each line spans the stated spread around its mean.
function fieldChartFigure({observations,source,caption,limit,step,decimals,note,sourceLabel}){
  const figure=document.createElement('figure');
  figure.className='field-chart';
  const title=document.createElement('figcaption');
  title.textContent=caption;
  figure.append(title);
  for(const [year,value,error] of observations){
    const row=document.createElement('div');
    const date=document.createElement('strong');
    date.textContent=year+' 年';
    const number=document.createElement('span');
    number.textContent=value.toFixed(decimals)+' ± '+error.toFixed(decimals);
    const track=document.createElement('div');
    track.className='field-track';
    track.setAttribute('aria-hidden','true');
    track.style.setProperty('--estimate',100*value/limit+'%');
    track.style.setProperty('--error',100*error/limit+'%');
    row.append(date,number,track);
    figure.append(row);
  }
  const axis=document.createElement('div');
  axis.className='field-scale';
  for(let tick=0;tick<=limit;tick+=step){
    const label=document.createElement('span');
    label.textContent=String(tick);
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
  return figure;
}
