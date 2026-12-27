// Compare a legacy group focus, actual close-ups and article returns on the same map.
const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pressFrom,checkViewport}=require('./check-interaction.cjs');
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
    assert.equal(await page.locator('.closeup-anchor.small-water:visible').count(),1);
    await read();
    await click('#ha-place-facts .trip-article');
    const article=page.locator('#ha-column-view');
    await article.waitFor();
    if(mobile&&!await page.locator('[data-long-read]').count())await click('.journal-tools button:last-child');
    const fromArticle=async link=>{
      await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const {scroll,depth}=await pressFrom(link,mobile,'#ha-column-view');
      assert.ok(scroll>0,'Need a scrolled article for the return test');
      await page.waitForFunction(depth=>history.state.atlas.depth===depth+1,depth);
      return scroll;
    };
    const restored=async(id,y)=>page.waitForFunction(({id,y,mobile})=>history.state.atlas.article===id&&
      location.hash==='#topic=wetlands&article='+id&&!document.querySelector('#ha-column-view').hidden&&
      document.querySelector('#hengduan-atlas').hasAttribute('data-long-read')===mobile&&
      Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,{id,y,mobile});
    assert.equal(new URL(page.url()).hash,'#topic=wetlands&article=lakes-and-pools');
    const poolY=await fromArticle(article.locator('#ha-column-section-1 [data-trip-target=huanglong-five-color]'));
    await checkView('huanglong-five-color',630,57);
    assert.equal(await page.locator('.closeup-anchor.small-water:visible').count(),1);
    await click('[data-primary-back]:visible');
    await restored('lakes-and-pools',poolY);
    const lakeY=await fromArticle(article.locator('#ha-column-section-3 [data-trip-target=long-lake]'));
    await checkView('long-lake',165,49);
    assert.equal(new URL(page.url()).hash,'#place=long-lake');
    assert.equal(await page.evaluate(()=>history.state.atlas.map.place),'long-lake');
    await click('[data-primary-back]:visible');
    await restored('lakes-and-pools',lakeY);
    // The three-lake colour survey now lives in the related Five Flower Lake article.
    const relatedY=await fromArticle(article.locator('#ha-column-related-articles a[href$="article=five-flower-water"]'));
    await restored('five-flower-water',0);
    const scroll=await fromArticle(article.locator('#ha-column-section-3 [data-trip-target=jiuzhai-shuzheng]'));
    await checkView('jiuzhai-shuzheng',420,54);
    assert.equal(new URL(page.url()).hash,'#group=jiuzhai&member=jiuzhai-shuzheng&detail=1');
    assert.equal(await page.evaluate(()=>history.state.atlas.map.groupMember),'jiuzhai-shuzheng');
    await click(mobile?'.mobile-place-rail [data-place-directory]':'[data-place-return]');
    await restored('five-flower-water',scroll);
    await click('.journal-tools [data-primary-back]');
    await restored('lakes-and-pools',relatedY);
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
    // A short pan should survive the article jump. A long one must not strand the pin offscreen.
    const pin=page.locator('.closeup-anchor');
    const cdp=mobile?await page.context().newCDPSession(page):null;
    for(const offscreen of [false,true]){
      if(mobile&&await page.locator('button[data-mobile-view=map]').getAttribute('aria-pressed')!=='true')
        await click('button[data-mobile-view=map]');
      const before=await pose();
      const box=await canvas.boundingBox();
      const x=ratio=>box.x+box.width*ratio,y=box.y+box.height/2;
      const end=offscreen ? .12 : .73;
      if(mobile){
        const touch=(type,r)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:r?
          [{id:1,x:x(r),y:y-40},{id:2,x:x(r),y:y+40}]:[]});
        await touch('touchStart',.85);
        for(let i=1;i<=5;i++)await touch('touchMove',.85+(end-.85)*i/5);
        await touch('touchEnd');
      }else{
        await page.mouse.move(x(.85),y);
        await page.mouse.down({button:'right'});
        await page.mouse.move(x(end),y,{steps:5});
        await page.mouse.up({button:'right'});
      }
      await page.waitForFunction(before=>Math.hypot(history.state.atlas.camera.u-before.u,
        history.state.atlas.camera.v-before.v)>.00004,before);
      if(offscreen)await page.locator('.closeup-anchor[hidden]').waitFor({state:'attached'});
      else await pin.waitFor();
      await read();
      await click('#ha-place-facts .trip-article');
      await article.waitFor();
      const panned=await pose();
      if(mobile)await click('.journal-tools button:last-child');
      const link=article.locator('#ha-column-section-1 [data-trip-target=cuopu-sisters]');
      const savedScroll=await fromArticle(link);
      await page.waitForFunction(()=>location.hash==='#place=cuopu-sisters');
      const returned=await pose();
      if(offscreen){
        assert.notDeepEqual(returned,panned,width+'px: article kept the pin offscreen');
        assert.ok(Math.abs(returned.yaw-panned.yaw)<.001,'Refocus changed the incoming bearing');
      }else assert.deepEqual(returned,panned,'Visible pin should keep the reader’s camera');
      await pin.waitFor();
      assert.ok(await pin.evaluate(node=>{
        const r=node.getBoundingClientRect();
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===document.querySelector('#ha-scene>canvas');
      }),'The pin must land on unobstructed terrain');
      await click(mobile?'.mobile-place-rail [data-place-directory]':'[data-place-return]');
      await article.waitFor();
      await page.waitForFunction(y=>location.hash.includes('article=cuopu-sisters')&&
        Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,savedScroll);
      await click('.journal-tools [data-primary-back]');
      await page.waitForFunction(()=>location.hash==='#place=cuopu-sisters');
      assert.deepEqual(await pose(),panned,'Second back should restore the panned camera');
      console.log(width+'px: Cuopu Sisters '+(offscreen?'refocused':'kept camera')+', restored scroll '+savedScroll+'px and pan');
    }
    await page.evaluate(()=>history.back());
    await page.waitForFunction(()=>location.hash==='#place=cuopu-lake'&&
      document.querySelector('#ha-scene>canvas').dataset.cameraZoom==='246.000');
    assert.deepEqual(await checkView('cuopu-lake',246,50),cuopu);
    assert.deepEqual(errors,[]);
    console.log(width+'px: group focus, Shuzheng, Yading, Tiger, Zechawa, article return, search and Cuopu Sisters refocus passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [360,1378])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
