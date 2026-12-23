const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const base=process.argv[2]||'http://127.0.0.1:8875/web/';
async function turnMap(page,canvas,mobile){
  const box=await canvas.boundingBox();
  const x=box.x+box.width*.25,y=box.y+box.height*.5;
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[{x,y}]);
    for(let i=1;i<=4;i++)await touch('touchMove',[{x:x+16*i,y}]);
    await touch('touchEnd',[]);
    await session.detach();
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+64,y,{steps:4});
    await page.mouse.up();
  }
  await page.waitForFunction(()=>Math.abs(history.state.atlas.camera.yaw)>.15,null,{timeout:8000});
}
async function checkLake(page,id,yaw){
  const {width}=page.viewportSize();
  const scene=page.locator('#ha-scene');
  await page.waitForFunction(id=>document.querySelector('#ha-scene canvas').dataset.core==='core-'+id,id);
  await scene.locator('.closeup-anchor').waitFor();
  assert.equal(await scene.locator('.group-overlay').isVisible(),false);
  const camera=await page.evaluate(()=>history.state.atlas.camera);
  assert.equal(camera.zoom,520);
  assert.equal(camera.angle,50);
  const rendered=scene.locator('canvas').first();
  assert.equal(await rendered.getAttribute('data-camera-zoom'),camera.zoom.toFixed(3));
  assert.equal(await rendered.getAttribute('data-camera-pitch'),camera.angle.toFixed(3));
  assert.ok(Math.abs(camera.yaw-yaw)<.001,`${width} ${id} expected yaw ${yaw}, got ${camera.yaw}`);
}
async function checkNearby(page,mobile){
  // From another lake or a shared link, opening the group is a new destination.
  const nearby=page.locator('button[data-place-group]:visible');
  assert.equal(await nearby.count(),1);
  assert.ok(await page.locator(mobile?'.group-return':'.group-reading-return').isVisible());
  assert.equal(await nearby.innerText(),'欣赏九寨沟群景');
}
async function check(browser,width){
  const mobile=width<760;
  const freshPage=()=>browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const page=await freshPage();
  const selections=[['five-flower','five-flower-lake','五花海'],['jiuzhai-panda','jiuzhai-panda','熊猫海']];
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(new URL('#group=jiuzhai',base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const scene=page.locator('#ha-scene');
    const canvas=await scene.locator('canvas').first().elementHandle();
    const pose=()=>page.evaluate(()=>history.state.atlas.camera);
    const showMap=async()=>{
      const tab=page.locator('button[data-mobile-view=map]');
      if(mobile&&await tab.getAttribute('aria-pressed')==='false')await tab.click();
    };
    const enter=async([marker,id,name],rotated=false)=>{
      const pin=page.locator('[data-group-marker='+marker+']');
      if(await pin.isVisible()) await pin.click();
      else{
        // A narrow group view can suppress a colliding label. Use its elevation row.
        if(mobile)await page.click('button[data-mobile-view=reading]');
        await page.locator('.group-elevations').getByText(name,{exact:true}).click();
        await showMap();
      }
      // The last drag can precede its debounced history write. Use the pose saved on click.
      const from=await page.evaluate(()=>history.state.atlas.map.groupReturn.camera);
      if(rotated)assert.ok(Math.abs(from.yaw)>.15);
      await checkLake(page,id,rotated?from.yaw:0);
      return from;
    };
    const returnToGroup=async origin=>{
      const back=page.locator('button[data-primary-back]:visible');
      assert.equal(await back.count(),1);
      assert.equal(await page.locator('[data-place-group]:visible').count(),0);
      assert.equal(await back.innerText(),'回九寨沟群景');
      await back.click();
      await page.waitForFunction(()=>location.hash==='#group=jiuzhai');
      await showMap();
      await page.waitForFunction(()=>document.querySelector('#ha-scene canvas').dataset.core==='');
      assert.deepEqual(await pose(),origin);
      assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene canvas')));
    };
    const origin=await pose();
    for(const selection of selections){
      const [,id,name]=selection;
      await enter(selection);
      const locator=page.locator('.place-locator');
      assert.ok((await locator.getAttribute('aria-label')).includes(name));
      await locator.click();
      await page.waitForFunction(()=>document.querySelector('#ha-scene').dataset.model==='true');
      await locator.click();
      await page.waitForFunction(id=>document.querySelector('#ha-scene canvas').dataset.core==='core-'+id,id);
      await returnToGroup(origin);
    }
    await turnMap(page,canvas,mobile);
    const [flower,panda]=selections;
    const turned=await enter(panda,true);
    await returnToGroup(turned);
    await enter(flower,true);
    for(const [,id] of [panda,flower]){
      if(mobile)await page.click('button[data-mobile-view=reading]');
      await page.locator('#ha-place-facts [data-trip-target='+id+']').click();
      await checkLake(page,id,turned.yaw);
      await checkNearby(page,mobile);
      assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene canvas')));
    }
  }finally{await page.close()}

  // Each shared link must start with an empty history and no old GPU scene.
  // Navigating an active WebGL tab through about:blank can stall its unload.
  for(const [,id] of selections){
    const hash=id==='five-flower-lake'?'#place='+id:'#group=jiuzhai&member='+id+'&detail=1';
    const shared=await freshPage();
    shared.on('pageerror',error=>errors.push(error.message));
    try{
      await shared.goto(new URL(hash,base).href,{waitUntil:'domcontentloaded'});
      await shared.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
      await checkLake(shared,id,0);
      await checkNearby(shared,mobile);
      // An entry zoom above the usual limit must survive the first manual orbit.
      const zoom=()=>shared.evaluate(()=>history.state.atlas.camera.zoom);
      const entry=await zoom();
      await turnMap(shared,shared.locator('#ha-scene > canvas'),mobile);
      assert.ok(Math.abs((await zoom())-entry)<.001);
    }finally{await shared.close()}
  }
  assert.deepEqual(errors,[]);
  console.log('Jiuzhai framing, locator, group return, rotated lake links and shared views passed at',width);
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [390,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
