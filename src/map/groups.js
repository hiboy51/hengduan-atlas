/* @include content/gongga-group.js */
/* @include content/other-peak-groups.js */
/* @include content/travel-groups.js */
const landmarkGroups={
  yala:{
    title:'雅拉雪山与周边',
    lead:'从塔公一带向东偏北望，草甸和河谷那头就是雅拉雪山。八郎生都观景台在草原的山梁上，云绕雅拉观景台离主峰更近。',
    area:'close-yala',aliases:['雅拉','亚拉','雅拉雪山','云绕雅拉','八郎生都'],
    members:[
      {id:'yala',label:'雅拉主峰',kind:'peak',place:'yala'},
      {id:'yunrao-yala',label:'云绕雅拉',kind:'viewpoint',place:'yunrao-yala',target:'yala',note:'向东隔谷望去，雅拉主峰高出前方的山脊。'},
      {id:'balang-shengdu',label:'八郎生都',kind:'viewpoint',place:'balang-shengdu',target:'yala',note:'从山梁向东偏北望，雅拉主峰两侧的山脊向外展开。'}
    ],
    sources:[['观景资料','https://cbgc.scol.com.cn/news/6524208']]
  },
  gongga:{...GonggaGroup,title:'贡嘎山与周边',aliases:['贡嘎','贡嘎山','贡嘎群峰','贡嘎主峰','雅哈','雅哈垭口','子梅','子梅垭口','冷嘎措','冷噶措']},
  siguniang:{...otherPeakGroups.siguniang,aliases:['四姑娘','四姑娘山','四姑娘山四峰','双桥沟','长坪沟','海子沟','幺妹峰','大峰','二峰','三峰']},
  yading:{...otherPeakGroups.yading,aliases:['稻城亚丁','亚丁','亚丁三神山','三神山','仙乃日','央迈勇','夏诺多吉','牛奶海','五色海','珍珠海','洛绒牛场','冲古草甸','冲古寺']},
  ...travelGroups
};
// The catalogue owns a place. Each group owns only its ordering and framing.
// Preserve older member IDs because they are part of shared URLs.
const groupsByPlace=new Map();
for(const [id,group] of Object.entries(landmarkGroups)){
  for(const member of group.members){
    if(!member.place)continue;
    member.id??=member.place;
    if(!groupsByPlace.has(member.place))groupsByPlace.set(member.place,[]);
    groupsByPlace.get(member.place).push({id,group,member});
  }
}
function groupMemberPoint(member){return geographicPlaces[member.place]||member.point;}
/* @include-line data/vectors/lixiao.js */
/* @include-line data/vectors/pass-roads.js */
/* @include-line data/vectors/scenic-roads.js */
const roadOverlays={lixiao:{approach:lixiaoRoad},...passRoads};
const projectedRoadSamples=new Map();
function roadSamples(group){
  if(projectedRoadSamples.has(group)) return projectedRoadSamples.get(group);
  const segments=scenicRoads[group];
  if(segments){
    const samples=segments.map(({line,tunnels})=>({
      line:line.map(point=>uv(...point)),tunnels
    }));
    projectedRoadSamples.set(group,samples);
    return samples;
  }
  const {approach,old=[]}=roadOverlays[group];
  const samples=[...approach,old].map(line=>{
    if(group==='lixiao') return line.map(point=>uv(...point));
    // Sample long vector segments at the scale of the local terrain grid.
    // Keep junctions and portals at the original OSM vertices.
    const result=[];
    for(const [i,p] of line.entries()){
      const prev=line[i-1];
      if(prev){
        const count=Math.ceil(surfaceDistance(prev,p)/.06);
        for(let j=1;j<count;j++){
          const t=j/count;
          result.push(uv(prev[0]+(p[0]-prev[0])*t,prev[1]+(p[1]-prev[1])*t));
        }
      }
      result.push(uv(...p));
    }
    return result;
  });
  projectedRoadSamples.set(group,samples);
  return samples;
}
// A shared group link can name a landmark whose full-resolution tile
// belongs to another sheet. Keep sightlines on the group composition.
function groupDetailArea(member,group=selectedGroup()){
  return member?.area||(!member?.target&&member?.place&&closeupForPlace[member.place])||group?.area;
}
function groupDetailCore(member){
  if(!member) return null;
  const id=member.place?placeCoreKey(member.place):'core-'+member.id;
  return demSource[id]&&demSource[id].parent===groupDetailArea(member)?id:null;
}
// A point in a local group uses the landmark viewer even without a finer DEM.
// The scale of the parent group does not apply to its individual landmarks.
function groupCloseup(){
  const member=state.groupDetail&&selectedGroupMember();
  return member&&!member.target?member:null;
}
function selectedGroup(){return state.mode==='places'&&landmarkGroups[state.group]||null;}
function selectedGroupMember(){return selectedGroup()?.members.find(member=>member.id===state.groupMember)||null;}
function groupHash(id,member,detail=false,direction=null,passView=null){
  const route=new URLSearchParams({group:id});
  if(member) route.set('member',member);
  if(member&&detail) route.set('detail','1');
  if(member&&detail&&passView==='saddle') route.set('view','saddle');
  if(!detail&&direction===false&&landmarkGroups[id]?.members.some(item=>item.id===member&&item.target)) route.set('view','terrain');
  return '#'+route;
}
function modeButton(label,handler){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  if(handler) button.addEventListener('click',handler);
  return button;
}
// The map markers select and open landmarks. Keep only contextual view actions in the reading navigation.
const groupReset=modeButton('看整组',()=>openLandmarkGroup(state.group));
groupReset.dataset.groupReset='';
groupReset.hidden=true;
const groupDirection=modeButton('观景视角',()=>openLandmarkGroup(state.group,state.groupMember,false,!state.groupDirection));
groupDirection.dataset.groupDirection='';
groupDirection.hidden=true;
root.querySelector('.context-navigation').append(groupReset,groupDirection);

