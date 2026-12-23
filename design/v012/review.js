const scenes={
  home:['首页','story=overview'],guide:['七脉六江','story=overview','guide'],
  terrain:['地势设色','story=relief'],rivers:['三江并流','story=rivers'],
  group:['群景探索','group=gongga'],peak:['贡嘎山','place=gongga','read'],
  lake:['五花海','place=five-flower-lake','read'],view:['雅哈望贡嘎','place=yaha-pass'],
  article:['冰川专题','topic=climate&article=how-to-read-snowline','article'],
  water:['湖泊专题','topic=wetlands&article=five-flower-water','article'],
  explore:['探索分类','story=overview','explore'],search:['搜索结果','story=overview','search']
};
const $=s=>document.querySelector(s), frame=$('iframe'), menu=$('select');
for(const [id,[name]] of Object.entries(scenes))menu.add(new Option(name,id));
const query=new URLSearchParams(location.search);
let theme=['a','b','base'].includes(query.get('style'))?query.get('style'):'a';
menu.value=Object.hasOwn(scenes,query.get('page'))?query.get('page'):'home';
let phone=query.get('phone')==='1',doc,win,root,css,refresh,version=0;
function update(){
  for(const b of document.querySelectorAll('[data-theme]'))b.setAttribute('aria-pressed',b.dataset.theme===theme);
  $('main').classList.toggle('phone',phone);
  $('#device').textContent=phone?'恢复全宽':'手机预览';
  const params=new URLSearchParams({style:theme,page:menu.value});
  if(phone)params.set('phone','1');
  history.replaceState(null,'','?'+params);
}
function apply(){
  update();
  if(!refresh)return;
  root.dataset.art=theme;
  root.classList.toggle('folio',theme==='base');
  css.disabled=theme==='base';
  for(const n of doc.querySelectorAll('.ed'))n.style.display=theme==='base'?'none':'';
  refresh();
  win.dispatchEvent(new win.Event('resize'));
}
for(const b of document.querySelectorAll('[data-theme]'))b.onclick=()=>{theme=b.dataset.theme;apply()};
$('#fold').onclick=()=>document.body.classList.add('fold');
$('#show').onclick=()=>document.body.classList.remove('fold');
$('#device').onclick=()=>{phone=!phone;update();if(refresh)present()};
menu.onchange=()=>{update();if(refresh)present()};
const waitFrame=()=>new Promise(resolve=>win.requestAnimationFrame(()=>resolve()));
async function present(){
  const ticket=++version;
  delete document.body.dataset.ready;
  const [,hash,action]=scenes[menu.value];
  const q=s=>doc.querySelector(s);
  const dialog=q('#atlas-explore');
  if(dialog.open){
    q('#atlas-explore [data-dismiss]').click();
    for(let i=0;i<90&&dialog.open;i++)await waitFrame();
  }
  if(ticket!==version)return;
  if(win.location.hash!=='#'+hash)win.location.hash=hash;
  for(let i=0;i<120&&win.history.state?.atlas?.route!=='#'+hash;i++)await waitFrame();
  await waitFrame();
  if(ticket!==version)return;
  const mobile=win.matchMedia('(max-width:760px), (pointer:coarse) and (max-height:530px)').matches;
  if(mobile&&action!=='article')q('.mobile-map-switch [data-mobile-view=map]').click();
  if(mobile&&(action==='read'||action==='guide')){
    q('.mobile-map-switch [data-mobile-view=reading]').click();
    await waitFrame();
    if(root.dataset.sheet==='half')q('.sheet-handle').click();
  }
  if(action==='article'&&mobile&&!root.hasAttribute('data-long-read'))q('.journal-tools button:last-child').click();
  if(action==='search'||action==='explore'){
    q('.head [data-mode=places]').click();
    if(dialog.classList.contains('explore-browsing'))q('#atlas-explore [data-reset]').click();
    if(action==='search'){
      const input=q('#atlas-explore input');
      input.value='gongga';input.dispatchEvent(new win.Event('input',{bubbles:true}));
    }
  }
  await waitFrame();
  q('.panel').scrollTop=0;
  if(action==='guide')q('#ha-knowledge').scrollIntoView({block:'start'});
  if(ticket===version)document.body.dataset.ready=menu.value;
}
frame.onload=async()=>{
  doc=frame.contentDocument;win=frame.contentWindow;
  root=doc.getElementById('hengduan-atlas');
  if(!root)return;
  css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('themes.css',location.href);
  const ready=new Promise(resolve=>css.onload=resolve);
  doc.head.append(css);
  await ready;
  while(root.hasAttribute('data-atlas-loading'))await waitFrame();
  refresh=decorate(doc,win,root);
  apply();present();
};
update();
frame.src='../index.html#'+scenes[menu.value][1];
