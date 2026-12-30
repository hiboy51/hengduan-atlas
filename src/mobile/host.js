// Mobile contract. The map knows nothing about APKs or platform-specific paths.
const mobileHost=(()=>{
  const port=window.AtlasBridge;
  const send=(type,fields={})=>port?.postMessage(JSON.stringify({v:1,type,...fields}));
  const help=root.querySelector('.map-help'),sound=root.querySelector('#ha-sound-toggle');
  const nationalButton=root.querySelector('.national-target');
  const atNational=()=>nationalView.active()&&!nationalView.locked();
  const dialog=()=>document.querySelector('dialog[open]');
  const rootOverview=()=>navigationDepth===0&&columnView.hidden&&atlasRoute()==='#story=overview';
  const rootReading=()=>rootOverview()&&compactSection.matches&&mapView.dataset.mobileView==='reading';
  const rootExtent=()=>rootOverview()&&state.extent;
  const hasBack=()=>Boolean(dialog()||help?.open||!sectionPanel.hidden||
    atNational()||rootReading()||rootExtent()||navigationDepth>0||!columnView.hidden||atlasRoute()!=='#story=overview');
  let previous='',active=true,muted=true,lastRequest=0,busy=false,pending=0;
  function report(){
    const info={back:hasBack(),dark:root.dataset.theme==='dark',audio:sound.hasAttribute('data-audio-wanted')};
    if(!info.audio){muted=true;syncActivity()}
    const summary=JSON.stringify(info);
    if(summary!==previous){previous=summary;send('state',info)}
  }
  function back(){
    const top=dialog();
    if(top===exploreDialog&&savedList.active()){
      (top.querySelector('[data-saved-edit][aria-pressed=true]')||top.querySelector('[data-saved-back]')).click();
    }else if(top===exploreDialog&&!photoOptions.hidden){
      photoToggle.click();
    }else if(top){
      if(top.dispatchEvent(new Event('cancel',{cancelable:true})))top.close();
    }else if(help?.open){
      help.open=false;
    }else if(!sectionPanel.hidden){
      setRidgeSection(false);
      saveNavigationSnapshot();
    }else if(atNational()){
      nationalButton.click();
    }else if(rootReading()){
      setMobileView('map');
      saveNavigationSnapshot();
    }else if(rootExtent()){
      toggleResearchExtent();
      saveNavigationSnapshot();
    }else if(navigationDepth>0){
      atlasBack();
    }else if(!columnView.hidden||atlasRoute()!=='#story=overview'){
      navigateAtlas(()=>showStory('overview'),true);
    }else return false;
    return true;
  }
  function finish(){
    busy=false;
    report();
    if(pending){pending--;requestBack()}
  }
  function requestBack(){
    if(busy){pending=Math.min(3,pending+1);return}
    if(!hasBack()){pending=0;report();return}
    busy=true;
    const waitsForPop=mediaDialog.open&&history.state?.atlas?.media||
      exploreDialog.open&&!savedList.active()&&photoOptions.hidden&&navigationDepth>0||
      !dialog()&&!help?.open&&sectionPanel.hidden&&!atNational()&&navigationDepth>0;
    let timer;
    const done=()=>{
      clearTimeout(timer);
      removeEventListener('popstate',done);
      queueMicrotask(finish);
    };
    if(waitsForPop){
      addEventListener('popstate',done,{once:true});
      timer=setTimeout(done,700);
    }
    back();
    if(!waitsForPop)done();
  }
  function syncActivity(reason=''){
    const paused=!active||muted;
    const block=paused&&active&&sound.hasAttribute('data-audio-wanted')?reason:'';
    if(window.atlasAudioPaused!==paused||window.atlasAudioReason!==block){
      window.atlasAudioPaused=paused;
      window.atlasAudioReason=block;
      window.dispatchEvent(new Event('atlas:audio'));
    }
  }
  let about;
  if(port)port.onmessage=event=>{
    let msg;
    try{msg=JSON.parse(event.data)}catch{return}
    if(msg?.v!==1)return;
    switch(msg.type){
      case 'viewport': applyAtlasCutout(msg.cutout);break;
      case 'capabilities':
        if(about&&msg.about===true){
          about.disabled=false;
          about.querySelector('.app-info').style.display='';
          about.setAttribute('aria-label','关于穿行横断，检查更新');
          about.setAttribute('aria-haspopup','dialog');
          about.title='关于穿行横断';
        }
        break;
      case 'back':
        if(Number.isSafeInteger(msg.id)&&msg.id>lastRequest){lastRequest=msg.id;requestBack()}
        break;
      case 'visible':
        if(typeof msg.value!=='boolean'||msg.value===active)break;
        active=msg.value;
        window.atlasPaused=!active;
        if(!active){
          muted=true;
          mobileSession.save();
          if(frame!==undefined){cancelAnimationFrame(frame);frame=undefined}
        }
        syncActivity();
        dispatchEvent(new Event(active?'atlas:resume':'atlas:pause'));
        if(active){queueRender();report()}
        break;
      case 'save': mobileSession.save();break;
      case 'audio':
        muted=msg.muted!==false||!active||!sound.hasAttribute('data-audio-wanted');
        syncActivity(typeof msg.reason==='string'?msg.reason:'');
        break;
    }
  };
  if(port){
    const mast=root.querySelector('.mast'),mark=mast.querySelector('.mark');
    const name=Array.from(mast.childNodes).find(n=>n.nodeType===3&&n.textContent.includes('穿行横断'));
    about=document.createElement('button');
    about.type='button';
    about.setAttribute('data-app-about','');
    about.disabled=true;
    about.setAttribute('aria-label','穿行横断');
    const title=document.createElement('b');
    title.className='app-name';
    title.textContent=name?.textContent.trim()||'穿行横断';
    name?.remove();
    mast.prepend(about);
    about.append(mark,title);
    about.insertAdjacentHTML('beforeend','<svg class="app-info" viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="8" cy="8" r="6.5"/><path d="M8 7.3v4M8 4.7v.2"/></svg>');
    about.querySelector('.app-info').style.display='none';
    about.addEventListener('click',()=>{mobileSession.save();send('about')});
  }
  const observer=new MutationObserver(report);
  for(const el of [...root.querySelectorAll('dialog'),help,root,nationalButton,sectionPanel,sound,mapView,extentButton]){
    if(el)observer.observe(el,{attributes:true,attributeFilter:['open','hidden','disabled','data-theme','data-audio-wanted','data-scale-flight','data-mobile-view','aria-pressed']});
  }
  addEventListener('atlas:navigation',report);
  addEventListener('popstate',()=>queueMicrotask(report));
  let lost=false,firstFrame=false;
  function graphicsLost(error){
    if(lost)return;
    lost=true;
    if(error)console.error(error);
    try{mobileSession.save()}finally{send('graphicsLost')}
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    graphicsLost();
  });
  send('ready',{content:mobileSession.content,resumed:mobileSession.resumed});
  mobileSession.changed();
  report();
  // A catalogue may be the first visible page. Never report a map frame
  // before the camera and either the GPU or the 2D renderer completed a draw.
  function rendered(){
    if(firstFrame||lost||root.hasAttribute('data-atlas-loading'))return;
    if(!mapView.hidden&&(!canvas.dataset.mode||!canvas.width||!canvas.height||nationalView.locked()))return;
    firstFrame=true;
    requestAnimationFrame(()=>{if(!lost)send('rendered',{mode:mapView.hidden?'reading':canvas.dataset.mode})});
  }
  if(mapView.hidden)rendered();
  return {graphicsLost,rendered,saveSound:choice=>send('soundChoice',choice)};
})();