// Visiting the whole group is a new destination. Only the back button
// restores an earlier member, direction, or camera.
const groupReturnButton=scene.querySelector('.group-return');
const groupReadingReturn=groupReturnButton.cloneNode(true);
groupReadingReturn.className='group-reading-return';
root.querySelector('.context-navigation').append(groupReadingReturn);
const groupLinks=[groupReturnButton,groupReadingReturn];
for(const button of groupLinks){
  button.addEventListener('click',()=>openLandmarkGroup(button.dataset.placeGroup));
}

const groupOverlay=document.createElement('div');
groupOverlay.className='group-overlay';
groupOverlay.hidden=true;
groupOverlay.setAttribute('aria-label','群景地标');
const groupSVG=document.createElementNS('http://www.w3.org/2000/svg','svg');
groupSVG.setAttribute('aria-hidden','true');
const groupLine=document.createElementNS('http://www.w3.org/2000/svg','line');
const roadPaths=['group-road','group-road','group-old-road','group-tunnel'].map(name=>{
  const path=document.createElementNS(groupSVG.namespaceURI,'path');
  path.classList.add(name);
  return path;
});
const markerLeaders=document.createElementNS(groupSVG.namespaceURI,'path');
const markerDots=document.createElementNS(groupSVG.namespaceURI,'path');
markerDots.setAttribute('stroke-linecap','round');
markerDots.setAttribute('stroke-width','4');
groupSVG.append(...roadPaths,groupLine,markerLeaders,markerDots);
groupOverlay.append(groupSVG);
const groupSightDistance=sightDistanceBadge(groupOverlay);
scene.append(groupOverlay);
const groupMarkers=new Map();
let renderedGroup=null;

function groupLinksForPlace(place){
  return groupsByPlace.get(place)||[];
}
function groupDeparture(){
  const view=rendererCache.get(canvas);
  return view?.detail&&view.detail!==region?{area:view.detail.id,core:view.core?.id}:null;
}
function flyBackToGroup(pose,heightScale,departure){
  flyToSavedPose(pose,heightScale);
  if(flight){
    // Keep the nearer surface while pulling back; switch once the core has faded.
    flight.departure=departure;
    flight.departureCutoff=Math.max(108,pose.zoom*1.04);
  }else vertical=heightScale;
}
function returnToLandmarkGroup(){
  if(state.groupReturn&&backTarget?.group===state.groupReturn.id&&navigationDepth===state.groupReturn.depth+1){
    atlasBack();
    return;
  }
  if(state.groupReturn){
    const origin=state.groupReturn,departure=groupDeparture();
    navigateAtlas(()=>{
      openLandmarkGroup(origin.id,origin.member,origin.detail,origin.direction);
      if(origin.camera) flyBackToGroup(origin.camera,origin.vertical,departure);
    });
    return;
  }
  const [linked]=groupLinksForPlace(state.place);
  if(linked) {
    const {id,member}=linked;
    openLandmarkGroup(id,member.target?member.id:null);
  }
}
function opensGroupSightline(member){
  return Boolean(member&&(member.target||viewpointRelations[member.place])&&
    !(state.groupMember===member.id&&state.groupDirection));
}
function openGroupDetail(){
  const member=selectedGroupMember();
  if(!member) return;
  if(state.groupDetail){
    if(state.groupReturn) return returnToLandmarkGroup();
    return openLandmarkGroup(state.group,groupCloseup()?null:member.id);
  }
  activateGroupMarker(member);
}

// A group link and its marker enter the same scene. Only a viewpoint without
// its own standalone scene needs the group to frame the subject.
function groupMemberRoute(item){
  if(item.place&&places[item.place]) return '#place='+item.place;
  return groupHash(state.group,item.id,!item.target);
}
function activateGroupMarker(item){
  const current=state.groupMember===item.id;
  if(current&&state.groupDetail) return;
  lastGroupMember=item.id;
  const origin={id:state.group,member:state.groupMember,direction:state.groupDirection,detail:state.groupDetail,
    depth:navigationDepth,camera:{...camera},vertical};
  navigateAtlas(()=>{
    if(item.place&&places[item.place]){
      // A pre-existing group sightline already shows the subject. Its
      // "查看观景点" action opens the observation site itself.
      return showPlace(item.place,opensGroupSightline(item)?null:origin.camera,null,origin);
    }else if(opensGroupSightline(item)){
      return openLandmarkGroup(origin.id,item.id,false,true);
    }else{
      openLandmarkGroup(origin.id,item.id,true);
    }
    state.groupReturn=origin;
    syncGroupUI();
  });
}

