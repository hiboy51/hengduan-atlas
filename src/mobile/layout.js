// The offline WebView keeps the atlas, canvas and navigation stack alive on rotation.
const applyAtlasCutout=(() => {
  const wide=matchMedia('(orientation:landscape) and (min-width:480px) and (max-height:530px)');
  const header=root.querySelector('.head');
  const controls=root.querySelector('.mobile-map-tools');
  const readerSwitch=root.querySelector('.mobile-map-switch');
  const mapButton=readerSwitch.querySelector('[data-mobile-view=map]');
  const readingLabel=mobileReadingButton.lastChild;
  const originalLabel=readingLabel.textContent;
  const placeName=root.querySelector('#ha-mobile-place-type');
  const bars=[
    [root.querySelector('.atlas .rail'),header],
    [root.querySelector('.mobile-place-rail'),header],
    [root.querySelector('.header-attribution'),scene.querySelector('.map-key-strip')]
  ].map(([node,slot])=>{
    const home=document.createComment('Portrait navigation');
    node.before(home);
    return {node,home,slot};
  });
  fullscreenButton.hidden=true;

  function arrange(){
    root.toggleAttribute('data-app-landscape',wide.matches);
    for(const {node,home,slot} of bars){
      if(wide.matches) slot.append(node);
      else home.after(node);
    }
    readingLabel.textContent=wide.matches?'资料':originalLabel;
    if(wide.matches) mapButton.setAttribute('aria-label','收起资料，查看地图');
    else mapButton.removeAttribute('aria-label');
    syncScene();
  }
  function syncScene(){
    // The web sheet already handles individual places. Group and chapter
    // descriptions also share the screen with a live map in landscape.
    const reading=mapView.dataset.mobileView==='reading'&&columnView.hidden&&compactSection.matches;
    const split=wide.matches?root.dataset.sheet!=='full':root.dataset.sheet==='half';
    const inactive=reading&&!split;
    if(scene.inert!==inactive) scene.inert=inactive;
    if(wide.matches&&!placeName.childElementCount) setGeographicText(placeName,placeName.textContent);
    if(!wide.matches&&placeName.childElementCount) placeName.textContent=placeName.textContent;
    readingPanel.toggleAttribute('data-group-caption-on-map',
      wide.matches&&split&&Boolean(state.group)&&tag.textContent===placeName.textContent);
    labelLayoutReady=false;
    queueRender();
  }
  const sheetObserver=new MutationObserver(syncScene);
  if(!CSS.supports('selector(:has(*))')){
    const camera=controls.querySelector('.mobile-camera-tools');
    const cover=readingCover.closest('.reading-header');
    const syncLegacy=()=>{
      root.toggleAttribute('data-app-reading',mapView.dataset.mobileView==='reading');
      for(const el of [controls,camera])el.toggleAttribute('data-app-locator',!locatorControls.hidden);
      chapterDock.toggleAttribute('data-app-facts',!chapterFacts.hidden);
      cover.toggleAttribute('data-app-cover',!readingCover.hidden);
    };
    const legacy=new MutationObserver(syncLegacy);
    for(const el of [mapView,locatorControls,chapterFacts,readingCover]){
      legacy.observe(el,{attributes:true,attributeFilter:['hidden','data-mobile-view']});
    }
    syncLegacy();
  }
  sheetObserver.observe(mapView,{attributes:true,attributeFilter:['data-mobile-view']});
  sheetObserver.observe(root,{attributes:true,attributeFilter:['data-sheet','data-journal','data-long-read']});
  wide.addEventListener('change',arrange);
  arrange();

  // Rectangles are in window pixels. Only inset the tools that can cross a
  // camera. A centred punch hole does not move the top or bottom rows.
  let cutouts=[];
  function fitCutouts(){
    const sides={left:0,right:0};
    const tools={left:0,right:0};
    if(wide.matches)for(const box of cutouts){
      const side=box.left+box.right<innerWidth?'left':'right';
      const depth=side==='left'?box.right:innerWidth-box.left;
      if(depth<=0||depth>innerWidth/3||box.top>=innerHeight)continue;
      sides[side]=Math.max(sides[side],depth);
      // Header and caption, or camera controls and the secondary row.
      if(box.top<110||box.bottom>innerHeight-110)tools[side]=sides[side]+6;
    }
    for(const side of ['left','right']){
      root.style.setProperty('--cut-'+side,sides[side]+'px');
      root.style.setProperty('--tool-'+side,tools[side]+'px');
    }
    labelLayoutReady=false;
    queueRender();
  }

  // The atlas reserves space around controls inside the scene. In landscape
  // these three siblings also float above the terrain and must enter that test.
  const obstacles=mapLabelObstacles;
  mapLabelObstacles=()=>{
    const boxes=obstacles();
    if(wide.matches){
      const bounds=canvas.getBoundingClientRect();
      for(const box of cutouts){
        boxes.push({left:box.left-bounds.left,right:box.right-bounds.left,
          top:box.top-bounds.top,bottom:box.bottom-bounds.top});
      }
      for(const el of [header,controls,readerSwitch]){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height||getComputedStyle(el).visibility==='hidden') continue;
        boxes.push({left:r.left-bounds.left,right:r.right-bounds.left,
          top:r.top-bounds.top,bottom:r.bottom-bounds.top});
      }
    }
    return boxes;
  };

  // Remember the first unobscured paragraph, illustration or list row. A path
  // under the existing pane survives rebuilding the same route on Back, and
  // avoids measuring every row in the destination list.
  const savedPane=exploreDialog.querySelector('#ha-saved-list');
  const handle=readingPanel.querySelector('.sheet-handle');
  const panes={article:columnView,place:readingPanel,results:exploreScroll,saved:savedPane};
  function activePane(){
    if(exploreDialog.open) return savedList.active()?'saved':'results';
    if(!columnView.hidden) return 'article';
    if(!readingPanel.inert) return 'place';
  }
  function readerTop(pane){
    const bar=pane===columnView?journalTools:pane===readingPanel?handle:null;
    return pane.getBoundingClientRect().top+(bar?.offsetHeight||0);
  }
  function capture(){
    const key=activePane(),pane=panes[key];
    if(!pane||!pane.scrollTop||!pane.clientWidth) return;
    const top=readerTop(pane);
    const r=pane.getBoundingClientRect();
    const node=document.elementFromPoint(r.x+r.width*.42,Math.min(top+14,r.bottom-2));
    if(!node||node===pane||!pane.contains(node)) return;
    const item=node.closest('.column-section > *, .column-entry, .explore-results button, #ha-saved-list li, figure, p, h1, h2, li, button, summary')||node;
    if(!pane.contains(item)||!item.offsetHeight) return;
    const path=[];
    for(let n=item;n!==pane;n=n.parentElement){
      path.unshift(Array.prototype.indexOf.call(n.parentElement.children,n));
    }
    const box=item.getBoundingClientRect();
    return {key,width:pane.clientWidth,route:atlasRoute(),path,offset:(box.top-top)/box.height};
  }
  function restore(anchor){
    if(!anchor||anchor.key!==activePane()||anchor.route!==atlasRoute()) return;
    const pane=panes[anchor.key];
    if(!pane||!pane.clientWidth||pane.clientWidth===anchor.width||
       !Array.isArray(anchor.path)||anchor.path.length>24||!Number.isFinite(anchor.offset)) return;
    let item=pane;
    for(const index of anchor.path){
      if(!Number.isInteger(index)||index<0||!(item=item.children[index])) return;
    }
    const box=item.getBoundingClientRect();
    if(box.height) pane.scrollTop+=box.top-readerTop(pane)-box.height*anchor.offset;
  }

  // Only the offline build extends the ordinary pixel offsets. Preserve those
  // exact offsets when pane width has not changed, including on a normal Back.
  let current,frame;
  function track(){
    if(!frame) frame=requestAnimationFrame(()=>{
      frame=undefined;
      current=capture();
    });
  }
  for(const pane of Object.values(panes)) pane.addEventListener('scroll',track,{passive:true});
  window.addEventListener('resize',()=>{
    fitCutouts();
    restore(current);
    track();
    scheduleNavigationSnapshot();
  });
  const snapshot=navigationSnapshot;
  navigationSnapshot=()=>{
    const data=snapshot();
    const anchor=capture();
    if(anchor) data.readingAnchor=anchor;
    return data;
  };
  const restoreLocation=restoreAtlasLocation;
  function afterNavigation(anchor){
    current=undefined;
    requestAnimationFrame(()=>{
      restore(anchor);
      track();
    });
  }
  restoreAtlasLocation=(data,...args)=>{
    restoreLocation(data,...args);
    afterNavigation(data?.readingAnchor);
  };
  afterNavigation(history.state?.atlas?.readingAnchor);
  return rects=>{
    if(!Array.isArray(rects))return;
    const anchor=capture();
    cutouts=rects.filter(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]<r[2]&&r[1]<r[3])
      .map(rect=>{
        const [left,top,right,bottom]=rect.map(value=>value/devicePixelRatio);
        return {left,top,right,bottom};
      });
    fitCutouts();
    restore(anchor);
  };
})();
