// A ridge segment is a destination even when no separate satellite scene exists.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]||'http://127.0.0.1:8890/');
const parent='#story=overview&range=nu',segment=parent+'&segment=biluo';
async function check(browser,mobile,flat){
  const width=mobile?390:1378;
  const p=await browser.newPage({viewport:{width,height:mobile?844:950},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(18000);
  const press=selector=>p.locator(selector)[mobile?'tap':'click']();
  const at=hash=>p.waitForFunction(h=>location.hash===h&&history.state?.atlas?.route===h,hash);
  const ready=async hash=>{
    await p.goto(new URL(hash,base).href);
    await p.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    await at(hash);
  };
  try{
    await ready(parent);
    const canvas=p.locator('#ha-scene>canvas');
    assert.equal(await canvas.getAttribute('data-mode'),flat?'relief':'webgl');
    const before=await p.evaluate(()=>{
      window.originalMap=document.querySelector('#ha-scene>canvas');
      return {pose:history.state.atlas.camera,depth:history.state.atlas.depth};
    });
    const rivers=p.locator('.range-labels .focus-river:visible');
    const originalRivers=await rivers.evaluateAll(nodes=>nodes.map(n=>n.style.transform));
    await press('.map-anchor[aria-label="聚焦碧罗雪山一带"]');
    await at(segment);
    await p.locator('.map-anchor[aria-current=location]').waitFor();
    assert.equal(await p.locator('#ha-title').textContent(),'碧罗雪山');
    assert.equal(await p.evaluate(()=>history.state.atlas.depth),before.depth+1);
    assert.equal(await p.evaluate(()=>window.originalMap===document.querySelector('#ha-scene>canvas')),true);
    assert.match(await p.locator('[data-nav-overview]').innerText(),/回怒山/);
    assert.deepEqual((await rivers.allTextContents()).sort(),['怒江','澜沧江'].sort());
    assert.notDeepEqual(await rivers.evaluateAll(nodes=>nodes.map(n=>n.style.transform)),originalRivers);
    if(mobile)await press('button[data-mobile-view=reading]');
    await p.locator('#ha-knowledge').waitFor();
    assert.match(await p.locator('#ha-knowledge').innerText(),/卡瓦格博/);
    await press('[data-nav-overview]');
    await at(parent);
    assert.deepEqual(await p.evaluate(()=>history.state.atlas.camera),before.pose);
    await p.goForward({waitUntil:'commit'});
    await at(segment);
    await p.locator('#ha-title').waitFor();
    await press('#ha-action');
    await at('#place=kawagebo');
    await p.goBack({waitUntil:'commit'});
    await at(segment);
    assert.equal(await p.locator('#ha-title').textContent(),'碧罗雪山');
    const deep=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
    try{
      await deep.goto(new URL(segment,base).href);
      await deep.waitForSelector('.map-anchor[aria-current=location]');
      await deep.locator('[data-nav-overview]').click();
      await deep.waitForURL(url=>url.hash===parent);
      assert.equal(await deep.evaluate(()=>history.state.atlas.depth),0);
    }finally{await deep.close()}
    assert.deepEqual(errors,[]);
    console.log(width,flat?'2D':'WebGL','Biluo selection, river framing, reading, history and shared link passed');
  }finally{await p.close()}
}
(async()=>{
  for(const flat of [false,true]){
    const browser=await chromium.launch({args:flat?['--disable-webgl']:['--enable-unsafe-swiftshader','--use-angle=swiftshader']});
    try{for(const mobile of [true,false]) await check(browser,mobile,flat)}
    finally{await browser.close()}
  }
})().catch(e=>{console.error(e);process.exitCode=1});
