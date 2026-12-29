// Keep unknown keys when a list was exported with a different catalogue.
function createSavedPlaces(entries,resultKey,getStorage=()=>globalThis.localStorage){
  const storageKey='hengduan.saved-places.v1';
  const maxBytes=128*1024,maxKeys=1024;
  const catalog=new Map(entries.map(entry=>[resultKey(entry),entry]));
  const aliases=new Map();
  for(const {id,group} of entries){
    // Keep lists exported before neighbouring groups were joined.
    for(const [former,members] of Object.entries(group?.formerGroups||{})){
      aliases.set('group:'+former,'group:'+id);
      for(const member of group.members){
        if(member.place&&members.includes(member.id)){
          aliases.set(resultKey({id:former,member}),'place:'+member.place);
        }
      }
    }
    for(const member of group?.members||[]){
      if(member.place)aliases.set(resultKey({id,member}),'place:'+member.place);
    }
  }
  const canonical=key=>aliases.get(key)||key;
  const keyFor=entry=>entry.member?.place?'place:'+entry.member.place:canonical(resultKey(entry));
  const missing=list=>list.filter(key=>!catalog.has(key));
  const valid=key=>typeof key==='string'&&key.length<=96&&
    /^(?:(?:place|group):|member:[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(key);
  const fail=error=>({ok:false,error});
  const encode=keys=>JSON.stringify({version:1,keys});
  function decode(text){
    if(typeof text!=='string')return fail('invalid');
    if(text.length>maxBytes)return fail('size');
    let data;
    try{data=JSON.parse(text)}catch{return fail('invalid')}
    if(!data||!Object.hasOwn(data,'version'))return fail('invalid');
    if(data.version!==1)return fail('version');
    // The two field names are the only quoted strings followed by a colon.
    // JSON.parse alone would silently accept a second version or keys field.
    if(!Array.isArray(data.keys)||text.match(/"\s*:/g)?.length!==2)return fail('invalid');
    if(data.keys.length>maxKeys)return fail('size');
    if(!data.keys.every(valid))return fail('invalid');
    return {ok:true,keys:[...new Set(data.keys.map(canonical))],count:data.keys.length};
  }

  // Never overwrite an unreadable record or discard pending in-memory edits.
  // Before each operation, rebase on other tabs' changes when the list is clean.
  let keys=[],base=null,dirty=false,issue=null,recent=null;
  function read(){
    let storage,raw;
    try{
      storage=getStorage();
      raw=storage.getItem(storageKey);
    }catch{issue='read';return}
    if(raw!==base){
      const saved=raw===null?{ok:true,keys:[]}:decode(raw);
      if(!saved.ok){issue=saved.error;return}
      if(dirty){issue='conflict';return}
      keys=saved.keys;
      base=raw;
    }
    issue=dirty?'write':null;
    return storage;
  }
  function apply(storage,next){
    if(next.length>maxKeys)return fail('size');
    if(keys.length===next.length&&keys.every((key,i)=>next[i]===key))return {ok:true,changed:false};
    keys=next;
    dirty=true;
    if(storage){
      try{
        const text=encode(keys);
        if(storage.getItem(storageKey)!==base)issue='conflict';
        else{
          storage.setItem(storageKey,text);
          base=text;
          dirty=false;
          issue=null;
        }
      }catch{issue='write'}
    }
    return {ok:true,changed:true};
  }
  function change(key,action){
    if(!valid(key))return fail('invalid');
    key=canonical(key);
    if(action==='add'&&!catalog.has(key))return fail('unknown');
    const storage=read(),next=keys.slice(),i=next.indexOf(key);
    if(action==='add'){
      if(i===-1)next.push(key);
    }else if(i!==-1){
      if(action==='remove')next.splice(i,1);
      else if(i+action>=0&&i+action<next.length)[next[i],next[i+action]]=[next[i+action],key];
    }
    if(action==='remove'&&i!==-1)recent={key,index:i,before:keys[i+1]};
    return apply(storage,next);
  }
  // Restore just the removed item. Do not roll back changes from another tab.
  function undo(){
    if(!recent)return {ok:true,changed:false};
    const storage=read(),next=keys.slice();
    const {key,index,before}=recent;
    if(!next.includes(key)){
      const anchor=next.indexOf(before);
      next.splice(anchor<0?index:anchor,0,key);
    }
    const result=apply(storage,next);
    if(result.ok)recent=null;
    return {...result,key};
  }
  /* @web */
  function combine(text,save){
    const data=decode(text);
    if(!data.ok)return data;
    const storage=read(),next=[...new Set([...keys,...data.keys])];
    if(next.length>maxKeys)return fail('size');
    const added=next.length-keys.length;
    const result=save?apply(storage,next):{ok:true};
    return {...result,keys:data.keys,added,duplicates:data.count-added,missing:missing(data.keys)};
  }
  /* @end-web */
  // Serialize user actions across tabs where Web Locks are available.
  async function edit(action){
    let started=false;
    try{
      const locks=globalThis.navigator?.locks;
      if(locks)return await locks.request(storageKey,()=>{started=true;return action()});
    }catch(error){if(started)throw error}
    return action();
  }
  function snapshot(){
    return {keys:keys.slice(),missing:missing(keys),persistent:!issue,pending:dirty,issue};
  }
  read();
  return {
    storageKey,maxBytes,keyFor,edit,snapshot,undo,
    entry:key=>catalog.get(canonical(key)),
    has:key=>keys.includes(canonical(key)),
    refresh(){read();return snapshot()},
    add:key=>change(key,'add'),
    remove:key=>change(key,'remove'),
    move:(key,step)=>step===1||step===-1?change(key,step):fail('invalid'),
    /* @web */
    preview:text=>combine(text,false),
    merge:text=>combine(text,true),
    exportJSON(){read();return encode(keys)}
    /* @end-web */
  };
}