function geographyOfGroup(group){
  const points=group.members.map(groupMemberPoint);
  const lon=points.map(point=>point[0]),lat=points.map(point=>point[1]);
  const center=[(Math.min(...lon)+Math.max(...lon))/2,(Math.min(...lat)+Math.max(...lat))/2];
  const [lx,lz]=world(Math.min(...lon),Math.min(...lat)),[rx,rz]=world(Math.max(...lon),Math.max(...lat));
  return {center,span:Math.hypot(rx-lx,rz-lz)};
}
function scenicRoadExtent(id){
  const group=landmarkGroups[id];
  const points=group.members.map(groupMemberPoint).concat(scenicRoads[id].flatMap(part=>part.line));
  return {points,center:geographyOfGroup(group).center};
}
// Eye side (degrees clockwise from north) and down-angle of each establishing shot.
const groupComposition={
  lixiao:{side:180,angle:63,desktopZoom:1.18,mobileZoom:1.08},
  'dege-valley':{side:180,angle:58,maxZoom:108,desktopZoom:1.2,mobileZoom:1.45},
  'litang-basin':{side:180,angle:56,maxZoom:108,desktopZoom:1.2,mobileZoom:1.5},
  'cuopu':{side:179,angle:59,maxZoom:101,desktopZoom:1.2,mobileZoom:1.28},
  'jianchuan':{side:180,angle:61,desktopZoom:1.3,mobileZoom:1.3},
  'shaxi':{side:180,angle:61,maxZoom:232,desktopZoom:1.26,mobileZoom:1.28},
  'xizhou-shore':{side:180,angle:55,maxZoom:108,desktopZoom:1.25,mobileZoom:1.4},
  'heqing-basin':{side:180,angle:55,maxZoom:108,desktopZoom:1.25,mobileZoom:1.4},
  'dulong-valley':{side:180,angle:65,desktopZoom:1.12,mobileZoom:1.32},
  'benzilan-valley':{side:180,angle:60,maxZoom:108,desktopZoom:1.18,mobileZoom:1.17},
  'cizhong-valley':{side:180,angle:61,maxZoom:232,desktopZoom:1.26,mobileZoom:1.28},
  'midui-valley':{side:180,angle:55,maxZoom:108,desktopZoom:1.25,mobileZoom:1.4},
  'palung-valley':{side:180,angle:55,maxZoom:108,desktopZoom:1.25,mobileZoom:1.4},
  'gangtuo-valley':{side:180,angle:59,maxZoom:108,desktopZoom:1.18,mobileZoom:1.3},
  'gangtuo-crossing':{side:180,angle:63,maxZoom:282,desktopZoom:1.28,mobileZoom:1.43},
  'baizha-valley':{side:180,angle:59,maxZoom:108,desktopZoom:1.18,mobileZoom:1.18},
  'xiaojin-valley':{side:180,angle:61,maxZoom:108,desktopZoom:1.05,mobileZoom:0.84},
  'lugu-lake':{side:180,angle:63,desktopZoom:1.38,mobileZoom:1.59},
  'chola-crossing':{side:180,angle:62,maxZoom:110,desktopZoom:1.28,mobileZoom:1.28},
  'baima-roads':{side:180,angle:62,maxZoom:148,desktopZoom:1.28,mobileZoom:1.28},
  'dulong-tunnel':{side:180,angle:62,maxZoom:128,desktopZoom:1.28,mobileZoom:1.28},
  'zagunao':{side:180,angle:64,maxZoom:108,desktopZoom:1.13,mobileZoom:1.03},
  'yezhi-valley':{side:180,angle:61,maxZoom:108,desktopZoom:1.19,mobileZoom:1.08},
  'zhubalong':{side:180,angle:67,maxZoom:304,desktopZoom:1.36,mobileZoom:1.45},
  'zongla':{side:180,angle:62,maxZoom:108,desktopZoom:1.12,mobileZoom:1.1},
  'chenggan':{side:180,angle:65,maxZoom:243,desktopZoom:1.35,mobileZoom:1.41},
  'jiaduo':{side:180,angle:64,maxZoom:115,desktopZoom:1.18,mobileZoom:1.06},
  'riwoche-town':{side:180,angle:69,maxZoom:335,desktopZoom:1.86,mobileZoom:2.10},
  'sangduo-valley':{side:180,angle:64,maxZoom:106,desktopZoom:1.24,mobileZoom:1.11},
  'eluozhen-bend':{side:180,angle:66,maxZoom:168,desktopZoom:1.42,mobileZoom:1.16},
  'diexi-upper-bank':{side:180,angle:68,maxZoom:249,desktopZoom:1.65,mobileZoom:1.55},
  'diexi-banks':{side:180,angle:73,maxZoom:246,desktopZoom:1.73,mobileZoom:1.77},
  'baila-valley':{side:180,angle:68,maxZoom:251,desktopZoom:1.65,mobileZoom:1.55},
  'shuimo-valley':{side:180,angle:69,maxZoom:106,desktopZoom:1.38,mobileZoom:1.4},
  'chenduo-valley':{side:180,angle:55,desktopZoom:1.22,mobileZoom:1.24},
  'yushu-valley':{side:180,angle:62,desktopZoom:1.2,mobileZoom:1.13},
  'karuo-valley':{side:177,angle:60,desktopZoom:1.12,mobileZoom:1.26},
  'mangkang-valley':{side:180,angle:54,desktopZoom:1.23},
  yuqu:{side:180,angle:56,desktopZoom:1.22,mobileZoom:1.28},
  'banda-valley':{side:180,angle:57,desktopZoom:1.26,mobileZoom:1.12},
  rawok:{side:188,angle:59,desktopZoom:1.2,mobileZoom:1.3},
  yanjing:{side:185,angle:55,maxZoom:102,mobileZoom:1.3},
  'lijiang-basin':{side:180,angle:58,desktopZoom:1.3,mobileZoom:1.68},
  'hutiao-villages':{side:180,angle:57,desktopZoom:1.16,mobileZoom:1.22},
  sanba:{side:180,angle:50,maxZoom:108,desktopZoom:1.3,mobileZoom:1.4},
  jiantang:{side:180,angle:60,desktopZoom:1.18,mobileZoom:1.92},
  'nixi-valley':{side:180,angle:52,maxZoom:102,desktopZoom:1.25,mobileZoom:1.35},
  'deqin-valley':{side:180,angle:60,desktopZoom:1.34,mobileZoom:1.26},
  'pihe-valley':{side:180,angle:52,maxZoom:108,desktopZoom:1.35,mobileZoom:1.45},
  'fugong-valley':{side:180,angle:54,maxZoom:108,mobileZoom:1.35},
  'shiyueliang-valley':{side:180,angle:54,maxZoom:108,mobileZoom:1.35},
  'bing-villages':{side:180,angle:58,desktopZoom:1.19,mobileZoom:1.28},
  'danba-valley':{side:180,angle:59,mobileZoom:1.72,desktopZoom:1.34},
  'tagong-basin':{side:180,angle:51,maxZoom:106,mobileZoom:1.4,desktopZoom:1.15},
  'muge-lakes':{side:151,angle:52,mobileZoom:1.5,desktopZoom:1.45},
  'huanglong-pools':{side:180,angle:54,maxZoom:106,mobileZoom:1.4,desktopZoom:1.15},
  'songpan-valley':{side:180,angle:48,mobileZoom:1.7,desktopZoom:1.5},
  bipeng:{side:210,angle:49,mobileZoom:1.75,desktopZoom:1.55},
  gongga:{side:275,angle:42,desktopZoom:1.12},       // Western viewpoints in front of the north–south ridge.
  yala:{side:253,angle:41},         // Read the western approaches against the summit.
  siguniang:{side:162,angle:47,mobileZoom:1.16}, // Look up the three valleys while keeping the four peaks oblique.
  yading:{side:19,angle:46},        // Keep the three summits and their intervening valley legible.
  meili:{side:75,angle:44},         // From the visitor side of the Lancang valley towards the peaks.
  zoige:{side:180,angle:61,desktopZoom:1.03,mobileZoom:1.01},
  sanjiangyuan:{side:180,angle:66},
  xindu:{side:155,angle:44,desktopZoom:1.05,mobileZoom:1.12},
  'genie-south':{side:128,angle:46}, // Look from the village side into the massif, rather than straight down.
  jiuzhai:{side:180,angle:49,desktopZoom:1.33,mobileZoom:1.34},    // North-up: show the junction and both branches.
  yulong:{side:245,angle:48},       // See the gorge between the two massifs, not along their axis.
};
function groupPose(id,member,detail,direction,from=null){
  const group=landmarkGroups[id];
  const {center,span}=geographyOfGroup(group);
  const mobile=compactSection.matches;
  const composition=groupComposition[id]||group.composition;
  const shrink=group.regionalScale?(mobile?0.82:0.92):1;
  // Closely spaced stops can use one surveyed 10 m tile for the whole group.
  const minimumSpan=group.overviewCore?3:6;
  const zoom=clamp(shrink*(mobile?450*(composition.mobileZoom||1):550*(composition.desktopZoom||1))/Math.max(minimumSpan,span),group.regionalScale?1.1:7,composition.maxZoom??77);
  const yaw=from?.yaw??(180-composition.side)*Math.PI/180;
  const angle=member&&from?clamp(from.angle,35,group.regionalScale?70:Math.max(50,composition.angle)):composition.angle;
  if(!member){
    // Save the same frame that the orbit can hold, including on first entry.
    const overviewZoom=group.overviewCore?zoom:Math.min(zoom,terrainZoomLimit({}));
    return {values:[...uv(...center),overviewZoom,yaw],angle};
  }
  const point=groupMemberPoint(member);
  if(detail){
    const key=member.place||member.id;
    const hasCore=Boolean(groupDetailCore(member));
    if(groupCloseup()&&(member.kind==='lake'||(hasCore&&Object.hasOwn(lakeFraming,key)))) return lakePose(key,point,member.detailZoom??242,from);
    const detailZoom=hasCore?member.detailZoom??localFraming[key]??242:group.regionalScale?clamp(zoom*2.15,3.8,8.5):clamp(zoom*2.8,67,106);
    return {values:[...uv(...point),detailZoom,yaw],angle:member.detailAngle??placeViewingAngles[member.place]??(from?clamp(from.angle,35,50):Math.min(angle,42))};
  }
  if(member.kind==='viewpoint'&&member.target){
    const target=group.members.find(item=>item.id===member.target);
    if(target){
      const subject=groupMemberPoint(target);
      if(direction){
        const settings=member.place?viewpointRelations[member.place]:null;
        return observationPose(point,subject,{...settings,area:group.area});
      }
      const [x,z]=world(...point),[tx,tz]=world(...subject);
      const separation=Math.hypot(x-tx,z-tz);
      const middle=point.map((value,index)=>value*.53+subject[index]*.47);
      return {values:[...uv(...middle),clamp((mobile?495:575)/separation,zoom*1.1,92),yaw],angle};
    }
  }
  const target=[center[0]*.12+point[0]*.88,center[1]*.12+point[1]*.88];
  return {values:[...uv(...target),group.overviewCore?zoom:Math.min(95,zoom*1.45),yaw],angle};
}
function openLandmarkGroup(id,memberId=null,detail=false,direction=null,continuation=null,requestedView=null){
  if(!Object.hasOwn(landmarkGroups,id)) return;
  if(!navigationInProgress) return navigateAtlas(()=>openLandmarkGroup(id,memberId,detail,direction,continuation,requestedView));
  const group=landmarkGroups[id];
  const member=group.members.find(item=>item.id===memberId);
  // Carry the user's current orientation through ordinary selections within this scene.
  // Leaving the explicit directional view restores the group's shared composition.
  const from=selectedGroup()===group&&(!state.groupDirection||detail)?camera:continuation;
  openMap();
  Object.assign(state,{mode:'places',place:null,preview:null,ridge:null,indexRiver:null,reach:null,extent:false,placeRelation:false,passView:null,nearbySameKind:false,
    placeContext:false,localPose:null,locatorLayout:null,group:id,groupMember:member?.id||null,groupDetail:Boolean(member&&detail),groupDirection:Boolean(member?.target&&direction!==false&&!detail),groupReturn:null,area:detail?groupDetailArea(member,group):group.area});
  // Preserve the satellite framing of existing group links and marker taps.
  const pass=groupCloseup()&&(member.place||member.id);
  if(passSaddles[pass]) state.passView=requestedView==='saddle'?'saddle':'photo';
  renderDetails();
  const {values,angle}=state.passView==='saddle'?saddlePose(pass,true):
    groupPose(id,member,state.groupDetail,state.groupDirection,from);
  if(group.road&&!member){
    // A landscape phone can have less than 240 px of map height. Fit the
    // detours as well as both endpoints, with room for the marker labels.
    const {points,center}=scenicRoadExtent(id);
    const wide=canvas.clientWidth>canvas.clientHeight*1.6;
    values[2]=fitMapPoints(points,center,values[3],angle,wide?108:values[2],
      {padX:Math.min(74,canvas.clientWidth*.1),padY:Math.min(84,canvas.clientHeight*.145)});
  }
  if(groupCloseup()) flyToCloseup(values,angle,groupDetailCore(member));
  else fly(values,!root.hasAttribute('data-atlas-loading'),angle,850,true);
  scrollToMapOnMobile();
}
function clearLandmarkGroup(){
  Object.assign(state,{placeContext:false,localPose:null,locatorLayout:null,group:null,groupMember:null,groupDetail:false,groupDirection:false,groupReturn:null});
}

