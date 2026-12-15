// In a local file the two pages have opaque origins. Talk only to the
// containing proof, and accept four presentation values, never markup.
(()=>{
  const atlas=document.querySelector('#hengduan-atlas');
  addEventListener('message',event=>{
    if(event.source!==parent||event.data?.type!=='atlas-labels')return;
    const style=event.data.style;
    if(['a','b','c','base'].includes(style))atlas.dataset.labelStyle=style;
  });
  if(parent!==window)parent.postMessage('atlas-labels-ready',location.protocol==='file:'?'*':location.origin);
  document.addEventListener('DOMContentLoaded',()=>{
    const labels=atlas.querySelector('.range-labels');
    function markRiver(){
      const chosen=atlas.querySelector('.range-river-toggle[aria-pressed=true]')?.textContent;
      for(const river of labels.querySelectorAll('button.overview-river')){
        river.toggleAttribute('data-selected',chosen===river.textContent);
      }
    }
    new MutationObserver(markRiver).observe(labels,{childList:true});
    markRiver();
  });
})();
