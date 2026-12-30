const sectionTransect={latitude:29.60,west:98.90,east:102.34};
const sectionRivers=['15','540','309'];
const sectionLongitude=fraction=>sectionTransect.west+(sectionTransect.east-sectionTransect.west)*fraction;
const sectionKm=(sectionTransect.east-sectionTransect.west)*latitudeScale*Math.cos(sectionTransect.latitude*Math.PI/180);
// The three long ridge labels meet near the southern Nu on desktop. Pick
// another point on that river, keeping its usual location on a narrow map.
const wideRiverAnchors=new WeakMap();
const overviewRiverLabels=[
  ['怒江','146',26.82,28.55],['澜沧江','40',29.18],['金沙江','15',31.45],
  ['雅砻江','540',30.80],['大渡河','309',29.06],['岷江','367',30.86]
].map(([name,id,latitude,wideLatitude])=>{
  const points=rangeWater[id].flat();
  const nearest=lat=>points.reduce((best,point)=>Math.abs(point[1]-lat)<Math.abs(best[1]-lat)?point:best);
  return [name,...nearest(latitude),wideLatitude&&nearest(wideLatitude)];
});
const sectionCrossings=sectionRivers.map(id=>{
  for(const part of rangeWater[id]){
    for(let i=1;i<part.length;i++){
      const [lonA,latA]=part[i-1], [lonB,latB]=part[i];
      const lat=sectionTransect.latitude;
      if(lat<Math.min(latA,latB)||lat>=Math.max(latA,latB)) continue;
      const lon=lonA+(lonB-lonA)*(lat-latA)/(latB-latA);
      if(lon<sectionTransect.west||lon>sectionTransect.east) continue;
      return {name:riverNames[id],fraction:(lon-sectionTransect.west)/(sectionTransect.east-sectionTransect.west)};
    }
  }
}).filter(Boolean);
const sectionLaunch=root.querySelector('.section-launch');
const sectionPanel=root.querySelector('.section-profile');
const sectionMobileSlot=root.querySelector('.section-mobile-slot');
const compactSection=window.matchMedia('(max-width:760px), (pointer:coarse) and (max-height:530px)');
const sectionPlot=sectionPanel.querySelector('.section-plot');
const sectionSlider=sectionPanel.querySelector('.section-offset');
const sectionPointer=root.querySelector('.section-marker');
const sectionRoute=root.querySelector('.section-route');
const sectionRoutePath=sectionRoute.querySelector('path');
const sectionRoutePoints=Array.from({length:81},(_,i)=>uv(sectionLongitude(i/80),sectionTransect.latitude));
const sectionScales=sectionPanel.querySelectorAll('[data-section-scale]');
let sectionScale=1;
let sectionCursor,sectionDot,sectionProjection;

function sectionHeight(fraction){
  return modelSurfaceHeight(...world(sectionLongitude(fraction),sectionTransect.latitude));
}

function renderRidgeSection(){
  const w=sectionPlot.clientWidth,h=sectionPlot.clientHeight;
  if(sectionPanel.hidden||!w||!h) return;
  const padding=14,base=h-19;
  const pixelsPerKm=(w-padding*2)/sectionKm;
  const x=fraction=>padding+fraction*(w-padding*2);
  const y=metres=>base-metres*.001*pixelsPerKm*sectionScale;
  sectionProjection={x,y,w};
  sectionPlot.setAttribute('viewBox','0 0 '+w+' '+h);
  const values=Array.from({length:181},(_,index)=>{
    const fraction=index/180;
    return x(fraction).toFixed(2)+','+y(sectionHeight(fraction)).toFixed(2);
  }).join(' ');
  const riverGuides=sectionCrossings.map(({name,fraction})=>{
    const px=x(fraction);
    const tx=Math.max(18,Math.min(w-18,px));
    return '<text x="'+tx+'" y="12" fill="#aef2f2" text-anchor="middle">'+name+'</text>'+
      '<path d="M'+tx+' 16 L'+px+' 24 V'+base+'" stroke="#6fb6bd" stroke-dasharray="2 3" fill="none"/>'+
      '<circle cx="'+px+'" cy="'+y(sectionHeight(fraction))+'" r="2.5" fill="#9de5ed"/>';
  }).join('');
  const names=['沙鲁里山','大雪山'];
  const rangeLabels=names.map((name,index)=>{
    const left=sectionCrossings[index],right=sectionCrossings[index+1];
    if(!left||!right) return '';
    const mid=(left.fraction+right.fraction)/2;
    return '<text x="'+x(mid)+'" y="37" text-anchor="middle" fill="#e5d2aa">'+name+'</text>';
  }).join('');
  const fiveKm=y(5000);
  const heightReference=sectionScale>1&&fiveKm>39?
    '<path d="M14 '+fiveKm+' H'+(w-padding)+'" stroke="#51706e" stroke-dasharray="2 4"/><text x="16" y="'+(fiveKm-3)+'" fill="#c3d3ca">海拔 5000 米</text>':'';
  sectionPlot.innerHTML='<g font-size="11" font-family="system-ui,sans-serif">'+
    heightReference+
    '<polygon points="'+padding+','+base+' '+values+' '+(w-padding)+','+base+'" fill="#476e67"/>'+
    '<polyline points="'+values+'" fill="none" stroke="#e4bd82" stroke-width="1.4"/>'+
    '<path d="M'+padding+' '+base+' H'+(w-padding)+'" stroke="#8bada3"/>'+
    riverGuides+rangeLabels+
    '<text x="'+padding+'" y="'+(h-4)+'" fill="#d6e3d8">西 · 0 公里</text>'+
    '<text x="'+(w-padding)+'" y="'+(h-4)+'" text-anchor="end" fill="#d6e3d8">东 · '+Math.round(sectionKm)+' 公里</text>'+
    '<path data-profile-cursor stroke="#ffe1a8" stroke-opacity=".8"/>'+
    '<circle data-profile-point r="4" fill="#ffe1a8" stroke="#172f36"/>'+
    '</g>';
  sectionCursor=sectionPlot.querySelector('[data-profile-cursor]');
  sectionDot=sectionPlot.querySelector('[data-profile-point]');
  sectionPanel.querySelector('.section-scale').textContent=sectionScale===1?'北纬 29.60° · 横纵等比':'北纬 29.60° · 垂直放大 5 倍';
  updateSectionCursor();
}

