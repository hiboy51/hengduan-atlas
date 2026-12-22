// Track only the visible destination. Backdrops, abandoned flights and cached
// layers must never replace the map legend or block a gesture.
const pendingSceneLayers=new Map();
const layerNotice=scene.querySelector('#ha-layer-load');
const layerLabel=layerNotice.querySelector('[role=status]');
const layerProgress=layerNotice.querySelector('progress');
const layerPercent=layerNotice.querySelector('span');
const layerRetry=layerNotice.querySelector('button');
let layerFocus=null,noticeTimer;
function clearLayerNotice(){
  clearTimeout(noticeTimer);
  layerFocus=null;
  if(!layerNotice.hidden){
    layerNotice.hidden=true;
    labelLayoutReady=false;
  }
}
function paintLayerNotice(){
  const focus=layerFocus;
  if(!focus) return;
  const job=pendingSceneLayers.get(focus.bundle);
  if(!job) return clearLayerNotice();
  if(!job.failed&&!focus.show) return;
  if(layerNotice.hidden){
    layerNotice.hidden=false;
    labelLayoutReady=false;
  }
  const text=job.failed?focus.name+'未载入':'载入'+focus.name;
  if(layerLabel.textContent!==text) layerLabel.textContent=text;
  layerRetry.hidden=!job.failed;
  if(layerProgress.hidden!==job.failed) layerProgress.hidden=job.failed;
  if(job.loaded&&focus.bytes&&!job.failed){
    const percent=Math.min(99,Math.floor(100*job.loaded/focus.bytes));
    if(layerProgress.value!==percent||!layerProgress.hasAttribute('value')){
      layerProgress.value=percent;
      layerPercent.textContent=percent+'%';
    }
  }else{
    layerProgress.removeAttribute('value');
    layerPercent.textContent='';
  }
}
function followLayer(area,core){
  // Follow the parent first. A large-scale crop is meaningful only on top of it.
  const id=pendingSceneLayers.has(demSource[area]?.bundle)?area:core;
  const asset=demSource[id];
  const job=pendingSceneLayers.get(asset?.bundle);
  if(!job){
    if(layerFocus) clearLayerNotice();
    return;
  }
  const name=state.placeNearby?'地形':id.startsWith('core-')?'高清影像':isLocalTile(id)?'卫星图':'地形';
  if(layerFocus?.bundle===asset.bundle){
    if(layerFocus.name!==name){
      layerFocus.name=name;
      paintLayerNotice();
    }
    return;
  }
  clearLayerNotice();
  layerFocus={bundle:asset.bundle,bytes:asset.bytes,name};
  if(job.failed) return paintLayerNotice();
  noticeTimer=setTimeout(()=>{
    layerFocus.show=true;
    paintLayerNotice();
  },350);
}
// Keep the shared valley when switching lakes, and the separate foreground
// around a viewpoint. Retiring a job must not evict an already decoded tile.
function retireLocalLayers(area,core,station){
  const early=window.atlasInitialLayer;
  if(!early&&!pendingSceneLayers.size) return;
  const keep=bundle=>bundle===demSource[area]?.bundle||bundle===demSource[core]?.bundle||
    bundle===demSource[station]?.bundle;
  if(early&&!keep(early.bundle)){
    delete window.atlasInitialLayer;
    early.controller.abort();
  }
  for(const [bundle,job] of pendingSceneLayers){
    if(!job.local||keep(bundle)) continue;
    pendingSceneLayers.delete(bundle);
    job.controller.abort();
  }
}
function requestSceneLayer(bundle,install,local=false){
  if(pendingSceneLayers.has(bundle)) return;
  const early=window.atlasInitialLayer;
  const initial=early?.bundle===bundle?early:null;
  const controller=initial?.controller||new AbortController();
  const job={loaded:0,failed:false,controller,local};
  pendingSceneLayers.set(bundle,job);
  const report=bytes=>{
    if(pendingSceneLayers.get(bundle)!==job) return;
    job.loaded=bytes;
    if(layerFocus?.bundle===bundle) paintLayerNotice();
  };
  const download=()=>window.atlasDownloadTile(bundle,report,controller.signal);
  if(initial){
    delete window.atlasInitialLayer;
    initial.report=report;
    report(initial.loaded);
  }
  const response=initial?initial.response.then(payload=>{
    if(controller.signal.aborted) return;
    return payload??download();
  }):download();
  response.then(payload=>{
    if(pendingSceneLayers.get(bundle)!==job) return;
    install(payload);
    pendingSceneLayers.delete(bundle);
    if(layerFocus?.bundle===bundle) clearLayerNotice();
    queueRender();
  }).catch(()=>{
    if(pendingSceneLayers.get(bundle)!==job) return;
    job.failed=true;
    if(layerFocus?.bundle===bundle) paintLayerNotice();
    queueRender();
  });
}
layerRetry.addEventListener('click',()=>{
  if(!layerFocus) return;
  pendingSceneLayers.delete(layerFocus.bundle);
  clearLayerNotice();
  canvas.focus({preventScroll:true});
  queueRender();
});
window.addEventListener('online',()=>{
  for(const [bundle,job] of pendingSceneLayers){
    if(job.failed) pendingSceneLayers.delete(bundle);
  }
  clearLayerNotice();
  queueRender();
});
