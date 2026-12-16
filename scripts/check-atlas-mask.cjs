// Check the geographic field independently of camera position and graphics drivers.
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
const assert=require('node:assert/strict');
const source=file=>readFileSync(file,'utf8');
const declarations=file=>source(file).split('\n').filter(line=>
  /^const (researchAreaAnchors|world|longitudeScale|latitudeScale|noClip|clamp)=/.test(line)).join('\n');
const {edgeTowns,mountainRanges,world,atlasMaskFor,flatMaskSample}=runInNewContext([
  declarations('src/atlas.js'),declarations('src/map/terrain.js'),source('content/mountain-ranges.js'),
  source('src/map/atlas-mask.js'), '({edgeTowns,mountainRanges,world,atlasMaskFor,flatMaskSample})'
].join('\n'));
const view={};
const mask=atlasMaskFor(view);
const edge=(lon,lat)=>flatMaskSample(mask.bytes,0,mask.bounds,...world(lon,lat));
const before=mask.bytes.filter((_,i)=>i%4===0);
for(const point of edgeTowns){
  const level=edge(...point);
  assert.ok(level>.55&&level<.85,'sudden cut at '+point);
}
// Same latitude, different sides of the Maerkang–Zoige turn.
assert.ok(edge(100.5,32.65)<.08&&edge(103.2,32.65)>.95);
assert.ok(edge(100.5,29.5)>.99&&edge(104.7,29.5)<.01);
let count=0;
for(const range of Object.values(mountainRanges)){
  assert.equal(atlasMaskFor(view,range),mask);
  for(const point of range.trace){
    const value=flatMaskSample(mask.bytes,1,mask.ridgeBounds,...world(...point));
    assert.ok(value>.92,range.name+' lost ridge at '+point);
    count++;
  }
  assert.equal(flatMaskSample(mask.bytes,1,mask.ridgeBounds,...world(90,40)),0);
}
assert.deepEqual(mask.bytes.filter((_,i)=>i%4===0),before);
console.log(edgeTowns.length,'edge references and',count,'ridge samples verified.');
