const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8890/';
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:850},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(14000);
  const errors=[],external=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)external.push(r.url())});
  const route=value=>page.waitForFunction(value=>location.hash.includes(value),value);
  const read=async()=>{
    const reading=page.locator('button[data-mobile-view=reading]');
    if(mobile&&await reading.getAttribute('aria-pressed')!=='true')await reading.click();
    await page.locator('#ha-reading-panel').waitFor();
  };
  const withoutPhoto=async label=>{
    const facts=page.locator('#ha-place-facts');
    await facts.waitFor();
    assert.equal(await facts.locator('figure.photo,.external-photo-references,.external-photo-list').count(),0,label);
    assert.ok((await facts.locator('#ha-description').textContent()).trim(),label+' description');
  };
  const trip=async(id,hash)=>{
    await page.locator('#ha-place-facts [data-trip-target="'+id+'"]').click();
    await route(hash);
    await read();
  };
  try{
    await page.goto(new URL('#place=siguniang',base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const canvas=await page.locator('#ha-scene>canvas').elementHandle();
    await read();
    const panel=page.locator('#ha-reading-panel');
    await withoutPhoto('siguniang');
    assert.match(await page.locator('#ha-title').textContent(),/幺妹峰/);
    await page.evaluate(()=>document.fonts.ready);
    await panel.locator('[data-trip-target=maobiliang]').evaluate(n=>n.scrollIntoView({block:'start'}));
    // Capture the actual click position after any browser focus scrolling.
    await panel.evaluate(n=>n.addEventListener('click',()=>window.departureTop=n.scrollTop,{capture:true,once:true}));
    await trip('maobiliang','place=maobiliang');
    assert.equal(await panel.evaluate(n=>n.scrollTop),0);
    await page.locator('.viewpoint-graphic').waitFor();
    await withoutPhoto('maobiliang');
    const view=panel.locator('.viewpoint-reading');
    await view.waitFor();
    assert.match(await page.locator('#ha-title').textContent(),/猫鼻梁/);
    assert.match(await view.locator('p').first().textContent(),/幺妹峰/);
    assert.match(await view.locator('.sight-distance-reading').textContent(),/直线.*地形示意/);
    assert.equal(await view.locator('a[href="#place=siguniang"]').count(),1);
    assert.equal(await panel.locator('[data-trip-target=siguniang-changping]').count(),1);
    await page.locator('#ha-reading-panel').screenshot({path:'dist/maobiliang-'+width+'.jpg'});
    await page.goBack();
    await route('place=siguniang');
    await read();
    const previous=await page.evaluate(()=>window.departureTop);
    // A shorter article can now fit on the desktop without scrolling.
    const range=await panel.evaluate(n=>n.scrollHeight-n.clientHeight);
    assert.ok(previous>0||range<=1,'Exercise restoration when the panel scrolls');
    await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-reading-panel').scrollTop-y)<2,previous);
    await trip('siguniang-changping','member=siguniang-changping');
    await withoutPhoto('siguniang-changping');
    await trip('shuangqiao','place=shuangqiao');
    await withoutPhoto('shuangqiao');
    await page.goBack();
    await route('member=siguniang-changping');
    await page.goBack();
    await route('place=siguniang');
    await read();
    await page.locator('#ha-place-facts .trip-article').click();
    await route('article=siguniang-ridge');
    await page.locator('#ha-column-body').waitFor();
    assert.match(await page.locator('#ha-column-title').textContent(),/幺妹峰/);
    assert.equal(await page.locator('#ha-column-body figure.photo,#ha-column-cover figure.photo').count(),0);
    assert.equal(await page.locator('#ha-column-body [data-trip-target=maobiliang]').count(),1);
    await page.goBack();
    await route('place=siguniang');
    await page.locator('.head [data-mode=places]').click();
    await page.locator('#atlas-explore input').fill('maobiliang');
    await page.locator('#atlas-explore [data-destination=maobiliang]').waitFor();
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('Passed',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [360,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
