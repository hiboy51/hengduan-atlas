const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const out=path.resolve('dist/relief-025');
const url=pathToFileURL(path.join(out,'index.html')).href;
async function proof(browser,width){
  const mobile=width<761, height=mobile?844:890;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('console',msg=>{if(msg.type()==='error')console.error(msg.text().slice(0,800))});
  page.on('request',req=>assert(!/^https?:/.test(req.url()),'proof must be offline'));
  try{
    await page.goto(url);
    const frame=await (await page.waitForSelector('iframe')).contentFrame();
    const click=async loc=>mobile?loc.tap():loc.click();
    const scene=frame.locator('#ha-scene');
    const canvas=await frame.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl][data-shade=detail]');
    await page.waitForSelector('header[data-ready=true]');
    const still=async name=>{
      await page.waitForTimeout(240);
      await page.screenshot({path:path.join(out,width+'-'+name+'.jpg'),type:'jpeg',quality:94});
    };
    const switchTo=async choice=>{
      await click(page.locator('[data-mode="'+choice+'"]'));
      await frame.waitForSelector('#hengduan-atlas[data-edition="'+choice+'"]');
      await frame.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    };
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const buttons=scene.locator('.range-labels button.overview-river:visible');
    for(const name of ['怒江','澜沧江','金沙江'])assert((await buttons.allTextContents()).includes(name));
    const renditions=new Set();
    for(const choice of [1,2,0]){
      await switchTo(choice);
      await still('overview'+choice);
      renditions.add(await canvas.evaluate(c=>c.toDataURL('image/jpeg',.3).slice(-4800)));
    }
    assert.equal(renditions.size,3,'all three terrain materials must render differently');
    await click(page.locator('#clear'));
    await scene.locator('.range-labels').waitFor({state:'hidden'});
    for(const choice of [2,1]){
      await switchTo(choice);
      await still('clean'+choice);
    }
    await click(page.locator('#clear'));
    await scene.locator('.range-labels').waitFor({state:'visible'});
    await click(frame.locator('[data-story=relief]'));
    const slider=frame.locator('#ha-level');
    await slider.fill('80');
    await still('relief1');
    await switchTo(2);
    assert.equal(await slider.inputValue(),'80');
    await still('relief2');
    await click(frame.locator('[data-story=rivers]'));
    await click(frame.locator('[data-flow="1"]'));
    await still('rivers2');
    await switchTo(1);
    assert.equal(await frame.locator('[data-flow="1"]').getAttribute('aria-pressed'),'true');
    await still('rivers1');
    await click(frame.locator('[data-story=overview]'));
    await click(scene.locator('button.range-marker').filter({hasText:'大雪山'}).first());
    await frame.waitForFunction(()=>document.querySelector('#ha-scene').dataset.range);
    await frame.evaluate(()=>history.back());
    await frame.waitForFunction(()=>!document.querySelector('#ha-scene').dataset.range);
    assert(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log(width,'styles, labels, profile, river, ridge and back passed');
  }finally{await page.close()}
}
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const w of [1280,390,320])await proof(b,w)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
