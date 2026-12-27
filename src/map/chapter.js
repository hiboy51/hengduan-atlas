// Use the bundled river centre lines for a horizontal comparison at one latitude.
// The first southbound crossing excludes the Jinsha's return east of Shigu.
function atLatitude(parts,lat){
  for(const points of parts){
    for(let i=1;i<points.length;i++){
      const [a,b]=points[i-1],[x,y]=points[i];
      if(b>=lat&&y<lat) return a+(x-a)*(lat-b)/(y-b);
    }
  }
}
const riverVisits=[
  ['bing','丙中洛','怒江 → 萨尔温江 → 安达曼海','怒江绕过丙中洛的山脚，河湾内侧的田地三面临水。'],
  ['salt','芒康盐井','澜沧江 → 湄公河 → 南海','云岭乡的田地在崖顶。沿澜沧江往上游到芒康盐井，盐田却架在陡坡下的江边。'],
  ['yangtze-first-bend','石鼓','金沙江 → 长江 → 东海','在石鼓，原本向南流的江水绕过山脚折向东北。']
];
const parallels=channels.map((channel,i)=>waterSource.filter(part=>part.id===i).map(part=>part.coords));
const riverSection=parallels.map(parts=>atLatitude(parts,28));
const riverTrack=riverSection.map(lon=>uv(lon,28));
const riverSpan=Math.round((riverSection[2]-riverSection[0])*latitudeScale*Math.cos(28*Math.PI/180));
const fieldLayer=scene.querySelector('.chapter-field');
const sectionInk=fieldLayer.querySelector('path');
const fieldLabels=Array.from({length:3},()=>{
  const node=document.createElement('span');
  fieldLayer.append(node);
  return node;
});
const chapterJump=root.querySelector('.chapter-jump');
const chapterFacts=root.querySelector('.map-facts');
const chapterKey=root.querySelector('.river-key');
let profileReading;
function profileAt(amount){
  if(profileReading?.amount===amount) return profileReading;
  const latitude=29.85-amount*.5;
  const values=Array.from({length:181},(_,i)=>{
    const longitude=sectionLongitude(i/180);
    return {longitude,height:modelSurfaceHeight(...world(longitude,latitude)),point:uv(longitude,latitude)};
  });
  // Two consecutive ridges and the deep valley between them. Compare one
  // mountain with its neighbouring valley, never with the edge of the map.
  const valley=atLatitude(rangeWater['540'],latitude);
  const east=atLatitude(rangeWater['309'],latitude);
  const take=(lo,hi,high)=>values.filter(({longitude})=>longitude>=lo&&longitude<=hi)
    .reduce((a,b)=>high?(a.height>=b.height?a:b):(a.height<=b.height?a:b));
  const bottom=take(valley-.06,valley+.06,false);
  const crest=take(valley+.08,east-.05,true);
  const western=take(Math.max(sectionTransect.west,atLatitude(rangeWater['15'],latitude)),valley-.05,true);
  const difference=(Math.round(crest.height/100)-Math.round(bottom.height/100))*100;
  profileReading={amount,values,track:values.map(v=>v.point),latitude,difference,marks:[western,bottom,crest]};
  return profileReading;
}

