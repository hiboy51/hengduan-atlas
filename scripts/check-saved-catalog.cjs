// Local integration check. Run from the atlas root against the candidate model.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
function slice(file,a,b){
  const text=read(file);
  const i=text.indexOf(a),j=text.indexOf(b,i);
  assert.ok(i>=0&&j>i,file+' markers');
  return text.slice(i,j).replace(/\/\* @include(?:-line)? (\S+) \*\//g,(_,p)=>read(p)+'\n');
}
const {entries,groups,keyOf,create}=vm.runInNewContext([
  slice('src/atlas.js','/* @include content/catalog.js','/* @include src/map/elevations.js'),
  read('content/landmark-geography.js'),read('content/viewpoint-relations.js'),
  slice('src/map/groups.js','/* @include content/gongga-group.js','function groupMemberPoint'),
  slice('src/map/groups.js','function groupLinksForPlace','function groupDeparture'),
  slice('src/map/directory.js','const extraAliases','function groupDirectoryLink'),
  slice('src/explore.js','function resultKey','// Only catalogue spellings'),
  read(path.join(__dirname,'../src/saved-places.js')),
  '({entries:exploreEntries,groups:landmarkGroups,keyOf:resultKey,create:createSavedPlaces})'
].join('\n'),{category:{add(){}},Option:class{}});
let raw=null,writes=0;
const db={getItem(){return raw},setItem(_,value){raw=value;writes++}};
const model=items=>create(items,keyOf,()=>db);
const keys=Array.from(entries,keyOf);
const all=model(entries);
assert.equal(keys.length,new Set(keys).size);
for(const entry of entries){
  const key=keyOf(entry);
  assert.equal(all.keyFor(entry),key);
  assert.equal(all.entry(key),entry);
  assert.ok(all.add(key).changed,key);
}
const first=all.exportJSON();
assert.equal(writes,keys.length);
assert.deepEqual(JSON.parse(first),{version:1,keys});
const renamed=new Set();
for(const [id,group] of Object.entries(groups)){
  for(const [former,members] of Object.entries(group.formerGroups||{})){
    assert.ok(!groups[former]&&!renamed.has(former),'Conflicting former group '+former);
    renamed.add(former);
    assert.equal(keyOf(all.entry('group:'+former)),'group:'+id);
    assert.equal(members.length,new Set(members).size);
    for(const member of members){
      const target=group.members.find(item=>item.id===member);
      assert.ok(target?.place,former+'/'+member);
      assert.equal(keyOf(all.entry('member:'+former+'/'+member)),'place:'+target.place);
    }
  }
}
assert.equal(renamed.size,5);
assert.ok(!all.entry('member:lugu-north/lige-village'),'Unknown keys should stay unknown');
let linked=0,differentIds=0,members=0;
const alternateKeys=[];
for(const [id,group] of Object.entries(groups)){
  for(const member of group.members){
    const key=keyOf({id,member}),target=member.place?'place:'+member.place:key;
    assert.equal(all.keyFor({id,member,group}),target);
    assert.equal(keyOf(all.entry(key)),target);
    assert.ok(all.has(key));
    assert.equal(all.add(key).changed,false);
    alternateKeys.push(key);
    if(member.place){
      linked++;
      if(member.id!==member.place)differentIds++;
    }else members++;
  }
}
const imported=all.merge(JSON.stringify({version:1,keys:alternateKeys}));
assert.equal(imported.duplicates,alternateKeys.length);
assert.equal(imported.added,0);
assert.equal(imported.missing.length,0);
assert.equal(writes,keys.length);
const small=model(entries.filter(e=>e.id==='feilai'&&!e.group&&!e.member));
assert.equal(small.snapshot().missing.length,keys.length-1);
assert.equal(small.exportJSON(),first);
assert.equal(small.remove('place:feilai').changed,true);
assert.deepEqual(Array.from(all.refresh().keys),keys.filter(key=>key!=='place:feilai'));
assert.equal(small.add('place:feilai').changed,true);
assert.deepEqual(Array.from(all.refresh().keys),[...keys.filter(key=>key!=='place:feilai'),'place:feilai']);
raw=null;
const other=model(entries);
assert.equal(other.preview(first).added,keys.length);
assert.equal(other.merge(first).added,keys.length);
assert.equal(other.exportJSON(),first);
console.log(JSON.stringify({
  entries:keys.length,places:keys.filter(k=>k.startsWith('place:')).length,groups:Object.keys(groups).length,
  members,linked,differentIds,bytes:Buffer.byteLength(first),longest:keys.reduce((a,b)=>a.length>b.length?a:b),
  retainedUnknownKeys:keys.length-1,roundTrip:true
},null,2));
