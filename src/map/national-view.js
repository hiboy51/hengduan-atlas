// Two endpoint views, no intermediate operating mode or extra history entry.
const nationalView=(()=>{
  const startup=window.atlasNational;
  let regionalDescription=canvas.getAttribute('aria-label');
  const flatDescription='横断山区二维地形，北朝上。';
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
  let mode='regional',tween=null,amount=0,skipTimer,loading,layer,requestId=0,noticeTimer;
  const skip=root.querySelector('.atlas-loading-skip');
  let first=startup.first,fence;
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
    /* @web */
    const request=startup.request||fetch(root.dataset.national).then(response=>{
    /* @end-web */
    /* @mobile const request=startup.request||offlineDownload(root.dataset.national,()=>{}).then(response=>{ */
      if(!response.ok)throw Error('national relief');
      return response.arrayBuffer();
    });
    startup.request=null;
    loading=request.then(async data=>{
      if(!data||data.byteLength<=221*151+12)throw Error('incomplete relief');
      const height=new Uint8Array(data,0,221*151);
      const image=new Image();
      const url=URL.createObjectURL(new Blob([data.slice(height.length)],{type:'image/webp'}));
      try{image.src=url;await image.decode()}finally{URL.revokeObjectURL(url)}
      if(image.naturalWidth!==1761||image.naturalHeight!==1201)throw Error('unexpected terrain dimensions');
      layer={height,image};
      startup.stage('national');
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
  function cameraForFrame(view,w,h){
    if(!active())return view.camera;
    layer.surface??=nationalSurface(layer.image,layer.height);
    return layer.surface.cameraForFrame(view,amount,w,h);
  }
  function render(view){
    if(!active())return false;
    place(layer.surface.paint(view,amount,canvas.clientWidth,canvas.clientHeight));
    return true;
  }
  function flat(){
    if(regionalDescription!==flatDescription){
      regionalDescription=flatDescription;
      if(!active())canvas.setAttribute('aria-label',regionalDescription);
      root.querySelector('.map-help p').textContent='地图上方是北。点地标查看详情。在总览中选中地图，按减号看全国地势，按加号返回。浅虚线表示省界。';
    }
    if(!active())return;
    const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    const inset=mapIntro.offsetHeight*h/canvas.clientHeight;
    const scale=Math.min(w/6810,(h-inset)/6320);
    const width=scale*longitudeScale*88,height=scale*latitudeScale*60;
    const x=w/2-width*44.3/88,y=(h+inset)/2-height*31.1/60;
    ctx.fillStyle='#f4f0de';
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(layer.image,x,y,width,height);
    const night=nightTerrain();
    if(night){
      ctx.save();
      ctx.globalCompositeOperation='multiply';
      ctx.fillStyle='#2a5584';
      ctx.fillRect(0,0,w,h);
      ctx.restore();
    }
    ctx.beginPath();
    for(const [lon,lat] of edgeTowns)ctx.lineTo(x+(lon-60)*width/88,y+(60-lat)*height/60);
    ctx.closePath();
    ctx.fillStyle=night?'rgba(245,164,72,.74)':'rgba(208,76,26,.48)';
    ctx.fill();
    ctx.strokeStyle='#ffe597';
    ctx.lineWidth=1.5*w/canvas.clientWidth;
    ctx.stroke();
    place((lon,lat)=>[(x+(lon-60)*width/88)*canvas.clientWidth/w,(y+(60-lat)*height/60)*canvas.clientHeight/h]);
  }
  function updateInk(){
    const near=1-fade(.004,.105,amount);
    scene.style.setProperty('--near-opacity',near);
    scene.style.setProperty('--near-caption',1-fade(.15,.43,amount));
    scene.style.setProperty('--far-caption',fade(.43,.76,amount));
    scene.style.setProperty('--map-vignette',1-fade(.06,.55,amount));
    scene.toggleAttribute('data-far-map',near===0);
  }
  function display(phase){
    mode=scene.dataset.scaleView=phase;
    labels.hidden=!active();
    rangeLabels.inert=active();
    pinHost.inert=active();
    target.disabled=mode!=='national';
    compass.disabled=active();
    const view=rendererCache.get(canvas);
    if(view)view.orbit.enabled=!active()&&!draining;
    root.toggleAttribute('data-scale-flight',locked());
    canvas.setAttribute('aria-label',active()?'全国地势。横断山脉位于青藏高原东南缘。放大或按加号返回横断山区。':regionalDescription);
    updateInk();
  }
  function finish(out){
    tween=null;
    amount=out?1:0;
    display(out?'national':'regional');
    layer?.surface?.release();
    if(!out)labelLayoutReady=false;
    queueRender();
  }
  function start(phase){
    const view=rendererCache.get(canvas);
    if(view){
      const eye=view.camera.position.clone(),aim=view.orbit.target.clone();
      clearOrbitDamping(view);
      view.camera.position.copy(eye);
      view.orbit.target.copy(aim);
      view.camera.lookAt(aim);
    }
    draining=touches.size>0;
    const out=phase==='outward';
    if(phase==='inward')restorePose();
    if(motion.matches||!view){
      // Publish the destination in the frame that draws its hit area.
      // A direct switch has no earlier blend frame to position the target.
      tween={out,instant:true};
      queueRender();
      return;
    }
    const intro=phase==='intro';
    amount=out?0:1;
    tween={out,hold:intro?550:0,elapsed:0,duration:intro?1650:1350};
    display(phase);
    queueRender();
  }
  function advance(now){
    if(!active()&&!tween)return;
    if(!eligible()||flight){returnPose=null;return finish(false)}
    if(!tween||root.hasAttribute('data-atlas-loading'))return;
    if(tween.instant)return finish(tween.out);
    // Use rendered frames as the clock. A cold shader upload, a delayed GPU
    // or a backgrounded tab must never skip the transition in one step.
    const delta=Math.max(0,now-(tween.last??now));
    tween.last=now;
    if(tween.hold>0){
      tween.hold=Math.max(0,tween.hold-delta);
    }else{
      tween.elapsed+=Math.min(delta,52);
    }
    const f=Math.min(1,tween.elapsed/tween.duration);
    if(f>=1&&mode==='intro')startup.markPlayed();
    if(f>=1||motion.matches)return finish(tween.out);
    const ease=f*f*(3-2*f);
    amount=tween.out?ease:1-ease;
    updateInk();
  }
  function waiting(){
    const view=rendererCache.get(canvas);
    return first&&eligible()&&view&&!motion.matches&&!view.shadeFailed&&
      (!layer||!view.shadeTexture||view.shadeFading);
  }
  // Poll once per animation frame without submitting more work while the GPU
  // finishes the two terrain passes. Keep the camera clock stopped under cover.
  function awaitingFrame(){
    if(!fence)return false;
    const {gl,sync}=fence;
    if(sync&&!gl.isContextLost()){
      if(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED)return true;
      gl.deleteSync(sync);
    }
    fence=null;
    startup.stage('frame');
    return true; // present the completed progress bar before uncovering the map
  }
  function opening(){
    clearTimeout(skipTimer);
    skip.hidden=true;
    if(mode==='intro'&&!tween.submitted){
      tween.submitted=true;
      const gl=rendererCache.get(canvas).renderer.getContext();
      fence={gl,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};
      gl.flush();
      return true;
    }
    const ready=first&&eligible()&&layer&&!motion.matches&&rendererCache.get(canvas)?.shadeTexture;
    first=false;
    if(!ready)return false;
    startup.stage('region');
    start('intro');
    return true;
  }
  function init(){
    display('regional');
    if(!first)return;
    startup.stage('app');
    // A slow transfer offers a way out. It never silently cancels the intro.
    skipTimer=setTimeout(()=>{if(first)skip.hidden=false},6000);
    skip.addEventListener('click',()=>{first=false;queueRender()},{once:true});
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
  return {init,opening,waiting,awaitingFrame,preparing:()=>first,cameraForFrame,active,locked,advance,render,flat,
    bearing:view=>northCompassBearing(view)*(1-amount)};
})();
