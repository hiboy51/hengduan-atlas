// Pause the real responses halfway. No timers fake a byte count on the page.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8890/';
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.addInitScript(legacy=>{
      if(legacy) Object.defineProperty(window,'DecompressionStream',{value:undefined});
      const fetchNative=window.fetch;
      const attempts={};
      window.fetch=async(path,...rest)=>{
        const result=await fetchNative(path,...rest);
        if(!/overview-.*\.bin|core-(five-flower-lake|yala)-.*\.json/.test(path)) return result;
        if(attempts[path]) return result;
        attempts[path]=true;
        const bytes=new Uint8Array(await result.arrayBuffer());
        const half=Math.floor(bytes.length/2);
        return new Response(new ReadableStream({
          start(controller){
            controller.enqueue(bytes.subarray(0,half));
            window.resumeTestStream=ok=>{
              if(!ok) return controller.error(new Error('Test stream interrupted'));
              controller.enqueue(bytes.subarray(half));
              controller.close();
            };
          }
        }));
      };
    },!mobile);
    const resume=ok=>page.evaluate(ok=>window.resumeTestStream(ok),ok);
    await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit'});
    await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.waitForFunction(()=>document.querySelector('.atlas-loading-progress')?.value>=49);
    assert.ok(await page.locator('.atlas-loading-percent').innerText().then(text=>/^(49|50)%$/.test(text)));
    assert.equal(await page.locator('.atlas').evaluate(n=>n.inert),true);
    await resume(true);
    const canvas=page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas');
    await canvas.waitFor();
    const packs=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name).filter(n=>n.endsWith('.bin')));
    assert.equal(packs.length,1);
    assert.equal(packs[0].includes('overview-raw-'),!mobile);
    const notice=page.locator('#ha-layer-load');
    const change=id=>page.evaluate(id=>location.hash=id,id);
    const stalled=()=>page.waitForFunction(()=>{
      const m=document.querySelector('#ha-layer-load');
      const value=m.querySelector('progress').value;
      return !m.hidden&&value>=49&&value<=50;
    });
    await change('place=five-flower-lake');
    await stalled();
    assert.equal(await notice.locator('b').innerText(),'载入高清影像');
    await resume(false);
    const retry=notice.locator('button');
    await retry.waitFor();
    const before=await page.evaluate(()=>history.state.atlas.camera);
    if(mobile)await retry.tap();else await retry.click();
    await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas').dataset.core==='core-five-flower-lake');
    assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),before);
    assert.ok(await notice.isHidden());
    await change('place=yala');
    await stalled();
    await change('story=overview');
    await notice.waitFor({state:'hidden'});
    await resume(false);
    await page.waitForFunction(()=>document.querySelector('#ha-scene').dataset.model==='true');
    assert.ok(await notice.isHidden());
    assert.deepEqual(errors,[]);
    console.log(width,'cover, byte counts, interrupted transfer, retry and obsolete layer passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const width of [320,761])await check(browser,width);
    const page=await browser.newPage();
    await page.route('**/tiles/overview-*.bin',route=>route.abort(),{times:1});
    await page.goto(new URL('#group=bipeng',base).href);
    await page.locator('.atlas-loading-retry').click();
    await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas')?.dataset.imagery==='close-bipeng');
    assert.ok(page.url().endsWith('#group=bipeng'));
    console.log('Cover retry retained the deep link');
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
