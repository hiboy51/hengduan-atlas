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
    if(mobile)await page.locator('button[data-mobile-view=reading]').click();
    await page.locator('#ha-reading-panel').waitFor();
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
    await panel.locator('.landmark-photo img').evaluate(n=>n.decode());
    await page.evaluate(()=>document.fonts.ready);
    await page.locator('[data-trip-target=maobiliang]').evaluate(n=>n.scrollIntoView({block:'center'}));
    // Capture the actual click position after any browser focus scrolling.
    await panel.evaluate(n=>n.addEventListener('click',()=>window.departureTop=n.scrollTop,{capture:true,once:true}));
    await trip('maobiliang','place=maobiliang');
    assert.equal(await panel.evaluate(n=>n.scrollTop),0);
    await page.locator('.viewpoint-graphic').waitFor();
    const link=page.locator('.external-photo-list a[data-reference-role=observation]');
    assert.match(await link.innerText(),/幺妹峰.*帽子云/);
    assert.equal(await link.getAttribute('target'),'_blank');
    assert.ok(await link.evaluate(a=>a.closest('aside').nextElementSibling.dataset.photoKind==='place'));
    await page.locator('#ha-reading-panel').screenshot({path:'dist/maobiliang-'+width+'.jpg'});
    await page.goBack();
    await route('place=siguniang');
    await read();
    const previous=await page.evaluate(()=>window.departureTop);
    assert.ok(previous>0);
    await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-reading-panel').scrollTop-y)<2,previous);
    await trip('siguniang-changping','member=siguniang-changping');
    await trip('shuangqiao','place=shuangqiao');
    await page.goBack();
    await route('member=siguniang-changping');
    await page.goBack();
    await route('place=siguniang');
    await read();
    await page.locator('#ha-place-facts .trip-article').click();
    await route('article=mountain-biodiversity');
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
