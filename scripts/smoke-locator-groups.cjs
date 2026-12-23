// node scripts/smoke-locator-groups.cjs URL [desktop|mobile|both] [light|dark|both] [GROUP|all]
// ATLAS_SCREENSHOTS=1 saves map states. ATLAS_GROUP_TRACE=1 saves their measured positions.
// ATLAS_GROUP_MOTION=1 keeps the normal flight animations enabled.
// ATLAS_GROUP_RUN names a subdirectory for the evidence from a separate run.
const assert=require('node:assert/strict');
const {mkdir,writeFile}=require('node:fs/promises');
const {resolve}=require('node:path');
const {setTimeout:pause}=require('node:timers/promises');
const {pathToFileURL}=require('node:url');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const [url=pathToFileURL(resolve(__dirname,'../dist/index.html')).href,
  device='both',scheme='both',groupFilter='all']=process.argv.slice(2);
const base=new URL(url);
const groups={
  jiuzhai:{title:'九寨沟',area:'close-jiuzhai',mobile:[0,3],desktop:[0,4]},
  'tagong-basin':{title:'塔公',area:'close-yala',mobile:[0,0],desktop:[0,0]},
  sanjiangyuan:{title:'三江源',area:'close-sanjiangyuan-group',mobile:[5,7],desktop:[7,7]},
};
const viewports={desktop:{width:1378,height:900},mobile:{width:390,height:844}};
const run=process.env.ATLAS_GROUP_RUN||'';
assert.match(run,/^[\w-]*$/,'Invalid evidence directory name');
const output=resolve(__dirname,'../dist/group-qa',run);
const mapSelector='#ha-scene > canvas';
const cameraKeys=['u','v','zoom','angle','yaw','lift'];
const startupZoom=1.04,maximumZoom=2.6;
assert.ok(device==='both'||Object.hasOwn(viewports,device),'Unknown device '+device);
assert.ok(['light','dark','both'].includes(scheme),'Unknown theme '+scheme);
assert.ok(groupFilter==='all'||Object.hasOwn(groups,groupFilter),'Unknown group '+groupFilter);

async function readFrame(painted){
  if(painted) await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
  const root=document.querySelector('#hengduan-atlas');
  const scene=root?.querySelector('#ha-scene');
  const canvas=scene?.querySelector(':scope > canvas');
  const saved=history.state?.atlas;
  if(!canvas||!saved) return null;
  const bounds=canvas.getBoundingClientRect();
  const box=node=>{
    if(!node?.checkVisibility({opacityProperty:true,visibilityProperty:true})) return null;
    const {left,top,right,bottom,width,height}=node.getBoundingClientRect();
    if(!width||!height||right<=Math.max(0,bounds.left)||bottom<=Math.max(0,bounds.top)||
      left>=Math.min(innerWidth,bounds.right)||top>=Math.min(innerHeight,bounds.bottom)) return null;
    return {left,top,right,bottom,x:left+width/2,y:top+height/2};
  };
  const interactive='a[href],button,input,select,textarea,summary,[role=button],[role=link],[tabindex]';
  const markers=(selector,data)=>[...scene.querySelectorAll(selector)].flatMap(node=>{
    const label=node.querySelector('.locator-name')||node;
    const bounds=box(label);
    if(!bounds) return [];
    const hit=document.elementFromPoint(bounds.x,bounds.y);
    return [{id:node.dataset[data],box:bounds,text:label.textContent.trim(),
      focus:node.getAttribute('aria-current')==='location',
      hits:node.contains(hit),
      interactive:Boolean(node.closest(interactive)||node.querySelector(interactive)),
      pointerEvents:getComputedStyle(node).pointerEvents}];
  }).sort((a,b)=>a.id.localeCompare(b.id));
  const data=canvas.dataset;
  const groupLayer=scene.querySelector('.locator-groups:not([hidden])');
  const animating=groupLayer?.getAnimations({subtree:true}).some(
    animation=>animation.pending||animation.playState==='running');
  return {
    loading:root.hasAttribute('data-atlas-loading'),
    animating:Boolean(animating),
    theme:root.dataset.theme,scope:scene.dataset.placeScope,model:scene.dataset.model,
    group:scene.dataset.group,member:scene.dataset.groupMember,
    route:location.hash,savedRoute:saved.route,depth:saved.depth,length:history.length,
    context:Boolean(saved.map?.placeContext),camera:saved.camera,vertical:saved.vertical,area:saved.map?.area,
    mode:data.mode,terrain:data.terrain,imagery:data.imagery||'',blend:data.modelBlend,
    auxiliary:[data.core,data.rimImagery,data.stationImagery].filter(Boolean),
    zoom:Number(data.cameraZoom),pitch:Number(data.cameraPitch),
    heading:Number(scene.querySelector('.compass i')?.style.transform.match(/rotate\((-?[\d.]+)deg\)/)?.[1]),
    coordinates:scene.querySelector('#ha-reading').textContent.split(' · ').slice(0,2).join(' · '),
    labels:markers('[data-locator-group]','locatorGroup'),
    members:markers('[data-locator-member]','locatorMember'),
    local:markers('[data-group-marker]','groupMarker'),
  };
}

