const {checkImageDecode,checkViewport}=require('./check-interaction.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const {checkWebArgs}=require('./atlas-web.cjs');
const base=checkWebArgs(process.argv.slice(2));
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
  const checkPhoto=async (label,kind)=>{
    const facts=page.locator('#ha-place-facts');
    await facts.waitFor();
    assert.equal(await facts.locator('[data-reference-role]').count(),0,label);
    if(kind==='embedded'||label==='siguniang'||label==='maobiliang'){
      assert.equal(await facts.locator('figure.photo').count(),1,label);
      const image=facts.locator('figure.photo img');
      await image.scrollIntoViewIfNeeded();
      await checkImageDecode(image,30000);
      assert.ok((await image.getAttribute('alt')).includes(label==='maobiliang'?'猫鼻梁':label==='siguniang'?'幺妹峰':'双桥沟'));
      if(label==='maobiliang')assert.equal(await facts.locator('[data-photo-kind=observation] img').count(),1);
    }else{
      assert.equal(await facts.locator('figure.photo').count(),0,label);
    }
    if(label==='siguniang'||label==='maobiliang'){
      const role=label==='siguniang'?'place':'observation';
      assert.equal(await page.locator('#ha-knowledge [data-reference-role="'+role+'"]').count(),0,'Retired '+label);
    }
    if(kind!=='embedded'){
      const links=page.locator('#ha-knowledge .article-references .external-photo-list li > a[data-reference-role="'+kind+'"]');
      assert.ok(await links.count(),label);
      assert.ok((await links.first().textContent()).includes(label==='maobiliang'?'猫鼻梁':label==='siguniang'?'幺妹峰':'长坪沟'));
    }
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
    await checkPhoto('siguniang','embedded');
    assert.match(await page.locator('#ha-title').textContent(),/幺妹峰/);
    await page.evaluate(()=>document.fonts.ready);
    await panel.locator('[data-trip-target=maobiliang]').evaluate(n=>n.scrollIntoView({block:'start'}));
    // Capture the actual click position after any browser focus scrolling.
    await panel.evaluate(n=>n.addEventListener('click',()=>window.departureTop=n.scrollTop,{capture:true,once:true}));
    await trip('maobiliang','place=maobiliang');
    assert.equal(await panel.evaluate(n=>n.scrollTop),0);
    await page.locator('.viewpoint-graphic').waitFor();
    await checkPhoto('maobiliang','place');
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
    await checkPhoto('siguniang-changping','place');
    await trip('shuangqiao','place=shuangqiao');
    await checkPhoto('shuangqiao','embedded');
    await page.goBack();
    await route('member=siguniang-changping');
    await page.goBack();
    await route('place=siguniang');
    await read();
    await page.locator('#ha-place-facts .trip-article').click();
    await route('article=siguniang-ridge');
    await page.locator('#ha-column-body').waitFor();
    assert.match(await page.locator('#ha-column-title').textContent(),/幺妹峰/);
    assert.equal(await page.locator('#ha-column-section-1 [data-reference-role]').count(),0);
    const ridge=page.locator('#ha-column-source .external-photo-list a:has(small[data-section="1"][data-reference-role=observation])');
    assert.equal(await ridge.count(),0,'Failed source must also disappear from the article');
    assert.equal(await page.locator('#ha-column-source small[data-section="3"][data-reference-role=place]').count(),1);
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
  const browser=await launchAtlasBrowser();
  try{for(const width of [360,1378])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
