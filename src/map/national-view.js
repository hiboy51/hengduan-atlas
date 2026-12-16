// Two endpoint views, no intermediate operating mode or extra history entry.
const nationalView=(()=>{
  const startup=window.atlasNational;
  const originalDescription=canvas.getAttribute('aria-label');
  const labels=scene.querySelector('.national-labels'),target=labels.querySelector('button');
  const status=scene.querySelector('.national-status');
  const points=[
    ['中国',105.5,38.8,'country'],['青藏高原',88.8,33.7],['四川盆地',105.5,30.7,'basin'],['云贵高原',104.7,24.0,'plateau'],
    ['塔里木盆地',83,39.9],['东北平原',125.6,45.8],['北京',116.4,39.9,'city'],
    ['上海',121.47,31.23,'city'],['南海',115,15,'ocean']
  ].map(([text,lon,lat,kind])=>{
    const el=document.createElement('span');
    el.textContent=text;
    el.className=kind||'landform';
    labels.append(el);
    return {el,lon,lat};
  });
  let mode='regional',tween=null,amount=0,deadline,loading,layer,requestId=0,noticeTimer;
  let first=startup.first;
  const active=()=>mode!=='regional';
  const locked=()=>Boolean(tween);
  const eligible=()=>overviewScene()&&!state.indexRiver&&!state.extent&&sectionPanel.hidden&&
    !scene.inert&&!mapView.hidden&&!exploreDialog.open;
  const fade=(a,b,x)=>{
    const v=clamp((x-a)/(b-a),0,1);
    return v*v*(3-2*v);
  };
  /* @include src/map/national-relief.js */

  function load(){
    if(layer)return Promise.resolve(layer);
    if(loading)return loading;
    const request=startup.request||fetch(root.dataset.national).then(response=>{
      if(!response.ok)throw Error('national relief');
      return response.arrayBuffer();
    });
    startup.request=null;
    loading=request.then(async data=>{
      if(!data||data.byteLength!==288837)throw Error('incomplete relief');
      const height=new Uint8Array(data,0,221*151);
      const image=new Image();
      const url=URL.createObjectURL(new Blob([data.slice(height.length)],{type:'image/webp'}));
      try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
      layer={height,image};
      return layer;
    }).catch(()=>null).finally(()=>{loading=null});
    return loading;
  }
  function place(project){
    const [x,y]=project(100.5,29.55);
    const [east]=project(104.9,29.55);
    labels.style.setProperty('--focus-x',x+'px');
    labels.style.setProperty('--focus-y',y+'px');
    labels.style.setProperty('--focus-size',Math.max(32,(east-x)*2)+'px');
    labels.classList.toggle('compact',east-x<17);
    labels.style.opacity=String(fade(.62,.91,amount));
    for(const {el,lon,lat} of points){
      const [a,b]=project(lon,lat);
      el.style.left=a+'px';
      el.style.top=b+'px';
    }
  }
  function render(view){
    if(!active())return false;
    if(!layer.paint)layer.paint=nationalSurface(layer.image,layer.height);
    place(layer.paint(view,amount,canvas.clientWidth,canvas.clientHeight));
    return true;
  }
  function flat(){
    if(!active())return;
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const inset=mapIntro.offsetHeight*h/canvas.clientHeight;
    const scale=Math.min(w/6810,(h-inset)/5890);
    const width=scale*longitudeScale*88,height=scale*latitudeScale*60;
    const x=(w-width)/2,y=(h-height+inset)/2;
    ctx.fillStyle='#e8e4ce';
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(layer.image,x,y,width,height);
    ctx.beginPath();
    for(const [lon,lat] of edgeTowns)ctx.lineTo(x+(lon-60)*width/88,y+(60-lat)*height/60);
    ctx.closePath();
    ctx.fillStyle='rgba(208,76,26,.48)';
    ctx.fill();
    ctx.strokeStyle='#ffe597';
    ctx.lineWidth=1.5*w/canvas.clientWidth;
    ctx.stroke();
    for(const axis of [0,1]){
      const wash=axis?ctx.createLinearGradient(0,y,0,y+height):ctx.createLinearGradient(x,0,x+width,0);
      for(const [stop,alpha] of [[0,1],[.12,0],[.88,0],[1,1]])wash.addColorStop(stop,'rgba(232,228,206,'+alpha+')');
      ctx.fillStyle=wash;
      ctx.fillRect(0,0,w,h);
    }
    place((lon,lat)=>[(x+(lon-60)*width/88)*canvas.clientWidth/w,(y+(60-lat)*height/60)*canvas.clientHeight/h]);
  }
  function display(phase){
    mode=scene.dataset.scaleView=phase;
    labels.hidden=!active();
    target.disabled=mode!=='national';
    compass.disabled=active();
    const view=rendererCache.get(canvas);
    if(view)view.orbit.enabled=!active()&&!draining;
    root.toggleAttribute('data-scale-flight',locked());
    canvas.setAttribute('aria-label',active()?'全国地势。横断山脉位于青藏高原东南缘。放大或按加号返回横断山区。':originalDescription);
    if(active())scene.style.setProperty('--near-opacity',1-fade(0,.14,amount));
    else scene.style.removeProperty('--near-opacity');
  }
  function finish(out){
    tween=null;
    amount=out?1:0;
    display(out?'national':'regional');
    if(!out)labelLayoutReady=false;
    queueRender();
  }
  function start(phase){
    const view=rendererCache.get(canvas);
    if(view)clearOrbitDamping(view);
    draining=touches.size>0;
    const out=phase==='outward';
    if(phase==='inward')restorePose();
    if(motion.matches||!view)return finish(out);
    const intro=phase==='intro';
    amount=out?0:1;
    tween={start:performance.now(),out,hold:intro?650:0,duration:intro?1550:1080};
    display(phase);
    queueRender();
  }
  function advance(now){
    if(!active())return;
    if(!eligible()||flight){returnPose=null;return finish(false)}
    if(!tween)return;
    const f=clamp((now-tween.start-tween.hold)/tween.duration,0,1);
    if(f>=1||motion.matches)return finish(tween.out);
    const ease=f*f*f*(10+f*(-15+6*f));
    amount=tween.out?ease:1-ease;
    scene.style.setProperty('--near-opacity',1-fade(0,.14,amount));
  }
  function opening(){
    clearTimeout(deadline);
    if(!first||!eligible()||!layer||motion.matches||!rendererCache.get(canvas))return false;
    first=false;
    try{localStorage.setItem(startup.key,'1')}catch{return false}
    start('intro');
    return true;
  }
  function init(){
    display('regional');
    if(!first)return;
    // A slow or unavailable optional file must never strand the cover.
    deadline=setTimeout(()=>{first=false;queueRender()},1100);
    load().then(data=>{
      if(!data)first=false;
      queueRender();
    });
  }
  function message(text){
    clearTimeout(noticeTimer);
    status.textContent=text;
    status.hidden=!text;
    if(text)noticeTimer=setTimeout(()=>{status.hidden=true},2800);
  }
  function outward(pose={...camera}){
    if(active()||!eligible()||flight)return;
    returnPose=pose.zoom<1.6?pose:{...camera,zoom:Math.max(1.11,camera.zoom)};
    if(layer)return start('outward');
    const id=++requestId;
    message('正在载入全国地势…');
    load().then(data=>{
      if(id!==requestId)return;
      message('');
      if(active()||!eligible()||flight)return;
      if(data)start('outward');
      else message('全国地势未载入，继续缩小可重试');
    });
  }
  /* @include src/map/national-input.js */
  return {init,opening,waiting:()=>first&&!layer,active,locked,advance,render,flat,
    bearing:view=>northCompassBearing(view)*(1-amount)};
})();
