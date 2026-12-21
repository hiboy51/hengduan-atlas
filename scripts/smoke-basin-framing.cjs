// Compare a legacy group focus, actual close-ups and article returns on the same map.
const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const base=process.argv[2]||pathToFileURL(resolve('dist/index.html')).href;

async function check(browser,width){
  const mobile=width<=760;
  const page=await browser.newPage({viewport:{width,height:mobile?760:900},isMobile:mobile,
    hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  // A late high-resolution layer must still settle on the documented camera.
  if(base.startsWith('http'))await page.route('**/tiles/core-jiuzhai-five-color-*.json',async request=>{
    await new Promise(resolve=>setTimeout(resolve,850));
    await request.continue();
  });
  page.setDefaultTimeout(20000);
  const pose=()=>page.evaluate(()=>history.state.atlas.camera);
  const activate=target=>mobile?target.tap():target.click();
  const click=selector=>activate(page.locator(selector));
  const read=async()=>{
    const tab=page.locator('button[data-mobile-view=reading]');
    if(mobile&&await tab.getAttribute('aria-pressed')!=='true')await activate(tab);
  };
  const route=async hash=>{
    await page.evaluate(hash=>location.hash=hash,hash);
    await page.waitForFunction(hash=>history.state?.atlas?.route===hash&&location.hash===hash,hash);
  };
  const checkView=async(id,zoom,angle)=>{
    await page.waitForFunction(id=>{
      const c=document.querySelector('#ha-scene>canvas').dataset;
      const saved=history.state?.atlas?.camera;
      return c.core==='core-'+id&&c.cameraZoom===saved.zoom.toFixed(3)&&c.cameraPitch===saved.angle.toFixed(3);
    },id);
    await page.locator('.closeup-anchor').waitFor();
    const camera=await pose();
    assert.equal(camera.zoom,zoom,id+' entry scale');
    if(angle!==undefined)assert.equal(camera.angle,angle,id+' entry pitch');
    return camera;
  };
  const next=async(id,zoom,angle,from)=>{
    await read();
    await click('#ha-place-facts [data-trip-target="'+id+'"]');
    const destination=await checkView(id,zoom,angle);
    assert.ok(Math.abs(destination.yaw-from.yaw)<.001,id+' changed the incoming bearing');
    return destination;
  };
  try{
    const focus='#group=jiuzhai&member=jiuzhai-shuzheng';
    await page.goto(new URL(focus,base).href,{waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    if(mobile)await page.addStyleTag({content:'html{font-size:200%!important}'});
    const canvas=await page.locator('#ha-scene>canvas').elementHandle();
    assert.ok((await pose()).angle<=50,'The old group focus must retain its oblique view');
    await route('#group=jiuzhai');
    const overview=await pose();
    const marker=page.locator('[data-group-marker=jiuzhai-shuzheng]');
    if(await marker.isVisible())await activate(marker);
    else{
      await read();
      await activate(page.locator('.group-elevations').getByText('树正群海',{exact:true}));
    }
    const first=await checkView('jiuzhai-shuzheng',420,54);
    assert.equal(first.yaw,overview.yaw);
    await next('jiuzhai-rhinoceros',420,54,first);
    await page.evaluate(()=>history.back());
    assert.deepEqual(await checkView('jiuzhai-shuzheng',420,54),first);
    await route('#place=milk');
    const milk=await checkView('milk',435,54);
    assert.ok(Math.abs(milk.yaw)>.2,'Need a non-north bearing to check the second basin');
    await next('yading-five-color',435,54,milk);
    await page.evaluate(()=>history.back());
    assert.deepEqual(await checkView('milk',435,54),milk);
    await route('#place=tiger');
    await checkView('tiger',225,45);

    await click('.head [data-mode=places]');
    await click('#atlas-explore [data-kind=lake]');
    const input=page.locator('#atlas-explore input');
    await input.fill('长海');
    await click('#atlas-explore [data-destination=long-lake]');
    const lake=await checkView('long-lake',165,49);
    await next('jiuzhai-five-color',1050,59,lake);
    await read();
    await click('#ha-place-facts .trip-article');
    const article=page.locator('#ha-column-view');
    await article.waitFor();
    if(mobile&&!await page.locator('[data-long-read]').count())await click('.journal-tools button:last-child');
    const returnLink=article.locator('#ha-column-body [data-trip-target=jiuzhai-shuzheng]');
    await returnLink.scrollIntoViewIfNeeded();
    const scroll=await article.evaluate(e=>e.scrollTop);
    await activate(returnLink);
    await checkView('jiuzhai-shuzheng',420,54);
    await click(mobile?'.mobile-place-rail [data-place-directory]':'[data-place-return]');
    await article.waitFor();
    await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,scroll);
    await click('.head [data-mode=places]');
    assert.equal(await input.inputValue(),'长海');
    assert.equal(await page.locator('#atlas-explore [data-kind=lake]').getAttribute('aria-pressed'),'true');
    await click('#atlas-explore [data-dismiss]');
    assert.ok(await canvas.evaluate(c=>document.querySelector('#ha-scene>canvas')===c));
    for(const [id,zoom,angle] of [['lenggacuo',730,59],['panyang-lake',650,58],['genie-eye',855,58]]){
      await route(id==='genie-eye'?'#group=genie-south&member=genie-eye&detail=1':'#place='+id);
      await checkView(id,zoom,angle);
      assert.ok(await page.locator('.closeup-anchor').evaluate(node=>node.offsetWidth<=38&&getComputedStyle(node).clipPath.startsWith('polygon')));
    }
    // The two views share one physical tile. A loaded tile alone cannot prove the camera moved.
    await route('#place=cuopu-lake');
    const cuopu=await checkView('cuopu-lake',246,50);
    await read();
    await click('#ha-place-facts [data-trip-target="cuopu-sisters"]');
    await page.waitForFunction(()=>location.hash==='#place=cuopu-sisters'&&
      document.querySelector('#ha-scene>canvas').dataset.cameraZoom==='690.000');
    const sisters=await checkView('cuopu-lake',690,62);
    assert.ok(Math.hypot(sisters.u-cuopu.u,sisters.v-cuopu.v)>.0002);
    assert.match(await page.locator('#ha-grid').textContent(),/姊妹湖/);
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>location.hash==='#place=cuopu-lake'&&
      document.querySelector('#ha-scene>canvas').dataset.cameraZoom==='246.000');
    assert.deepEqual(await checkView('cuopu-lake',246,50),cuopu);
    assert.deepEqual(errors,[]);
    console.log(width+'px: group focus, Shuzheng, Yading, Tiger, Zechawa, article return and search passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [360,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
