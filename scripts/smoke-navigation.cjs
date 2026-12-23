// Exercise the on-screen return control. Browser Back would miss hidden or inert buttons.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const base=new URL(process.argv[2]||pathToFileURL('dist/index.html'));
const home='#story=overview',group='#group=yala',place='#place=balang-shengdu';
const article='#topic=wetlands&article=five-flower-water';

async function turnGroup(page,mobile){
  const yaw=await page.evaluate(()=>history.state.atlas.camera.yaw);
  const box=await page.locator('#ha-scene>canvas').boundingBox();
  const x=box.x+box.width*.24,y=box.y+box.height*.36;
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await touch('touchStart',[{x,y}]);
    for(let i=1;i<=4;i++)await touch('touchMove',[{x:x+i*9,y}]);
    await touch('touchEnd');
    await session.detach();
  }else{
    await page.mouse.move(x,y);
    await page.mouse.down();
    await page.mouse.move(x+36,y,{steps:4});
    await page.mouse.up();
  }
  await page.waitForFunction(start=>Math.abs(history.state.atlas.camera.yaw-start)>.03,yaw);
  return yaw;
}

async function check(browser,width,height){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    reducedMotion:'reduce',offline:base.protocol==='file:'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const press=locator=>mobile?locator.tap():locator.click();
  const dialog=page.locator('#atlas-explore');
  const input=dialog.locator('input');
  const result=dialog.locator('[data-destination=yala]').filter({hasText:'雅拉雪山与周边'});
  const marker=page.locator('.group-marker[data-group-marker=balang-shengdu]');
  const back=page.locator('[data-primary-back]:visible');
  const camera=()=>page.evaluate(()=>history.state.atlas.camera);
  const at=async(hash,depth)=>{
    await page.waitForFunction(h=>location.hash===h&&history.state?.atlas?.route===h,hash);
    assert.equal(await page.evaluate(()=>history.state.atlas.depth),depth,hash+' history depth');
  };
  async function enter(hash){
    // Change the document as well as the fragment to start with no atlas history.
    const url=new URL(hash,base);
    url.searchParams.set('navigation',hash.slice(1));
    await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    await at(hash,0);
  }
  async function primary(label){
    assert.equal(await back.count(),1,label+' must be unique');
    assert.equal((await back.innerText()).trim(),label);
    const direct=label==='地标目录';
    assert.equal(await back.evaluate(button=>button.hasAttribute('data-direct')),direct);
    assert.equal(await back.evaluate(button=>getComputedStyle(button,'::before').clipPath!=='none'),
      !direct,label+' arrow');
    const rect=await back.evaluate(button=>{
      const {x,y,width,height,right,bottom}=button.getBoundingClientRect();
      const visible=x>=0&&y>=0&&right<=innerWidth&&bottom<=innerHeight&&
        button.contains(document.elementFromPoint(x+width/2,y+height/2));
      return {x,y,width,height,visible};
    });
    assert.ok(rect.visible&&rect.width>=44&&rect.height>=44,label+' target '+JSON.stringify(rect));
    return rect;
  }
  async function chooseGroup(){
    await press(page.locator('.head [data-mode=places]'));
    await input.fill('雅拉');
    await press(result);
    await at(group,2);
    await marker.waitFor();
  }
  async function returnViaSearch(origin){
    await primary('回搜索结果');
    await press(back);
    await dialog.waitFor();
    await at(origin,1);
    assert.equal(await input.inputValue(),'雅拉');
    assert.equal(await result.getAttribute('aria-current'),'true');
    await press(dialog.locator('[data-dismiss]'));
    await dialog.waitFor({state:'hidden'});
    await at(origin,0);
  }
  try{
    await enter(home);
    const originalMap=await page.locator('#ha-scene>canvas').elementHandle();
    const originalCamera=await camera();
    await chooseGroup();
    assert.equal(await page.locator('.group-marker[data-last-visited]:visible').count(),0);
    const startYaw=await turnGroup(page,mobile);
    let mapButton;
    for(const view of mobile?['map','half','full']:['map','repeat']){
      await press(marker);
      await at(place,3);
      // The last gesture can precede the debounced snapshot. Use the pose saved on entry.
      const from=await page.evaluate(()=>history.state.atlas.map.groupReturn);
      assert.equal(from.id,'yala');
      assert.ok(Math.abs(from.camera.yaw-startYaw)>.03);
      if(mobile){
        await page.locator('#ha-map-view[data-mobile-view=map]').waitFor();
        if(view!=='map')await press(page.locator('button[data-mobile-view=reading]'));
        if(view==='full')await press(page.locator('.sheet-handle'));
        if(view!=='map')await page.locator('#hengduan-atlas[data-sheet='+view+']').waitFor();
      }
      const rect=await primary('回雅拉群景');
      if(view==='map')mapButton=rect;
      else if(mobile)assert.deepEqual(rect,mapButton,view+' shifted the return control');
      assert.equal(await page.locator('[data-place-group]:visible').count(),0);
      await press(back);
      await at(group,2);
      await marker.waitFor();
      assert.deepEqual(await camera(),from.camera);
      await page.waitForFunction(zoom=>document.querySelector('#ha-scene>canvas').dataset.cameraZoom===zoom.toFixed(3),from.camera.zoom);
      assert.equal(await page.locator('.group-marker[data-last-visited]:visible').count(),1);
      assert.ok(await marker.evaluate(node=>node.hasAttribute('data-last-visited')));
      assert.equal(await page.locator('.group-elevations [data-last-visited]').getAttribute('data-group-select'),'balang-shengdu');
    }
    await returnViaSearch(home);
    assert.deepEqual(await camera(),originalCamera);
    assert.ok(await originalMap.evaluate(node=>node===document.querySelector('#ha-scene>canvas')));

    await enter(article);
    await page.locator('#ha-column-body [data-trip-target=jiuzhai-panda]').scrollIntoViewIfNeeded();
    const scroll=await page.locator('#ha-column-view').evaluate(node=>node.scrollTop);
    assert.ok(scroll>0);
    await chooseGroup();
    await returnViaSearch(article);
    await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,scroll);

    await enter(place);
    const sharedCamera=await camera();
    await primary('地标目录');
    await press(back);
    await at('#view=places',1);
    await page.locator('#ha-place-query').waitFor();
    await primary('回八郎生都');
    await press(back);
    await at(place,0);
    assert.deepEqual(await camera(),sharedCamera);
    await primary('地标目录');
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,'Yala markers, camera, search, article and shared navigation passed');
  }finally{await page.close()}
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const size of [[963,1187],[390,844]])await check(browser,...size)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
