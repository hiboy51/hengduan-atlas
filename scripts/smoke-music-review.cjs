const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8890/listen/';
async function compare(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:840},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(16000);
  const section=async(name,from)=>{
    await page.waitForFunction(([name,from])=>{
      const player=document.querySelector('audio');
      return document.querySelector('[aria-pressed=true]').dataset.id===name&&
        !player.paused&&player.currentTime>from&&player.currentTime<from+4;
    },[name,from]);
  };
  try{
    await page.goto(base);
    await page.waitForFunction(()=>document.querySelector('audio').readyState>=2);
    assert.ok(await page.evaluate(()=>document.querySelector('audio').paused&&document.body.scrollWidth<=innerWidth));
    await page.screenshot({path:'dist/audition-'+width+'.jpg',fullPage:true,quality:88});
    const before=page.locator('[data-mix=before]'),after=page.locator('[data-mix=after]');
    await before.click();
    await page.waitForFunction(()=>document.querySelector('progress').value>.65);
    await after.click();
    await page.waitForFunction(()=>sources[0].level.gain.value<.01&&sources[1].level.gain.value>.99);
    assert.ok(await page.evaluate(()=>document.querySelector('progress').value>.65&&document.querySelector('audio').paused));
    if(mobile){
      await page.waitForFunction(()=>document.querySelector('progress').value>13.7);
      assert.match(await page.locator('#gesture').textContent(),/回看地图/);
      await page.waitForFunction(()=>!active);
    }else{
      await after.click();
      assert.equal(await page.evaluate(()=>sources.length),0);
    }
    await after.click();
    await page.getByRole('button',{name:/高潮/}).click();
    await section('river',65);
    assert.equal(await page.evaluate(()=>sources.length),0);
    assert.equal(await page.locator('[data-cue]').count(),8);
    for(const btn of await page.locator('[data-cue]').all())await btn.click();
    assert.equal(await page.evaluate(()=>context.state),'running');
    assert.ok(await page.evaluate(()=>{
      const data=new Float32Array(mix.music.fftSize);
      mix.music.getFloatTimeDomainData(data);
      return data.some(sample=>Math.abs(sample)>.005);
    }),'music should reach the mixer');
    await page.locator('[data-id=pass]').click();
    await section('pass',71);
    assert.equal(new URL(page.url()).searchParams.get('score'),'pass');
    await page.locator('[data-id=ridges-v3]').click();
    await section('ridges-v3',60);
    await page.getByRole('button',{name:'暂停'}).click();
    await page.locator('[data-id=river]').click();
    await page.waitForFunction(()=>document.querySelector('audio').paused&&Math.round(document.querySelector('audio').currentTime)===65);
    await page.locator('input').focus();
    await page.keyboard.press('Home');
    await page.getByRole('button',{name:'播放'}).click();
    await section('river',0);
    await page.locator('#map').click();
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    await page.locator('#ha-sound-toggle').click();
    assert.equal(await page.locator('#ha-score').inputValue(),'river');
    assert.equal(await page.locator('[data-sound=music]').getAttribute('aria-checked'),'false');
    assert.equal(new URL(page.url()).hash,'#group=gongga');
    await page.screenshot({path:'dist/audition-map-'+width+'.jpg',quality:85});
    assert.deepEqual(errors,[]);
    console.log('Music comparison and Gongga passed',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const width of [360,1350])await compare(browser,width);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
