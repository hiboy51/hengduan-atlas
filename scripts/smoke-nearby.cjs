const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve('dist/index.html')).href;

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?800:820},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const press=target=>mobile?target.tap():target.click();
  const open=()=>press(page.locator('.head [data-mode=places]'));
  const back=page.locator('[data-primary-back]:visible');
  const dialog=page.locator('#atlas-explore');
  const input=dialog.locator('input');
  const lakes=dialog.locator('[data-kind=lake]');
  const panel=page.locator('#ha-reading-panel');
  const facts=panel.locator('#ha-place-facts');
  const nearby=facts.locator('.related-places');
  const links=nearby.locator('a.nearby-landmark[data-nearby][href]');
  const toggle=nearby.locator('button[data-nearby-kind]');
  const capture=name=>process.env.ATLAS_SCREENSHOTS&&page.screenshot({path:`dist/test-nearby/${width}-${name}.png`});
  const center=target=>target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
  const pose=()=>page.evaluate(()=>history.state.atlas.camera);
  const arrived=(id,route='#place='+id)=>page.waitForFunction(({id,route})=>{
    const view=document.querySelector('#ha-scene>canvas').dataset;
    const saved=history.state.atlas.camera;
    return location.hash===route&&view.core==='core-'+id&&
      view.cameraZoom===saved.zoom.toFixed(3)&&view.cameraPitch===saved.angle.toFixed(3);
  },{id,route});
  const read=async()=>{if(mobile)await press(page.locator('button[data-mobile-view=reading]'))};
  const search=async(name,id)=>{
    await input.fill(name);
    await press(dialog.locator('[data-destination="'+id+'"]'));
    await arrived(id);
    await read();
  };
  const ids=async()=>{
    await links.first().waitFor();
    assert.equal(await links.count(),4);
    assert.ok(await links.evaluateAll(rows=>rows.every(row=>row.scrollWidth<=row.clientWidth+1&&
      /[1-9]/.test(row.querySelector('.nearby-distance').innerText))),'Rows must fit and show a nonzero distance');
    return links.evaluateAll(rows=>rows.map(row=>row.dataset.nearby));
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    if(mobile)await page.addStyleTag({content:'html{font-size:150%!important}'});
    await open();
    await press(lakes);
    await search('泸沽湖','lugu');
    assert.deepEqual(await facts.locator('[data-trip-target]').evaluateAll(rows=>rows.map(row=>row.dataset.tripTarget)),
      ['lige-peninsula','lugu-dacaohai']);
    await facts.locator('.trip-article').waitFor();
    assert.equal(await toggle.innerText(),'只看湖泊');
    assert.equal(await toggle.getAttribute('aria-pressed'),'false');
    assert.deepEqual(await ids(),['lige-lookout','gemu-peak','lugu-walking-bridge','yanyuan-basin']);
    const distances=await links.locator('.nearby-distance').allTextContents();
    assert.match(distances[0],/^西北 · 直线/);
    assert.deepEqual(distances.map(text=>Number(text.match(/[\d.]+(?=\s*公里)/)?.[0])),[4.9,6.8,9,64.1]);
    await center(toggle);
    await capture('lugu');
    // Move away from the entry pose so reopening the lake cannot masquerade as Back.
    const {yaw}=await pose();
    const box=await canvas.boundingBox();
    const x=box.x+box.width*.25,mid=box.y+box.height*.5;
    if(mobile){
      const session=await page.context().newCDPSession(page);
      const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
      await touch('touchStart',[{x,y:mid}]);
      for(let i=1;i<=4;i++)await touch('touchMove',[{x:x+12*i,y:mid}]);
      await touch('touchEnd');
      await session.detach();
    }else{
      await page.mouse.move(x,mid);
      await page.mouse.down();
      await page.mouse.move(x+48,mid,{steps:4});
      await page.mouse.up();
    }
    await page.waitForFunction(start=>Math.abs(history.state.atlas.camera.yaw-start)>.03,yaw);
    await press(toggle);
    const sameKind=['bitahai','shudu','milk','yading-five-color'];
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
    assert.deepEqual(await ids(),sameKind);
    const next=links.nth(1);
    await center(next);
    const y=await panel.evaluate(el=>el.scrollTop);
    assert.ok(y>0,'Test a scrolled reading panel');
    const origin=await pose();
    await capture('filtered');
    await press(next);
    await arrived('shudu');
    assert.equal(await back.getAttribute('aria-label'),'回泸沽湖');
    await press(back);
    await arrived('lugu');
    assert.deepEqual(await pose(),origin);
    await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-reading-panel').scrollTop-y)<2,y);
    assert.equal(await toggle.getAttribute('aria-pressed'),'true');
    assert.deepEqual(await ids(),sameKind);
    await capture('back');
    await open();
    assert.equal(await input.inputValue(),'泸沽湖');
    assert.equal(await lakes.getAttribute('aria-pressed'),'true');
    await dialog.locator('[data-destination=lugu][aria-current=true]').waitFor();
    await capture('search');

    await search('五花海','five-flower-lake');
    assert.deepEqual(await facts.locator('[data-trip-target]').evaluateAll(rows=>rows.map(row=>row.dataset.tripTarget)),
      ['jiuzhai-panda','jiuzhai-pearl-shoal']);
    await facts.locator('.trip-article').waitFor();
    assert.deepEqual(await ids(),['jiuzhai-mirror','nuorilang','nuorilang-lookout','arrow-bamboo']);
    await center(toggle);
    await capture('five-flower');
    const mirror='#group=jiuzhai&member=jiuzhai-mirror&detail=1';
    assert.equal(await links.first().getAttribute('href'),mirror);
    await press(links.first());
    await arrived('jiuzhai-mirror',mirror);
    await read();
    assert.ok((await ids()).includes('five-flower-lake'));
    await press(back);
    await arrived('five-flower-lake');
    await facts.locator('.trip-article').waitFor();

    await open();
    await search('冷嘎措','lenggacuo');
    await facts.locator('[data-trip-target=lengga]').waitFor();
    assert.deepEqual(await ids(),['yulongxi-pass','yaha-pass','dagong','zimei-pass']);
    // From another origin neither the lake nor its viewpoint is a curated stop.
    await center(links.first());
    await press(links.first());
    await arrived('yulongxi-pass');
    await read();
    assert.deepEqual(await ids(),['lenggacuo','lenggacuo-pass','yaha-pass','daddomain']);
    // A secondary town category is more useful than the broad scenic-site type.
    await page.evaluate(()=>{location.hash='place=xinduqiao'});
    await arrived('xinduqiao');
    await read();
    assert.equal(await toggle.innerText(),'只看聚居地');
    await center(toggle);
    await press(toggle);
    assert.deepEqual(await ids(),['jiagenba','kangding','yajiang','bamei']);
    await capture('town');
    assert.ok(await canvas.evaluate(node=>node===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log(width+'px: nearby order, same kind, camera, scroll '+y+'px, search, group member and curated links passed');
  }catch(error){await capture('failure');throw error}
  finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [360,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
