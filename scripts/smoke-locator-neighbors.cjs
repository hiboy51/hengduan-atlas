// node scripts/smoke-locator-neighbors.cjs URL [desktop|mobile|both]
// URL can be the web build or a file:// URL for the offline page.
// Set ATLAS_SCREENSHOTS=1 to save the rendered states.
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const [url=pathToFileURL(resolve('dist/index.html')).href,device='both']=process.argv.slice(2);
const base=new URL(url);
const widths={desktop:[1378],mobile:[390],both:[1378,390]};
assert.ok(Object.hasOwn(widths,device),'Unknown device '+device);

const scenes={
  fiveFlower:{id:'five-flower-lake',name:'五花海'},
  zoige:{id:'zoige-county',group:'zoige',name:'若尔盖县城'},
  huanglong:{id:'huanglong',name:'黄龙沟'},
  naba:{id:'naba',name:'普拉底'},
  lugu:{id:'lugu',name:'泸沽湖'},
  diexi:{id:'diexi',name:'叠溪海子'},
  pass:{id:'maerke-pass',name:'玛尔可垭口'},
  zhaling:{id:'zhaling',group:'sanjiangyuan',name:'扎陵湖'},
};
const jiuzhaiNeighbors=['jiuzhai-panda','jiuzhai-pearl-shoal','jiuzhai-mirror'];
const scales=['local','region'];
const neighborSelector='[data-locator-neighbor]';
const dotSelector='[data-locator-dot]';
const focusSelector='.locator-focus[aria-current=location]';
const riverSelector='.locator-river';
const neighborLimit=6;
const principalRiverNames={'367':'岷江','309':'大渡河','540':'雅砻江','15':'金沙江','40':'澜沧江','146':'怒江'};

function readCamera(){
  const scene=document.querySelector('#ha-scene');
  const canvas=scene.querySelector(':scope > canvas').dataset;
  const saved=history.state.atlas;
  return {
    camera:saved.camera,vertical:saved.vertical,
    zoom:Number(canvas.cameraZoom),pitch:Number(canvas.cameraPitch),
    heading:Number(document.querySelector('.compass i').style.transform.match(/rotate\((-?[\d.]+)deg\)/)?.[1]),
    coordinates:scene.querySelector('#ha-reading').textContent.split(' · ').slice(0,2).join(' · '),
    renderedVertical:Number([scene.querySelector('#ha-reading'),scene.querySelector('#ha-grid')]
      .map(node=>node.textContent).join(' ').match(/垂直 ×([\d.]+)/)?.[1]),
  };
}

function headingDifference(a,b){
  return Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
}

function assertRestored(actual,expected,label){
  for(const key of ['u','v','zoom','angle','lift']){
    const delta=Math.abs(actual.camera[key]-expected.camera[key]);
    assert.ok(delta<.0001,label+' '+key+' '+JSON.stringify({actual:actual.camera[key],expected:expected.camera[key]}));
  }
  assert.ok(Number.isFinite(actual.camera.yaw)&&Number.isFinite(actual.vertical),label+' camera is incomplete');
  assert.ok(headingDifference(actual.camera.yaw,expected.camera.yaw)<.0001,label+' yaw');
  assert.equal(actual.vertical,expected.vertical,label+' vertical');
  assert.equal(actual.coordinates,expected.coordinates,label+' rendered coordinates');
  assert.equal(actual.renderedVertical,expected.renderedVertical,label+' rendered vertical scale');
  assert.equal(actual.renderedVertical,Number(actual.vertical.toFixed(1)),label+' vertical readout must match the camera');
  assert.ok(Math.abs(actual.zoom-expected.zoom)<.002,label+' rendered zoom');
  assert.ok(Math.abs(actual.pitch-expected.pitch)<.002,label+' rendered pitch');
  assert.ok(headingDifference((actual.heading-expected.heading)*Math.PI/180,0)<.0001,label+' rendered bearing');
}

