// python3 scripts/build.py && node design/v019/compare.cjs [0.18 screenshot directory]
// If the original dist/v019 is missing, run build.py and design/v019/capture.cjs
// in a separate 0.18 checkout (b7ea9f1) and pass its dist/v019 path here.
// The original capture writes to dist/v019, so never run it on the newer build.
const {launchAtlasBrowser}=require('../../scripts/atlas-browser.cjs');
const assert=require('node:assert/strict');
const {copyFileSync,mkdirSync,readFileSync,writeFileSync}=require('node:fs');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const photos=require('../../data/imagery/landmark-photos.json');

const {webURL}=require('../../scripts/atlas-web.cjs');
const origin=webURL(process.env.ATLAS_URL);
const original=resolve(process.argv[2]||'dist/v019');
const out=resolve('dist/compare019');
const credits=new Set(['yangtze-first-bend','tiger','gongga','five-flower-lake','hailuo','zheduo-pass','zimei-pass-view','baishui','feilai-view']);
const captureSize=width=>({width,height:width===390?844:900});
const jpg=(width,id)=>width+'-'+id+'.jpg';

async function capture(browser,width){
  const mobile=width===390;
  const page=await browser.newPage({viewport:captureSize(width),isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const click=selector=>page.locator(selector).first().click();
  const read=()=>click('button[data-mobile-view=reading]');
  const satellite='#ha-scene > canvas[data-mode=webgl][data-imagery^=close-][data-model-blend="0.000"]';
  const shot=async(id,selector)=>{
    await page.waitForSelector(selector);
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity)
        .map(a=>a.finished.catch(()=>{})));
      await Promise.all([...document.images].filter(i=>i.clientWidth&&i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()));
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
    });
    const file=jpg(width,id);
    copyFileSync(join(original,file),join(out,'018',file));
    await page.screenshot({path:join(out,'019',file),quality:91});
  };
  try{
    await page.goto(origin+'#story=overview');
    await shot('home','#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas[data-mode=webgl]');
    if(mobile){
      await read();
      await shot('intro','.plate img');
      await click('button[data-mobile-view=map]');
    }
    await click('.head [data-mode=places]');
    await shot('explore','#atlas-explore[open]');
    const sources=await page.locator('#atlas-explore details a').evaluateAll(links=>links.map(a=>a.getAttribute('href')));
    for(const [id,photo] of Object.entries(photos))if(sources.includes(photo.url))credits.add(id);
    await page.locator('#atlas-explore input').fill('gongga');
    await shot('search','#atlas-explore [data-destination=gongga]');
    await page.locator('#atlas-explore [data-destination=gongga]').filter({hasText:'山峰'}).click();
    await shot('peak',satellite+'[data-core=core-gongga]');
    if(mobile){
      await read();
      await shot('peak-read','[data-sheet=half] .sheet-handle');
      await click('.sheet-handle');
      await shot('peak-full','[data-sheet=full] .sheet-handle');
    }
    await click('#ha-place-facts [data-trip-target=zimei-pass]');
    await page.waitForSelector('#ha-scene[data-scenic=true] .sight-distance');
    await shot('pass',satellite);
    await page.goto(origin+'#place=five-flower-lake');
    await shot('lake',satellite+'[data-core=core-five-flower-lake]');
    if(mobile){
      await read();
      await shot('lake-read','[data-sheet=half] .sheet-handle');
    }
    await click('#ha-place-facts .trip-article');
    if(mobile)await click('.journal-tools button:last-child');
    await shot('article','#ha-column-body [data-trip-target=jiuzhai-panda]');
    assert.deepEqual(errors,[]);
    console.log(width,'captured');
  }finally{await page.close()}
}

async function check(browser,width){
  const mobile=width<=390;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const ready=async()=>{
    await page.evaluate(async()=>{
      for(const img of document.querySelectorAll('figure img')){
        await img.decode();
        if(img.naturalWidth!==Number(img.getAttribute('width'))||img.naturalHeight!==Number(img.getAttribute('height')))
          throw Error('Unexpected image size '+img.src);
      }
    });
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  };
  try{
    await page.goto(pathToFileURL(join(out,'index.html')).href);
    if(width===320)await page.addStyleTag({content:'html{font-size:200%}'});
    let count=0;
    for(const tab of await page.locator('nav a').all()){
      await tab.click();
      await page.waitForFunction(hash=>document.querySelector('nav [aria-current]').hash===hash,await tab.getAttribute('href'));
      const select=page.locator('select');
      for(const option of await select.locator('option').all()){
        if(await select.isVisible())await select.selectOption(await option.getAttribute('value'));
        for(const version of ['018','019']){
          await page.locator('main [data-version="'+version+'"]').click();
          await ready();
          assert(await page.locator('figure img').evaluateAll((imgs,v)=>imgs.every(i=>i.src.includes('/'+v+'/')),version));
        }
        count++;
      }
    }
    assert.equal(count,11);
    await page.locator('figure button').nth(mobile?1:0).click();
    await page.locator('dialog [data-version="018"]').click();
    assert(await page.locator('dialog img').evaluate(i=>i.src.includes('/018/')));
    await page.keyboard.press('Escape');
    await page.locator('footer a').click();
    await page.waitForSelector('nav [aria-current][href="#home"]');
    await page.goBack();
    await page.waitForSelector('nav [aria-current][href="#article"]');
    assert.deepEqual(errors,[]);
    console.log(width,count,'states checked in both versions');
  }finally{await page.close()}
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    if(process.argv[2]!=='--check'){
      for(const version of ['018','019'])mkdirSync(join(out,version),{recursive:true});
      for(const width of [390,1378])await capture(browser,width);
      const template=readFileSync(join(__dirname,'compare.html'),'utf8');
      const records=Array.from(credits,id=>photos[id]);
      writeFileSync(join(out,'index.html'),template.replace('PHOTO_SOURCES',()=>JSON.stringify(records).replaceAll('<','\\u003c')));
    }
    for(const width of [390,1378,320])await check(browser,width);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
