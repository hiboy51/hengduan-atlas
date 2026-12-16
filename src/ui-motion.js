// Content arrives after the destination, focus and scroll are set. Neither
// routing nor input ever waits for an animation or an outgoing screenshot.
const uiMotion=(()=>{
  const active=new Set();
  function stop(){
    for(const effect of active) effect.cancel();
    active.clear();
  }
  motion.addEventListener('change',()=>{if(motion.matches) stop()});
  function reveal(node,name,dy=6,time=185,dx=0){
    if(!node?.animate||node.hidden||motion.matches||root.hasAttribute('data-atlas-loading')) return;
    const start={opacity:.62},end={opacity:1};
    if(dx||dy){
      start.translate=dx+'px '+dy+'px';
      end.translate='0 0';
    }
    const effect=node.animate([start,end],{
      id:'atlas-ui-'+name,duration:time,easing:'cubic-bezier(.2,.72,.24,1)'
    });
    active.add(effect);
    effect.oncancel=effect.onfinish=()=>active.delete(effect);
  }
  function key(){
    if(!columnView.hidden) return 'journal/'+columnTopic+'/'+(columnArticle||'');
    // The camera and the text cursor have their own continuity. Changing
    // search text or following an article heading must not turn a page.
    return atlasRoute().split('&q=')[0]+'/'+(compactSection.matches?mapView.dataset.mobileView:'');
  }
  // Keep opaque paper, sticky tools and sheet handles in their final
  // positions. A translucent moving pane lets map lettering bleed through.
  function journal(shift){
    if(columnArticle){
      reveal(columnHero,'article-title',shift,185);
      reveal(columnContent,'article',shift,210);
    }else reveal(columnDirectory,'directory',shift);
  }
  function reading(shift){
    for(const block of readingPanel.querySelectorAll(':scope > :is(.reading-header,#ha-place-facts,.description,.knowledge,.place-directory)')){
      reveal(block,'reading',shift,190);
    }
  }
  function page(back=false){
    if(exploreDialog.open) return;
    stop();
    if(motion.matches) return;
    const shift=back?-5:7;
    if(!columnView.hidden) journal(shift);
    else if(!compactSection.matches||mapView.dataset.mobileView==='reading'){
      reading(shift);
    }else if(state.mode==='places'){
      reveal(root.querySelector('#ha-mobile-place-type'),'place',3,150);
    }else if(!chapterFacts.hidden){
      // Keep the hit boxes of the chart, slider and river controls fixed.
      reveal(chapterFacts,'chapter',0,170);
    }else if(!mapIntro.hidden){
      reveal(rangeCaption.textContent?rangeCaption:mapIntro.firstElementChild,'caption',3,160);
    }
  }
  function changed(previous,back){
    if(previous!==key()) page(back);
  }
  function explore(){
    stop();
    const mobile=compactSection.matches;
    reveal(exploreScroll,'explore',mobile?10:0,205,mobile?0:7);
  }
  function category(back){
    stop();
    reveal(back?exploreScroll:exploreList,'category',back?-5:6,175);
  }
  function sheet(node,expanding){
    stop();
    const shift=expanding?8:-5;
    if(node===columnView) journal(shift);
    else reading(shift);
  }
  return {stop,key,page,changed,explore,category,sheet,reveal};
})();