function updateSectionCursor(){
  if(!sectionProjection||sectionPanel.hidden) return;
  const fraction=Number(sectionSlider.value)/1000;
  const height=sectionHeight(fraction);
  const {x,y}=sectionProjection;
  const px=x(fraction),py=y(height);
  sectionCursor.setAttribute('d','M'+px+' 42V'+y(0));
  sectionDot.setAttribute('cx',px);
  sectionDot.setAttribute('cy',py);
  const distance=Math.round(sectionKm*fraction);
  const elevation=Math.round(height/10)*10;
  sectionPanel.querySelector('output').textContent=distance+' 公里 · 海拔约 '+elevation.toLocaleString('zh-CN')+' 米';
  sectionSlider.setAttribute('aria-valuetext','距西端 '+distance+' 公里，海拔约 '+elevation+' 米');
  queueRender();
}

function updateSectionMap(projected,width,height){
  let pen=false;
  const path=sectionRoutePoints.map(point=>{
    const [x,y]=projected(...point);
    if(x===-10000){pen=false;return '';}
    const command=pen?'L':'M';
    pen=true;
    return command+x.toFixed(1)+' '+y.toFixed(1);
  }).join(' ');
  sectionRoutePath.setAttribute('d',path);
  const [x,y]=projected(...uv(sectionLongitude(Number(sectionSlider.value)/1000),sectionTransect.latitude));
  sectionPointer.hidden=x<0||x>width||y<0||y>height;
  if(!sectionPointer.hidden) sectionPointer.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
}

function setRidgeSection(open){
  if(open===!sectionPanel.hidden) return;
  sectionPanel.hidden=!open;
  sectionRoute.toggleAttribute('hidden',!open);
  sectionLaunch.setAttribute('aria-expanded',String(open));
  root.querySelector('[data-show-section]').setAttribute('aria-expanded',String(open));
  if(open) renderRidgeSection();
  else sectionPointer.hidden=true;
  queueRender();
}
sectionLaunch.addEventListener('click',()=>setRidgeSection(sectionPanel.hidden));
root.querySelector('[data-show-section]').addEventListener('click',()=>{
  const opening=sectionPanel.hidden;
  setRidgeSection(opening);
  if(opening) sectionPanel.scrollIntoView({block:'nearest'});
});
root.querySelector('[data-read-guide]').addEventListener('click',()=>{
  root.querySelector('#ha-river-guide')?.scrollIntoView({block:'start'});
});
const attribution=root.querySelector('#ha-attribution');
root.querySelectorAll('[data-open-attribution]').forEach(button=>{
  button.addEventListener('click',()=>attribution.showModal());
});
sectionPanel.querySelector('[data-close-section]').addEventListener('click',()=>{
  setRidgeSection(false);
  (compactSection.matches?root.querySelector('[data-show-section]'):sectionLaunch).focus();
});
sectionPanel.addEventListener('keydown',event=>{
  if(event.key!=='Escape') return;
  event.stopPropagation();
  setRidgeSection(false);
  (compactSection.matches?root.querySelector('[data-show-section]'):sectionLaunch).focus();
});
for(const button of sectionScales){
  button.addEventListener('click',()=>{
    sectionScale=Number(button.dataset.sectionScale);
    for(const control of sectionScales) control.setAttribute('aria-pressed',String(control===button));
    renderRidgeSection();
  });
}
sectionSlider.addEventListener('input',updateSectionCursor);
sectionPlot.addEventListener('click',event=>{
  const {left}=sectionPlot.getBoundingClientRect();
  const fraction=clamp((event.clientX-left-14)/(sectionProjection.w-28),0,1);
  sectionSlider.value=Math.round(fraction*1000);
  updateSectionCursor();
});
function syncRidgeSectionPlacement(){
  const target=compactSection.matches?sectionMobileSlot:scene;
  if(sectionPanel.parentNode===target) return;
  target.append(sectionPanel);
  if(!sectionPanel.hidden) renderRidgeSection();
}
compactSection.addEventListener('change',syncRidgeSectionPlacement);
syncRidgeSectionPlacement();
new ResizeObserver(renderRidgeSection).observe(sectionPlot);
