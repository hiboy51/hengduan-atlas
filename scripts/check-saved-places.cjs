const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {runInNewContext}=require('node:vm');

const source=readFileSync(join(__dirname,'../src/saved-places.js'),'utf8');
const load=navigator=>runInNewContext(source+'\ncreateSavedPlaces',{navigator});
const create=load();
const place='place:feilai',group='group:jiuzhai',lake='place:five-flower-lake';
const member='member:jiuzhai/jiuzhai-panda',alias='member:jiuzhai/five-flower',absent='group:yala';
const panda={id:'jiuzhai-panda'},flower={id:'five-flower',place:'five-flower-lake'};
const entries=[
  {id:'feilai',name:'private label',point:[1,2]},
  {id:flower.place},{id:'jiuzhai',member:panda},{id:'jiuzhai',group:{members:[flower,panda]}}
];
const keyOf=entry=>entry.member?'member:'+entry.id+'/'+entry.member.id:(entry.group?'group:':'place:')+entry.id;
const json=(...keys)=>JSON.stringify({version:1,keys});
function store(raw=null){
  const reads=[],writes=[];
  return {
    raw,reads,writes,
    getItem(key){reads.push(key);return this.raw},
    setItem(key,text){writes.push(key);this.raw=text}
  };
}
const model=(db,items=entries)=>create(items,keyOf,()=>db);
const keys=saved=>Array.from(saved.snapshot().keys);

