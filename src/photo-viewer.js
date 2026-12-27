// One photograph, two scales. Pan the enlarged copy without changing the map.
const atlasPhotoViewer=(()=>{
  const get=selector=>mediaDialog.querySelector(selector);
  const stage=get('.media-stage'),image=get('img'),head=get('.dialog-head');
  const footer=get('.media-details'),zoom=get('[data-media-scale]');
  const frames=new WeakMap();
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
    layout();
  }
  image.addEventListener('load',loaded);
  image.addEventListener('error',()=>{
    if(!mediaDialog.open)return;
    zoom.disabled=true;
    get('.media-error').hidden=false;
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
    image.removeAttribute('src');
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
    entry={index:token.index,alt:token.alt};
    opened=opener;
    image.alt=data.alt;
    zoom.disabled=true;
    get('.media-error').hidden=true;
    const original=opener.querySelector('img');
    dimensions=original.naturalWidth?[original.naturalWidth,original.naturalHeight]:[data.width||4,data.height||3];
    image.src=data.src;
    const credit=data.satellite?'卫星图 · Contains modified Copernicus Sentinel data '+data.takenOn.slice(0,4):
      '拍摄于 '+data.takenOn+(data.crop?' · 裁切缩图':'');
    get('.media-subject').textContent=data.caption;
    get('.media-byline').textContent=data.author+' · '+credit;
    get('.media-link').href=data.url;
    get('.media-license').href=data.licenseUrl;
    get('.media-license').textContent=data.license;
    mediaDialog.showModal();
    footer.scrollTop=0;
    setScale(Boolean(token.enlarged));
    if(image.complete)loaded();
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
        const media={index:items().indexOf(opener),alt:data.alt};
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
      if(!data||data.alt!==token.alt||mediaDialog.open)return false;
      present(data,opener,token);
      return true;
    }
  };
})();
