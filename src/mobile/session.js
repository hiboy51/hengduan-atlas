// Enter before initializeAtlasNavigation. The live browser history remains the
// only navigation stack. Keep a small, origin-local checkpoint for cold starts.
const mobileSession=(()=>{
  const key='hengduan.session.v1',limit=12;
  const content=document.documentElement.dataset.atlasContent;
  let entries=[],timer,previous='';
  function valid(s){
    const m=s?.map;
    if(typeof s?.route!=='string'||!s.route.startsWith('#')||s.route.length>2048||
       !Number.isInteger(s.depth)||s.depth<0||!m||!s.scroll||!s.camera||s.media||s.sourcePage)return false;
    if(!['u','v','zoom','yaw','angle','lift'].every(k=>Number.isFinite(s.camera[k]))||
       s.camera.zoom<=0||!Number.isFinite(s.vertical)||
       !['panel','list','window'].every(k=>Number.isFinite(s.scroll[k])))return false;
    if(!['story','places'].includes(m.mode)||!['overview','relief','rivers'].includes(m.story)||
       m.place&&!Object.hasOwn(places,m.place)||m.ridge&&!Object.hasOwn(mountainRanges,m.ridge)||
       m.group&&!Object.hasOwn(landmarkGroups,m.group)||
       m.groupMember&&!landmarkGroups[m.group]?.members.some(x=>x.id===m.groupMember)||
       m.indexRiver&&!overviewRiver(m.indexRiver,m.reach))return false;
    if(!s.explore)return true;
    if(typeof s.explore.query!=='string')return false;
    // Only shareable trail/photo filters put the underlying map in background.
    // Free text, categories and the saved list reuse the map's own route.
    if(s.background===null){
      const path=new URLSearchParams(s.route.slice(1));
      return !path.has('trail')&&!path.has('photo');
    }
    return typeof s.background==='string'&&s.background.startsWith('#');
  }
  function restoreCandidate(s){
    const m=s?.map;
    if(!m||typeof s.route!=='string'||s.background&&typeof s.background!=='string')return false;
    const field=s.explore&&s.background!==null?'background':'route';
    if(!s[field]?.startsWith('#'))return false;
    const path=new URLSearchParams(s[field].slice(1));
    // On a map, article may simply identify the last text the reader visited.
    // Retire that reference without discarding the map above a removed article.
    const article=path.get('article');
    if(article&&!articlesById.has(article))return false;
    if(s.article&&!articlesById.has(s.article))s.article=null;
    if(m.preview){
      m.preview=referencePreviewById(m.preview.id);
      if(!m.preview)return false;
    }
    if(m.group&&!Object.hasOwn(landmarkGroups,m.group)){
      const old=m.group;
      const id=Object.keys(landmarkGroups).find(k=>Object.hasOwn(landmarkGroups[k].formerGroups||{},old));
      if(!id||path.get('group')!==old)return false;
      const group=landmarkGroups[id];
      m.group=id;
      path.set('group',id);
      s[field]='#'+path.toString();
      const member=group.members.find(x=>x.id===m.groupMember);
      m.area=m.groupDetail?groupDetailArea(member,group):group.area;
      m.groupReturn=null;
    }
    // Never restore an old camera against a removed or re-assigned detail tile.
    if(m.groupDetail){
      const group=landmarkGroups[m.group];
      const member=group?.members.find(x=>x.id===m.groupMember);
      if(!member||m.area!==groupDetailArea(member,group))return false;
    }
    return valid(s);
  }
  const flags=new URLSearchParams(location.search);
  try{
    if(flags.has('fresh'))localStorage.removeItem(key);
    if(!location.hash&&!history.state?.atlas){
      const saved=JSON.parse(localStorage.getItem(key));
      if(saved?.version===1&&Array.isArray(saved.entries)){
        const depths=new Map();
        let previousDepth=-1;
        for(const snapshot of saved.entries.slice(-limit)){
          if(!restoreCandidate(snapshot)||snapshot.depth<=previousDepth)continue;
          const i=entries.length;
          if(!i||previousDepth+1!==snapshot.depth)snapshot.backTarget=null;
          snapshot.overviewDepth=depths.get(snapshot.overviewDepth)??null;
          previousDepth=snapshot.depth;
          depths.set(previousDepth,i);
          snapshot.depth=i;
          history[i?'pushState':'replaceState']({atlas:snapshot},'',snapshot.route);
          entries.push(snapshot);
        }
      }
    }
  }catch{
    // Storage can be unavailable or from an older release. Never erase a list.
  }
  function remember(snapshot){
    if(!valid(snapshot))return;
    while(entries.length&&entries.at(-1).depth>=snapshot.depth)entries.pop();
    entries.push(snapshot);
    if(entries.length>limit)entries.shift();
  }
  function flush(){
    clearTimeout(timer);
    if(!entries.length)return;
    try{
      const text=JSON.stringify({version:1,content,entries},(key,value)=>
        key==='preview'&&value?.id?{id:value.id}:value);
      if(text!==previous&&text.length<256*1024){
        localStorage.setItem(key,text);
        previous=text;
      }
    }catch{} // Losing the resume point should never prevent reading offline.
  }
  function changed(){
    remember(history.state?.atlas);
    clearTimeout(timer);
    timer=setTimeout(flush,150);
    window.dispatchEvent(new Event('atlas:navigation'));
  }
  if(window.navigation?.addEventListener){
    window.navigation.addEventListener('currententrychange',changed);
  }else{
    // Older Android WebViews do not emit a change for History API writes.
    for(const method of ['pushState','replaceState']){
      const apply=history[method].bind(history);
      history[method]=(...args)=>{apply(...args);changed()};
    }
  }
  addEventListener('popstate',changed);
  function save(){
    if(!navigationInProgress&&!mediaDialog.open)remember(navigationSnapshot());
    flush();
  }
  addEventListener('pagehide',save);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)save()});
  return {save,changed,content,resumed:entries.length>0};
})();