function near(actual,expected,tolerance,description){
  assert.ok(Math.abs(actual-expected)<=tolerance,description+' expected '+expected+', got '+actual);
}

function panDistance(first,second){
  return Math.hypot(first.camera.u-second.camera.u,first.camera.v-second.camera.v);
}

function restored(actual,expected,description,layers){
  for(const key of cameraKeys) near(actual.camera[key],expected.camera[key],0.0001,description+' camera '+key);
  for(const key of ['zoom','pitch','heading','vertical']) near(actual[key],expected[key],0.002,description+' rendered '+key);
  assert.equal(actual.coordinates,expected.coordinates,description+' coordinate readout');
  for(const layer of layers){
    assert.deepEqual(actual[layer].map(item=>item.id),expected[layer].map(item=>item.id),description+' visible '+layer);
    for(const [index,item] of actual[layer].entries()){
      const previous=expected[layer][index].box;
      for(const key of ['left','top','right','bottom']){
        near(item.box[key],previous[key],1,description+' '+item.id+' '+key+' in CSS pixels');
      }
    }
  }
}

function assertRegion(frame,id,mobile,count){
  const focus=frame.labels.filter(label=>label.focus);
  assert.equal(focus.length,1,'There must be one visible group focus');
  assert.equal(focus[0].id,id,'Wrong group focus');
  assert.ok(focus[0].text.includes(groups[id].title),'Wrong focus name '+focus[0].text);
  assert.ok(frame.labels.length<=(mobile?4:5),'Too many visible group names');
  for(const items of [frame.labels,frame.members]){
    assert.equal(new Set(items.map(item=>item.id)).size,items.length,'Duplicate map marker IDs');
  }
  assert.deepEqual(frame.local,[],'Satellite group markers are visible in the regional map');
  for(const label of frame.labels.filter(label=>!label.focus)){
    assert.ok(label.text&&label.hits&&label.interactive,'Group label cannot be opened '+label.id);
  }
  for(const member of frame.members){
    assert.equal(member.interactive,false,'Member point is interactive '+member.id);
    assert.equal(member.pointerEvents,'none','Member point must pass pointer input through '+member.id);
    assert.equal(member.text,'','Member point exposes a visible name '+member.id);
  }
  if(count!==undefined) assert.equal(frame.members.length,count,'Visible member point count');
}

function routeState(frame){
  return [frame.route,frame.depth,frame.length];
}

