// Touch, text scaling and viewport changes in Chromium. Keep physical OPPO
// acceptance separate from this regression test.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const base=process.argv[2]||pathToFileURL(path.resolve('dist/index.html')).href;

async function check(browser){
  const width=393,full=852,short=731;
  const page=await browser.newPage({viewport:{width,height:full},isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
  const errors=[];
  page.setDefaultTimeout(25000);
  page.on('pageerror',e=>errors.push(e.message));
  const tap=selector=>page.locator(selector).tap();
  const cdp=await page.context().newCDPSession(page);
  const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const slider=page.locator('#ha-level');
  async function resize(height){
    await page.setViewportSize({width,height});
    await page.waitForFunction(h=>{
      const c=document.querySelector('#ha-scene>canvas');
      return innerHeight===h&&c.clientHeight>0&&Math.abs(c.width/c.clientWidth-c.height/c.clientHeight)<.01;
    },height);
    const hidden=await page.evaluate(()=>{
      const controls=document.querySelectorAll('.rail button,.map-facts button,#ha-level,.mobile-map-switch button');
      return [...controls].filter(el=>{
        const b=el.getBoundingClientRect();
        return b.width&&b.height&&(b.left<-.5||b.right>innerWidth+.5||b.bottom>innerHeight+.5||
          !el.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)));
      }).map(el=>el.id||el.textContent);
    });
    assert.deepEqual(hidden,[],height+' px: chapter controls');
  }
  async function returnFrom(place,chapter){
    await tap('.chapter-jump');
    await page.waitForFunction(id=>location.hash==='#place='+id,place);
    await page.waitForSelector('#ha-scene[data-satellite=true] canvas[data-core]:not([data-core=""])');
    await page.goBack();
    await page.waitForFunction(name=>location.hash==='#story='+name&&!document.querySelector('.chapter-field').hidden,chapter);
  }
  try{
    await page.goto(base);
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    await page.addStyleTag({content:'html{font-size:150%!important}'});
    await tap('[data-story=relief]');
    await resize(short);
    const chart=await page.locator('#ha-profile').boundingBox();
    assert(chart.width>width*.85&&chart.height>=50,'Narrow profile should have its own row');
    const r=await slider.boundingBox();
    const point=t=>[{x:r.x+r.width*t,y:r.y+r.height/2,id:1}];
    await touch('touchStart',point(.5));
    const samples=[];
    for(const t of [.62,.76,.88,.72,.56,.37,.18]){
      await touch('touchMove',point(t));
      samples.push(Number(await slider.inputValue()));
    }
    await touch('touchEnd');
    assert(Math.max(...samples)>70&&Math.min(...samples)<35,'Slider did not follow finger '+samples);
    const value=await slider.inputValue();
    const latitude=await page.locator('#ha-level-name').textContent();
    await resize(full);
    await returnFrom('gongga','relief');
    assert.equal(await slider.inputValue(),value);
    assert.equal(await page.locator('#ha-level-name').textContent(),latitude);
    await tap('[data-story=rivers]');
    await tap('[data-flow="1"]');
    await resize(short);
    const zone=await canvas.boundingBox();
    const x=zone.x+zone.width/2,y=zone.y+zone.height/2;
    const pair=d=>[{id:1,x:x-d,y},{id:2,x:x+d,y}];
    const zoom=Number(await canvas.getAttribute('data-camera-zoom'));
    await touch('touchStart',pair(44));
    for(const d of [53,64,75])await touch('touchMove',pair(d));
    await touch('touchEnd');
    await page.waitForFunction(z=>Number(document.querySelector('#ha-scene > canvas').dataset.cameraZoom)>z*1.1,zoom);
    await resize(full);
    const pinched=await canvas.getAttribute('data-camera-zoom');
    await tap('[data-mobile-view=reading]');
    await page.waitForSelector('.river-scene[data-subject="1"]');
    await tap('[data-mobile-view=map]');
    await returnFrom('salt','rivers');
    await page.waitForSelector('[data-flow="1"][aria-pressed=true]');
    await page.waitForFunction(z=>document.querySelector('#ha-scene>canvas').dataset.cameraZoom===z,pinched);
    assert(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    assert.deepEqual(errors,[]);
    console.log('393px 150% type: viewport changes, continuous slider, pinch, reading and exact chapter returns passed');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{await check(browser)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
