// Run from the project root. Optionally pass the URL of the local labels page.
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const {chromium}=require('playwright');
const url=process.argv[2]||pathToFileURL(resolve('dist/labels/index.html')).href;

async function pinch(page,frame,canvas,zoom){
  const rect=await canvas.boundingBox();
  const dy=await canvas.evaluate(c=>{
    const r=c.getBoundingClientRect(),mid=r.x+r.width/2;
    for(let y=r.height/3;y<r.height-20;y+=8){
      if([-68,-52,-36,36,52,68].every(x=>document.elementFromPoint(mid+x,r.y+y)===c))return y;
    }
  });
  assert.ok(dy,'Two fingers cannot reach the map');
  const session=await page.context().newCDPSession(page);
  const send=(type,d)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:d?
    [-d,d].map((offset,id)=>({id:id+1,x:rect.x+rect.width/2+offset,y:rect.y+dy})):[]});
  await send('touchStart',36);
  for(const d of [44,52,60,68])await send('touchMove',d);
  await send('touchEnd');
  await frame.waitForFunction(start=>{
    const current=history.state.atlas.camera.zoom;
    return current>start*1.1&&document.querySelector('#ha-scene>canvas').dataset.cameraZoom===current.toFixed(3);
  },zoom);
  assert.equal(await page.evaluate(()=>visualViewport.scale),1);
}

async function check(browser,width,height){
  const touch=width<760;
  const page=await browser.newPage({viewport:{width,height},isMobile:touch,hasTouch:touch,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  const activate=node=>touch?node.tap():node.click();
  try{
    await page.goto(url);
    const frame=await (await page.waitForSelector('iframe')).contentFrame();
    await frame.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    if(width===320)for(const context of [page,frame])await context.addStyleTag({content:'html{font-size:200%!important}'});
    const canvas=await frame.locator('#ha-scene>canvas').elementHandle();
    const mountain=frame.locator('.range-marker[data-mountain=shaluli]');
    const river=frame.locator('button.overview-river[aria-label="聚焦金沙江"]');
    const pose=()=>frame.evaluate(()=>history.state.atlas.camera);
    const route=hash=>frame.waitForFunction(hash=>{
      const s=history.state?.atlas;
      return s?.route===hash&&location.hash===hash&&
        document.querySelector('#ha-scene>canvas').dataset.cameraZoom===s.camera.zoom.toFixed(3);
    },hash);
    const variant=async key=>{
      await frame.waitForSelector('#hengduan-atlas[data-label-style='+key+']');
      await frame.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
      assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene>canvas')),'Canvas replaced');
      assert.equal(await page.locator('[data-variant='+key+']').getAttribute('aria-pressed'),'true');
    };
    const positions=()=>frame.locator('.range-labels :is(button,a):visible').evaluateAll(nodes=>nodes.map(node=>{
      const rect=node.getBoundingClientRect();
      return [node.textContent,rect.x,rect.y,rect.width,rect.height];
    }));
    const choose=async key=>{
      const before=await pose();
      const points=await positions();
      const button=page.locator('[data-variant='+key+']');
      if(touch)await button.tap();
      else await button.press('Enter');
      await variant(key);
      assert.deepEqual(await pose(),before,'Switching a label style moved the camera');
      assert.deepEqual(await positions(),points,width+' '+key+' moved a label or changed its hit area');
    };
    await route('#story=overview');
    await variant('b');
    const home=await pose();
    const original=await canvas.boundingBox();
    assert.ok(original.x>=0&&original.y>=0&&original.x+original.width<=width+1&&original.y+original.height<=height+1);
    for(const key of ['base','a','c','b']){
      await choose(key);
      await mountain.waitFor();
      await river.waitFor();
      const labels=await frame.locator('.range-labels button:visible').evaluateAll(nodes=>nodes.map(node=>{
        const r=node.getBoundingClientRect();
        return {name:node.textContent,hit:node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
      }));
      if(process.env.LABELS_ART)await page.screenshot({path:resolve(process.env.LABELS_ART,width+'-'+key+'.jpg'),quality:90});
      assert.deepEqual(labels.filter(x=>!x.hit),[],width+' '+key+' covered labels');
      const names=labels.map(x=>x.name);
      assert.equal(await frame.locator('.range-marker:visible').count(),7);
      const missing=['怒江','澜沧江','金沙江'].filter(name=>!names.includes(name));
      assert.deepEqual(missing,[],width+' '+key+' missing river labels: '+missing.join(' '));
      assert.deepEqual(await canvas.boundingBox(),original);
    }
    const back=async(hash,camera)=>{
      await frame.evaluate(()=>history.back());
      await route(hash);
      assert.deepEqual(await pose(),camera);
      assert.deepEqual(await canvas.boundingBox(),original);
    };
    await activate(mountain);
    const ridge='#story=overview&range=shaluli';
    await route(ridge);
    // The streamed relief refines the projected anchors when its grid arrives.
    // Compare variants against the same grid, including on a cold cache.
    await frame.waitForSelector('#ha-scene>canvas[data-terrain="range-shaluli"]');
    assert.match(await frame.locator('.range-caption').textContent(),/沙鲁里山/);
    const before=await pose();
    await choose('c');
    await activate(frame.locator('[data-geography-label=genie-south]'));
    await route('#group=genie-south');
    await back(ridge,before);
    await back('#story=overview',home);
    await variant('c');
    await choose('b');
    if(touch)await river.tap();
    else{
      await river.focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      assert.ok(await river.evaluate(el=>el.matches(':focus-visible')&&getComputedStyle(el).outlineStyle==='solid'));
      await page.keyboard.press('Enter');
    }
    await route('#story=overview&river=15');
    assert.ok(await river.evaluate(el=>el.hasAttribute('data-selected')),'Selected river not marked');
    await frame.locator('[data-geography-label=yulong]').waitFor();
    await back('#story=overview',home);
    assert.ok(await river.evaluate(el=>!el.hasAttribute('data-selected')));
    await activate(frame.locator('.head [data-mode=places]'));
    await activate(frame.locator('#atlas-explore [data-dismiss]'));
    await frame.locator('#atlas-explore').waitFor({state:'hidden'});
    await variant('b');
    assert.deepEqual(await pose(),home);
    if(touch){
      await pinch(page,frame,canvas,home.zoom);
      await choose('a');
    }
    assert.deepEqual(errors,[]);
    console.log(width+'px: A/B/C, Shaluli, Genie South, Jinsha, back and Explore passed');
  }finally{await page.close()}
}

(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const size of [[390,844],[1378,900],[320,700]])await check(browser,...size)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