function ready(frame,id,scope,theme){
  if(!frame||frame.loading||frame.animating||frame.theme!==theme||frame.mode!=='webgl'||
    frame.route!=='#group='+id||frame.savedRoute!==frame.route||
    frame.group!==id||frame.member||frame.scope!==scope||!frame.camera||
    !cameraKeys.every(key=>Number.isFinite(frame.camera[key]))||
    ![frame.zoom,frame.pitch,frame.heading].every(Number.isFinite)||
    Math.abs(frame.zoom-frame.camera.zoom)>.001||
    Math.abs(frame.pitch-frame.camera.angle)>.001||
    !frame.coordinates) return false;
  if(scope==='region') return frame.context&&frame.model==='true'&&
    frame.terrain==='regional'&&frame.blend==='1.000'&&!frame.imagery&&!frame.auxiliary.length&&
    frame.labels.some(label=>label.id===id&&label.focus);
  const area=groups[id]?.area||frame.area;
  return !frame.context&&frame.model==='false'&&frame.blend==='0.000'&&
    frame.terrain===area&&area?.startsWith('close-')&&frame.imagery===area&&frame.local.length>0;
}

async function gesturePoint(page,offsets){
  return page.locator(mapSelector).evaluate((canvas,offsets)=>{
    const box=canvas.getBoundingClientRect();
    for(const v of [.55,.47,.62,.70,.38,.77]){
      for(const u of [.5,.43,.57,.37,.63]){
        const x=Math.round(box.x+box.width*u),y=Math.round(box.y+box.height*v);
        if(offsets.every(([dx,dy])=>document.elementFromPoint(x+dx,y+dy)===canvas)) return {x,y};
      }
    }
    throw Error('No unobstructed map area for the gesture');
  },offsets);
}

async function twoFingers(session,points){
  const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
  await send('touchStart',points(0));
  try{
    for(let step=1;step<=8;step++) await send('touchMove',points(step/8));
  }finally{await send('touchEnd',[])}
}

async function pan(page,session,dx,dy){
  const radius=session?24:0;
  const {x,y}=await gesturePoint(page,[[-radius,0],[radius,0],[dx-radius,dy],[dx+radius,dy]]);
  if(session){
    const points=progress=>[-radius,radius].map((offset,index)=>({
      id:index+1,x:x+offset+dx*progress,y:y+dy*progress,
    }));
    await twoFingers(session,points);
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down({button:'right'});
    await page.mouse.move(x+dx,y+dy,{steps:8});
    await page.mouse.up({button:'right'});
  }
}

async function zoom(page,session,inward){
  const [start,end]=inward?[26,110]:[65,58];
  const radius=session?Math.max(start,end):0;
  const offsets=session?[-radius,-start,0,start,radius]:[0];
  const {x,y}=await gesturePoint(page,offsets.map(dx=>[dx,0]));
  if(session){
    const points=progress=>[-1,1].map((direction,index)=>({
      id:index+1,x:x+direction*(start+(end-start)*progress),y,
    }));
    await twoFingers(session,points);
  }else{
    await page.mouse.move(x,y);
    for(let step=0,steps=inward?7:2;step<steps;step++){
      await page.mouse.wheel(0,inward?-440:120);
      // Each wheel event is delivered to the same screen point on a painted map.
      await page.evaluate(()=>new Promise(requestAnimationFrame));
    }
  }
}

