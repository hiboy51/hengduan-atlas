// Run from the repository root after python3 scripts/build.py. The review
// stays outside both builds. No server or network access is required.
const {chromium}=require('playwright');
const {mkdirSync,readFileSync,writeFileSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {resolve,join}=require('node:path');
const origin=pathToFileURL(resolve('dist/index.html'));
const dir=resolve('dist/v019');
const photos=require('../../data/imagery/landmark-photos.json');

async function capture(browser,width){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  try{
    const click=selector=>page.locator(selector).first().click();
    const read=()=>click('button[data-mobile-view=reading]');
    const shot=async(name,selector)=>{
      if(selector) await page.waitForSelector(selector);
      await page.evaluate(async()=>{
        await document.fonts.ready;
        await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity)
          .map(a=>a.finished.catch(()=>{})));
        await Promise.all([...document.images].filter(i=>i.clientWidth&&i.getBoundingClientRect().top<innerHeight).map(i=>i.decode()));
      });
      await page.screenshot({path:join(dir,width+'-'+name+'.jpg'),quality:91});
    };
    await page.goto(origin.href+'#story=overview');
    await shot('home','#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas[data-mode=webgl]');
    if(mobile){
      await read();
      await shot('intro','.plate img');
      await click('button[data-mobile-view=map]');
    }
    await click('.head [data-mode=places]');
    await shot('explore','#atlas-explore[open]');
    await page.locator('#atlas-explore input').fill('gongga');
    await shot('search','#atlas-explore [data-destination=gongga]');
    await page.locator('#atlas-explore [data-destination=gongga]').filter({hasText:'山峰'}).click();
    await shot('peak','#ha-scene > canvas[data-core=core-gongga]');
    if(mobile){
      await read();
      await shot('peak-read','[data-sheet=half] .sheet-handle');
      await click('.sheet-handle');
      await shot('peak-full','[data-sheet=full] .sheet-handle');
    }
    await click('#ha-place-facts [data-trip-target=zimei-pass]');
    await shot('pass','#ha-scene[data-scenic=true] > canvas[data-imagery^=close-]');
    await page.goto(origin.href+'#place=five-flower-lake');
    await shot('lake','#ha-scene > canvas[data-core=core-five-flower-lake]');
    if(mobile){await read();await shot('lake-read','[data-sheet=half] .sheet-handle')}
    await click('#ha-place-facts .trip-article');
    if(mobile) await click('.journal-tools button:last-child');
    await shot('article','#ha-column-body [data-trip-target=jiuzhai-panda]');
  }finally{await page.close()}
}

(async()=>{
  mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [390,1378]) await capture(browser,width)}
  finally{await browser.close()}
  const sources=['yangtze-first-bend','tiger','gongga','five-flower-lake','hailuo','zheduo-pass','zimei-pass-view'];
  const template=readFileSync(join(__dirname,'review.html'),'utf8');
  writeFileSync(join(dir,'index.html'),template.replace('PHOTO_SOURCES',JSON.stringify(sources.map(id=>photos[id]))));
  console.log(join(dir,'index.html'));
})().catch(error=>{console.error(error);process.exitCode=1});