function waitForMap(page,{id,group=null,scope='local',mode='webgl'}){
  return page.waitForFunction(({id,group,scope,mode})=>{
    const scene=document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene');
    const canvas=scene?.querySelector(':scope > canvas')?.dataset;
    const saved=history.state?.atlas;
    const route=new URLSearchParams(location.hash.slice(1));
    const place=id&&route.get('place')===id;
    const groupDetail=id&&route.get('member')===id&&route.get('detail')==='1';
    // A grouped landmark may use a standalone scene. The group overview
    // itself has no member or detail in the route.
    const destination=group
      ? route.get('group')===group&&(id?groupDetail:!route.has('member')&&!route.has('detail'))
      : place||groupDetail;
    if(!destination||saved?.route!==location.hash||scene?.dataset.placeScope!==scope||canvas?.mode!==mode) return false;
    const model=scope==='region';
    if(Boolean(saved.map.placeContext)!==model||scene.dataset.model!==String(model)) return false;
    // A reversing flight can match the rounded zoom and pitch one frame
    // before labels and hit targets return. Wait for the actual map layer.
    if(model&&id&&!scene.querySelector('.locator-landmarks:not([hidden]) .locator-focus:not([hidden])')) return false;
    if(mode==='relief') return !canvas.imagery;
    if(canvas.modelBlend!==(model?'1.000':'0.000')) return false;
    if(model&&[canvas.imagery,canvas.stationImagery,canvas.rimImagery,canvas.core].some(Boolean)) return false;
    if(model&&canvas.terrain!=='regional') return false;
    if(scope==='local'&&!canvas.imagery?.startsWith('close-')) return false;
    if(scope==='local'&&['five-flower-lake','jiuzhai-panda','jiuzhai-mirror','jiuzhai-pearl-shoal'].includes(id)
      &&(canvas.core!=='core-'+id||canvas.imagery!=='close-jiuzhai')) return false;
    return Math.abs(Number(canvas.cameraZoom)-saved.camera.zoom)<.001&&
      Math.abs(Number(canvas.cameraPitch)-saved.camera.angle)<.001;
  },{id,group,scope,mode},{polling:100}).catch(async error=>{
    const actual=await Promise.race([page.evaluate(()=>{
      const scene=document.querySelector('#ha-scene');
      const {camera,vertical,depth}=history.state?.atlas||{};
      return {route:location.hash,scope:scene?.dataset.placeScope,
        render:{...scene?.querySelector(':scope > canvas')?.dataset},camera,vertical,depth};
    }).catch(()=>null),new Promise(resolve=>setTimeout(()=>resolve('Renderer did not respond'),2000))]);
    console.error('Map did not settle',JSON.stringify({expected:{id,group,scope},actual}));
    throw error;
  });
}

function gesturePoint(page,radius){
  return page.locator('#ha-scene > canvas').evaluate((node,radius)=>{
    const box=node.getBoundingClientRect();
    for(const dy of [.56,.48,.65,.72]){
      for(const dx of [.5,.45,.55,.4,.6]){
        const x=box.x+box.width*dx,y=box.y+box.height*dy;
        if([-radius,0,radius].every(offset=>document.elementFromPoint(x+offset,y)===node)) return {x,y};
      }
    }
    throw Error('The map needs an unobstructed gesture area');
  },radius);
}

async function waitForGesture(page,before,zooming){
  // A large rendered frame can overlap the debounce for the last pointer move.
  // Compare the saved camera and canvas before starting the quiet interval.
  await page.evaluate(()=>{delete window.locatorGestureSample});
  await page.waitForFunction(({start,zooming})=>{
    const {camera}=history.state.atlas;
    const canvas=document.querySelector('#ha-scene > canvas').dataset;
    const heading=Number(document.querySelector('.compass i').style.transform.match(/rotate\((-?[\d.]+)deg\)/)?.[1]);
    const rotated=Math.cos(camera.yaw-start.yaw)<.99955;
    const panned=Math.hypot(camera.u-start.u,camera.v-start.v)>.000005;
    const changed=zooming?Math.abs(camera.zoom-start.zoom)>.05:rotated&&panned;
    if(!changed||Math.cos(camera.yaw-heading*Math.PI/180)<.99999999||
      Math.abs(camera.angle-Number(canvas.cameraPitch))>=.001||Math.abs(camera.zoom-Number(canvas.cameraZoom))>=.001) return false;
    const key=JSON.stringify(camera);
    const latest=window.locatorGestureSample;
    if(latest?.key!==key){
      window.locatorGestureSample={key,at:performance.now()};
      return false;
    }
    return performance.now()-latest.at>=250;
  },{start:before.camera,zooming},{polling:100});
  return page.evaluate(readCamera);
}

