/* @include content/gongga-group.js */
/* @include content/other-peak-groups.js */
const landmarkGroups={
  yala:{
    title:'雅拉雪山与周边',
    lead:'在同一片地形里对照雅拉主峰和两处观景站位，再进入单点细节。',
    area:'close-yala',aliases:['雅拉','亚拉','雅拉雪山','云绕雅拉','八郎生都'],
    members:[
      {id:'yala',label:'雅拉主峰',kind:'peak',place:'yala'},
      {id:'yunrao-yala',label:'云绕雅拉',kind:'viewpoint',place:'yunrao-yala',target:'yala',note:'从雪山西侧近看主峰。'},
      {id:'balang-shengdu',label:'八郎生都',kind:'viewpoint',place:'balang-shengdu',target:'yala',note:'从较远的山梁看同一座雪山。'}
    ],
    sources:[['观景资料','https://cbgc.scol.com.cn/news/6524208']]
  },
  gongga:{...GonggaGroup,title:'贡嘎山与周边',aliases:['贡嘎','贡嘎山','贡嘎群峰','贡嘎主峰','雅哈','雅哈垭口','子梅','子梅垭口']},
  siguniang:{...otherPeakGroups.siguniang,aliases:['四姑娘','四姑娘山','四姑娘山四峰','幺妹峰','大峰','二峰','三峰']},
  yading:{...otherPeakGroups.yading,aliases:['亚丁','亚丁三神山','三神山','仙乃日','央迈勇','夏诺多吉']}
};
function groupMemberPoint(member){return geographicPlaces[member.place]||member.point;}
function selectedGroup(){return state.mode==='places'&&landmarkGroups[state.group]||null;}
function selectedGroupMember(){return selectedGroup()?.members.find(member=>member.id===state.groupMember)||null;}
function groupHash(id,member,detail=false,direction=false){
  const route=new URLSearchParams({group:id});
  if(member) route.set('member',member);
  if(member&&detail) route.set('detail','1');
  if(member&&direction) route.set('view','direction');
  return '#'+route;
}
function modeButton(label,handler){
  const button=document.createElement('button');
  button.type='button';
  button.textContent=label;
  if(handler) button.addEventListener('click',handler);
  return button;
}
const groupControls=document.createElement('div');
groupControls.className='group-controls';
groupControls.hidden=true;
groupControls.setAttribute('aria-label','地标聚落视角');
groupControls.setAttribute('role','group');
const groupStrip=document.createElement('div');
groupStrip.className='group-strip';
const groupToolbar=document.createElement('div');
groupToolbar.className='group-actions';
const groupReset=modeButton('看整组',()=>openLandmarkGroup(state.group));
const groupDetail=modeButton('进入细节',openGroupDetail);
groupDetail.dataset.groupDetail='';
const groupDirectoryBack=modeButton('‹ 地标目录',()=>showPlace(null));
const groupDirection=modeButton('沿观景方向',()=>openLandmarkGroup(state.group,state.groupMember,false,!state.groupDirection));
groupDirection.dataset.groupDirection='';
groupToolbar.append(groupDirectoryBack,groupReset,groupDirection,groupDetail);
groupControls.append(groupStrip,groupToolbar);
scene.append(groupControls);

const groupReturnButton=modeButton('‹ 看周边地标',returnToLandmarkGroup);
groupReturnButton.dataset.placeGroup='';
groupReturnButton.className='group-return';
groupReturnButton.hidden=true;
scene.append(groupReturnButton);
const groupReadingReturn=modeButton('‹ 看周边地标',returnToLandmarkGroup);
groupReadingReturn.dataset.placeGroup='';
groupReadingReturn.className='group-reading-return';
groupReadingReturn.hidden=true;
root.querySelector('#ha-place-facts').after(groupReadingReturn);

const groupDirectory=document.createElement('div');
groupDirectory.className='group-directory';
groupDirectory.hidden=true;
stopList.before(groupDirectory);

