// Exercise actual canvas colours and the local exit, including shared URLs.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8890/';
const home='#story=overview';
const back='[data-nav-overview]';

function pigment(canvas){
  const c=document.createElement('canvas');
  const w=c.width=canvas.width,h=c.height=canvas.height,ctx=c.getContext('2d');
  ctx.drawImage(canvas,0,0);
  const data=ctx.getImageData(0,0,w,h).data;
  let shaluli=0,daxue=0;
  for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2];
    if(r-g>55&&r-b>58&&g-b<30) shaluli++;
    if(r-g>37&&g-b>46) daxue++;
  }
  return {shaluli:shaluli/(w*h),daxue:daxue/(w*h)};
}

// Both desktop rails share the same treatment, even when a narrow window
// puts the layer key close to the camera controls.
async function checkRails(page){
  const styles=await page.locator(back).evaluate(button=>{
    const strip=document.querySelector('.map-key-strip'),tools=document.querySelector('.camera-actions');
    const left=strip.getBoundingClientRect(),right=tools.getBoundingClientRect();
    const kind=strip.querySelector('#ha-map-kind'),box=kind.getBoundingClientRect();
    const range=document.createRange();
    range.selectNodeContents(kind);
    const text=range.getBoundingClientRect();
    const appearance=el=>{
      const s=getComputedStyle(el);
      return [s.backgroundColor,s.borderRadius,s.boxShadow];
    };
    return {left:appearance(strip),right:appearance(tools),gap:right.left-left.right,
      aligned:left.top===right.top&&left.height===right.height,
      inPanel:!!button.closest('.context-navigation')&&!strip.querySelector('[data-primary-back]'),
      kind:box.width,clearance:Math.min(text.left-left.left,left.right-text.right),
      offset:Math.abs(text.top+text.height/2-left.top-left.height/2)};
  });
  assert.deepEqual(styles.left,styles.right,'map rails have different surfaces');
  assert.ok(styles.aligned&&styles.inPanel&&styles.gap>=8&&styles.kind>0,JSON.stringify(styles));
  assert.ok(styles.clearance>=6&&styles.offset<=2,JSON.stringify(styles));
}

async function check(browser,width,height){
  const touch=width<=760;
  const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const click=selector=>page.locator(selector)[touch?'tap':'click']();
  const snapshot=()=>page.evaluate(()=>history.state.atlas);
  const ready=hash=>page.waitForFunction(h=>{
    const state=history.state?.atlas;
    const canvas=document.querySelector('#ha-scene>canvas');
    return location.hash===h&&state?.route===h&&canvas?.dataset.shade==='detail'
      &&canvas.dataset.cameraZoom===state.camera.zoom.toFixed(3);
  },hash);
  const exit=async()=>{
    const button=page.locator(back);
    assert.ok(await button.evaluate(b=>{
      const r=b.getBoundingClientRect();
      return b.textContent===(history.state.atlas.depth?'回总览':'总览')&&r.height>=44&&b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }),'overview exit must be labelled and reachable');
    await click(back);
    await ready(home);
    assert.ok(await button.isHidden());
    assert.equal((await snapshot()).depth,0);
  };
  try{
    await page.goto(base+home);
    await ready(home);
    const canvas=await page.waitForSelector('#ha-scene>canvas');
    const before=await canvas.evaluate(pigment);
    const original=await canvas.boundingBox();
    const prior=await snapshot();
    const reading=()=>page.locator('#ha-title,#ha-description').allTextContents();
    const overview=await reading();
    for(const range of ['shaluli','daxue']){
      await click('button.range-marker[data-mountain='+range+']');
      await ready(home+'&range='+range);
      assert.deepEqual(await canvas.boundingBox(),original);
      if(touch)assert.ok(await page.locator('.map-intro '+back).isVisible());
      else await checkRails(page);
      const field=await canvas.evaluate(pigment);
      console.log(width,range,'pigment fraction',before[range].toFixed(4),'→',field[range].toFixed(4));
      assert.ok(field[range]>before[range]+.008,'missing ridge pigment');
      await exit();
      assert.deepEqual((await snapshot()).camera,prior.camera);
      assert.deepEqual(await canvas.boundingBox(),original);
    }
    await click('button.overview-river[aria-label="聚焦金沙江"]');
    await ready(home+'&river=15');
    if(touch)await click('button[data-mobile-view=reading]');
    await click('.range-index-link[data-mountain=nu]');
    await ready(home+'&range=nu');
    assert.equal(await page.locator(back).innerText(),'回金沙江');
    await click(back);
    await ready(home+'&river=15');
    assert.equal((await snapshot()).depth,1);
    await click('.range-index-link[data-mountain=nu]');
    await ready(home+'&range=nu');
    await click('button[data-story=overview]');
    await ready(home);
    assert.equal((await snapshot()).depth,0);
    assert.deepEqual((await snapshot()).camera,prior.camera);
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    const nu=home+'&river=146';
    // On a compact map the Nu label can be hidden by collision avoidance.
    if(touch)await click('button[data-mobile-view=reading]');
    await click(touch?'.range-river-toggle[data-river="146"]':'button.overview-river[aria-label="聚焦怒江"]');
    await ready(nu);
    if(!touch)await checkRails(page);
    await exit();
    assert.deepEqual((await snapshot()).camera,prior.camera);
    if(touch)assert.equal((await snapshot()).mobileView,'reading');
    await page.goto(base+'?nu'+nu);
    await ready(nu);
    assert.deepEqual(await reading(),overview,'direct Nu River link lost the overview reading');
    if(!touch)await checkRails(page);
    await exit();
    await page.goto(base+'?direct'+home+'&river=40');
    await ready(home+'&river=40');
    if(!touch){
      await page.setViewportSize({width:1172,height:1187});
      await checkRails(page);
      await page.addStyleTag({content:'html{font-size:150%!important}'});
      for(const width of [901,900,761]){
        await page.setViewportSize({width,height:840});
        await checkRails(page);
      }
    }
    const historyLength=await page.evaluate(()=>history.length);
    await exit();
    assert.equal(await page.evaluate(()=>history.length),historyLength);
    assert.deepEqual(errors,[]);
    console.log(width,'focus, sibling return, camera and direct river exit passed');
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    await check(browser,618,1187);
    await check(browser,1280,890);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