async function moveCamera(page,mobile,scope){
  const {x,y}=await gesturePoint(page,22);
  const shift=scope==='local'?64:15;
  const before=await page.evaluate(readCamera);
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    try{
      await touch('touchStart',[{x,y,id:1}]);
      for(let step=1;step<=4;step++) await touch('touchMove',[{x:x+8*step,y:y-3*step,id:1}]);
      await touch('touchEnd');
      const pair=(dx,dy)=>[-22,22].map((offset,index)=>({x:x+offset+dx,y:y+dy,id:index+1}));
      await touch('touchStart',pair(0,0));
      for(let step=1;step<=4;step++) await touch('touchMove',pair(shift*step/4,shift*step/8));
      await touch('touchEnd');
    }finally{await session.detach()}
  }else{
    for(const [button,dx,dy] of [['left',32,-12],['right',shift,shift/2]]){
      await page.mouse.move(x,y);
      await page.mouse.down({button});
      await page.mouse.move(x+dx,y+dy,{steps:4});
      await page.mouse.up({button});
    }
  }
  const after=await waitForGesture(page,before,false);
  assert.ok(headingDifference((after.heading-before.heading)*Math.PI/180,0)>.03,'Drag must change the rendered compass');
  assert.notEqual(after.coordinates,before.coordinates,'Pan must change the rendered coordinates');
  if(scope==='region') assert.ok(Math.abs(after.zoom-before.zoom)<.002,'A constant-span pan must preserve zoom at the limit');
  return after;
}

async function zoomCamera(page,mobile,inward,point){
  const {x,y}=point||await gesturePoint(page,110);
  // Sample actual painted frames, including both sides of each transition.
  await page.evaluate(()=>{
    const log=window.locatorFrames=[];
    function sample(){
      if(window.locatorFrames!==log) return;
      const layer=document.querySelector('.locator-landmarks:not([hidden])');
      const ids=layer?[...layer.querySelectorAll('a:not([hidden])')].map(a=>a.dataset.locatorNeighbor):null;
      if(JSON.stringify(ids)!==JSON.stringify(log.at(-1))) log.push(ids);
      requestAnimationFrame(sample);
    }
    sample();
  });
  const before=await page.evaluate(readCamera);
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const ends=inward?[25,110]:[110,25];
    const pinch=(type,d)=>session.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{x:x-d,y,id:1},{x:x+d,y,id:2}]});
    try{
      await pinch('touchStart',ends[0]);
      for(let step=1;step<=6;step++) await pinch('touchMove',ends[0]+(ends[1]-ends[0])*step/6);
      await pinch('touchEnd');
    }finally{await session.detach()}
  }else{
    await page.mouse.move(x,y);
    for(let i=0;i<6;i++){
      await page.mouse.wheel(0,inward?-440:440);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>resolve())));
    }
  }
  const after=await waitForGesture(page,before,true);
  const frames=await page.evaluate(()=>{
    const result=window.locatorFrames;
    delete window.locatorFrames;
    return result;
  });
  assert.ok(frames.length>1,'Expected the gesture to change visible neighbors');
  for(const [i,ids] of frames.entries()){
    assert.ok(ids&&ids.length<=neighborLimit,'Marker layer lost or overcrowded');
    if(!i) continue;
    const [fewer,more]=inward?[frames[i-1],ids]:[ids,frames[i-1]];
    assert.ok(fewer.every(id=>more.includes(id)),'Marker churn during zoom '+JSON.stringify(frames));
  }
  return after;
}

function markerState(page){
  return page.locator('#ha-scene').evaluate((scene,{focusSelector,neighborSelector,dotSelector,riverSelector})=>{
    const canvas=scene.querySelector(':scope > canvas');
    const map=canvas.getBoundingClientRect();
    const shown=node=>node?.getClientRects().length>0&&getComputedStyle(node).visibility==='visible';
    const rect=node=>{
      if(!shown(node)) return null;
      const {left,top,right,bottom,width,height}=node.getBoundingClientRect();
      return {left,top,right,bottom,x:left+width/2,y:top+height/2,width,height};
    };
    const describe=(target,dot)=>{
      const labelNode=target.querySelector('.locator-name');
      const label=rect(labelNode);
      const point=rect(dot);
      const reach=box=>!box||target.contains(document.elementFromPoint(box.x,box.y));
      return {
        name:label?.width?labelNode.innerText:null,label,point,
        labelReach:reach(label),pointReach:reach(point),distance:target.getAttribute('aria-label'),
      };
    };
    const focus=scene.querySelector(focusSelector);
    const layer=scene.querySelector('.locator-landmarks');
    const interactive='a[href],button,input,select,textarea,summary,[tabindex],[role=button],[role=link],[role=menuitem]';
    return {
      focus:focus&&describe(focus,focus.querySelector('.locator-focus-dot')),
      anchor:rect(scene.querySelector('.closeup-anchor')),map,
      connectors:layer?.querySelectorAll('svg,canvas,[class*=connector]').length??0,
      neighbors:[...scene.querySelectorAll(neighborSelector)].filter(shown).map(node=>({
        id:node.dataset.locatorNeighbor,...describe(node,node.querySelector(dotSelector)),
      })).sort((a,b)=>a.id.localeCompare(b.id)),
      rivers:[...scene.querySelectorAll(riverSelector)].filter(shown).map(node=>{
        const label=rect(node);
        return {
          id:node.dataset.locatorRiver,name:node.innerText.trim(),label,element:node.localName,
          pointerEvents:getComputedStyle(node).pointerEvents,
          keyboardTarget:node.tabIndex!==-1||node.isContentEditable||
            Boolean(node.closest(interactive)||node.querySelector(interactive)),
          canvasAtCenter:document.elementFromPoint(label.x,label.y)===canvas,
        };
      }),
    };
  },{focusSelector,neighborSelector,dotSelector,riverSelector});
}

