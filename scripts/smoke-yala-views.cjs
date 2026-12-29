const {checkImageDecode,checkViewport}=require('./check-interaction.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const {checkWebArgs}=require('./atlas-web.cjs');
const base=checkWebArgs(process.argv.slice(2));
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
    const reading=page.locator('button[data-mobile-view=reading]');
    if(mobile&&await reading.getAttribute('aria-pressed')!=='true')await reading.click();
    const panel=page.locator('#ha-reading-panel');
    const view=panel.locator('.viewpoint-reading');
    await view.waitFor();
    const station=id==='yuzixi'?'鱼子西':'格底拉姆';
    const next=id==='yuzixi'?'ge-di-la-mu':'yuzixi';
    assert.ok((await page.locator('#ha-title').textContent()).includes(station),id);
    const photos=panel.locator('figure.landmark-photo');
    assert.equal(await photos.count(),id==='yuzixi'?2:0,id);
    if(id==='yuzixi'){
      for(const [kind,feature] of [['place',/秋千/],['observation',/雅拉/]]){
        const image=panel.locator('figure[data-photo-kind="'+kind+'"] img');
        await image.scrollIntoViewIfNeeded();
        await checkImageDecode(image,30000);
        assert.match(await image.getAttribute('alt'),feature);
      }
    }
    for(const role of ['place','observation']){
      const link=panel.locator('.external-photo-list a[data-reference-role="'+role+'"]');
      if(id==='ge-di-la-mu'){
        if(role==='observation'){
          assert.equal(await link.count(),0,id+' withdrawn view');
          continue;
        }
        assert.equal(await panel.locator('#ha-place-facts .reader-photos a[data-reader=page]').count(),1);
        assert.match(await link.getAttribute('href'),/^https:\/\/nightchina\.net\//);
      }
      assert.equal(await link.count(),1,id);
      assert.equal(await link.getAttribute('target'),'_blank');
      assert.match(await link.textContent(),/20[0-9]{2}-/);
    }
    assert.match(await view.locator('p').first().textContent(),/雅拉/);
    assert.match(await view.locator('.sight-distance-reading').textContent(),/直线.*地形示意/);
    assert.equal(await view.locator('a[href="#place=yala"]').count(),1);
    assert.equal(await panel.locator('[data-trip-target="'+next+'"]').count(),1);
    assert.ok(await panel.evaluate(n=>n.scrollWidth<=n.clientWidth+1));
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
  const browser=await launchAtlasBrowser();
  try{for(const width of [320,1378])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