{
  const db=store(),saved=model(db);
  assert.equal(saved.keyFor({id:'jiuzhai',member:flower}),lake);
  assert.equal(saved.keyFor(entries[2]),member);
  assert.equal(saved.keyFor(entries[3]),group);
  assert.equal(saved.entry(alias),entries[1]);
  assert.equal(saved.entry(absent),undefined);
  assert.equal(saved.add(absent).error,'unknown');
  assert.equal(saved.preview(json(place)).added,1);
  assert.equal(saved.exportJSON(),json());
  assert.equal(db.writes.length,0);
  for(const key of [place,alias,member,group])assert.equal(saved.add(key).changed,true);
  assert.ok(saved.has(lake)&&saved.has(alias));
  assert.equal(saved.add(lake).changed,false);
  assert.equal(saved.move(place,-1).changed,false);
  assert.equal(saved.move(group,1).changed,false);
  assert.equal(saved.move(member,2).error,'invalid');
  assert.equal(db.writes.length,4);
  saved.move(member,-1);
  saved.move(lake,1);
  assert.deepEqual(keys(saved),[place,member,group,lake]);
  saved.remove(alias);
  saved.remove(place);
  saved.add(place);
  saved.snapshot().keys.reverse();
  assert.equal(saved.exportJSON(),json(member,group,place));
  assert.equal(db.raw,saved.exportJSON());
  assert.deepEqual(keys(model(db)),[member,group,place]);
  assert.deepEqual([...new Set([...db.reads,...db.writes])],['hengduan.saved-places.v1']);
}
{
  const db=store(json(group)),saved=model(db);
  const text=json(alias,group,member,lake,absent,absent);
  const check=saved.preview(text);
  assert.equal(check.added,3);
  assert.equal(check.duplicates,3);
  assert.deepEqual(Array.from(check.missing),[absent]);
  assert.deepEqual(Array.from(check.keys),[lake,group,member,absent]);
  assert.equal(db.writes.length,0);
  assert.deepEqual(keys(saved),[group]);
  check.keys.length=0;
  assert.equal(saved.merge(text).changed,true);
  assert.equal(saved.merge(text).changed,false);
  assert.equal(db.writes.length,1);
  assert.equal(saved.exportJSON(),json(group,lake,member,absent));
  assert.deepEqual(Array.from(saved.snapshot().missing),[absent]);
  assert.ok(saved.remove(absent).changed);
}
{
  const db=store(json(group)),saved=model(db);
  for(const text of [null,42,'','{','null','{}','[]','{"keys":[]}','{"version":1,"keys":{}}',
    '{"version":2,"version":1,"keys":[]}','{"version":1,"keys":["bad"],"keys":[]}',
    '{"version":1,"keys":[],"name":"x"}','{"version":1,"keys":[],"__proto__":{}}',
    ...['place:','place:/bad','group:ABC','member:lake','member:a/b/c','place:a--b','place:__proto__',
      'place:a?x=1','place:a#url','place:a\n','https://example.org','javascript:alert(1)',
      'place:'+'a'.repeat(91),null,1,{},[place]].map(key=>json(place,key))
  ]){
    assert.equal(saved.preview(text).error,'invalid');
    assert.equal(saved.merge(text).error,'invalid');
  }
  assert.equal(saved.merge('{"version":2,"keys":[]}').error,'version');
  assert.equal(saved.merge(' '.repeat(saved.maxBytes)+json(place)).error,'size');
  assert.equal(saved.merge(json(...Array(1025).fill(place))).error,'size');
  const full=json(...Array.from({length:1024},(_,i)=>'place:p'+i));
  assert.equal(saved.merge(full).error,'size');
  assert.equal(db.writes.length,0);
  assert.equal(db.raw,json(group));
  assert.equal(model(store()).merge(full).added,1024);
  for(const raw of ['{','{"version":99,"keys":[]}',json('bad')]){
    const broken=store(raw),memory=model(broken);
    assert.equal(memory.snapshot().persistent,false);
    const issue=memory.snapshot().issue;
    memory.add(place);
    assert.equal(memory.exportJSON(),json(place));
    assert.equal(memory.snapshot().issue,issue);
    assert.equal(broken.raw,raw);
  }
}
{
  const denied=()=>{throw Error('storage unavailable')};
  for(const open of [denied,()=>({getItem:denied})]){
    const saved=create(entries,keyOf,open);
    assert.equal(saved.snapshot().issue,'read');
    saved.merge(json(group,member));
    saved.add(place);
    saved.move(place,-1);
    saved.remove(member);
    assert.equal(saved.exportJSON(),json(group,place));
    assert.equal(saved.snapshot().persistent,false);
  }
  const db=store(json(place)),write=db.setItem;
  db.setItem=denied;
  const saved=model(db);
  saved.add(group);
  assert.equal(saved.refresh().issue,'write');
  assert.equal(db.raw,json(place));
  db.setItem=write;
  saved.add(member);
  assert.equal(db.raw,json(place,group,member));
  assert.equal(saved.snapshot().persistent,true);
  db.setItem=denied;
  saved.remove(group);
  db.raw=json(lake);
  db.setItem=write;
  assert.equal(saved.refresh().issue,'conflict');
  saved.add(group);
  assert.equal(saved.exportJSON(),json(place,member,group));
  assert.equal(db.raw,json(lake));
}
{
  const db=store(),full=model(db),small=model(db,entries.slice(0,1));
  full.add(group);
  full.add(member);
  small.add(place);
  assert.deepEqual(Array.from(small.snapshot().missing),[group,member]);
  assert.equal(db.raw,json(group,member,place));
  assert.equal(full.exportJSON(),db.raw);
  small.preview(json(lake));
  full.remove(group);
  small.merge(json(lake));
  assert.equal(db.raw,json(member,place,lake));
  full.move(lake,-1);
  assert.deepEqual(Array.from(small.refresh().keys),[member,lake,place]);
  db.raw=null;
  assert.deepEqual(Array.from(full.refresh().keys),[]);
}
{
  const db=store(json(member)),saved=model(db);
  let reads=0;
  db.getItem=()=>{if(++reads===2)db.raw=json(group);return db.raw};
  saved.add(place);
  assert.equal(saved.snapshot().issue,'conflict');
  assert.equal(db.writes.length,0);
  assert.equal(db.raw,json(group));
  assert.equal(saved.exportJSON(),json(member,place));
}
{
  const db=store(json(place,absent,group)),saved=model(db);
  saved.remove(absent);
  db.raw=json(lake,place,group);
  const recovered=saved.undo();
  assert.equal(recovered.changed,true);
  assert.equal(recovered.key,absent);
  assert.equal(db.raw,json(lake,place,absent,group));
  assert.equal(saved.undo().changed,false);
  saved.remove(place);
  db.raw=json(lake,absent,group,place);
  assert.equal(saved.undo().changed,false);
  assert.equal(db.raw,json(lake,absent,group,place));
  const small=create(entries.slice(0,2),keyOf,()=>store(null),{'jiuzhai/five-flower':'five-flower-lake'});
  small.merge(json(alias,lake));
  assert.deepEqual(Array.from(small.snapshot().keys),[lake]);
}
{
  const db=store(json(place)),saved=model(db);
  db.setItem=()=>{throw new Error('quota')};
  saved.remove(place);
  assert.equal(saved.refresh().pending,true);
  assert.equal(saved.snapshot().keys.length,0);
  assert.equal(db.raw,json(place));
}
async function checkLocks(){
  const db=store(),blocked=load({locks:{request:()=>Promise.reject(Error('blocked'))}})(entries,keyOf,()=>db);
  await blocked.edit(()=>blocked.add(place));
  const names=[];
  const saved=load({locks:{request(name,run){names.push(name);return run()}}})(entries,keyOf,()=>db);
  assert.equal((await saved.edit(()=>saved.add(member))).changed,true);
  assert.deepEqual(names,[saved.storageKey]);
  assert.equal(db.raw,json(place,member));
  let calls=0;
  await assert.rejects(saved.edit(()=>{calls++;throw Error('handler failed')}),/handler failed/);
  assert.equal(calls,1);
}
checkLocks().then(()=>console.log('Verified saved places, JSON, storage failures, cross-tab and subset edits.'));
