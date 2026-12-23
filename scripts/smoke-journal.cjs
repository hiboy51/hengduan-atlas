const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const library=require('node:vm').runInNewContext(require('node:fs').readFileSync('content/column-library.js','utf8')+'\ncolumnLibrary');
const references=require('node:vm').runInNewContext(require('node:fs').readFileSync('content/external-landmark-photos.js','utf8')+'\nlandmarkExternalPhotos');
const base=process.argv[2]||'http://127.0.0.1:8890/';

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
  const view=page.locator('#ha-column-view');
  let count=0;
  for(const [topic,{articles}] of Object.entries(library))for(const {id,title,areaChart,fieldPhotos,fieldReferences} of articles){
    await page.evaluate(hash=>location.hash=hash,'topic='+topic+'&article='+id);
    await page.waitForFunction(title=>document.querySelector('#ha-column-title').textContent===title,title);
    if(mobile&&!await page.locator('[data-long-read]').count())await page.locator('.journal-tools button:last-child').click();
    await view.waitFor();
    for(const img of await view.locator('.photo img').all()){
      await img.scrollIntoViewIfNeeded();
      await img.evaluate(el=>el.decode());
    }
    assert.ok(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1),id);
    assert.equal(await view.locator('.field-photo img').count(),Object.keys(fieldPhotos||{}).length||0,id);
    for(const [section,[place,role]] of Object.entries(fieldReferences||{})){
      const photos=references[place].filter(photo=>photo.role===role);
      assert.ok(photos.length,id+' '+place);
      const links=view.locator('#ha-column-section-'+section+' .external-photo-list a');
      assert.deepEqual(await links.evaluateAll(items=>items.map(a=>a.getAttribute('href'))),Array.from(photos,p=>p.url));
      for(const [index,photo] of photos.entries()){
        const link=links.nth(index);
        assert.equal(await link.getAttribute('target'),'_blank');
        assert.ok((await link.textContent()).includes(photo.source+' · '+photo.takenOn.replace('/',' 至 ')));
      }
    }
    if(areaChart){
      assert.equal(await view.locator('.area-track').count(),2);
      assert.match(await view.locator('.ice-area').textContent(),/1.38 ± 0.06/);
    }
    if(areaChart||fieldPhotos){
      const figure=view.locator(areaChart?'.ice-area':'.field-photo').first();
      await figure.evaluate(el=>el.scrollIntoView({block:'center'}));
      await page.screenshot({path:'dist/'+id+width+'.jpg',quality:88});
    }
    if(id==='how-to-read-snowline'){
      const link=view.locator('#ha-column-body [data-trip-target=hailuo]');
      await link.scrollIntoViewIfNeeded();
      const y=await view.evaluate(el=>el.scrollTop);
      await link.click();
      await page.locator(mobile?'.mobile-place-rail [data-place-directory]':'[data-place-return]').click();
      await view.waitFor();
      await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,y);
    }
    count++;
  }
  assert.deepEqual(errors,[]);
  console.log(width,count,'articles passed');
  await page.close();
}

(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [390,1350,320])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