const groupOverlay=document.createElement('div');
groupOverlay.className='group-overlay';
groupOverlay.hidden=true;
groupOverlay.setAttribute('aria-label','聚落地标');
const groupSVG=document.createElementNS('http://www.w3.org/2000/svg','svg');
groupSVG.setAttribute('aria-hidden','true');
const groupLine=document.createElementNS('http://www.w3.org/2000/svg','line');
groupSVG.append(groupLine);
groupOverlay.append(groupSVG);
scene.append(groupOverlay);
const groupMarkers=new Map();
let renderedGroup=null;

function matchingLandmarkGroups(query){
  return Object.entries(landmarkGroups).filter(([,group])=>
    !query||[group.title,...group.aliases].map(atlasSearchText).some(term=>term.includes(query)));
}
function renderGroupDirectory(query){
  const groups=matchingLandmarkGroups(query);
  groupDirectory.hidden=!groups.length;
  groupDirectory.replaceChildren();
  if(!groups.length) return;
  const heading=document.createElement('h2');
  heading.textContent='先看一组地标';
  const rows=groups.map(([id,group])=>{
    const link=document.createElement('a');
    link.href=groupHash(id);
    link.textContent=group.title;
    link.addEventListener('click',event=>handleAtlasLink(event,()=>openLandmarkGroup(id)));
    return link;
  });
  groupDirectory.append(heading,...rows);
}
function groupLinksForPlace(place){
  return Object.entries(landmarkGroups).find(([,group])=>group.members.some(member=>member.place===place));
}
function returnToLandmarkGroup(){
  if(state.groupReturn&&navigationDepth===state.groupReturn.depth+1){
    history.back();
    return;
  }
  if(state.groupReturn){
    openLandmarkGroup(state.groupReturn.id,state.groupReturn.member,false,state.groupReturn.direction);
    return;
  }
  const linked=groupLinksForPlace(state.place);
  if(linked) {
    const member=linked[1].members.find(item=>item.place===state.place);
    openLandmarkGroup(linked[0],member?.kind==='viewpoint'?member.id:null);
  }
}
function openGroupDetail(){
  const member=selectedGroupMember();
  if(!member) return;
  if(member.place&&places[member.place]){
    const origin={id:state.group,member:member.id,direction:state.groupDirection,depth:navigationDepth};
    navigateAtlas(()=>{
      showPlace(member.place);
      if(currentViewpoint()&&state.placeRelation) {
        state.placeRelation=false;
        setPlaceScope(false);
      }
      state.groupReturn=origin;
      syncGroupUI();
    });
  }else{
    openLandmarkGroup(state.group,member.id,true);
  }
}

