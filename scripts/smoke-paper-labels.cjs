// Check the built atlas itself, without the label comparison frame.
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const base=process.argv[2]||pathToFileURL(resolve('dist/index.html')).href;
const home='#story=overview';

async function checkOverview(page,width){
  const cards=page.locator('.range-labels :is(button.range-marker,button.overview-river):visible');
  const labels=await cards.evaluateAll(nodes=>nodes.map(node=>{
    const box=node.getBoundingClientRect();
    const style=getComputedStyle(node);
    const dot=getComputedStyle(node,'::before'),arrow=getComputedStyle(node,'::after');
    const text=document.createRange();
    text.selectNodeContents(node);
    const inside=[...text.getClientRects()].every(r=>r.left>=box.left&&r.right<=box.right&&
      r.top>=box.top-1&&r.bottom<=box.bottom+1);
    // The same button should be reachable at both ends and on its lettering.
    const hit=[box.left+5,box.left+box.width/2,box.right-5].every(x=>
      node.contains(document.elementFromPoint(x,box.top+box.height/2)));
    return {
      name:node.textContent,river:node.classList.contains('overview-river'),
      ink:style.backgroundColor,inside,hit,
      ring:dot.content!=='none'&&dot.display!=='none'&&dot.boxShadow!=='none',
      arrow:arrow.content!=='none'&&arrow.display!=='none'&&arrow.maskImage!=='none'
    };
  }));
  const rivers=labels.filter(l=>l.river).map(l=>l.name);
  if(page.viewportSize().height<530){
    assert.ok(rivers.length&&labels.some(l=>!l.river),'Landscape lost a whole class of targets');
    assert.ok(labels.some(l=>l.name==='沙鲁里山'),'Landscape lost Shaluli');
  }else{
    assert.equal(labels.length-rivers.length,7,width+'px missing mountain labels');
    for(const name of ['怒江','澜沧江','金沙江'])assert.ok(rivers.includes(name),width+'px missing '+name);
    if(width>760)assert.equal(rivers.length,6);
  }
  for(const label of labels){
    const context=width+'px '+label.name;
    assert.ok(label.inside&&label.hit,context+' clipped or obstructed');
    assert.ok(label.arrow&&label.ring,context+' missing chevron or ring');
    assert.match(label.ink,/^rgb\(/,context+' needs an opaque background');
  }
  assert.notEqual(labels.find(l=>l.river).ink,labels.find(l=>!l.river).ink);
}

async function checkAnnotations(page,selector){
  const notes=page.locator(selector+':visible');
  await notes.first().waitFor();
  const problems=await notes.evaluateAll(nodes=>nodes.filter(node=>{
    const style=getComputedStyle(node);
    return style.pointerEvents!=='none'||style.backgroundColor!=='rgba(0, 0, 0, 0)'||
      ['::before','::after'].some(p=>getComputedStyle(node,p).content!=='none');
  }).map(node=>node.textContent));
  assert.deepEqual(problems,[],'Static annotations look actionable or block the map');
}

async function check(browser,width,height){
  const touch=width<=760||height<530;
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const activate=node=>touch?node.tap():node.click();
  const settled=hash=>page.waitForFunction(hash=>{
    const state=history.state?.atlas;
    return location.hash===hash&&state?.route===hash&&
      document.querySelector('#ha-scene>canvas').dataset.cameraZoom===state.camera.zoom.toFixed(3);
  },hash);
  try{
    await page.goto(new URL(home,base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    if(width===320)await page.addStyleTag({content:'html{font-size:200%!important}'});
    await settled(home);
    const camera=()=>page.evaluate(()=>history.state.atlas.camera);
    const start=await camera();
    const back=async()=>{
      await page.evaluate(()=>history.back());
      await settled(home);
      assert.deepEqual(await camera(),start);
    };
    await checkOverview(page,width);
    if(height<530){
      assert.deepEqual(errors,[]);
      console.log(width+'px: landscape retains mountain and river targets');
      return;
    }
    await checkAnnotations(page,'.atlas-labels span');
    await activate(page.locator('.range-marker[data-mountain=shaluli]'));
    await settled(home+'&range=shaluli');
    await page.waitForSelector('#ha-scene>canvas[data-terrain="range-shaluli"]');
    await checkAnnotations(page,'.range-labels span.focus-river');
    await page.locator('[data-geography-label=genie-south]').waitFor();
    await back();
    for(const [riverName,id] of [['怒江','146'],['澜沧江','40'],['金沙江','15']]){
      const river=page.locator('button.overview-river[aria-label="聚焦'+riverName+'"]');
      await activate(river);
      await settled(home+'&river='+id);
      // Collision avoidance may hide this label in the closer framing.
      assert.equal(await river.getAttribute('aria-pressed'),'true');
      assert.equal(await river.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(163, 61, 28)');
      await back();
      assert.equal(await river.getAttribute('aria-pressed'),'false');
    }
    assert.deepEqual(errors,[]);
    console.log(width+'px: paper labels, tap targets, plain annotations and river selection passed');
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const size of [[844,390],[320,700],[390,844],[1280,841],[1378,900]])await check(browser,...size)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
