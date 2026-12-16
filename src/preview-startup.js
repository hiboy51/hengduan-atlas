(() => {
  const root=document.getElementById('hengduan-atlas');
  const preview=root.querySelector('.atlas-startup-image');
  const status=root.querySelector('.atlas-loading-status');
  const meter=root.querySelector('.atlas-loading-progress');
  const percent=root.querySelector('.atlas-loading-percent');
  const retry=root.querySelector('.atlas-loading-retry');
  const route=new URLSearchParams(location.hash.slice(1));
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
