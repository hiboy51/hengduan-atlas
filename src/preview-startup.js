(() => {
  const preview=document.querySelector('.atlas-startup-image');
  if(!preview) return;
  const root=document.getElementById('hengduan-atlas');
  const route=new URLSearchParams(location.hash.slice(1));
  const status=root.querySelector('.atlas-loading-status');
  if(route.has('place')||route.has('preview')) status.textContent='区域地形预览 · 正在加载地标…';
  else if(route.has('group')) status.textContent='区域地形预览 · 正在打开聚落…';
  else if(route.has('topic')) status.textContent='区域地形预览 · 正在打开专题…';
  else status.textContent='区域地形预览 · 正在准备互动地图…';
  preview.decode().then(()=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(root.hasAttribute('data-atlas-loading')&&!performance.getEntriesByName('atlas-map-visible').length){
        performance.mark('atlas-map-visible');
      }
    }));
  }).catch(()=>{ status.textContent='正在准备地图…'; });
})();