async function assertRegionMarkers(page,origin,expected){
  const state=await markerState(page);
  const {focus,anchor,map,connectors,neighbors,rivers}=state;
  assert.equal(connectors,0,'Global landmarks have connecting lines');
  assert.ok(neighbors.length<=neighborLimit,origin.id+' has more than six visible neighbors');
  const ids=neighbors.map(marker=>marker.id);
  assert.equal(new Set(ids).size,ids.length,origin.id+' has duplicate neighbors');
  assert.ok(!ids.includes(origin.id)&&!(origin.id==='five-flower-lake'&&ids.includes('five-flower')),
    origin.id+' reappears as a neighbor');
  if(expected) assert.deepEqual(ids,[...expected].sort(),origin.id+' visible neighbor IDs');
  assert.ok(anchor,origin.id+' has no original global anchor');
  assert.ok(focus?.point&&focus.label,origin.id+' has no projected point and focus label');
  assert.ok(focus.name.includes(origin.name),origin.id+' has the wrong focus label');
  assert.ok(Math.hypot(focus.point.x-anchor.x,focus.point.y-anchor.y)<1,
    origin.id+' focus dot and original anchor must share their map point');
  const all=[{id:origin.id,...focus},...neighbors];
  const overlaps=(a,b)=>a&&b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
  const within=box=>!box||(box.left>=map.left&&box.top>=map.top&&box.right<=map.right&&box.bottom<=map.bottom);
  for(const [index,marker] of all.entries()){
    assert.ok(marker.point&&within(marker.point)&&within(marker.label),marker.id+' extends outside the map');
    assert.ok(marker.pointReach&&marker.labelReach,marker.id+' has an obscured tap target');
    for(const other of all.slice(index+1)){
      assert.ok(!overlaps(marker.label,other.label)&&!overlaps(marker.point,other.point)&&
        !overlaps(marker.label,other.point)&&!overlaps(marker.point,other.label),
      marker.id+' overlaps '+other.id);
    }
  }
  for(const marker of neighbors){
    if(expected) assert.ok(marker.name,marker.id+' must have a readable name');
    assert.match(marker.distance||'',/直线.*[0-9].*(?:公里|米)/,marker.id+' accessible straight-line distance');
  }
  const riverIds=new Set();
  for(const [index,river] of rivers.entries()){
    assert.ok(Object.hasOwn(principalRiverNames,river.id),origin.id+' unknown principal river '+river.id);
    assert.ok(!riverIds.has(river.id),origin.id+' duplicate river name '+river.name);
    riverIds.add(river.id);
    assert.equal(river.name,principalRiverNames[river.id]);
    assert.equal(river.element,'span',river.name+' must be plain map text');
    assert.equal(river.pointerEvents,'none',river.name+' must pass pointer input through');
    assert.equal(river.keyboardTarget,false,river.name+' cannot be a keyboard target');
    assert.ok(river.label.width>0&&river.label.height>0&&within(river.label),river.name+' is outside the global map');
    for(const marker of all){
      assert.ok(!overlaps(river.label,marker.label)&&!overlaps(river.label,marker.point),
        river.name+' overlaps '+marker.id);
    }
    for(const other of rivers.slice(index+1)){
      assert.ok(!overlaps(river.label,other.label),river.name+' overlaps '+other.name);
    }
  }
  return state;
}

function assertMarkerPositions(actual,expected,label){
  const markers=frame=>[frame.focus,...frame.neighbors];
  const before=markers(expected),after=markers(actual);
  assert.deepEqual(after.map(marker=>marker.id),before.map(marker=>marker.id),label+' visible markers');
  for(const [index,marker] of after.entries()){
    const previous=before[index].point;
    assert.ok(Math.hypot(marker.point.x-previous.x,marker.point.y-previous.y)<1,
      label+' changed the position of '+(marker.id||'the focus point'));
  }
}

