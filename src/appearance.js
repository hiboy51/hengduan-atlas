// Set the cover and the first terrain frame before the atlas runtime loads.
(() => {
  const root=document.getElementById('hengduan-atlas');
  const toggle=document.getElementById('ha-appearance-toggle');
  const dialog=document.getElementById('ha-appearance');
  const choices=dialog.querySelectorAll('button[data-appearance]');
  const key='hengduan.appearance.v1';
  const media=matchMedia('(prefers-color-scheme: dark)');
  function apply(value){
    const preference=value==='light'||value==='dark'?value:'system';
    const theme=preference==='system'?(media.matches?'dark':'light'):preference;
    root.dataset.appearance=preference;
    for(const button of choices)button.setAttribute('aria-pressed',String(button.dataset.appearance===preference));
    const label=theme==='dark'?'夜航三江':'山河长卷';
    toggle.title='切换主题 · '+(preference==='system'?'跟随系统，':'')+label;
    if(root.dataset.theme===theme)return;
    root.dataset.theme=theme;
    document.documentElement.style.colorScheme=theme;
    root.dispatchEvent(new Event('atlas-themechange'));
  }
  let saved;
  try{saved=localStorage.getItem(key)}catch{} // file: and private windows may disable storage.
  apply(saved);
  media.addEventListener('change',()=>{
    if(root.dataset.appearance==='system')apply('system');
  });
  window.addEventListener('storage',event=>{
    if(event.key===key||event.key===null)apply(event.newValue);
  });
  toggle.addEventListener('click',()=>{
    dialog.showModal();
    dialog.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
  for(const choice of choices)choice.addEventListener('click',()=>{
    const value=choice.dataset.appearance;
    apply(value);
    try{localStorage.setItem(key,value)}catch{}
    dialog.close();
  });
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
  });
})();
