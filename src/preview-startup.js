(() => {
  const root=document.getElementById('hengduan-atlas');
  const preview=root.querySelector('.atlas-startup-image');
  const status=root.querySelector('.atlas-loading-status');
  const meter=root.querySelector('.atlas-loading-progress');
  const percent=root.querySelector('.atlas-loading-percent');
  const retry=root.querySelector('.atlas-loading-retry');
  const route=new URLSearchParams(location.hash.slice(1));
  // Start the optional national layer alongside the cover on the first home visit only.
  const key='hengduan.nationalIntro.v1';
  let first=!history.state?.atlas&&(!location.hash||location.hash==='#story=overview')&&
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  // If this browser refuses persistence, don't replay on every page load.
  try{if(localStorage.getItem(key))first=false}catch{first=false}
  const national=window.atlasNational={key,first,request:null};
  if(first)national.request=fetch(root.dataset.national,{priority:'low'})
    .then(r=>r.ok?r.arrayBuffer():null).catch(()=>null);
  const goal=route.has('topic')?'正在打开专题':route.has('group')?'正在展开地标组':
    route.has('place')||route.has('preview')?'正在定位地标':'正在展开地图';
  const state=window.atlasOpeningState;
  retry.addEventListener('click',()=>location.reload());
  function paint(){
    const active=state&&!state.failed&&!state.ready;
    const label=state?.failed?'地图载入失败':active?'正在载入地形':goal;
    if(status.textContent!==label) status.textContent=label;
    retry.hidden=!state?.failed;
    meter.hidden=!!state?.failed;
    if(active&&state.percent!=null){
      meter.value=state.percent;
      percent.textContent=state.percent+'%';
    }else{
      meter.removeAttribute('value');
      percent.textContent='';
    }
  }
  if(state) state.paint=paint;
  paint();
  preview.decode().then(()=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(root.hasAttribute('data-atlas-loading')&&!performance.getEntriesByName('atlas-map-visible').length){
        performance.mark('atlas-map-visible');
      }
    }));
  }).catch(()=>{});
})();