async function check(page,session,device,theme,id){
  const mobile=device==='mobile';
  const name=device+'-'+theme+'-'+id;
  const trace={url:base.href,viewport:page.viewportSize(),theme,id,stages:{}};
  let latest,stage='opening';
  const scale=scope=>page.locator('[data-locator-scale='+scope+']:visible');
  const press=target=>mobile?target.tap():target.click();
  const pressAt=({x,y})=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const errors=[];
  const onError=error=>errors.push(error.message);
  page.on('pageerror',onError);

  async function settled(group,scope,change=()=>true){
    let previous,quietSince=0;
    const deadline=Date.now()+18000;
    while(Date.now()<deadline){
      latest=await page.evaluate(readFrame);
      if(ready(latest,group,scope,theme)&&change(latest)){
        const signature=JSON.stringify(latest);
        if(signature!==previous){
          previous=signature;
          quietSince=Date.now();
        }else if(Date.now()-quietSince>=270){
          // The label fade can still be waiting for its first painted frame.
          latest=await page.evaluate(readFrame,true);
          if(JSON.stringify(latest)===signature) return latest;
          previous=undefined;
        }
      }else previous=undefined;
      await pause(115);
    }
    throw Error('Map did not settle at '+group+'/'+scope);
  }

  async function record(label,frame){
    trace.stages[label]=frame;
    if(process.env.ATLAS_SCREENSHOTS==='1'){
      await page.screenshot({path:resolve(output,name+'-'+label+'.png'),timeout:10000});
    }
  }

  async function assertScale(scope){
    const visible=page.locator('[data-locator-scale]:visible');
    const states=await visible.evaluateAll(nodes=>nodes.map(node=>[
      node.dataset.locatorScale,node.getAttribute('aria-pressed'),
    ]).sort());
    assert.deepEqual(states,[['local',String(scope==='local')],['region',String(scope==='region')]],
      'There must be two visible scale controls with one selected');
  }

  async function resetGlobal(before,initial){
    await press(scale('region'));
    const reset=await settled(id,'region',frame=>Math.abs(frame.zoom-initial.zoom)<.002);
    assert.deepEqual(routeState(reset),routeState(before),'Reselecting the global scale must preserve history');
    restored(reset,initial,'Reselecting global',['labels','members']);
    return reset;
  }

  try{
    const entry=new URL('#group='+id,base);
    entry.searchParams.set('group-smoke',id);
    await page.goto(entry.href,{waitUntil:'domcontentloaded',timeout:40000});
    await settled(id,'local');
    await assertScale('local');
    assert.ok(await page.locator(mapSelector).evaluate(canvas=>{
      const gl=canvas.getContext('webgl2');
      return gl&&!gl.isContextLost();
    }), 'The live atlas canvas must be rendering with WebGL2');

    stage='edit-local';
    const original=latest;
    await pan(page,session,24,13);
    const local=await settled(id,'local',frame=>panDistance(frame,original)>.000005&&frame.coordinates!==original.coordinates);
    assert.deepEqual(routeState(local),routeState(original),'A local pan must update the existing history entry');
    await record('local-edited',local);

    stage='global-default';
    await press(scale('region'));
    const initial=await settled(id,'region');
    await assertScale('region');
    assert.deepEqual(routeState(initial),routeState(local),'Changing scale must preserve the route and history');
    near(initial.zoom,startupZoom,.002,'Default global zoom');
    assertRegion(initial,id,mobile,groups[id][device][0]);
    assert.ok(initial.labels.length>1,'Default global view has no group destination');
    await record(stage,initial);

    stage='global-limit';
    await zoom(page,session,true);
    const limit=await settled(id,'region',frame=>frame.zoom>initial.zoom+.25);
    near(limit.zoom,maximumZoom,.002,'Global zoom limit');
    assert.deepEqual(routeState(limit),routeState(initial),'A zoom must update the existing history entry');
    assertRegion(limit,id,mobile,groups[id][device][1]);
    await record(stage,limit);

    stage='pan-at-limit';
    await pan(page,session,15,8);
    const panned=await settled(id,'region',frame=>panDistance(frame,limit)>.000005&&frame.coordinates!==limit.coordinates);
    near(panned.zoom,limit.zoom,.002,'Constant-span pan at the maximum zoom');
    assert.deepEqual(routeState(panned),routeState(limit),'A global pan must update the existing history entry');
    const limitFocus=limit.labels.find(label=>label.focus).box;
    const pannedFocus=panned.labels.find(label=>label.focus).box;
    assert.ok(Math.hypot(limitFocus.x-pannedFocus.x,limitFocus.y-pannedFocus.y)>2,'Pan did not move the visible focus');
    assertRegion(panned,id,mobile);
    await record(stage,panned);

    stage='navigation-origin';
    const peer=frame=>frame.labels.find(label=>!label.focus&&label.hits);
    let origin=panned;
    // At maximum zoom Sanjiangyuan can use the whole screen without a peer label.
    // A small outward gesture keeps a destination reachable while changing this history entry.
    if(!peer(origin)){
      await resetGlobal(panned,initial);
      await zoom(page,session,false);
      origin=await settled(id,'region',frame=>frame.zoom<initial.zoom-.025);
      assert.deepEqual(routeState(origin),routeState(initial),'Editing the return position changed history depth');
    }
    assertRegion(origin,id,mobile);
    const target=peer(origin);
    assert.ok(target,'No reachable group label for the return journey');
    await record(stage,origin);

    stage='open-neighbor';
    await pressAt(target.box);
    const destination=await settled(target.id,'local');
    await assertScale('local');
    assert.equal(destination.depth,origin.depth+1,'Opening the adjacent group must push one history entry');
    assert.equal(destination.length,origin.length+1,'Opening the adjacent group must add one browser history entry');
    assert.equal(destination.member,'','Group label must open the complete satellite group');
    assert.deepEqual([destination.labels,destination.members],[[],[]],'Regional labels or points remain in the satellite group');
    await record(stage,destination);

    stage='return-global';
    const back=page.locator('[data-primary-back]:visible');
    assert.equal(await back.count(),1,'There must be one visible return control');
    await press(back);
    const returned=await settled(id,'region');
    await assertScale('region');
    assert.equal(returned.depth,origin.depth,'Returning must restore the origin history depth');
    assert.equal(returned.length,destination.length,'Returning must preserve the number of browser history entries');
    assertRegion(returned,id,mobile);
    restored(returned,origin,'Returning to global',['labels','members']);
    await record(stage,returned);

    stage='global-reset';
    const reset=await resetGlobal(returned,initial);
    await record(stage,reset);

    stage='return-local';
    await press(scale('local'));
    const closeup=await settled(id,'local');
    await assertScale('local');
    assert.deepEqual(routeState(closeup),routeState(reset),'Returning to local must keep the history entry');
    await record(stage,closeup);
    restored(closeup,local,'Returning to the edited satellite group',['local']);
    assert.deepEqual(errors,[],'Uncaught errors in the browser');
    console.log(name,'passed',initial.zoom+' → '+limit.zoom,'members',
      initial.members.length+' → '+limit.members.length,'opened '+target.id,'from zoom',origin.zoom);
  }catch(error){
    const failure={...trace,stage,latest,errors,error:error.stack};
    const first=await writeFile(resolve(output,name+'-first-failure.json'),JSON.stringify(failure,null,2)+'\n',{flag:'wx'})
      .then(()=>true,writeError=>{
        if(writeError.code==='EEXIST') return false;
        throw writeError;
      });
    if(first&&process.env.ATLAS_SCREENSHOTS==='1'){
      await page.screenshot({path:resolve(output,name+'-first-failure.png'),timeout:10000})
        .catch(screenshotError=>console.error(name,'failure screenshot',screenshotError.message));
    }
    console.error(name,stage,error.message);
    process.exitCode=1;
  }finally{
    page.off('pageerror',onError);
    if(process.env.ATLAS_GROUP_TRACE==='1'){
      await writeFile(resolve(output,name+'-trace.json'),JSON.stringify({...trace,stage},null,2)+'\n');
    }
  }
}

(async()=>{
  await mkdir(output,{recursive:true});
  const browser=await launchAtlasBrowser();
  try{
    for(const [name,viewport] of Object.entries(viewports)){
      if(device!=='both'&&device!==name) continue;
      const mobile=name==='mobile';
      for(const theme of ['light','dark']){
        if(scheme!=='both'&&scheme!==theme) continue;
        const page=await browser.newPage({viewport,colorScheme:theme,isMobile:mobile,hasTouch:mobile,
          reducedMotion:process.env.ATLAS_GROUP_MOTION==='1'?'no-preference':'reduce',
          offline:base.protocol==='file:'});
        page.setDefaultTimeout(12000);
        try{
          const session=mobile?await page.context().newCDPSession(page):null;
          for(const id of Object.keys(groups)){
            if(groupFilter==='all'||groupFilter===id) await check(page,session,name,theme,id);
          }
        }finally{await page.close()}
      }
    }
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1;});
