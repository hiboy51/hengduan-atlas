// Only a reviewed link in the current reading pane can open an original page.
// Do not derive a frame URL or permissions from a route or a history entry.
const sourceReader=(()=>{
  const dialog=root.querySelector('#ha-source'),caption=dialog.querySelector('div');
  const original=dialog.querySelector('a'),status=dialog.querySelector('p');
  const sources=new WeakMap();
  const stage=dialog.querySelector('.source-stage');
  let opener,frame,entry,closing=false;
  // Only size the publisher's whole page. Follow its native fragment once,
  // without seeking inside a foreign document or cropping its contents.
  function fitPage(){
    if(!frame)return;
    const w=stage.clientWidth,h=stage.clientHeight;
    if(!w||!h)return;
    const [percent,headroom]=sources.get(opener).fit;
    const minimum=Math.min(w,320);
    const width=percent?Math.min(w,Math.max(minimum,Math.floor((h-headroom)*100/percent))):
      Math.max(w,Math.min(700,Math.floor(w*headroom/h)));
    const scale=Math.min(1,w/width,h/Math.ceil(headroom+width*percent/100));
    frame.style.width=width+'px';
    frame.style.height=Math.floor(h/scale)+'px';
    frame.style.transform='translateX(-50%) scale('+scale+')';
  }
  new ResizeObserver(fitPage).observe(stage);
  function items(){
    const panel=columnView.hidden?readingPanel:columnView;
    return Array.from(panel.querySelectorAll('a[aria-haspopup=dialog]')).filter(n=>sources.has(n));
  }
  function present(link,token){
    const {url,mode,fit}=sources.get(link);
    dialog.style.setProperty('--source-aspect',fit[0]?100/fit[0]:2);
    const name='原文照片';
    opener=link;
    entry=token;
    dialog.setAttribute('aria-label','阅读'+name);
    dialog.querySelector('span').textContent=new URL(url).hostname;
    original.href=url;
    original.textContent='在原站打开 ↗';
    const details=Array.from(link.querySelectorAll(':scope > span, :scope > small'),n=>n.cloneNode(true));
    for(const child of details)child.hidden=false;
    caption.replaceChildren(...details);
    status.hidden=false;
    dialog.showModal();
    caption.scrollTop=0;
    dialog.toggleAttribute('data-offline',!navigator.onLine);
    if(!navigator.onLine){
      status.textContent='当前离线，联网后可重新打开'+name+'。';
      return;
    }
    status.textContent='正在打开'+name+'…';
    frame=document.createElement('iframe');
    frame.title=name+' · '+link.firstElementChild.textContent;
    frame.setAttribute('sandbox',mode==='gallery'?'allow-scripts':'');
    frame.referrerPolicy='no-referrer';
    frame.setAttribute('credentialless','');
    frame.allow="autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'; fullscreen 'none'";
    // Cross-origin load also fires on errors. The original remains accessible
    // in the fixed header even if the publisher starts denying framing.
    frame.onload=event=>{if(event.target===frame)status.hidden=true};
    fitPage();
    frame.src=url;
    stage.append(frame);
  }
  function dismiss(restoreFocus){
    frame?.remove();
    dialog.close();
    if(restoreFocus&&opener?.isConnected)opener.focus({preventScroll:true});
    entry=opener=frame=null;
    closing=false;
  }
  function close(event){
    event.preventDefault();
    if(closing)return;
    if(!history.state?.atlas?.sourcePage)return dismiss(true);
    closing=true;
    frame?.remove();
    // A click inside the publisher's document can add joint history entries.
    // Return to the atlas entry that opened the reader, not the previous frame.
    const nav=window.navigation,previous=nav?.entries()[nav.currentEntry?.index-1];
    if(previous?.key===entry.from&&previous?.url===location.href&&previous.sameDocument){
      nav.traverseTo(previous.key).finished.catch(()=>{if(closing)history.back()});
    }else{
      history.back();
    }
    const leaving=entry;
    setTimeout(()=>{
      if(closing&&entry===leaving){
        dismiss(true);
        saveNavigationSnapshot();
      }
    },500);
  }
  dialog.querySelector('button').onclick=close;
  dialog.addEventListener('cancel',close);
  return {
    get open(){return dialog.open},
    dismiss,
    bind(link,mode,fit){
      const url=link.href;
      link.dataset.reader=mode;
      link.setAttribute('aria-haspopup','dialog');
      link.setAttribute('aria-controls',dialog.id);
      sources.set(link,{url,mode,fit});
      link.addEventListener('click',event=>{
        if(event.defaultPrevented||event.button||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
        event.preventDefault();
        if(dialog.open)return;
        saveNavigationSnapshot();
        const sourcePage={index:items().indexOf(link),url,from:window.navigation?.currentEntry?.key};
        history.pushState({atlas:{...history.state.atlas,sourcePage}},'',location.href);
        present(link,sourcePage);
      });
    },
    snapshot(){return entry?{sourcePage:entry}:{}},
    reopen(token){
      const link=items()[token.index];
      if(!link||sources.get(link).url!==token.url||dialog.open)return false;
      present(link,token);
      return true;
    }
  };
})();
