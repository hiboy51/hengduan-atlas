const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||require('node:url').pathToFileURL(require('node:path').resolve('dist/index.html')).href;
async function test(browser,width,flat=false){
  const mobile=width<=760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.setDefaultTimeout(20000);
  page.on('pageerror',error=>errors.push(error.message));
  if(flat)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return /^webgl/.test(type)?null:original.call(this,type,...args)};
  });
  const blockShade=width===390&&base.startsWith('http');
  if(blockShade)await page.route('**/tiles/atlas-shade-*.webp',route=>route.abort());
  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(flat?'relief':'webgl')+']');
    if(!flat&&!blockShade)await page.waitForSelector('#ha-scene>canvas[data-shade=detail]');
    const click=async selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
    if(width===320)await page.addStyleTag({content:'html{font-size:150%!important}'});
    const home=await canvas.boundingBox();
    const chapter=async name=>{
      await click('[data-story='+name+']');
      await page.waitForFunction(key=>location.hash==='#story='+key,name);
      await page.waitForSelector('.chapter-field:not([hidden]) path[d]',{state:'attached'});
      assert.deepEqual(await canvas.boundingBox(),home,name+' must not resize or move the map');
    };
    const checkControls=()=>page.locator('.map-facts').evaluate(el=>{
      const {left,right}=el.getBoundingClientRect();
      const candidates=[...el.querySelectorAll('button:not([hidden]),input')].filter(n=>n.offsetWidth);
      return left>=-1&&right<=innerWidth+1&&candidates.every(n=>{
        const r=n.getBoundingClientRect();
        return r.left>=-1&&r.right<=innerWidth+1&&n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      });
    });
    const visit=async(id,story)=>{
      await click('.chapter-jump');
      await page.waitForFunction(id=>location.hash==='#place='+id&&document.querySelector('.chapter-field').hidden,
        id,{polling:100});
      await page.goBack({waitUntil:'commit'});
      await page.waitForFunction(story=>{
        const hash='#story='+story, target=history.state?.atlas;
        const view=document.querySelector('#ha-scene > canvas').dataset;
        return location.hash===hash&&target?.route===hash&&!document.querySelector('.chapter-field').hidden&&
          view.cameraZoom===target.camera.zoom.toFixed(3)&&view.cameraPitch===target.camera.angle.toFixed(3);
      },story,{polling:100});
    };
    await chapter('relief');
    assert.ok(await checkControls(),'The profile must not cover the latitude slider');
    const readings=await page.evaluate(()=>{
      const slider=document.querySelector('#ha-level');
      return Array.from({length:101},(_,i)=>{
        slider.value=i;
        slider.dispatchEvent(new Event('input',{bubbles:true}));
        return document.querySelector('#ha-example').textContent;
      });
    });
    assert.ok(new Set(readings).size>=4&&readings.every(t=>/约 [0-9,]+ 米/.test(t)));
    await page.waitForFunction(()=>document.querySelector('#ha-profile').getAttribute('aria-label').includes('雅砻江谷'));
    if(!flat){
      await visit('gongga','relief');
      assert.equal(await page.locator('#ha-level').inputValue(),'100');
    }
    await chapter('rivers');
    await page.waitForSelector('.river-traces polygon[transform]',{state:'attached'});
    assert.equal(await page.locator('.river-traces polygon').count(),7);
    assert.ok(await page.locator('#ha-action').isHidden());
    assert.match(await page.locator('#ha-example').textContent(),/74 公里/);
    for(const [i,[place,subject,sea]] of [['bing','丙中洛','安达曼海'],['salt','云岭乡','南海'],['yangtze-first-bend','石鼓','东海']].entries()){
      await click('[data-flow="'+i+'"]');
      assert.deepEqual(await canvas.boundingBox(),home,'Selecting a river must keep the canvas fixed');
      assert.ok(await checkControls(),'River controls must remain reachable at '+width);
      assert.ok((await page.locator('#ha-example').textContent()).includes(sea));
      assert.ok((await page.locator('.river-scene figcaption').textContent()).includes(subject));
      if(mobile)await click('[data-mobile-view=reading]');
      await page.locator('.river-scene img').scrollIntoViewIfNeeded();
      await page.waitForFunction(()=>document.querySelector('.river-scene img').naturalWidth>0);
      if(mobile)await click('[data-mobile-view=map]');
      if(!flat){
        await visit(place,'rivers');
        assert.equal(await page.locator('[data-flow="'+i+'"]').getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('.chapter-jump').getAttribute('data-visit'),place);
      }
    }
    await click('[data-flow=all]');
    assert.ok(await page.locator('.chapter-jump').isHidden());
    await click('[data-story=overview]');
    await page.locator('.chapter-field').waitFor({state:'hidden'});
    assert.deepEqual(await canvas.boundingBox(),home);
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    if(blockShade)assert.equal(await canvas.getAttribute('data-shade'),'base');
    assert.deepEqual(errors,[]);
    console.log(width,flat?'2D':'WebGL','101 transects, three river photos, controls and map identity passed');
  }finally{await page.close()}
}
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{await test(b,390);await test(b,1378);await test(b,320,true)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