function geographyOfGroup(group){
  const points=group.members.map(groupMemberPoint);
  const lon=points.map(point=>point[0]),lat=points.map(point=>point[1]);
  const center=[(Math.min(...lon)+Math.max(...lon))/2,(Math.min(...lat)+Math.max(...lat))/2];
  const [lx,lz]=world(Math.min(...lon),Math.min(...lat)),[rx,rz]=world(Math.max(...lon),Math.max(...lat));
  return {center,span:Math.hypot(rx-lx,rz-lz)};
}
function groupPose(group,member,detail,direction){
  const {center,span}=geographyOfGroup(group);
  const mobile=compactSection.matches;
  const zoom=clamp((mobile?440:540)/Math.max(6,span),7,77);
  if(!member) return {values:[...uv(...center),zoom,.02],angle:73};
  const point=groupMemberPoint(member);
  if(detail) return {values:[...uv(...point),Math.max(70,zoom*1.35),.02],angle:61};
  if(member.kind==='viewpoint'&&member.target){
    const target=group.members.find(item=>item.id===member.target);
    if(target){
      const [a,b]=point,[c,d]=groupMemberPoint(target);
      const [x,z]=world(a,b),[px,pz]=world(c,d);
      const bearing=Math.atan2(x-px,z-pz);
      const span=Math.hypot(px-x,pz-z);
      if(direction){
        // Look towards the subject along the observed direction from above,
        // rather than claiming a survey-accurate, eye-height view.
        const nearTarget=[a*.18+c*.82,b*.18+d*.82];
        return {values:[...uv(...nearTarget),clamp((mobile?860:740)/span,13,100),bearing],angle:39};
      }
      const middle=[(a+c)/2,(b+d)/2];
      return {values:[...uv(...middle),clamp((mobile?385:440)/span,8,86),bearing-Math.PI/2],angle:66};
    }
  }
  const target=[center[0]*.22+point[0]*.78,center[1]*.22+point[1]*.78];
  return {values:[...uv(...target),zoom*1.08,.02],angle:69};
}
function openLandmarkGroup(id,memberId=null,detail=false,direction=false){
  if(!Object.hasOwn(landmarkGroups,id)) return;
  if(!navigationInProgress) return navigateAtlas(()=>openLandmarkGroup(id,memberId,detail,direction));
  const group=landmarkGroups[id];
  const member=group.members.find(item=>item.id===memberId);
  openMap();
  Object.assign(state,{mode:'places',place:null,preview:null,ridge:null,indexRiver:null,extent:false,placeRelation:false,
    placeContext:false,group:id,groupMember:member?.id||null,groupDetail:Boolean(member&&detail),groupDirection:Boolean(member?.target&&direction&&!detail),groupReturn:null,area:group.area});
  renderDetails();
  const {values,angle}=groupPose(group,member,state.groupDetail,state.groupDirection);
  fly(values,!root.hasAttribute('data-atlas-loading'),angle,850,true);
  scrollToMapOnMobile();
}
function clearLandmarkGroup(){
  Object.assign(state,{group:null,groupMember:null,groupDetail:false,groupDirection:false,groupReturn:null});
}

