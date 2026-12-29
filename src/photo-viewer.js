function photoSourceLabel(data){
  /* @web */
  if(data.satellite)return '原图与出处';
  /* @end-web */
  /* @mobile if(data.satellite)return '影像出处'; */
  if(data.sourceType==='unsplash')return '转载自 Unsplash';
  if(data.sourceType==='flickr')return '转载自 Flickr';
  if(data.sourceType==='peopo')return '转载自 PeoPo《'+data.title+'》';
  return data.sourceType==='publication'?'转载自论文原图':'转载自维基共享资源';
}
function photoCopyNote(data){
  const frame=data.frameAt?' · 视频截帧 '+data.frameAt:'';
  const note=data.reportDisclosesAI?' · 原报道注明使用 AI 辅助，未说明具体环节':'';
  return frame+(data.crop?' · 裁切缩图':' · 缩图')+note;
}
// One photograph, two scales. Pan the enlarged copy without changing the map.
const atlasPhotoViewer=(()=>{
  const get=selector=>mediaDialog.querySelector(selector);
  const stage=get('.media-stage'),image=get('img'),head=get('.dialog-head');
  const footer=get('.media-details'),zoom=get('[data-media-scale]');
  const frames=new WeakMap();
  const status=get('.media-original-status'),error=get('.media-error');
  /* @web */
  let originalRequest=null,originalUrl=null;
  // Only a reviewed file may replace the local preview, and only on request.
  // Keep the same frame and pan position until the original has decoded.
  async function loadOriginal(data){
    const controller=originalRequest=new AbortController();
    const cancel=setTimeout(()=>controller.abort(),15000);
    status.hidden=false;
    status.textContent='正在加载原片…';
    let url;
    try{
      const {integrity}=data.original;
      if(!integrity||!('integrity' in Request.prototype))throw Error('Integrity verification unavailable');
      const response=await fetch(data.original.url,{
        integrity,signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'
      });
      if(!response.ok)throw Error('Original unavailable');
      url=URL.createObjectURL(await response.blob());
      const preload=new Image();
      preload.src=url;
      await preload.decode();
      if(originalRequest!==controller)return;
      if(controller.signal.aborted)throw Error('Original timed out');
      originalUrl=url;
      image.src=url;
      get('.media-byline').textContent=data.author+' · 拍摄于 '+data.takenOn+' · 原片';
      status.hidden=true;
    }catch{
      if(originalRequest===controller){
        status.textContent='原片没能打开，当前显示图集缩图。';
        status.hidden=!image.naturalWidth;
        error.hidden=!image.complete||Boolean(image.naturalWidth);
      }
    }finally{
      clearTimeout(cancel);
      if(url&&url!==originalUrl)URL.revokeObjectURL(url);
      if(originalRequest===controller)originalRequest=null;
    }
  }
  /* @end-web */
  let zoomed=false,pointer=null,opened=null,dimensions=null,entry=null,leaving=false;
  function layout(keepCenter=true){
    if(!mediaDialog.open||!dimensions)return;
    const x=keepCenter?(stage.scrollLeft+stage.clientWidth/2)/Math.max(1,stage.scrollWidth):.5;
    const y=keepCenter?(stage.scrollTop+stage.clientHeight/2)/Math.max(1,stage.scrollHeight):.5;
    // Fit the actual pixels. The credit can scroll on short screens, the toolbar stays put.
    const height=Math.floor(Math.min(innerHeight,parseFloat(getComputedStyle(mediaDialog).maxHeight)||innerHeight));
    const reserve=Math.min(footer.scrollHeight,Math.floor(height*.32));
    const maxHeight=Math.max(1,height-head.offsetHeight-reserve-1);
    const [w,h]=dimensions;
    const factor=Math.min(stage.clientWidth/w,maxHeight/h);
    const fitWidth=Math.max(1,w*factor),fitHeight=Math.max(1,h*factor);
    // A portrait displayed beside a very short viewport can start much smaller
    // than in the article. Let the second scale reach the width of the text too.
    const scale=zoomed?Math.max(2,Math.min(4,(opened?.clientWidth||0)*1.25/fitWidth)):1;
    stage.style.height=Math.min(maxHeight,Math.ceil(fitHeight))+'px';
    image.style.width=fitWidth*scale+'px';
    image.style.height=fitHeight*scale+'px';
    stage.scrollLeft=x*stage.scrollWidth-stage.clientWidth/2;
    stage.scrollTop=y*stage.scrollHeight-stage.clientHeight/2;
  }
  function stopDrag(){
    if(pointer&&stage.hasPointerCapture(pointer.id))stage.releasePointerCapture(pointer.id);
    pointer=null;
    stage.removeAttribute('data-dragging');
  }
  function setScale(enlarge){
    stopDrag();
    zoomed=enlarge;
    zoom.querySelector('span').textContent=enlarge?'还原':'放大';
    zoom.setAttribute('aria-pressed',String(enlarge));
    stage.toggleAttribute('data-enlarged',enlarge);
    stage.tabIndex=enlarge?0:-1;
    stage.setAttribute('aria-label',enlarge?'大图，可拖动或按方向键移动':'整幅图片');
    layout(false);
  }
  function changeScale(enlarge){
    setScale(enlarge);
    saveNavigationSnapshot();
  }
  zoom.addEventListener('click',()=>changeScale(!zoomed));
  mediaDialog.addEventListener('keydown',event=>{
    if(event.ctrlKey||event.altKey||event.metaKey||zoom.disabled)return;
    const directions={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
    if(zoomed&&Object.hasOwn(directions,event.key)&&(event.target===zoom||stage.contains(event.target))){
      event.preventDefault();
      const [dx,dy]=directions[event.key];
      stage.scrollBy({left:dx*stage.clientWidth*.35,top:dy*stage.clientHeight*.35,behavior:'instant'});
    }else if(['+','=','-','0'].includes(event.key)){
      event.preventDefault();
      changeScale(event.key==='+'||event.key==='=');
      zoom.focus({preventScroll:true});
    }
  });
  // Native scrolling gives touchscreens two-axis dragging and normal momentum.
  stage.addEventListener('pointerdown',event=>{
    if(!zoomed||event.pointerType!=='mouse'||event.button!==0)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop};
    stage.setPointerCapture(pointer.id);
    stage.setAttribute('data-dragging','');
  });
  stage.addEventListener('pointermove',event=>{
    if(pointer?.id!==event.pointerId)return;
    stage.scrollLeft=pointer.left+pointer.x-event.clientX;
    stage.scrollTop=pointer.top+pointer.y-event.clientY;
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    stage.addEventListener(name,event=>{if(event.pointerId===pointer?.id)stopDrag()});
  }
  addEventListener('resize',()=>layout());
  new ResizeObserver(()=>layout()).observe(footer);
  function loaded(){
    if(!mediaDialog.open||!image.naturalWidth)return;
    dimensions=[image.naturalWidth,image.naturalHeight];
    zoom.disabled=false;
    error.hidden=true;
    /* @web */
    if(entry?.online&&!originalRequest)status.hidden=Boolean(originalUrl);
    /* @end-web */
    layout();
  }
  image.addEventListener('load',loaded);
  image.addEventListener('error',()=>{
    if(!mediaDialog.open||!image.complete||image.naturalWidth)return;
    zoom.disabled=true;
    /* @web */
    if(originalRequest)return;
    /* @end-web */
    status.hidden=true;
    error.hidden=false;
  });
  // A photo has a history entry at the article's URL. A native Back, Escape
  // and the close button all consume that one entry without rebuilding the map.
  function dismiss(restoreFocus){
    stopDrag();
    entry=null;
    leaving=false;
    mediaDialog.close();
    if(restoreFocus&&opened?.isConnected)opened.focus({preventScroll:true});
    opened=null;
    dimensions=null;
    /* @web */
    originalRequest?.abort();
    originalRequest=null;
    /* @end-web */
    image.removeAttribute('src');
    /* @web */
    if(originalUrl)URL.revokeObjectURL(originalUrl);
    originalUrl=null;
    /* @end-web */
  }
  function requestClose(event){
    event.preventDefault();
    if(leaving)return;
    if(!history.state?.atlas?.media)return dismiss(true);
    leaving=true;
    saveNavigationSnapshot();
    history.back();
  }
  get('form').addEventListener('submit',requestClose);
  mediaDialog.addEventListener('cancel',requestClose);
  stage.addEventListener('scroll',()=>{
    if(entry&&!leaving)scheduleNavigationSnapshot();
  });
  function items(){
    return Array.from((columnView.hidden?readingPanel:columnView).querySelectorAll('button')).filter(b=>frames.has(b));
  }
  function present(data,opener,token){
    entry={index:token.index,alt:token.alt,online:Boolean(data.online)};
    opened=opener;
    image.alt=data.alt;
    zoom.disabled=true;
    error.hidden=status.hidden=true;
    const original=opener.querySelector('img');
    dimensions=original?.naturalWidth?[original.naturalWidth,original.naturalHeight]:[data.width||4,data.height||3];
    image.src=data.src;
    const credit=data.satellite?'卫星图 · Contains modified Copernicus Sentinel data '+data.takenOn.slice(0,4):
      '拍摄于 '+data.takenOn+photoCopyNote(data);
    get('.media-subject').textContent=data.caption;
    get('.media-byline').textContent=data.author+' · '+credit;
    const source=get('.media-link');
    /* @web */
    source.href=data.url;
    /* @end-web */
    /* @mobile offlineCredit(source,data.url); */
    source.textContent=photoSourceLabel(data);
    source.title=data.title||'';
    /* @web */
    get('.media-license').href=data.licenseUrl;
    /* @end-web */
    /* @mobile offlineCredit(get('.media-license'),data.licenseUrl); */
    get('.media-license').textContent=data.license;
    mediaDialog.showModal();
    footer.scrollTop=0;
    setScale(Boolean(token.enlarged));
    if(image.complete)loaded();
    /* @web */
    if(data.online)loadOriginal(data);
    /* @end-web */
    if(zoomed){
      stage.scrollLeft=token.x*(stage.scrollWidth-stage.clientWidth);
      stage.scrollTop=token.y*(stage.scrollHeight-stage.clientHeight);
    }
  }
  return {
    dismiss,
    bind(data,opener){
      frames.set(opener,data);
      opener.addEventListener('click',()=>{
        if(mediaDialog.open)return;
        saveNavigationSnapshot();
        const media={index:items().indexOf(opener),alt:data.alt,online:Boolean(data.online)};
        history.pushState({atlas:{...history.state.atlas,media}},'',location.href);
        present(data,opener,media);
      });
    },
    snapshot(){
      if(!entry)return {};
      const x=stage.scrollLeft/Math.max(1,stage.scrollWidth-stage.clientWidth);
      const y=stage.scrollTop/Math.max(1,stage.scrollHeight-stage.clientHeight);
      return {media:{...entry,enlarged:zoomed,x,y}};
    },
    reopen(token){
      const opener=items()[token.index],data=frames.get(opener);
      if(!data||data.alt!==token.alt||Boolean(data.online)!==Boolean(token.online)||mediaDialog.open)return false;
      present(data,opener,token);
      return true;
    }
  };
})();