async function check(browser,width,theme){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,
    reducedMotion:'reduce',colorScheme:theme,offline:base.protocol==='file:'});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const scene=page.locator('#ha-scene');
  const neighbor=(id,onDot)=>onDot
    ?scene.locator('[data-locator-dot="'+id+'"]:visible')
    :scene.locator('[data-locator-neighbor="'+id+'"] .locator-name:visible');
  const focus=scene.locator(focusSelector+':visible');
  const scale=scope=>page.locator('button[data-locator-scale='+scope+']:visible');
  const back=page.locator('[data-primary-back]:visible');
  const groupEntry=page.locator('[data-place-group]:visible').filter({hasText:'欣赏九寨沟群景'});
  const press=target=>mobile?target.tap():target.click();
  const pose=()=>page.evaluate(readCamera);
  const trail=()=>page.evaluate(()=>({depth:history.state.atlas.depth,length:history.length,route:location.hash}));
  const restored=async(expected,label)=>assertRestored(await pose(),expected,label);
  const capture=(name,scheme=theme)=>process.env.ATLAS_SCREENSHOTS&&page.screenshot({
    path:'dist/test-neighbors/'+scheme+'/'+page.viewportSize().width+'/'+name+'.png',
  });

  async function enter(destination){
    const {id,group}=destination;
    const hash=group?'#group='+group+'&member='+id+'&detail=1':'#place='+id;
    const pageUrl=new URL(hash,base);
    // Load each direct entry with its own initial atlas history.
    pageUrl.searchParams.set('locator-test',id);
    await page.goto(pageUrl.href,{waitUntil:'domcontentloaded'});
    await waitForMap(page,destination);
  }

  async function assertScope(scope){
    assert.equal(await scene.getAttribute('data-place-scope'),scope);
    const allScales=await page.locator('button[data-locator-scale]').evaluateAll(
      buttons=>buttons.map(button=>button.dataset.locatorScale));
    assert.deepEqual([...new Set(allScales)].sort(),scales,'Only local and global scale controls are available');
    for(const name of scales){
      const button=scale(name);
      assert.equal(await button.count(),1,name+' must have one visible scale button');
      assert.equal(await button.getAttribute('aria-pressed'),String(name===scope),name+' selection');
      if(mobile){
        const reachable=await button.evaluate(node=>{
          const {left,top,right,bottom,width,height}=node.getBoundingClientRect();
          return width>=44&&height>=44&&left>=0&&top>=0&&right<=innerWidth&&bottom<=innerHeight&&
            node.contains(document.elementFromPoint(left+width/2,top+height/2));
        });
        assert.ok(reachable,name+' must have a reachable 44px touch target');
      }
    }
    if(scope==='local') assert.equal(await scene.locator(
      ':is('+[neighborSelector,dotSelector,focusSelector,riverSelector].join(',')+'):visible').count(),
      0,'Local landmark and river overlays');
  }

  async function switchScale(destination,scope){
    const before=await trail();
    await press(scale(scope));
    await waitForMap(page,{...destination,scope});
    await assertScope(scope);
    assert.deepEqual(await trail(),before,'Switching to '+scope+' must preserve the route and history');
  }

  async function assertBack(name){
    assert.equal(await back.count(),1,'There must be one app return button');
    assert.equal(await back.getAttribute('aria-label'),'回'+name+'全局位置');
  }

  async function changeTheme(next){
    await press(page.locator('#ha-appearance-toggle'));
    await press(page.locator('#ha-appearance button[data-appearance='+next+']'));
    await page.locator('#hengduan-atlas[data-appearance='+next+'][data-theme='+next+']').waitFor();
  }

  async function depart(origin,target,destination,settle=true){
    const before=await trail();
    await press(target);
    if(settle) await waitForMap(page,destination);
    else await page.waitForFunction(depth=>history.state.atlas.depth===depth,before.depth+1);
    assert.equal((await trail()).depth,before.depth+1,'A destination should create one history layer');
    await assertBack(origin.name);
    return before;
  }

  async function returnToRegion(origin,before,historyBack=false){
    if(historyBack) await page.goBack();
    else await press(back);
    await waitForMap(page,{...origin,scope:'region'});
    await assertScope('region');
    const after=await trail();
    assert.equal(after.depth,before.depth,'Back should leave one history layer');
    assert.equal(after.route,before.route,'Back should restore the origin route');
  }

  const origin=scenes.fiveFlower;
  const initialIds=mobile?[]:[scenes.zoige.id];
  const limitIds=[scenes.zoige.id,scenes.huanglong.id,...(mobile?[]:['songpan'])];
  const regionMarkers=(expected)=>assertRegionMarkers(page,origin,expected);
  async function assertRegionReturn(camera,markers,label){
    await restored(camera,label);
    assertMarkerPositions(await regionMarkers(),markers,label);
  }

  async function clickThroughRiverLabel(rivers){
    const river=rivers.find(river=>river.canvasAtCenter);
    assert.ok(river,'A visible river name must let the map receive clicks at its center');
    const before=await trail();
    const {x,y}=river.label;
    await scene.evaluate(node=>{
      node.addEventListener('click',event=>{
        window.locatorRiverHit=event.target===node.querySelector(':scope > canvas');
      },{capture:true,once:true});
    });
    if(mobile) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    assert.equal(await page.evaluate(()=>window.locatorRiverHit),true,river.name+' intercepted the map click');
    assert.deepEqual(await trail(),before,river.name+' click changed the route');
  }

  try{
    await enter(origin);
    await assertScope('local');
    assert.equal(await page.locator('#hengduan-atlas').getAttribute('data-theme'),theme);
    await capture('five-flower-local');
    const localPose=await moveCamera(page,mobile,'local');

    await switchScale(origin,'region');
    const defaultRegion=await pose();
    const defaultMarkers=await regionMarkers(initialIds);
    assert.ok(defaultMarkers.rivers.some(river=>river.name==='岷江'),'The Min River should appear near Jiuzhaigou');
    if(!mobile) assert.equal(defaultMarkers.rivers.length,6,'All six principal rivers fit at the initial scale');
    if(theme==='light') await clickThroughRiverLabel(defaultMarkers.rivers);
    await capture('five-flower-region');
    if(mobile){
      await press(page.locator('button[data-mobile-view=reading]'));
      await page.locator('#hengduan-atlas[data-sheet=half] #ha-map-view[data-mobile-view=reading]').waitFor();
      await page.waitForFunction(h=>document.querySelector('#ha-scene > canvas').clientHeight<h,defaultMarkers.map.height);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await restored(defaultRegion,'Reading sheet preview');
      await press(page.locator('button[data-mobile-view=map]'));
      // Layout resizes the canvas before ResizeObserver schedules its redraw.
      await page.waitForFunction(({map,focus})=>{
        if(document.querySelector('#ha-scene > canvas').clientHeight!==map.height) return false;
        const dot=document.querySelector('.locator-focus-dot')?.getBoundingClientRect();
        return dot&&Math.hypot(dot.x+dot.width/2-focus.point.x,dot.y+dot.height/2-focus.point.y)<1;
      },defaultMarkers);
      await waitForMap(page,{...origin,scope:'region'});
      await assertRegionReturn(defaultRegion,defaultMarkers,'Mobile reading sheet must not move the global camera');
    }

    const limitPose=await zoomCamera(page,mobile,true);
    assert.ok(Math.abs(limitPose.camera.zoom-defaultRegion.camera.zoom*2.5)<.0001,
      'Global zoom limit must be 2.5×: '+limitPose.camera.zoom/defaultRegion.camera.zoom);
    await waitForMap(page,{...origin,scope:'region'});
    await regionMarkers(limitIds);
    await capture('five-flower-region-limit');

    const zoomedOut=await zoomCamera(page,mobile,false);
    assert.ok(zoomedOut.zoom<limitPose.zoom,'Reverse gesture must reduce global zoom');
    await regionMarkers(initialIds);

    await switchScale(origin,'region');
    await assertRegionReturn(defaultRegion,defaultMarkers,'Reselecting global resets the camera after zoom');
    await zoomCamera(page,mobile,true);
    const editedRegion=await moveCamera(page,mobile,'region');
    const editedMarkers=await regionMarkers();
    assert.ok(Math.hypot(editedMarkers.focus.point.x-defaultMarkers.focus.point.x,
      editedMarkers.focus.point.y-defaultMarkers.focus.point.y)>2,'The edited view must move the focal point on screen');
    await capture('five-flower-region-edited');

    const otherTheme=theme==='light'?'dark':'light';
    const beforeTheme=await trail();
    await changeTheme(otherTheme);
    await waitForMap(page,{...origin,scope:'region'});
    await assertScope('region');
    await assertRegionReturn(editedRegion,editedMarkers,'Theme switch in the edited global view');
    assert.deepEqual(await trail(),beforeTheme,'Changing theme must preserve the route and history');
    await capture('five-flower-live-theme-'+theme,otherTheme);
    await changeTheme(theme);

    const next=scenes.zoige;
    const beforeNeighbor=await depart(origin,neighbor(next.id,theme==='dark'),next);
    await assertScope('local');
    await returnToRegion(origin,beforeNeighbor,theme==='dark');
    await assertRegionReturn(editedRegion,editedMarkers,'Returning from '+next.name);
    await capture('five-flower-neighbor-return');

    const group={group:'jiuzhai'};
    const beforeGroup=await depart(origin,groupEntry,group);
    await scene.locator('.group-overlay:visible').waitFor();
    for(const id of ['five-flower',...jiuzhaiNeighbors]){
      assert.equal(await scene.locator('[data-group-marker="'+id+'"]').count(),1,'Group overview marker '+id);
    }
    await capture('jiuzhai-group');
    await returnToRegion(origin,beforeGroup,theme==='light');
    await assertRegionReturn(editedRegion,editedMarkers,'Returning from the Jiuzhai group overview');
    await capture('jiuzhai-group-return');

    if(theme==='light'){
      if(mobile){
        await press(page.getByRole('button',{name:'全屏地图',exact:true}));
        await page.waitForFunction(()=>document.fullscreenElement?.id==='hengduan-atlas');
      }
      await waitForMap(page,{...origin,scope:'region'});
      const flightOrigin=await pose();
      const flightMarkers=await regionMarkers();
      await page.emulateMedia({reducedMotion:'no-preference'});
      await page.evaluate(()=>{
        document.addEventListener('click',event=>{
          if(!event.target.closest('[data-primary-back]')) return;
          const canvas=document.querySelector('#ha-scene > canvas');
          window.locatorReturnFrame={zoom:Number(canvas.dataset.cameraZoom),target:history.state.atlas.camera.zoom};
        },{capture:true,once:false});
      });
      const beforeFlight=await depart(origin,neighbor(next.id,false),next,false);
      await returnToRegion(origin,beforeFlight);
      const flight=await page.evaluate(()=>window.locatorReturnFrame);
      assert.ok(flight&&Math.abs(flight.zoom-flight.target)>.005,'The rendered map must still be travelling at Back');
      await assertRegionReturn(flightOrigin,flightMarkers,'Back during the neighbor flight');
      await capture('five-flower-flight-return');
      if(mobile){
        assert.equal(await page.evaluate(()=>document.fullscreenElement?.id),'hengduan-atlas','Back must preserve fullscreen');
        await press(page.getByRole('button',{name:'退出全屏',exact:true}));
        await page.waitForFunction(()=>!document.fullscreenElement);
      }
      await page.emulateMedia({reducedMotion:'reduce'});
    }

    await press(focus.locator(theme==='light'?'.locator-name':'.locator-focus-dot'));
    await waitForMap(page,origin);
    await assertScope('local');
    await restored(localPose,'Clicking the focal point restores the edited closeup');

    await switchScale(origin,'region');
    await assertRegionReturn(defaultRegion,defaultMarkers,'Entering global from closeup resets the camera');
    await switchScale(origin,'local');
    await restored(localPose,'Local tab restores the edited closeup');

    if(theme==='light'){
      // Unlike Five Flower Lake, Puladi has room to reach the six-link cap.
      // Begin on an actual label: wheel steps must still zoom when a link
      // moves under the pointer, without activating the link.
      await enter(scenes.naba);
      await switchScale(scenes.naba,'region');
      const townPose=await pose();
      const town=await assertRegionMarkers(page,scenes.naba);
      const zoomed=await zoomCamera(page,mobile,true,mobile?null:town.focus.label);
      assert.ok(Math.abs(zoomed.zoom-townPose.zoom*2.5)<.002,'Zoom over map labels');
      const valley=await assertRegionMarkers(page,scenes.naba);
      if(!mobile) assert.equal(valley.neighbors.length,neighborLimit,'Six independent landmarks around Puladi');
      assert.ok(valley.rivers.some(river=>river.name==='怒江'),'Keep the Nu River visible beside Puladi');
      await capture('naba-limit');
      const target=valley.neighbors.at(-1);
      const before=await depart(scenes.naba,neighbor(target.id,false),target);
      await returnToRegion(scenes.naba,before);
      await restored(zoomed,'Returning to Puladi');
      const returned=await assertRegionMarkers(page,scenes.naba);
      assertMarkerPositions(returned,valley,'Returning to Puladi');
      assert.deepEqual(returned.rivers.map(r=>r.id),valley.rivers.map(r=>r.id),'Restored river names');
      for(const [index,{label,name}] of valley.rivers.entries()){
        const after=returned.rivers[index].label;
        assert.ok(Math.hypot(label.x-after.x,label.y-after.y)<1,name+' moved on return');
      }
      await switchScale(scenes.naba,'region');
      await restored(townPose,'Reset at Puladi');
      assertMarkerPositions(await assertRegionMarkers(page,scenes.naba),town,'Reset at Puladi');

      await enter(scenes.lugu);
      const lakePose=await pose();
      await switchScale(scenes.lugu,'region');
      await assertRegionMarkers(page,scenes.lugu);
      await capture('lugu-region');
      await switchScale(scenes.lugu,'local');
      await restored(lakePose,'Lugu Lake global to local');

      await page.goto(new URL('#story=overview',base).href,{waitUntil:'domcontentloaded'});
      const overviewRiver=scene.getByRole('button',{name:'聚焦金沙江',exact:true});
      await overviewRiver.waitFor();
      assert.equal(await scene.locator(riverSelector+':visible').count(),0,'Global river labels leaked into the overview');
      await press(overviewRiver);
      await page.waitForURL(url=>url.hash==='#story=overview&river=15');

      if(mobile){
        await page.setViewportSize({width:320,height:700});
        await enter(origin);
        await page.addStyleTag({content:'html{font-size:200%!important}'});
        await switchScale(origin,'region');
        const narrowPose=await pose();
        const narrowMarkers=await regionMarkers();
        await capture('five-flower-enlarged-region');
        const beforeNarrow=await depart(origin,groupEntry,group);
        await returnToRegion(origin,beforeNarrow);
        await assertRegionReturn(narrowPose,narrowMarkers,'Narrow layout group return');

        for(const destination of [scenes.diexi,scenes.pass]){
          await enter(destination);
          await page.addStyleTag({content:'html{font-size:200%!important}'});
          const local=await pose();
          await switchScale(destination,'region');
          await assertRegionMarkers(page,destination);
          await capture(destination.id+'-enlarged-region');
          await switchScale(destination,'local');
          await restored(local,destination.name+' enlarged closeup return');
        }

        // The lake is beyond the northern edge of the main regional DEM.
        await page.setViewportSize({width:844,height:390});
        await enter(scenes.zhaling);
        const lakeLocal=await pose();
        await switchScale(scenes.zhaling,'region');
        await assertRegionMarkers(page,scenes.zhaling);
        await capture('zhaling-landscape-region');
        await switchScale(scenes.zhaling,'local');
        await restored(lakeLocal,'Landscape headwaters return');
      }
    }
    assert.deepEqual(errors,[]);
    console.log(width,theme,'WebGL local/global, gestures, theme switch and navigation return passed');
  }finally{
    await page.close();
  }
}

