// Check the pixels and map identity on both sides of the optional detail load.
// Pass a second argument to save the actual pages for visual review.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const path=require('node:path');
const base=process.argv[2]||'http://127.0.0.1:8890/';
const out=process.argv[3];
const shade='**/tiles/atlas-shade-*.webp';
const ready='#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]';

function stats(canvas){
  const c=document.createElement('canvas');
  const w=c.width=canvas.width,h=c.height=canvas.height;
  const ctx=c.getContext('2d');
  ctx.drawImage(canvas,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data;
  let opaque=0,gold=0,cool=0,light=0,contrast=0;
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2];
    if(data[i+3]>=250) opaque++;
    if(r>225&&r-g>=24&&r-b>78) gold++;
    if(g>r+22&&b>r+10) cool++;
    light+=g;
    if(i%(4*w)!==0) contrast+=Math.abs(g-data[i-3]);
  }
  return {opaque:opaque/(w*h),gold,cool,mean:light/(w*h),contrast:contrast/(w*h)};
}
async function review(browser,width,height){
  const mobile=width<=760;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text()))errors.push(m.text())});
  const click=loc=>mobile?loc.tap():loc.click();
  const capture=async name=>{
    if(!out)return;
    await page.waitForTimeout(620); // Allow the browser's touch highlight to clear.
    await page.screenshot({path:path.join(out,width+'-'+name+'.jpg'),quality:95});
  };
  const heading=()=>page.locator('#ha-reading').textContent();
  let requests=0,release;
  const hold=new Promise(resolve=>{release=resolve});
  await page.route(shade,async route=>{requests++;await hold;await route.continue()});
  try{
    await page.goto(base+'#story=overview',{waitUntil:'domcontentloaded'});
    const canvas=await page.waitForSelector(ready+'[data-shade=base]');
    const before=await canvas.evaluate(stats);
    await capture('base');
    const pose=await heading();
    release();
    await page.waitForSelector(ready+'[data-shade=detail]');
    const after=await canvas.evaluate(stats);
    await capture('overview');
    console.log(width,'mean green and adjacent-pixel contrast',before.mean,before.contrast,'→',after.mean,after.contrast);
    assert.ok(before.opaque>.93&&after.opaque>.93,'incomplete terrain');
    assert.ok(Math.abs(after.mean-before.mean)<15,'palette jumped while decoding');
    assert.ok(after.contrast>before.contrast,'no added relief');
    assert.ok(after.gold>50&&after.cool>500,'lost sunlit crests or blue shadows');
    assert.equal(await heading(),pose);
    assert.equal(await page.evaluate(()=>{
      const e=performance.getEntriesByType('resource').find(r=>r.name.includes('/atlas-shade-'));
      return e.startTime>=performance.getEntriesByName('atlas-map-interactive','mark')[0].startTime;
    }),true,'requested hillshade before interaction');
    await click(page.locator('button.range-marker:visible').filter({hasText:'大雪山'}).first());
    await page.waitForSelector('#ha-scene[data-range=daxue]');
    const gongga=page.locator('#ha-scene [data-geography-label=gongga]');
    await gongga.waitFor();
    const ridgePose=await heading();
    await capture('ridge');
    await click(gongga);
    await page.waitForSelector('#ha-scene[data-group=gongga]>canvas[data-model-blend="0.000"][data-imagery^="close-"]');
    await page.goBack();
    await page.waitForSelector('#ha-scene[data-range=daxue]>canvas[data-shade=detail][data-model-blend="1.000"]');
    assert.equal(await heading(),ridgePose);
    await page.goBack();
    await page.waitForSelector('#ha-scene[data-range=""]');
    assert.equal(await heading(),pose);
    await click(page.locator('[data-story=relief]'));
    await page.locator('#ha-level').fill('80');
    await page.waitForSelector('.chapter-field:not([hidden]) path[d]',{state:'attached'});
    if(!mobile)await page.waitForFunction(()=>document.querySelector('.reading-cover img')?.naturalWidth>0);
    await capture('relief');
    await click(page.locator('[data-story=rivers]'));
    await click(page.locator('[data-flow="1"]'));
    await page.waitForSelector('[data-flow="1"][aria-pressed=true]');
    if(!mobile)await page.waitForFunction(()=>document.querySelector('.river-scene img')?.naturalWidth>0);
    await capture('rivers');
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.equal(requests,1,'more than one hillshade downloaded');
    await page.goto(base+'?direct#place=yala',{waitUntil:'domcontentloaded'});
    await page.waitForSelector(ready+'[data-core=core-yala][data-model-blend="0.000"]');
    assert.equal(requests,1,'satellite entry raced the optional hillshade');
    await page.evaluate(()=>{location.hash='story=overview'});
    await page.waitForSelector(ready+'[data-shade=detail]');
    assert.equal(requests,2,'missing relief on return to the overview');
    assert.deepEqual(errors,[]);
    console.log(width,'deferred relief, colour, camera, chapters and direct satellite entry passed');
  }finally{release();await page.close()}
}
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    await review(b,390,844);
    await review(b,1280,890);
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
