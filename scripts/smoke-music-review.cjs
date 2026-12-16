const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8890/listen/';
async function compare(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:840},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  const playing=(from,to)=>page.waitForFunction(([from,to])=>{
    return player?.source?.loop&&offset>from&&offset<to&&context.state==='running';
  },[from,to]);
  try{
    await page.goto(base);
    assert.ok(await page.evaluate(()=>!context&&!player&&!active&&document.body.scrollWidth<=innerWidth));
    assert.equal(await page.locator('[data-id],a[href="previous.html"],select').count(),0);
    assert.equal(await page.locator('#save').getAttribute('href'),'river.mp3');
    assert.equal(await page.locator('#save').getAttribute('download'),'江源.mp3');
    assert.equal(new URL(page.url()).search,'');
    await page.screenshot({path:'dist/audition-'+width+'.jpg',fullPage:true,quality:88});
    if(mobile){
      await page.setViewportSize({width:320,height:740});
      await page.evaluate(()=>document.documentElement.style.fontSize='150%');
      assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('button')].every(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1)));
      await page.evaluate(()=>document.documentElement.style.fontSize='');
      await page.setViewportSize({width,height:840});
    }
    const before=page.locator('[data-mix=before]'),after=page.locator('[data-mix=after]');
    await before.click();
    await page.waitForFunction(()=>document.querySelector('progress').value>.65);
    await after.click();
    await page.waitForFunction(()=>sources[0].level.gain.value<.01&&sources[1].level.gain.value>.99);
    assert.ok(await page.evaluate(()=>document.querySelector('progress').value>.65&&!player));
    if(mobile){
      await page.waitForFunction(()=>document.querySelector('progress').value>12);
      assert.match(await page.locator('#gesture').textContent(),/回看地图/);
      await page.waitForFunction(()=>!active);
    }else{
      await after.click();
      assert.equal(await page.evaluate(()=>sources.length),0);
    }

    // Changing to the loop during comparison must stop the baked mix.
    await after.click();
    await page.getByRole('button',{name:/听循环衔接/}).click();
    await playing(115,119);
    assert.equal(await page.evaluate(()=>sources.length),0);
    assert.equal(await page.evaluate(()=>player.source.buffer.duration),120);
    assert.equal(await page.locator('[data-cue]').count(),7);
    for(const btn of await page.locator('[data-cue]').all())await btn.click();
    await page.waitForFunction(()=>{
      const data=new Float32Array(mix.meter.fftSize);
      mix.meter.getFloatTimeDomainData(data);
      return data.some(sample=>Math.abs(sample)>.005);
    });
    await playing(0,4);
    await page.getByRole('button',{name:'暂停'}).click();
    assert.ok(await page.evaluate(()=>!player));
    await page.locator('[data-cue=tap]').click();
    assert.ok(await page.evaluate(()=>!player&&!active),'solo cue should not resume music');
    // One gesture from silence, including a seek while the player is paused.
    const graph=page.locator('input');
    if(mobile)await graph.tap();
    else await graph.click();
    await playing(58,64);
    await graph.press('Home');
    await playing(0,4);
    await page.getByRole('button',{name:'暂停'}).click();
    await page.getByRole('button',{name:'播放'}).click();
    await playing(0,5);
    await before.click();
    await page.waitForFunction(()=>!player&&sources.length===2);
    await page.locator('#map').click();
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    assert.equal(await page.locator('#ha-sound select,#ha-score').count(),0);
    assert.equal(await page.locator('#ha-sound [data-sound][aria-checked=false]').count(),2);
    assert.equal(new URL(page.url()).search,'');
    assert.equal(new URL(page.url()).hash,'#group=gongga');
    await page.locator('#ha-sound-toggle').click();
    await page.screenshot({path:'dist/audition-map-'+width+'.jpg',quality:85});
    assert.deepEqual(errors,[]);
    console.log('Music comparison, loop seam, cue preview and Gongga passed',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const width of [360,1350])await compare(browser,width);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
