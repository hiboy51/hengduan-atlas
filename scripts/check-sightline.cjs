// Exercise the projection and layout helpers without depending on GPU timing.
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {runInNewContext}=require('node:vm');
function section(name,first,last){
  const code=readFileSync(__dirname+'/../src/'+name,'utf8');
  const start=code.indexOf(first),end=code.indexOf(last,start);
  assert.ok(start>=0&&end>start);
  return code.slice(start,end);
}
// Use different IDs for the station, the group member and the shared image.
// Returning to a village must not apply the image owner's default limit.
{
  const state={place:'village'};
  const member={id:'stop',place:'village'};
  const limit=runInNewContext(
    section('map/terrain.js','function terrainZoomLimit','function drawTerrain')+'\nterrainZoomLimit',
    {state,selectedGroupMember:()=>member,currentViewpoint:()=>state.place?{zoom:825}:null,
     viewpointRelations:{lookout:{zoom:825}},
     localFraming:{village:402,shore:230},lakeFraming:{shore:{zoom:310,maxZoom:610}}}
  );
  const shared={coreId:'core-shore'};
  assert.equal(limit(shared),402);
  assert.equal(limit({...shared,scenic:true}),825);
  assert.equal(limit({scenic:true}),175);
  assert.equal(limit({}),108);
  state.place=null;
  assert.equal(limit(shared),610);
  state.groupDetail=true;
  assert.equal(limit(shared),402);
  member.detailZoom=460;
  assert.equal(limit(shared),460);
  state.groupDetail=false;
  state.groupDirection=true;
  member.place='lookout';
  assert.equal(limit({...shared,scenic:true}),825);
}
// A column can point to a different subject at the very same coordinates.
{
  const state={},calls=[];
  const button=runInNewContext([
    section('map/saddle.js','function passViewFor','function setPassView'),
    section('journal.js','function tripButton','function addConnections'),'tripButton'
  ].join('\n'),{
    state,columnView:{hidden:false},currentPlaceScale:()=>'local',
    document:{createElement:()=>({dataset:{},addEventListener:(_,fn)=>fn()})},
    passSaddles:{col:{},dual:{},unmapped:null},viewpointRelations:{dual:{},lookout:{}},
    groupDirectoryMembers:[],lakeFraming:{},closeupAnchor:{hidden:false},
    navigateAtlas:fn=>fn(),setMobileView:()=>{},openMap:()=>calls.push('keep'),
    showPlace:(id,from,requested)=>calls.push(requested)
  });
  for(const [id,mode,requested,want] of [
    ['dual','saddle',undefined,'viewpoint'],['dual','photo',undefined,'viewpoint'],
    ['dual','viewpoint',undefined,'keep'],['dual','saddle','photo','photo'],
    ['lookout','photo',undefined,'viewpoint'],['lookout','viewpoint','photo','photo'],
    ['lookout','photo','photo','keep'],['lookout','viewpoint',undefined,'keep'],
    ['col','photo',undefined,'saddle'],['col','saddle',undefined,'keep'],
    ['unmapped','photo',undefined,'keep'],['village','photo',undefined,'keep']
  ]){
    Object.assign(state,{place:id,placeRelation:mode==='viewpoint',passView:['dual','col','unmapped'].includes(id)?mode:null});
    calls.length=0;
    button([id,'map',requested]);
    assert.deepEqual(calls,[want],[id,mode,requested].join('/'));
  }
}
// The same shore can be reached by an old group URL or as a standalone site.
{
  const member={id:'stop',place:'peninsula',kind:'site'};
  const context={
    lakeFraming:{peninsula:{zoom:492,angle:58}},localFraming:{},placeViewingAngles:{},sceneForPlace:{},
    landmarkGroups:{bay:{}},groupComposition:{bay:{angle:48,side:150}},compactSection:{matches:true},
    geographyOfGroup:()=>({center:[0,0],span:6}),groupMemberPoint:()=>[1,2],groupCloseup:()=>member,
    clamp:(x,lo,hi)=>Math.min(Math.max(x,lo),hi),uv:(x,y)=>[x,y],groupDetailCore:()=>'core-shore'
  };
  const groupPose=runInNewContext([
    section('atlas.js','function lakePose','function flyToCloseup'),
    section('map/terrain.js','function terrainZoomLimit','function drawTerrain'),
    section('map/groups.js','function groupPose','function openLandmarkGroup'),'groupPose'
  ].join('\n'),context);
  const local=()=>groupPose('bay',member,true,null,{yaw:.8,angle:45});
  assert.deepEqual([...local().values],[1,2,492,.8]);
  assert.equal(local().angle,58);
  context.groupDetailCore=()=>null;
  assert.equal(local().values[2],106);
  // baima-roads and eluozhen-bend can fit closer than the overview
  // layer permits. The first history entry must already respect the limit.
  const overview=mobile=>{
    context.compactSection.matches=mobile;
    return groupPose('bay',null,false,null).values[2];
  };
  for(const [desktopZoom,mobileZoom,maxZoom,phone] of [[1.28,1.28,148,96],[1.42,1.16,168,87]]){
    Object.assign(context.groupComposition.bay,{desktopZoom,mobileZoom,maxZoom});
    assert.equal(overview(false),108);
    assert.equal(overview(true),phone);
  }
  context.landmarkGroups.bay.overviewCore='core-shore';
  context.geographyOfGroup=()=>({center:[0,0],span:3});
  Object.assign(context.groupComposition.bay,{desktopZoom:1.86,mobileZoom:2.1,maxZoom:335});
  assert.equal(overview(false),335);
  assert.equal(overview(true),315);
}
const {markerBox,sightSegment,reserveSightline,drawSightline}=runInNewContext([
  section('atlas.js','function labelFits','function mapLabelObstacles'),
  section('atlas.js','const markerSlots','function stableLabelBox'),
  section('map/viewpoints.js','function sightSegment','const viewpointGraphic'),
  '({markerBox,sightSegment,reserveSightline,drawSightline})'
].join('\n'),{clamp:(x,min,max)=>Math.min(max,Math.max(min,x))});
const node={},box=(x,y)=>({left:x,top:y,right:x+60,bottom:y+24});
const place=(x,blocks)=>markerBox(node,[box(x,40),box(x,80)],blocks,4,320,240);
assert.equal(place(100,[box(100,40)]).top,80);
for(let x=101;x<160;x++)assert.equal(place(x,[]).top,80,'A freed slot must not pull a label back');
assert.equal(place(160,[box(160,80)]).top,40);
const behind=Object.assign([-10000,-10000],{clip:[-500,-100,-1]});
for(const [a,b,visible] of [
  [[40,120],[270,120],true],[[80,120],[500,90],true],[[-30,100],[500,130],true],
  [[80,120],behind,true],[behind,behind,false],[[730,90],[500,100],false],[[90,90],[90,90],true]
]){
  const segment=sightSegment(a,b,320,240);
  assert.equal(!!segment,visible);
  for(const [x,y] of segment||[])assert.ok(x>=-.001&&x<=320.001&&y>=-.001&&y<=240.001);
  const line={style:{},setAttribute(){}};
  const badge={textContent:'直线约 70 米',offsetWidth:94,offsetHeight:22,style:{},classList:{toggle(){}}};
  const occupied=[box(80,80),box(150,110),box(130,150)];
  drawSightline(line,badge,a,b,320,240,occupied);
  assert.equal(line.style.visibility,visible?'visible':'hidden');
  assert.equal(badge.hidden,false);
  const r=occupied.pop();
  assert.ok(r.left>=0&&r.top>=0&&r.right<=320&&r.bottom<=240);
}
// A short view across the Dadu and a long station name at increased text size.
const occupied=[],station=[160,152],village=[160,113];
const line={style:{},setAttribute(){}};
const badge={textContent:'直线约 450 米',offsetWidth:80,offsetHeight:22,style:{},classList:{toggle(){}}};
const segment=reserveSightline(station,village,320,300,occupied);
const above={left:40,right:280,top:114,bottom:143};
const below={left:40,right:280,top:162,bottom:191};
assert.equal(markerBox({},[above,below],occupied,4,320,300),below);
occupied.push(below);
for(const width of [80,113,139]){
  badge.offsetWidth=width;
  const count=occupied.length;
  drawSightline(line,badge,station,village,320,300,occupied,segment);
  assert.equal(occupied.length,count+1);
  const box=occupied.pop();
  assert.equal(box.right-box.left,width);
  assert.ok(box.right<156||box.left>164||box.bottom<109||box.top>156);
}
console.log('Verified sticky label slots, sightline clipping, endpoint clearance and text zoom.');
