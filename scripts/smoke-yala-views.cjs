const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8890/';
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:840},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(16000);
  const external=[],errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)external.push(r.url())});
  const read=async id=>{
    await page.waitForFunction(id=>new URLSearchParams(location.hash.slice(1)).get('place')===id,id);
    await page.locator('.viewpoint-graphic .sight-distance').waitFor();
    if(mobile)await page.locator('button[data-mobile-view=reading]').click();
    const panel=page.locator('#ha-reading-panel');
    const photos=panel.locator('.external-photo-list a');
    await photos.first().waitFor();
    assert.deepEqual(await photos.evaluateAll(links=>links.map(a=>[a.dataset.referenceRole,a.target])),[['observation','_blank'],['place','_blank']]);
    assert.match(await photos.first().innerText(),/雅拉/);
    assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
    assert.equal(await panel.locator('.external-photo-list img,.external-photo-list iframe').count(),0);
    await panel.screenshot({path:'dist/'+id+'-'+width+'.jpg'});
  };
  try{
    await page.goto(new URL('#place=yuzixi',base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const canvas=await page.locator('#ha-scene>canvas').elementHandle();
    await read('yuzixi');
    await page.locator('#ha-place-facts [data-trip-target=ge-di-la-mu]').click();
    await read('ge-di-la-mu');
    await page.locator('#ha-place-facts [data-trip-target=yuzixi]').click();
    await read('yuzixi');
    await page.goBack();
    await read('ge-di-la-mu');
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(external,[]);
    assert.deepEqual(errors,[]);
    console.log(width,'passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [320,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