// Without WebGL, keep the focus, scale controls and return path at large type.
async function checkRelief(browser){
  const page=await browser.newPage({viewport:{width:320,height:700},isMobile:true,hasTouch:true,
    colorScheme:'dark',reducedMotion:'reduce',offline:base.protocol==='file:'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl')?null:get.call(this,type,...args);
      };
    });
    const origin={...scenes.fiveFlower,mode:'relief'};
    const regional={...origin,scope:'region'};
    const camera=()=>page.evaluate(()=>history.state.atlas.camera);
    await page.goto(new URL('#place='+origin.id,base).href,{waitUntil:'domcontentloaded'});
    await waitForMap(page,origin);
    const local=await camera();
    await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.locator('[data-locator-scale=region]:visible').tap();
    await waitForMap(page,regional);
    const markers=await assertRegionMarkers(page,origin);
    const before=await camera();
    await page.locator('[data-place-group]:visible').filter({hasText:'欣赏九寨沟群景'}).tap();
    await waitForMap(page,{group:'jiuzhai',mode:'relief'});
    await page.locator('[data-primary-back]:visible').tap();
    await waitForMap(page,regional);
    assert.deepEqual(await camera(),before);
    assertMarkerPositions(await assertRegionMarkers(page,origin),markers,'2D group return');
    await page.locator('[data-locator-scale=local]:visible').tap();
    await waitForMap(page,origin);
    assert.deepEqual(await camera(),local);
    assert.equal(await page.locator(riverSelector+':visible').count(),0,'Local 2D relief has global river labels');
    assert.deepEqual(errors,[]);
    console.log('2D relief, 320px at 200%, global focus and return passed');
  }finally{await page.close()}
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    if(device!=='desktop') await checkRelief(browser);
    for(const width of widths[device]){
      for(const theme of ['light','dark']) await check(browser,width,theme);
    }
  }finally{
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
