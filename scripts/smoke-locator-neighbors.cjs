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
  panda:{id:'jiuzhai-panda',group:'jiuzhai',name:'熊猫海'},
  lugu:{id:'lugu',name:'泸沽湖'},
  diexi:{id:'diexi',name:'叠溪海子'},
  pass:{id:'maerke-pass',name:'玛尔可垭口'},
  zhaling:{id:'zhaling',group:'sanjiangyuan',name:'扎陵湖'},
  eling:{id:'eling',group:'sanjiangyuan',name:'鄂陵湖'},
};
const jiuzhaiNeighbors=['jiuzhai-panda','jiuzhai-pearl-shoal','jiuzhai-mirror'];
const scales=['local','nearby','region'];
const neighborSelector='[data-locator-neighbor]';
const dotSelector='[data-locator-dot]';
const focusSelector='.locator-focus[aria-current=location]';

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
  for(const key of ['u','v','zoom','angle']){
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

function waitForMap(page,{id,group=null,scope='local'}){
  return page.waitForFunction(({id,group,scope})=>{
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
    if(!destination||saved?.route!==location.hash||scene?.dataset.placeScope!==scope||canvas?.mode!=='webgl') return false;
    if(Boolean(saved.map.placeContext)!==(scope==='region')||Boolean(saved.map.placeNearby)!==(scope==='nearby')) return false;
    const model=scope!=='local';
    if(scene.dataset.model!==String(model)||canvas.modelBlend!==(model?'1.000':'0.000')) return false;
    if(model&&[canvas.imagery,canvas.stationImagery,canvas.rimImagery,canvas.core].some(Boolean)) return false;
    if(scope==='nearby'&&id==='five-flower-lake'&&canvas.terrain!=='close-jiuzhai') return false;
    if(scope==='nearby'&&id==='zhaling'&&canvas.terrain!=='close-sanjiangyuan-group') return false;
    if(scope==='local'&&!canvas.imagery?.startsWith('close-')) return false;
    if(scope==='local'&&['five-flower-lake','jiuzhai-panda','jiuzhai-mirror','jiuzhai-pearl-shoal'].includes(id)
      &&(canvas.core!=='core-'+id||canvas.imagery!=='close-jiuzhai')) return false;
    return Math.abs(Number(canvas.cameraZoom)-saved.camera.zoom)<.001&&
      Math.abs(Number(canvas.cameraPitch)-saved.camera.angle)<.001;
  },{id,group,scope},{polling:100}).catch(async error=>{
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

async function moveCamera(page,mobile,scope){
  const canvas=page.locator('#ha-scene > canvas');
  const point=await canvas.evaluate(node=>{
    const box=node.getBoundingClientRect();
    for(const dy of [.56,.48,.65]){
      for(const dx of [.25,.4,.6]){
        const x=box.x+box.width*dx,y=box.y+box.height*dy;
        if([-22,0,22].every(offset=>document.elementFromPoint(x+offset,y)===node)) return {x,y};
      }
    }
    return null;
  });
  assert.ok(point,'The map needs an unobstructed gesture area');
  const {x,y}=point;
  const shift=scope==='local'?64:16;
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
  // A large software-rendered frame can overlap the debounce for the previous
  // pointer move. Start counting quiet time only when saved and rendered
  // headings and pitch agree and the pan is reflected in the saved pose.
  await page.evaluate(()=>{delete window.locatorGestureSample});
  await page.waitForFunction(start=>{
    const {camera}=history.state.atlas;
    const canvas=document.querySelector('#ha-scene > canvas').dataset;
    const heading=Number(document.querySelector('.compass i').style.transform.match(/rotate\((-?[\d.]+)deg\)/)?.[1]);
    if(Math.abs(camera.yaw-start.yaw)<=.03||Math.hypot(camera.u-start.u,camera.v-start.v)<=.000005||
      Math.cos(camera.yaw-heading*Math.PI/180)<.99999999||
      Math.abs(camera.angle-Number(canvas.cameraPitch))>=.001) return false;
    const key=JSON.stringify(camera);
    const latest=window.locatorGestureSample;
    if(latest?.key!==key){
      window.locatorGestureSample={key,at:performance.now()};
      return false;
    }
    return performance.now()-latest.at>=250;
  },before.camera,{polling:100});
  const after=await page.evaluate(readCamera);
  assert.ok(headingDifference((after.heading-before.heading)*Math.PI/180,0)>.03,'Drag must change the rendered compass');
  assert.notEqual(after.coordinates,before.coordinates,'Pan must change the rendered coordinates');
  return after;
}

async function check(browser,width,theme){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,
    reducedMotion:'reduce',colorScheme:theme,offline:base.protocol==='file:'});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const scene=page.locator('#ha-scene');
  const markers=scene.locator(neighborSelector+' .locator-name:visible');
  const dots=scene.locator(dotSelector+':visible');
  const neighbor=(id,onDot=false)=>{
    const attribute=onDot?'data-locator-dot':'data-locator-neighbor';
    return scene.locator('['+attribute+'="'+id+'"]:visible');
  };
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

  async function assertScope(scope,hasNearby=true){
    assert.equal(await scene.getAttribute('data-place-scope'),scope);
    for(const name of scales){
      const button=scale(name);
      if(name==='nearby'&&!hasNearby){
        assert.equal(await button.count(),0,'Hide nearby when there are no matching landmarks');
        continue;
      }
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
    if(scope!=='nearby'){
      assert.equal(await markers.count(),0,scope+' neighbor labels');
      assert.equal(await dots.count(),0,scope+' neighbor dots');
      assert.equal(await focus.count(),0,scope+' nearby focus label');
    }
    if(scope==='region') await scene.locator('.closeup-anchor:visible').waitFor();
  }

  async function switchScale(destination,scope){
    const history=await trail();
    await press(scale(scope));
    await waitForMap(page,{...destination,scope});
    await assertScope(scope,destination.hasNearby);
    assert.deepEqual(await trail(),history,'Switching to '+scope+' must preserve the route and history');
  }

  async function assertBack(name,scope='nearby'){
    assert.equal(await back.count(),1,'There must be one app return button');
    const suffix={local:'',nearby:'附近',region:'全局位置'};
    assert.equal(await back.getAttribute('aria-label'),'回'+name+suffix[scope]);
  }

  async function readNeighbors({id,name},required=[]){
    assert.equal(await scene.locator('.locator-landmarks :is(svg,canvas,[class*=connector])').count(),0,
      'The nearby landmarks must have no connecting lines');
    const current=scene.locator(focusSelector);
    const focusName=current.locator('.locator-name:visible');
    assert.match(await focusName.innerText(),new RegExp(name),id+' has the wrong focus label');
    assert.equal(await current.count(),1,id+' must have one focus marker');
    const dot=current.locator('.locator-focus-dot:visible');
    assert.ok(await dot.evaluate(node=>{
      const {x,y,width,height}=node.getBoundingClientRect();
      return node.parentElement.contains(document.elementFromPoint(x+width/2,y+height/2));
    }),id+' has an obscured focus dot');
    for(const key of required) await neighbor(key).locator('.locator-name:visible').waitFor();
    await markers.first().waitFor();
    const points=await dots.evaluateAll(nodes=>nodes.map(node=>{
      const box=node.getBoundingClientRect();
      return {id:node.dataset.locatorDot,hit:node.parentElement.contains(document.elementFromPoint(
        box.x+box.width/2,box.y+box.height/2))};
    }));
    assert.ok(points.length<=3&&points.every(p=>p.hit),id+' obscured or excess point');
    const pointIds=points.map(p=>p.id);
    assert.equal(new Set(pointIds).size,points.length,id+' repeated point');
    if(id==='five-flower-lake') assert.deepEqual(pointIds.sort(),[...jiuzhaiNeighbors].sort());
    const visible=await markers.evaluateAll((nodes,focusSelector)=>{
      const scene=nodes[0].closest('#ha-scene');
      const map=scene.querySelector(':scope > canvas').getBoundingClientRect();
      const focal=scene.querySelector(focusSelector+' .locator-name').getBoundingClientRect();
      const labels=nodes.map(node=>node.getBoundingClientRect());
      const overlaps=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
      return nodes.map((node,i)=>{
        const link=node.closest('[data-locator-neighbor]');
        const label=labels[i];
        const x=label.x+label.width/2,y=label.y+label.height/2;
        const dot=link.querySelector('[data-locator-dot]');
        const point=dot?.getBoundingClientRect();
        return {id:link.dataset.locatorNeighbor,
          hasDistance:/直线.*[0-9].*(?:公里|米)/.test(link.getAttribute('aria-label')||node.innerText),
          withinMap:label.left>=map.left&&label.right<=map.right&&label.top>=map.top&&label.bottom<=map.bottom,
          reachable:link.contains(document.elementFromPoint(x,y)),
          dotReachable:point&&point.width>0&&point.height>0&&
            link.contains(document.elementFromPoint(point.x+point.width/2,point.y+point.height/2)),
          coversFocus:overlaps(label,focal),
          overlapsNeighbor:labels.some((other,j)=>j!==i&&overlaps(label,other))};
      });
    },focusSelector);
    const ids=visible.map(marker=>marker.id);
    assert.equal(new Set(ids).size,ids.length,id+' has duplicate entries');
    assert.ok(!ids.includes(id)&&(id!=='five-flower-lake'||!ids.includes('five-flower')),id+' reappears as a neighbor');
    for(const marker of visible){
      assert.ok(marker.withinMap,marker.id+' extends outside the map');
      assert.ok(marker.hasDistance,marker.id+' should report straight distance to assistive technology');
      assert.ok(marker.reachable,id+' has an obscured neighbor '+marker.id);
      assert.ok(marker.dotReachable,id+' has an obscured dot '+marker.id);
      assert.ok(!marker.coversFocus,marker.id+' overlaps the focal landmark');
      assert.ok(!marker.overlapsNeighbor,marker.id+' overlaps another neighbor');
      const dot=neighbor(marker.id,true);
      assert.equal(await dot.count(),1,marker.id+' should have its own projected dot');
    }
    return ids;
  }

  async function assertJiuzhaiFraming(region,nearby){
    assert.ok(nearby.zoom>=region.zoom*3,
      'The rendered vicinity must enlarge the global view: '+JSON.stringify({region:region.zoom,nearby:nearby.zoom}));
    assert.ok(headingDifference(nearby.heading*Math.PI/180,0)<.001,'Default nearby framing faces north');
    const points=await scene.evaluate((node,{dotSelector,focusSelector})=>{
      const center=element=>{
        const {left,top,width,height}=element.getBoundingClientRect();
        return [left+width/2,top+height/2];
      };
      return {
        focus:center(node.querySelector(focusSelector+' .locator-focus-dot')),
        anchor:center(node.querySelector('.closeup-anchor')),
        neighbors:Object.fromEntries([...node.querySelectorAll(dotSelector)]
          .map(dot=>[dot.dataset.locatorDot,center(dot)])),
      };
    },{dotSelector,focusSelector});
    const {focus,anchor,neighbors}=points;
    const panda=neighbors[scenes.panda.id];
    const pearl=neighbors['jiuzhai-pearl-shoal'];
    const mirror=neighbors['jiuzhai-mirror'];
    const separation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    assert.ok(separation(focus,anchor)<1,'The focus hit target must stay on the Five Flower Lake map pin');
    // The catalogue places Panda Lake southwest, Pearl Shoal northeast, and
    // Mirror Lake farther east. Test the projected dots independent of labels.
    assert.ok(panda[0]<focus[0]&&focus[0]<pearl[0]&&pearl[0]<mirror[0]&&
      pearl[1]<focus[1]&&pearl[1]<mirror[1]&&focus[1]<panda[1],
      'Incorrect north-up Jiuzhai landmark placement: '+JSON.stringify(points));
    const dots=[focus,panda,pearl,mirror];
    assert.ok(dots.every((a,i)=>dots.slice(i+1).every(b=>separation(a,b)>=18)),
      'Jiuzhai landmark dots must be clearly separated: '+JSON.stringify(points));
  }

  async function changeTheme(next){
    await press(page.locator('#ha-appearance-toggle'));
    await press(page.locator('#ha-appearance button[data-appearance='+next+']'));
    await page.locator('#hengduan-atlas[data-appearance='+next+'][data-theme='+next+']').waitFor();
  }

  async function visitNeighbor(origin,next,onDot=false){
    const before=await trail();
    await press(neighbor(next.id,onDot));
    await waitForMap(page,next);
    await assertScope('local');
    assert.equal((await trail()).depth,before.depth+1,'A neighbor should create one history layer');
    await assertBack(origin.name);
    await press(back);
    await waitForMap(page,{...origin,scope:'nearby'});
    await assertScope('nearby');
    assert.equal((await trail()).depth,before.depth,'App Back should leave one history layer');
  }

  async function returnWhileMoving(origin){
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.evaluate(()=>{
      document.addEventListener('click',event=>{
        if(!event.target.closest('[data-primary-back]')) return;
        const canvas=document.querySelector('#ha-scene > canvas');
        window.locatorReturnFrame={zoom:Number(canvas.dataset.cameraZoom),target:history.state.atlas.camera.zoom};
      },{capture:true});
    });
    await switchScale(origin,'region');
    await press(scale('nearby'));
    const bounds=await scene.locator(':scope > canvas').boundingBox();
    const x=bounds.x+bounds.width*.31,y=bounds.y+bounds.height*.4;
    if(mobile) await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
    await waitForMap(page,{...origin,scope:'nearby'});
    await press(neighbor(scenes.panda.id));
    await assertBack(origin.name);
    await press(back);
    const flight=await page.evaluate(()=>window.locatorReturnFrame);
    assert.ok(flight&&Math.abs(flight.zoom-flight.target)>.005,'The rendered map must still be travelling at Back');
    await waitForMap(page,{...origin,scope:'nearby'});
    await assertScope('nearby');
  }

  try{
    const origin=scenes.fiveFlower;
    await enter(origin);
    await assertScope('local');
    assert.equal(await page.locator('#hengduan-atlas').getAttribute('data-theme'),theme);
    await capture('five-flower-local');
    const localPose=await moveCamera(page,mobile,'local');
    await switchScale(origin,'region');
    const regionPose=await pose();
    await groupEntry.waitFor();
    await capture('five-flower-region');
    await switchScale(origin,'local');
    await restored(localPose,'Region to edited local view');

    await switchScale(origin,'nearby');
    const initialNeighbors=await readNeighbors(origin,jiuzhaiNeighbors);
    const initialNearby=await pose();
    await assertJiuzhaiFraming(regionPose,initialNearby);
    await capture('five-flower-nearby');
    await switchScale(origin,'nearby');
    await restored(initialNearby,'Re-select the nearby view');
    for(const id of ['jiuzhai-pearl-shoal','jiuzhai-mirror']){
      await visitNeighbor(origin,{id,group:'jiuzhai'},theme==='light');
      await restored(initialNearby,'Return from '+id);
    }
    await press(focus.locator(theme==='light'?'.locator-name':'.locator-focus-dot'));
    await waitForMap(page,origin);
    await restored(localPose,'Current point to closeup');
    await switchScale(origin,'nearby');
    await restored(initialNearby,'Re-enter the same vicinity');
    const nearbyPose=await moveCamera(page,mobile,'nearby');
    const movedNeighbors=await readNeighbors(origin,jiuzhaiNeighbors);
    assert.deepEqual(movedNeighbors,initialNeighbors,'Nearby gestures should keep the Jiuzhai entries');
    await capture('five-flower-nearby-turned');
    await switchScale(origin,'region');
    await restored(regionPose,'Edited nearby view to the global view');
    await switchScale(origin,'nearby');
    await restored(nearbyPose,'Region to edited nearby view');

    const otherTheme=theme==='light'?'dark':'light';
    const beforeTheme=await trail();
    await changeTheme(otherTheme);
    await waitForMap(page,{...origin,scope:'nearby'});
    await assertScope('nearby');
    await restored(nearbyPose,'Theme switch in nearby');
    assert.deepEqual(await readNeighbors(origin,jiuzhaiNeighbors),movedNeighbors);
    assert.deepEqual(await trail(),beforeTheme,'Changing theme should preserve the route and history');
    await capture('five-flower-live-theme-'+theme,otherTheme);
    await changeTheme(theme);

    await visitNeighbor(origin,scenes.panda,theme==='dark');
    await restored(nearbyPose,'Panda Lake to the edited Five Flower Lake nearby view');
    assert.deepEqual(await readNeighbors(origin,jiuzhaiNeighbors),movedNeighbors);
    await capture('five-flower-nearby-return');

    const groupOriginScope=theme==='light'?'nearby':'region';
    if(groupOriginScope==='region') await switchScale(origin,groupOriginScope);
    const groupOriginPose=await pose();
    const beforeGroup=await trail();
    await press(groupEntry);
    await waitForMap(page,{group:'jiuzhai'});
    await scene.locator('.group-overlay:visible').waitFor();
    for(const id of ['five-flower',...jiuzhaiNeighbors]){
      assert.equal(await scene.locator('[data-group-marker="'+id+'"]').count(),1,'Group overview marker '+id);
    }
    assert.equal((await trail()).depth,beforeGroup.depth+1,'A group should create one history layer');
    await capture('jiuzhai-group');
    await assertBack(origin.name,groupOriginScope);
    await press(back);
    await waitForMap(page,{...origin,scope:groupOriginScope});
    await assertScope(groupOriginScope);
    await restored(groupOriginPose,'Group overview to Five Flower Lake '+groupOriginScope);
    assert.equal((await trail()).depth,beforeGroup.depth,'Group Back should leave one history layer');
    await capture('jiuzhai-group-return');
    if(groupOriginScope==='region'){
      await switchScale(origin,'nearby');
      await restored(nearbyPose,'Region after Group Back to the edited nearby view');
    }

    if(theme==='light'){
      if(mobile){
        await press(page.getByRole('button',{name:'全屏地图',exact:true}));
        await page.waitForFunction(()=>document.fullscreenElement?.id==='hengduan-atlas');
      }
      await returnWhileMoving(origin);
      await restored(nearbyPose,'Back during the neighbor flight');
      await readNeighbors(origin,jiuzhaiNeighbors);
      await capture('five-flower-flight-return');
      if(mobile){
        assert.equal(await page.evaluate(()=>document.fullscreenElement?.id),'hengduan-atlas','Back must preserve fullscreen');
        await press(page.getByRole('button',{name:'退出全屏',exact:true}));
        await page.waitForFunction(()=>!document.fullscreenElement);
      }
      await page.emulateMedia({reducedMotion:'reduce'});
      await switchScale(origin,'local');
      await restored(localPose,'After both round trips to the edited near view');

      await enter(scenes.lugu);
      const lakePose=await pose();
      await switchScale(scenes.lugu,'nearby');
      const lakeNeighbors=await readNeighbors(scenes.lugu);
      assert.ok(lakeNeighbors.length>=2,'Lugu Lake should offer at least two neighbors');
      await capture('lugu-nearby');
      const lakeNearbyPose=await pose();
      await visitNeighbor(scenes.lugu,{id:lakeNeighbors[0]});
      await restored(lakeNearbyPose,'Lugu Lake neighbor return');
      assert.deepEqual(await readNeighbors(scenes.lugu),lakeNeighbors);
      await switchScale(scenes.lugu,'local');
      await restored(lakePose,'Lugu Lake nearby to local');

      if(mobile){
        await page.setViewportSize({width:320,height:700});
        await enter(origin);
        const enlarged=await page.addStyleTag({content:'html{font-size:200%!important}'});
        await switchScale(origin,'nearby');
        const narrowPose=await pose();
        await readNeighbors(origin);
        await capture('five-flower-enlarged-nearby');
        await press(groupEntry);
        await waitForMap(page,{group:'jiuzhai'});
        await assertBack(origin.name);
        await press(back);
        await waitForMap(page,{...origin,scope:'nearby'});
        await assertScope('nearby');
        await restored(narrowPose,'Narrow layout group return');
        await enlarged.evaluate(style=>style.remove());
        const diexi={...scenes.diexi,hasNearby:false};
        await enter(diexi);
        await page.addStyleTag({content:'html{font-size:200%!important}'});
        await assertScope('local',false);
        await switchScale(diexi,'region');
        await capture('diexi-enlarged-region');
        await switchScale(diexi,'local');

        await enter(scenes.pass);
        await page.addStyleTag({content:'html{font-size:200%!important}'});
        await switchScale(scenes.pass,'nearby');
        const narrowNeighbors=await readNeighbors(scenes.pass);
        assert.ok(narrowNeighbors.length>=2,'Long place names should keep two targets at 320px');
        await capture('maerke-pass-enlarged-nearby');

        // The lake is beyond the northern edge of the main regional DEM.
        await page.setViewportSize({width:844,height:390});
        await enter(scenes.zhaling);
        await switchScale(scenes.zhaling,'nearby');
        const landscapeNeighbors=await readNeighbors(scenes.zhaling,[scenes.eling.id]);
        const landscapePose=await pose();
        await capture('zhaling-landscape-nearby');
        await visitNeighbor(scenes.zhaling,scenes.eling);
        assert.deepEqual(await readNeighbors(scenes.zhaling,[scenes.eling.id]),landscapeNeighbors);
        await restored(landscapePose,'Landscape headwaters return');
      }
    }
    assert.deepEqual(errors,[]);
    console.log(width,theme,'Five Flower Lake scales, theme switch and navigation return passed');
  }finally{
    await page.close();
  }
}

// Without WebGL the canvas must still frame the valley, even at large type.
async function checkRelief(browser){
  const page=await browser.newPage({viewport:{width:320,height:700},isMobile:true,hasTouch:true,
    colorScheme:'dark',reducedMotion:'reduce',offline:base.protocol==='file:'});
  try{
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl')?null:get.call(this,type,...args);
      };
    });
    await page.goto(new URL('#place=five-flower-lake',base).href,{waitUntil:'domcontentloaded'});
    await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=relief]').waitFor();
    await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.locator('[data-locator-scale=nearby]').tap();
    const panda=page.locator('[data-locator-neighbor=jiuzhai-panda] .locator-name');
    await panda.waitFor();
    assert.equal(await page.locator('#ha-scene').getAttribute('data-model'),'true','Nearby must use the model in 2D');
    await page.locator('#ha-scene > canvas[data-terrain=close-jiuzhai]').waitFor();
    const before=await page.evaluate(()=>history.state.atlas.camera);
    assert.equal(await page.locator('[data-locator-dot]:visible').count(),3);
    await panda.tap();
    await page.waitForURL(/member=jiuzhai-panda&detail=1/);
    await page.locator('[data-primary-back]:visible').tap();
    await panda.waitFor();
    assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),before);
    console.log('2D relief, 320px at 200%, three independent points and return passed');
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
