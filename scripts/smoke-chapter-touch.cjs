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
    // Sample the click itself as well as rendered frames. Checking only the
    // destination misses the old one-frame stretch of the outgoing terrain.
    await page.emulateMedia({reducedMotion:'no-preference'});
    await canvas.evaluate(c=>{
      const sample=()=>{
        const {x,y,width,height}=c.getBoundingClientRect();
        return [x,y,width,height,c.width,c.height,Number(c.dataset.cameraZoom)];
      };
      const frames=window.chapterFrames=[sample()];
      document.querySelector('[data-story=relief]').addEventListener('click',()=>frames.push(sample()),{once:true});
      function observe(){
        frames.push(sample());
        if(window.chapterFrames)requestAnimationFrame(observe);
      }
      requestAnimationFrame(observe);
    });
    await tap('[data-story=relief]');
    await page.waitForFunction(()=>{
      const saved=history.state?.atlas;
      return saved?.route==='#story=relief'&&saved.camera.zoom>2&&
        Math.abs(saved.camera.zoom-window.chapterFrames.at(-1).at(-1))<.001;
    });
    const frames=await page.evaluate(()=>{
      const frames=window.chapterFrames;
      delete window.chapterFrames;
      return frames;
    });
    for(const f of frames)assert.deepEqual(f.slice(0,6),frames[0].slice(0,6),'chapter changed canvas during flight');
    assert.ok(frames.some(f=>f[6]>frames[0][6]&&f[6]<frames.at(-1)[6]),'missing intermediate camera frames');
    // The old portrait dock can be taller than the whole landscape map.
    // It must never be reused to fit or save a one-pixel-high camera.
    const large=await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.waitForFunction(()=>document.querySelector('.mobile-context-tools').offsetHeight>222);
    await page.waitForTimeout(500);
    await page.setViewportSize({width:844,height:390});
    await large.evaluate(el=>el.textContent='html{font-size:100%!important}');
    await page.waitForFunction(()=>{
      const c=document.querySelector('#ha-scene>canvas');
      return c.clientWidth>700&&Math.abs(c.width/c.clientWidth-c.height/c.clientHeight)<.01&&
        document.querySelectorAll('.chapter-field span:not([hidden])').length===3;
    });
    assert.ok(Number(await canvas.getAttribute('data-camera-zoom'))<4,'rotation corrupted chapter zoom');
    await page.setViewportSize({width:568,height:320});
    await page.waitForFunction(()=>{
      const c=document.querySelector('#ha-scene>canvas');
      return c.clientWidth===568&&Math.abs(c.width/c.clientWidth-c.height/c.clientHeight)<.01&&
        document.querySelectorAll('.chapter-field span:not([hidden])').length===3;
    });
    await large.evaluate(el=>el.remove());
    await page.emulateMedia({reducedMotion:'reduce'});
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
    await tap('button[data-mobile-view=reading]');
    const panel=page.locator('#ha-reading-panel');
    const scroll=await panel.evaluate(p=>{p.scrollTop=225;return p.scrollTop});
    assert.ok(scroll>0);
    await tap('button[data-mobile-view=map]');
    await returnFrom('gongga','relief');
    await tap('button[data-mobile-view=reading]');
    assert.equal(await panel.evaluate(p=>p.scrollTop),scroll,'return to the same paragraph after a detour');
    await tap('button[data-mobile-view=map]');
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