function syncGroupUI(){
  const group=selectedGroup(),member=selectedGroupMember();
  groupControls.hidden=!group;
  const linked=state.mode==='places'&&state.place&&(state.groupReturn||groupLinksForPlace(state.place));
  for(const button of [groupReturnButton,groupReadingReturn]){
    button.hidden=!linked;
    button.textContent=state.groupReturn?'‹ 返回聚落':'‹ 看周边地标';
  }
  if(!group){groupOverlay.hidden=true;renderedGroup=null;return;}
  if(renderedGroup!==state.group){
    renderedGroup=state.group;
    groupStrip.replaceChildren();
    groupOverlay.replaceChildren(groupSVG);
    groupMarkers.clear();
    for(const item of group.members){
      const button=modeButton(item.label,()=>openLandmarkGroup(state.group,item.id));
      button.dataset.groupMember=item.id;
      button.dataset.kind=item.kind;
      groupStrip.append(button);
      const marker=modeButton(item.label,()=>openLandmarkGroup(state.group,item.id));
      marker.dataset.kind=item.kind;
      marker.dataset.groupMarker=item.id;
      marker.className='group-marker';
      marker.hidden=true;
      groupMarkers.set(item.id,marker);
      groupOverlay.append(marker);
    }
  }
  for(const button of groupStrip.children){
    button.setAttribute('aria-pressed',String(button.dataset.groupMember===member?.id));
  }
  groupReset.setAttribute('aria-pressed',String(!member));
  groupDirection.hidden=!member?.target;
  groupDirection.setAttribute('aria-pressed',String(Boolean(state.groupDirection)));
  groupDirection.textContent=state.groupDirection?'回到同框':'沿观景方向';
  groupDirectoryBack.hidden=Boolean(member?.target);
  groupDetail.hidden=!member||state.groupDetail;
  groupDetail.textContent=member?.place&&Object.hasOwn(detailElevation,'core-'+member.place)?'进入高清近景':'局部近看';
}
function groupReferences(entries){
  const footer=document.createElement('footer');
  footer.className='article-references';
  const label=document.createElement('h2');
  label.textContent='资料来源';
  footer.append(label);
  for(const [name,href] of entries){
    const link=document.createElement('a');
    link.href=href;
    link.textContent=name;
    footer.append(link);
  }
  return footer;
}
function renderGroupReading(){
  const group=selectedGroup(),member=selectedGroupMember();
  tag.textContent=state.groupDetail?'局部地形':'地标聚落';
  title.textContent=group.title;
  description.textContent=group.lead;
  renderAtlasArticle(null,null);
  const host=root.querySelector('#ha-knowledge');
  host.hidden=false;
  host.replaceChildren();
  if(member){
    const selected=document.createElement('section');
    selected.className='article-passage';
    const h=document.createElement('h2');
    h.textContent=member.label;
    const p=document.createElement('p');
    p.textContent=(state.groupDirection?'模拟斜视，沿站位朝雪山的方向看。':'')+(member.note||(member.kind==='peak'?'在同一片地形中辨认这座峰与周边山体。':'在共享地形中读站位和观景对象。'));
    selected.append(h,p);
    if(member.source) selected.append(groupReferences([['地标资料',member.source]]));
    host.append(selected);
  }
  const help=document.createElement('p');
  help.textContent='点山峰是换关注的山；点观景台是看站位与山峰的关系。图线只说明相对方位，不是路线，也不代表实地能见度。';
  const imagerySources=(satelliteData[group.area]?.sources||[]).map((href,index)=>['Sentinel-2 影像图幅 '+(index+1),href]);
  host.append(help,groupReferences([...group.sources,...imagerySources]));
  action.textContent=member&&!state.groupDetail?groupDetail.textContent:'回到地标目录';
}
function drawGroupMarkers(projected){
  const group=selectedGroup(),active=selectedGroupMember();
  groupOverlay.hidden=!group||!projected;
  if(groupOverlay.hidden) return;
  const width=canvas.clientWidth,height=canvas.clientHeight;
  const occupied=mapLabelObstacles();
  const positions=new Map(group.members.map(item=>[item.id,projected(...uv(...groupMemberPoint(item)))]));
  const anchor=active?.target&&positions.get(active.id);
  const subject=active?.target&&positions.get(active.target);
  const visible=point=>point&&point[0]>6&&point[0]<width-6&&point[1]>6&&point[1]<height-6;
  groupSVG.style.visibility=visible(anchor)&&visible(subject)?'visible':'hidden';
  if(anchor&&subject){
    groupLine.setAttribute('x1',anchor[0]);groupLine.setAttribute('y1',anchor[1]);
    groupLine.setAttribute('x2',subject[0]);groupLine.setAttribute('y2',subject[1]);
  }
  const priority=item=>item.id===active?.id?2:item.id===active?.target?1:0;
  const ordered=[...group.members].sort((a,b)=>priority(b)-priority(a));
  for(const item of ordered){
    const marker=groupMarkers.get(item.id),point=positions.get(item.id);
    marker.hidden=!visible(point);
    marker.setAttribute('aria-pressed',String(item.id===active?.id));
    if(marker.hidden) continue;
    const [x,y]=point,w=marker.offsetWidth,h=marker.offsetHeight;
    const left=clamp(x-w/2,4,Math.max(4,width-w-4));
    const boxes=[y-h-7,y+6,y-2*h-12,y+h+12].map(top=>{
      top=clamp(top,4,Math.max(4,height-h-4));
      return {left,top,right:left+w,bottom:top+h};
    });
    const box=boxes.find(candidate=>labelFits(candidate,occupied,4));
    marker.hidden=!box;
    if(box){
      occupied.push(box);
      marker.style.transform='translate('+box.left+'px,'+box.top+'px)';
    }
  }
}
