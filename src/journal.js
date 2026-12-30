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
  const groups=groupLinksForPlace(id);
  const primary=state.group||state.groupReturn?.id||groups[0]?.id;
  const others=groups.filter(entry=>entry.id!==primary);
  if(!links&&!others.length)return;
  const next=document.createElement('nav');
  next.className='continue-trip';
  next.setAttribute('aria-label','沿地图继续探索');
  if(links)next.append(...links.map(tripButton));
  const reach=riverReachFor(id);
  if(reach){
    const [key,name,,point]=overviewRiver(reach.river,id);
    const button=document.createElement('button');
    button.type='button';
    button.dataset.riverReach=id;
    button.textContent=(reach.paths?'看两河汇口':'看'+name+'河段')+' · '+reach.title.replace(/^从/,'')+'\u00a0→';
    button.addEventListener('click',()=>highlightNamedRiver(key,point,id));
    next.append(button);
  }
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
  for(const {id:groupId,group} of others){
    const name=group.title===places[id]?.[0]?groupDestination(groupId):group.title;
    const button=modeButton(name+'\u00a0→',()=>openLandmarkGroup(groupId));
    button.dataset.relatedGroup=groupId;
    next.append(button);
  }
  placeFacts.hidden=false;
  placeFacts.append(next);
}

/* @include-line data/vectors/angqu.js */
// Compare one observed river with the road between the same villages.
// Project the OSM traces and the atlas pins independently in WGS84.
function angquFigure({caption,description,stations}){
  const figure=saddleElement('figure','field-chart field-route');
  const key=saddleElement('div','route-legend');
  key.append(saddleElement('span','road','国道 214'),saddleElement('span','river','吉曲、昂曲'));
  const map=saddleSvgElement('svg',{viewBox:'0 0 340 311',role:'img','aria-label':description});
  const lonFactor=358*Math.cos(31.45*Math.PI/180);
  const project=([lon,lat])=>[(40+(lon-96.31)*lonFactor).toFixed(2),(25+(31.82-lat)*358).toFixed(2)];
  function label(text,x,y,group){
    const node=saddleSvgElement('text',{x,y,class:group,'dominant-baseline':'central'});
    node.textContent=text;
    map.append(node);
  }
  for(const kind of ['river','road']){
    const points=angquLines[kind].map(p=>project(p).join(',')).join(' ');
    map.append(saddleSvgElement('polyline',{points,class:kind}));
  }
  // At 111.2 km per latitude degree, 20 km spans 64.4 viewBox units.
  map.append(saddleSvgElement('path',{class:'scale',d:'M308 56 V23 M302 33 L308 20 L314 33 M16 269 V275 H80.4 V269'}));
  label('北',302,9,'scale');
  label('20 公里',22,288,'scale');
  label('吉曲',122,43,'river');
  label('昂曲',232,174,'river');
  for(const [id,x,y,name] of stations){
    const [cx,cy]=project(catalogAdditions[id].point);
    map.append(saddleSvgElement('circle',{cx,cy,r:4.2}));
    label(name||catalogAdditions[id].name,x,y,'station');
  }
  /* @web */
  const credit=saddleElement('a','','© OpenStreetMap contributors · ODbL 1.0\u00a0↗');
  credit.href=root.querySelector('#ha-osm-credit').href;
  credit.target='_blank';
  credit.rel='noopener noreferrer';
  /* @end-web */
  /* @mobile const credit=offlineCredit(document.createElement('a'),root.querySelector('#ha-osm-credit').dataset.credit,'© OpenStreetMap contributors · ODbL 1.0'); */
  figure.append(saddleElement('figcaption','',caption),key,map,credit);
  return figure;
}

function sightProfileFigure({key,caption,legend}){
  const {eye,stations}=sightProfiles[key];
  const rows=Object.values(stations);
  // Shared axes and an identical 2.5x vertical exaggeration for both views.
  const scale=300/Math.max(...rows.map(row=>row.distance));
  const samples=rows.flatMap(row=>row.heights);
  const top=Math.max(...samples);
  const y=z=>Math.round((12+(top-z)*scale*2.5)*10)/10;
  const height=Math.ceil(y(Math.min(...samples)))+10;
  const chart=saddleElement('figure','field-chart sight-comparison');
  chart.append(saddleElement('figcaption','',caption),saddleElement('small','',legend));
  for(const [id,{distance,heights,ridge,clearance}] of Object.entries(stations)){
    const row=saddleElement('div','saddle-profile');
    const n=heights.length-1;
    const x=i=>Math.round((10+i*distance*scale/n)*10)/10;
    const svg=saddleSvgElement('svg',{viewBox:'0 0 320 '+height,'aria-hidden':'true'});
    const points=heights.map((z,i)=>x(i)+','+y(z)).join(' ');
    const station=heights[0]+eye, peak=heights[n];
    const line=station+(peak-station)*ridge/n;
    const km=d=>'约 '+(d/1000).toFixed(1)+' 公里';
    svg.append(
      saddleSvgElement('polygon',{points:x(0)+','+height+' '+points+' '+x(n)+','+height,fill:'currentColor',opacity:.065}),
      saddleSvgElement('polyline',{points,class:'saddle-profile-trace'}),
      saddleSvgElement('line',{x1:x(0),x2:x(n),y1:y(station),y2:y(peak),class:'saddle-profile-cross'}),
      saddleSvgElement('line',{x1:x(ridge),x2:x(ridge),y1:y(heights[ridge]),y2:y(line),stroke:'currentColor','stroke-width':1.4}),
      saddleSvgElement('circle',{cx:x(ridge),cy:y(heights[ridge]),r:3}),
      saddleSvgElement('circle',{cx:x(0),cy:y(station),r:3.5,class:'saddle-profile-pass'}),
      saddleSvgElement('circle',{cx:x(n),cy:y(peak),r:3.5,class:'saddle-profile-pass'})
    );
    row.append(saddleElement('strong','',places[id][0]+' → 龙山'),saddleElement('span','',km(distance)),svg);
    const delta=Math.round(Math.abs(clearance)/10)*10;
    const summary='距垭口'+km(distance*ridge/n)+'处，山脊'+(clearance>0?'低于':'高出')+'两点间的连线约 '+delta+' 米。';
    chart.append(row,saddleElement('small','',summary));
  }
  const credit=saddleElement('a','','Copernicus GLO-30 · 剖面取自 90 米网格');
  /* @web */
  credit.href=saddleDEM.href;
  credit.target='_blank';
  credit.rel='noopener noreferrer';
  /* @end-web */
  /* @mobile offlineCredit(credit,gridElevationSources.copernicus[1]); */
  chart.append(credit);
  return chart;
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
  /* @web */
  link.href=source[1];
  link.target='_blank';
  link.rel='noopener noreferrer';
  /* @end-web */
  /* @mobile offlineCredit(link,source[1]); */
  figure.append(axis,explanation,link);
  if(licenseUrl){
    const license=link.cloneNode(false);
    /* @web */
    license.href=licenseUrl;
    /* @end-web */
    /* @mobile offlineCredit(license,licenseUrl); */
    const version=new URL(licenseUrl).pathname.split('/').filter(Boolean).at(-1);
    license.textContent='CC BY '+version;
    figure.append(license);
  }
  return figure;
}