function syncGroupUI(){
  const group=selectedGroup(),member=selectedGroupMember();
  groupReset.hidden=!member||state.groupDetail;
  groupDirection.hidden=!member?.target||state.groupDetail;
  groupDirection.setAttribute('aria-pressed',String(Boolean(state.groupDirection)));
  groupDirection.textContent=state.groupDirection?'看周边地形':'观景视角';
  const destination=state.groupDetail?state.group:state.place&&(state.groupReturn?.id||groupLinksForPlace(state.place)[0]?.id);
  const sameReturn=navigationDepth>0&&backTarget?.group===destination&&!backTarget?.member;
  for(const button of groupLinks){
    button.hidden=!destination||sameReturn;
    if(button.hidden||button.dataset.placeGroup===destination) continue;
    button.dataset.placeGroup=destination;
    button.querySelector('span').textContent='欣赏'+groupDestination(destination);
  }
  if(!group){groupOverlay.hidden=true;renderedGroup=null;return;}
  if(renderedGroup!==state.group){
    renderedGroup=state.group;
    groupOverlay.replaceChildren(groupSVG,groupSightDistance);
    groupMarkers.clear();
    for(const item of group.members){
      const marker=modeButton(item.mapLabel||item.label,()=>activateGroupMarker(item));
      if(item.mapLabel) marker.setAttribute('aria-label',item.label);
      marker.dataset.kind=item.kind;
      marker.dataset.groupMarker=item.id;
      marker.className='group-marker';
      marker.hidden=true;
      groupMarkers.set(item.id,marker);
      groupOverlay.append(marker);
    }
  }
  for(const [id,marker] of groupMarkers){
    marker.toggleAttribute('data-last-visited',!member&&id===lastGroupMember);
  }
}
function groupDetailText(member){
  if(opensGroupSightline(member)) return '观景视角';
  if(member?.place&&viewpointRelations[member.place]) return '查看观景点';
  if(groupDetailCore(member)||member?.place&&demSource['core-'+member.place]) return '进入高清近景';
  return selectedGroup()?.regionalScale?'聚焦所在源区':'局部近看';
}
function groupReferences(entries,photos){
  const footer=document.createElement('details');
  footer.className='article-references group-references';
  footer.addEventListener('toggle',scheduleNavigationSnapshot);
  const label=document.createElement('summary');
  label.textContent=photos.length?'照片与资料来源':'资料来源';
  footer.append(label);
  const links=document.createElement('div');
  for(const [name,href] of entries){
    // A report may cover several members. Only a matching, numbered
    // photograph supersedes its short citation in the group bibliography.
    const number=name.match(/（第 \d+ 图）$/)?.[0];
    if(number&&photos.some(photo=>photo.url===href&&photo.title.endsWith(number)))continue;
    links.append(sourceReference(href,name));
  }
  appendPhotoSources(links,photos,null,selectedGroup()?.road?links.firstChild:null);
  footer.append(links);
  return footer;
}
function groupMemberElevation(member,group){
  const id=member.place||member.id;
  const listed=listedElevation(id);
  if(listed) return listed;
  if(Number.isFinite(member.elevation)){
    const source=group.sources.find(([,url])=>url===member.elevationSource)?.[0]?.split(/[：·]/)[0];
    return {metres:member.elevation,label:member.elevationCaption||'海拔',
      source:member.elevationSourceLabel||member.elevationLabel||source||'资料来源',
      url:member.elevationSource,approximate:Boolean(member.elevationApproximate),method:'published'};
  }
  const grid=gridElevation(id,member.elevationKind||member.kind);
  return grid&&member.positionLabel?{...grid,label:member.positionLabel+'海拔'}:grid;
}
function renderGroupReading(){
  const group=selectedGroup(),member=selectedGroupMember();
  if(member) setGeographicText(tag,[group.title,member.section].filter(Boolean).join(' · '));
  else tag.textContent=groupKindLabel;
  setGeographicText(title,member?.label||group.title);
  description.textContent=member?(member.note||geoPlaceNarrative[member.place]||catalogAdditions[member.place]?.description||''):group.lead;
  renderAtlasArticle(null,null);
  const host=root.querySelector('#ha-knowledge');
  host.hidden=false;
  host.replaceChildren();
  const elevations=group.members.map(item=>[item,groupMemberElevation(item,group)]).filter(([,value])=>value);
  if(member){
    placeFacts.dataset.kind=member.kind||places[member.place]?.[1]||'site';
    placeFacts.hidden=false;
    const elevation=groupMemberElevation(member,group);
    if(elevation)placeFacts.append(elevationFigure(elevation));
    // Road links can open a member directly, without its standalone panel.
    const note=group.road&&landmarkGeography[member.place]?.[2];
    if(note){
      const location=document.createElement('div');
      location.className='place-geography';
      const text=document.createElement('p');
      text.textContent=note;
      location.append(text);
      placeFacts.append(location);
    }
    placeFacts.append(description);
    renderStationPhotos(member.place||member.id,member);
  }else if(elevations.length){
    placeFacts.append(description);
    if(group.road){
      const key=document.createElement('p');
      key.className='group-map-tip';
      const tunnels=scenicRoads[state.group].some(segment=>segment.tunnels.length);
      key.textContent='黄线 · '+group.road+(tunnels?'　虚线 · 隧道':'')+'　图钉 · 地标';
      placeFacts.append(key);
    }
    let list,sectionName;
    for(const [item,elevation] of elevations){
      if(!list||item.section!==sectionName){
        sectionName=item.section;
        list=document.createElement('dl');
        list.className='group-elevations';
        list.setAttribute('aria-label',sectionName?sectionName+'地标与海拔':'各地标海拔');
        if(sectionName){
          const section=document.createElement('section');
          section.className='group-elevation-section';
          const heading=document.createElement('h2');
          heading.textContent=sectionName;
          section.append(heading,list);
          placeFacts.append(section);
        }else placeFacts.append(list);
      }
      const row=document.createElement('div'),term=document.createElement('dt'),height=document.createElement('dd');
      const link=document.createElement('a');
      link.href=groupMemberRoute(item);
      link.dataset.groupSelect=item.id;
      link.toggleAttribute('data-last-visited',item.id===lastGroupMember);
      setGeographicText(link,item.label);
      link.addEventListener('click',event=>handleAtlasLink(event,()=>{
        activateGroupMarker(item);
        title.focus({preventScroll:true});
      }));
      term.append(link);
      height.textContent=formatLandmarkElevation(elevation);
      link.title=height.title=elevation.label+' · '+elevation.source;
      row.append(term,height);list.append(row);
    }
    placeFacts.hidden=false;
  }
  if(member?.observe){
    const observation=document.createElement('p');
    observation.textContent=member.observe;
    host.append(observation);
  }
  const observed=member?.target&&group.members.find(item=>item.id===member.target);
  const distance=observed?sightDistanceText(groupMemberPoint(member),groupMemberPoint(observed)):'';
  if(groupSightDistance.textContent!==distance){
    groupSightDistance.textContent=distance;
  }
  if(observed){
    const note=document.createElement('p');
    note.className='group-map-tip';
    note.textContent=distance+(state.groupDirection?' · 地形示意':' · 虚线表示观景方向');
    host.append(note);
  }
  if(group.itinerary?.length&&!member){
    const section=document.createElement('section');
    section.className='article-passage group-itinerary';
    const heading=document.createElement('h2');
    heading.textContent='滇西北其他地标';
    const links=document.createElement('ul');
    for(const [name,id] of group.itinerary){
      const item=document.createElement('li'),link=document.createElement('a');
      link.href='#place='+id;
      link.textContent=name;
      link.addEventListener('click',event=>handleAtlasLink(event,()=>showPlace(id)));
      item.append(link);
      links.append(item);
    }
    section.append(heading,links);
    host.append(section);
  }
  const imagerySources=(satelliteData[group.area]?.sources||[]).map((href,index)=>['Sentinel-2 影像图幅 '+(index+1),href]);
  const memberSource=member?.source?[[member.label+(member.source.includes('earth-search.aws.element84.com')?'所在图幅':'资料'),member.source]]:[];
  if(member?.positionSource) memberSource.push([member.positionLabel||'参考位置',member.positionSource]);
  const heightSources=elevations.map(([item,{source,url,method}])=>[method==='grid'?source:item.label+'海拔 · '+source,url]);
  const refs=[...memberSource,...group.sources,...heightSources,...imagerySources];
  const listed=new Set();
  const photos=member?stationPhotos(member.place||member.id).references:[];
  host.append(groupReferences(refs.filter(([,url])=>url&&!listed.has(url)&&listed.add(url)),photos));
  if(member){
    addConnections(member.place||member.id);
    addNearbyLandmarks(member.place||member.id);
  }
  // The lake connection already opens the detailed shoreline from the observation view.
  action.hidden=!member||state.groupDetail||(member.id==='lengga'&&state.groupDirection);
  action.textContent=groupDetailText(member);
}
// A detour through another group rebuilds the satellite marker buttons.
// Seed their former placements on arrival, before testing collisions again.
function restoreGroupSlots(slots){
  for(const [id,slot] of slots){
    const node=groupMarkers.get(id);
    if(!node) continue;
    if(slot) markerSlots.set(node,slot);
    else markerSlots.delete(node);
  }
}
function groupMarkerSlots(x,y,w,h,spread){
  if(!spread) return [
    [x-w/2,y-h-7],[x-w/2,y+6],[x-w-8,y-h/2],[x+8,y-h/2],
    [x-w/2,y-2*h-12],[x-w/2,y+h+12],[x-w-8,y-h-7],[x+8,y+6]
  ];
  // Try the flanks before a second row on the same axis. In a narrow
  // viewport keep the leaders short, preserving the valley between them.
  const sides=[[x-w-16,y-h/2],[x+16,y-h/2]];
  const corners=(dx,dy)=>[[x-w-dx,y+dy],[x+dx,y+dy],[x-w-dx,y-h-dy],[x+dx,y-h-dy]];
  const compact=compactSection.matches;
  const nearby=corners(16,8);
  return [
    [x-w/2,y-h-9],[x-w/2,y+9],
    ...(compact?sides:nearby),...(compact?nearby:sides),
    ...corners(16,compact?20:24),...corners(compact?36:48,8),
    [x-w/2,y-2*h-12],[x-w/2,y+h+12]
  ];
}
// Each trace starts at a verified node. A gap in the source is never drawn
// as a tunnel. Use the surveyed portal indices to split solid/dashed paths.
function drawScenicRoad(projected){
  const strokes=['',''];
  for(const {line,tunnels} of roadSamples(state.group)){
    let previous='',edge=0;
    for(const [i,coords] of line.entries()){
      const point=projected(...coords,true);
      const xy=point&&!point.clip?point[0].toFixed(1)+' '+point[1].toFixed(1):'';
      if(previous&&xy)strokes[edge%2]+='L'+xy;
      while(tunnels[edge]===i)edge++;
      if(xy&&(!previous||tunnels[edge-1]===i))strokes[edge%2]+='M'+xy;
      previous=xy;
    }
  }
  roadPaths[0].setAttribute('d',strokes[0]);
  roadPaths[1].removeAttribute('d');
  roadPaths[2].removeAttribute('d');
  roadPaths[3].setAttribute('d',strokes[1]);
}
// In pass comparisons the dashed chord only joins portal markers on screen.
function drawGroupRoad(projected){
  if(Object.hasOwn(scenicRoads,state.group))return drawScenicRoad(projected);
  if(!Object.hasOwn(roadOverlays,state.group)){
    for(const path of roadPaths) if(path.hasAttribute('d')) path.removeAttribute('d');
    return;
  }
  const xy=([x,y])=>x.toFixed(1)+' '+y.toFixed(1);
  const surface=Object.hasOwn(passRoads,state.group);
  const ends=[],blocks=[];
  // An intact bend can be narrower than its name button. Reserve slim
  // strips along the roads, with a normal label fallback on tight screens.
  function reserve([x,y],[x1,y1]){
    const dx=x1-x,dy=y1-y;
    const n=Math.min(128,Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/10)));
    for(let j=0;j<n;j++){
      const x0=x+dx*j/n,y0=y+dy*j/n,x2=x+dx*(j+1)/n,y2=y+dy*(j+1)/n;
      blocks.push({left:Math.min(x0,x2),right:Math.max(x0,x2),top:Math.min(y0,y2),bottom:Math.max(y0,y2)});
    }
  }
  roadSamples(state.group).forEach((line,index)=>{
    let d='',previous=null;
    for(let i=0;i<line.length;i++){
      const point=projected(...line[i],surface);
      if(!point||point.clip){previous=null;continue;}
      if((index===0&&i===line.length-1)||(index===1&&i===0)) ends.push(point);
      if(surface&&previous) reserve(previous,point);
      d+=(previous?'L':'M')+xy(point);
      previous=point;
    }
    roadPaths[index].setAttribute('d',d);
  });
  roadPaths[3].setAttribute('d',ends.length===2?'M'+ends.map(xy).join('L'):'');
  if(surface&&ends.length===2) reserve(...ends);
  return blocks;
}
function drawGroupMarkers(projected){
  const group=selectedGroup(),active=selectedGroupMember();
  groupOverlay.hidden=!group||!projected||state.placeContext||Boolean(groupCloseup());
  if(groupOverlay.hidden) return;
  const roads=drawGroupRoad(projected);
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const occupied=mapLabelObstacles();
  const onRoad=Object.hasOwn(roadOverlays,state.group)||Boolean(group.road);
  const positions=new Map(group.members.map(item=>[item.id,projected(...uv(...groupMemberPoint(item)),onRoad)]));
  const anchor=active?.target&&positions.get(active.id);
  const subject=active?.target&&positions.get(active.target);
  const visible=point=>point&&point[0]>6&&point[0]<width-6&&point[1]>6&&point[1]<height-6;
  // In a crowded valley, leave the ground points visible between the names.
  // A focused landmark or a viewpoint retains its existing sightline layout.
  const spread=!active&&group.members.some(item=>item.overviewPriority);
  let leaders='',dots='';
  if(spread){
    for(const p of positions.values()){
      if(!visible(p)) continue;
      const [x,y]=p;
      occupied.push({left:x-4,right:x+4,top:y-4,bottom:y+4});
      dots+='M'+x+' '+y+'h.01';
    }
  }
  const priority=item=>item.id===active?.id?3:item.id===active?.target?2:!active&&item.overviewPriority?1:0;
  const ordered=[...group.members].sort((a,b)=>priority(b)-priority(a));
  let sightPending=true;
  const sight=()=>drawSightline(groupLine,groupSightDistance,anchor,subject,width,height,occupied);
  for(const item of ordered){
    if(sightPending&&priority(item)<2){sight();sightPending=false;}
    const marker=groupMarkers.get(item.id),point=positions.get(item.id);
    marker.hidden=!visible(point);
    const focused=item.id===active?.id;
    marker.setAttribute('aria-pressed',String(focused));
    marker.title=focused&&state.groupDetail?item.label:item.label+'：'+groupDetailText(item);
    if(marker.hidden) continue;
    const [x,y]=point,w=marker.offsetWidth,h=marker.offsetHeight;
    const slots=groupMarkerSlots(x,y,w,h,spread);
    if(onRoad&&spread){
      // Above the tight switchbacks the nearest clear space may be
      // farther away than a single row of labels.
      // Lixiao also has stops close to the inset map and both tunnel portals.
      const valley=state.group==='lixiao';
      for(const distance of valley?[48,64,84,104,124]:[48,64,84]){
        slots.push([x-w/2,y-h-distance],[x-w/2,y+distance]);
        if(valley)for(const left of [x+distance,x-w-distance]){
          slots.push([left,y-h/2],[left,y-h-24],[left,y+24]);
        }
      }
    }
    const boxes=slots.map(([left,top])=>{
      left=clamp(left,4,Math.max(4,width-w-4));
      top=clamp(top,4,Math.max(4,height-h-4));
      return {left,top,right:left+w,bottom:top+h};
    });
    // A label over the span or tributary can hide the distinction between two bridges.
    const lateral=spread&&!compactSection.matches?6:2;
    const preferred=item.labelSide==='left'?lateral:item.labelSide==='right'?lateral+1:-1;
    const clearRoad=roads?.length&&markerBox(marker,boxes,occupied.concat(roads),4,width,height,preferred);
    const box=clearRoad||markerBox(marker,boxes,occupied,4,width,height,preferred);
    marker.hidden=!box;
    if(box){
      occupied.push(box);
      marker.style.transform='translate('+box.left+'px,'+box.top+'px)';
      if(spread){
        const start='M'+x+' '+y;
        leaders+=start+'L'+clamp(x,box.left+3,box.right-3)+' '+clamp(y,box.top+3,box.bottom-3);
      }
    }
  }
  if(sightPending) sight();
  markerLeaders.setAttribute('d',leaders);
  markerDots.setAttribute('d',dots);
}