function drawChapterField(story,projected,width,height){
  const cut=story==='relief';
  const section=cut?profileAt(state.amount):null;
  const caption=cut?['沙鲁里山脊','雅砻江谷','大雪山脊']:channels.map(r=>r.name);
  const track=cut?section.track:riverTrack;
  let pen=false;
  const commands=track.map(point=>{
    const [x,y]=projected(...point);
    if(x===-10000){pen=false;return '';}
    const operation=pen?'L':'M';
    pen=true;
    return operation+x.toFixed(1)+' '+y.toFixed(1);
  }).join('');
  sectionInk.setAttribute('d',commands);
  if(!cut) drawFlowArrows(projected);
  const marks=cut?section.marks.map(m=>projected(...m.point)):track.map(point=>projected(...point));
  // On a short landscape map the two ridge names can meet over the valley.
  // Spread their captions, retaining the leader lines on the measured crests.
  const separation=marks[2][0]-marks[0][0];
  const spread=clamp((88-Math.abs(separation))/2,0,24)*Math.sign(separation);
  const occupied=[];
  for(const i of [1,0,2]){
    const node=fieldLabels[i];
    const above=cut?i!==1:i===1;
    const [x,y]=marks[i];
    const value=cut?Math.round(section.marks[i].height/100)*100+' 米':'';
    const active=cut||state.river==='all'||state.river===String(i);
    const text=caption[i]+(value?'\n约 '+value:'');
    if(node.textContent!==text) node.textContent=text;
    node.className=(above?'north':'south')+(active?'':' muted');
    node.style.setProperty('--point',cut?(i===1?'#99e1e1':'#ffdaa1'):riverColors[i]);
    const dx=cut?(i-1)*spread:[-30,0,32][i];
    const cx=clamp(x+dx,43,width-43);
    const halfLabel=cut?22:11;
    const margin=halfLabel+4;
    const room=(above?y:height-y)-halfLabel-margin;
    const length=Math.min(i===2&&!cut?84:38,Math.max(6,room));
    const cy=y+(above?-1:1)*(length+halfLabel);
    const collision=occupied.some(p=>Math.abs(cx-p[0])<83&&Math.abs(cy-p[1])<50);
    node.hidden=x<1||x>=width||cy<margin||cy>height-margin||collision;
    if(node.hidden) continue;
    occupied.push([cx,cy]);
    node.style.transform='translate3d('+cx+'px,'+cy+'px,0) translate(-50%,-50%)';
    node.style.setProperty('--offset',(x-cx)+'px');
    node.style.setProperty('--reach',length+'px');
  }
}
function syncChapter(){
  const section=state.story==='relief';
  const river=state.story==='rivers';
  const visible=state.mode==='story'&&!state.ridge&&(section||river);
  chapterFacts.hidden=fieldLayer.hidden=!visible;
  if(!visible) return;
  rangeLabel.hidden=!section;
  root.querySelector('#ha-profile').hidden=!section;
  chapterKey.hidden=!river;
  chapterJump.hidden=!places[section?'gongga':riverVisits[state.river]?.[0]];
  if(section){
    const {latitude,difference}=profileAt(state.amount);
    range.value=Math.round(state.amount*100);
    const coordinate='北纬 '+latitude.toFixed(3).replace(/0$/,'')+'°';
    root.querySelector('#ha-level-name').textContent=coordinate;
    range.setAttribute('aria-valuetext',coordinate);
    example.textContent='江谷至大雪山，高差约 '+difference.toLocaleString('zh-CN')+' 米';
    chapterJump.textContent='看贡嘎 ↗';
    chapterJump.dataset.visit='gongga';
  }else{
    for(const button of chapterKey.children) button.setAttribute('aria-pressed',String(button.dataset.flow===state.river));
    const visit=riverVisits[state.river];
    example.textContent=visit?visit[2]:'北纬 28° · 怒江至金沙江约 '+riverSpan+' 公里';
    if(visit){
      chapterJump.textContent='看'+visit[1]+' ↗';
      chapterJump.dataset.visit=visit[0];
    }
  }
}
chapterJump.addEventListener('click',()=>showPlace(chapterJump.dataset.visit));
function chooseRiver(id){
  state.river=id;
  syncChapter();
  updateRiverReading();
  queueRender();
  scheduleNavigationSnapshot();
}
function updateRiverReading(){
  const host=root.querySelector('#ha-knowledge');
  const index=state.river==='all'?2:Number(state.river);
  const selected=riverVisits[index];
  const [destination,name,,copy]=selected;
  const story=host.querySelector('.river-scene');
  if(story?.dataset.subject===state.river) return;
  const unit=document.createElement('section');
  unit.className='river-scene';
  unit.dataset.subject=state.river;
  const figure=imageFigure(destination==='salt'?'lancang':destination);
  const text=document.createElement('p');
  text.textContent=copy;
  if(figure) unit.append(figure);
  unit.append(text);
  if(places[destination]){
    const link=makeButton(destination,'list');
    link.textContent='到'+name+'看'+channels[index].name+' →';
    unit.append(link);
  }
  if(story){
    story.replaceWith(unit);
    if(!navigationInProgress){
      uiMotion.stop();
      uiMotion.reveal(readingPanel.inert?example:unit,'river',4,165);
    }
  }else host.prepend(unit);
}

// Attach the arrows to actual river segments, including the northbound
// reach after Shigu. Project both ends again when the reader turns the map.
const flowArrows=[];
function addFlowArrows(){
  parallels.forEach((parts,id)=>{
    const course=parts.flat();
    for(const latitude of (id===2?[29.13,27.12,27.44]:[29.13,26.88])){
      const northbound=id===2&&latitude===27.44;
      const k=course.findIndex(([,lat],j)=>j>0&&(northbound?
        course[j-1][1]<latitude&&lat>=latitude:course[j-1][1]>latitude&&lat<=latitude));
      if(k<1) continue;
      const node=document.createElementNS(svgNS,'polygon');
      node.setAttribute('points','7,0 -5,-5 -3,0 -5,5');
      node.setAttribute('fill',riverColors[id]);
      node.setAttribute('stroke','#132f32');
      node.setAttribute('stroke-width','1.2');
      chapterRiverGroup.append(node);
      flowArrows.push({node,id:String(id),origin:uv(...course[k]),
        before:uv(...course[Math.max(0,k-3)]),after:uv(...course[Math.min(k+3,course.length-1)])});
    }
  });
}
function drawFlowArrows(project){
  for(const {node,id,origin,before,after} of flowArrows){
    const [x,y]=project(...origin),[a,b]=project(...before),[c,d]=project(...after);
    const active=state.river==='all'||state.river===id;
    node.style.display=active&&x!==-10000&&a!==-10000&&c!==-10000?'':'none';
    if(active) node.setAttribute('transform','translate('+x+' '+y+') rotate('+Math.atan2(d-b,c-a)*180/Math.PI+')');
  }
}
