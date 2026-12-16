(() => {
  const root=document.getElementById('hengduan-atlas');
  const preview=root.querySelector('.atlas-startup-image');
  const status=root.querySelector('.atlas-loading-status');
  const meter=root.querySelector('.atlas-loading-progress');
  const percent=root.querySelector('.atlas-loading-percent');
  const retry=root.querySelector('.atlas-loading-retry');
  const skip=root.querySelector('.atlas-loading-skip');
  const route=new URLSearchParams(location.hash.slice(1));
  const goal=route.has('topic')?'正在打开专题':route.has('group')?'正在展开地标组':
    route.has('place')||route.has('preview')?'正在定位地标':'正在展开地图';
  const state=window.atlasOpeningState;

  // A snapshot can be created before the first frame, even on a failed load.
  // Retry a plain home reload, but never interrupt a return to a reading position.
  const key='hengduan.nationalIntro.v1';
  const saved=history.state?.atlas;
  const home=(!location.hash||location.hash==='#story=overview')&&(!saved||
    (performance.getEntriesByType('navigation')[0]?.type==='reload'&&!saved.depth&&
      !saved.explore&&!saved.sketch&&saved.mobileView!=='reading'&&!saved.scroll?.panel));
  function played(write=false){
    for(const store of ['localStorage','sessionStorage']){
      try{
        if(!write){if(window[store].getItem(key))return true}
        else{window[store].setItem(key,'1');return true}
      }catch{} // Storage restrictions must not disable the first visit.
    }
    return false;
  }
  const replay=location.hash==='#story=overview&intro=1';
  const first=(replay||home&&!played())&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stages={app:0,national:0,shade:0,region:0,frame:0};
  const national=window.atlasNational={first,request:null,shade:null,stage,markPlayed:()=>played(true)};
  function stage(name,value=1){
    if(!first||!root.hasAttribute('data-atlas-loading'))return;
    stages[name]=value;
    paint();
  }
  // Byte progress within each download. Reserve its final step for decoding.
  async function bytes(name){
    const url=root.dataset[name],size=Number(root.dataset[name+'Bytes']);
    const response=state?await state.download(url,n=>stage(name,.9*Math.min(1,n/size))):await fetch(url);
    const data=await response.arrayBuffer();
    if(!response.ok||data.byteLength!==size)throw Error('Incomplete '+name);
    return data;
  }
  async function hillshade(){
    const data=await bytes('shade');
    const image=new Image();
    const url=URL.createObjectURL(new Blob([data],{type:'image/webp'}));
    try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
    stage('shade');
    return image;
  }
  function paint(){
    const active=state&&!state.failed&&!state.ready;
    let label=active?'正在载入地形':goal;
    let progress=active?state.percent:null;
    if(first){
      // Weighted work completed, including offline decoding and both rendered views.
      const terrain=state?(state.ready?1:(state.percent||0)/100):stages.app;
      progress=Math.floor(30*terrain+10*stages.app+20*stages.national+
        20*stages.shade+10*stages.region+10*stages.frame);
      if(!active)label=stages.national<1?'正在载入全国地势':stages.shade<1?
        '正在载入横断山影':stages.region<1?'正在绘制横断山脉':'正在展开地图';
    }
    if(state?.failed){label='地图载入失败';progress=null;skip.hidden=true}
    if(status.textContent!==label)status.textContent=label;
    retry.hidden=!state?.failed;
    meter.hidden=!!state?.failed;
    if(progress!=null){
      if(meter.value!==progress||!meter.hasAttribute('value')){
        meter.value=progress;
        percent.textContent=progress+'%';
      }
    }else{
      meter.removeAttribute('value');
      percent.textContent='';
    }
  }
  if(first){
    national.request=bytes('national').catch(()=>null);
    national.shade=hillshade().catch(()=>null);
  }
  retry.addEventListener('click',()=>location.reload());
  if(state)state.paint=paint;
  paint();
  preview.decode().then(()=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(root.hasAttribute('data-atlas-loading')&&!performance.getEntriesByName('atlas-map-visible').length){
        performance.mark('atlas-map-visible');
      }
    }));
  }).catch(()=>{});
})();
