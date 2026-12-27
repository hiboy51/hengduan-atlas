// Check rendered pixels as well as the image box. Run against a web URL or single file.
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkImageDecode,pressFrom}=require('./check-interaction.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const args=process.argv.slice(2);
const arg=args.find(a=>!a.startsWith('--'))||'dist/index.html';
const web=/^https?:/.test(arg),base=web?arg:pathToFileURL(path.resolve(arg)).href;
const flat=args.includes('--2d');
const sizes=(args.find(a=>a.startsWith('--sizes='))?.split('=')[1]||'390,1378,339,1280,320,667,844').split(',').map(Number);
const out=path.resolve(args.find(a=>a.startsWith('--out='))?.slice(6)||'dist/viewer',web?'web':'file',flat?'relief':'webgl');
fs.mkdirSync(out,{recursive:true});

async function inspect(browser,width){
  const mobile=width<950,large=[339,320,667,844].includes(width);
  const height=({320:633,339:735,390:844,667:320,844:390})[width]||900;
  const theme=[320,390,667,1280].includes(width)?'light':'dark';
  const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport:{width,height},offline:!web,
    colorScheme:theme,reducedMotion:'reduce'});
  const cdp=mobile?await page.context().newCDPSession(page):null;
  const result={width,height,theme,large,frames:[],errors:[],external:[]};
  page.on('pageerror',e=>{console.error(e);result.errors.push(e.message)});
  page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==new URL(base).origin)result.external.push(req.url())});
  if(flat)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(t,...a){return t.includes('webgl')?null:get.call(this,t,...a)};
  });
  page.setDefaultTimeout(26000);
  const q=s=>page.locator(s),press=node=>mobile?node.tap():node.click();
  const viewer=q('#ha-media'),toggle=viewer.locator('[data-media-scale]'),close=viewer.getByRole('button',{name:'关闭大图'});
  const save=key=>page.screenshot({path:path.resolve(out,width+'-'+key+'.jpg'),quality:91});
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(0)))));
  const pixel=async img=>img.evaluate(n=>{
    const r=n.getBoundingClientRect(),style=getComputedStyle(n);
    const size=Math.min(r.width/n.naturalWidth,r.height/n.naturalHeight);
    return {w:+(n.naturalWidth*size).toFixed(3),h:+(n.naturalHeight*size).toFixed(3),nw:n.naturalWidth,nh:n.naturalHeight,fit:style.objectFit};
  });
  const view=async()=>viewer.evaluate(el=>{
    const stage=el.querySelector('.media-stage'),details=el.querySelector('.media-details');
    const dims=n=>{const r=n.getBoundingClientRect();return [r.x,r.y,r.width,r.height]};
    return {dialog:dims(el),head:dims(el.querySelector('.dialog-head')),stage:dims(stage),
      offset:[stage.scrollLeft,stage.scrollTop],pan:[stage.scrollWidth-stage.clientWidth,stage.scrollHeight-stage.clientHeight],
      textWidth:[details.scrollWidth,details.clientWidth],detailScroll:details.scrollHeight-details.clientHeight,
      fit:!el.matches(':not([open])')&&[...el.querySelectorAll('button')].every(n=>{
        const r=n.getBoundingClientRect();return r.height>=40&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
        n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      })};
  });
  async function drag(offset){
    const [l,t,w,h]=(await view()).stage;
    const points=Array.from({length:12},(_,i)=>({x:Math.round(l+w*(.5+offset*(i/11-.5)*.45)),y:Math.round(t+h*.52)}));
    if(mobile){
      for(const [i,point] of points.entries()){
        await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[point]});
        await page.waitForTimeout(15);
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    }else{
      await page.mouse.move(points[0].x,points[0].y);
      await page.mouse.down();
      for(const p of points.slice(1))await page.mouse.move(p.x,p.y);
      await page.mouse.up();
    }
    await settle();
  }
  const photo='#topic=ranges&article=feilai-morning',ice='#topic=wetlands&article=wetland-seasons';
  async function story(hash){
    await page.goto(base+hash,{timeout:60000,waitUntil:'domcontentloaded'});
    await page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash&&
      !!document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-column-body .field-photo'),hash);
    if(large)await page.addStyleTag({content:'html{font-size:160%!important}'});
    await settle();
  }
  async function check(key,figure,pan=false){
    const button=figure.locator('button'),img=button.locator('img');
    await button.scrollIntoViewIfNeeded();await checkImageDecode(img,12000);
    await button.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));await settle();
    const record={key,inline:await pixel(img),route:page.url(),caption:await figure.locator('figcaption').textContent()};
    result.frames.push(record);
    const before=await page.evaluate(()=>({pose:history.state.atlas.camera,depth:history.state.atlas.depth}));
    const departure=await pressFrom(button,mobile,'#ha-column-view');
    await viewer.waitFor();
    const largeImg=viewer.locator('img');
    await checkImageDecode(largeImg,12000);
    await toggle.waitFor();await settle();
    record.initial=await view();record.fit=await pixel(largeImg);
    assert.ok(record.initial.fit,key+' toolbar');
    assert.ok(record.initial.textWidth[0]<=record.initial.textWidth[1]+1,key+' credit overflow');
    assert.equal(await img.getAttribute('src')===await largeImg.getAttribute('src'),true);
    assert.equal(await img.getAttribute('alt'),await largeImg.getAttribute('alt'));
    assert.ok(record.caption.includes(await viewer.locator('.media-subject').textContent()));
    assert.deepEqual(await viewer.locator('a').evaluateAll(nodes=>nodes.map(n=>n.href)),
      await figure.locator('figcaption a').evaluateAll(nodes=>nodes.map(n=>n.href)));
    assert.ok((await viewer.locator('.media-byline').innerText()).length>5);
    if(width<=400)assert.ok(record.fit.w>=record.inline.w-1,key+' fit narrower than the article');
    if(pan)await save(key+'-fit');
    await press(toggle);await settle();
    record.zoom=await pixel(largeImg);record.enlarged=await view();
    assert.ok(record.zoom.w>=record.fit.w*1.99&&record.zoom.h>=record.fit.h*1.99,key+' enlarged pixels');
    assert.ok(record.zoom.w>record.inline.w+1,key+' could not enlarge the article');
    assert.ok(record.enlarged.fit);
    assert.equal(await toggle.innerText(),'还原');
    assert.ok(record.enlarged.offset.every((v,i)=>Math.abs(v-record.enlarged.pan[i]/2)<2.1),key+' off-center');
    if(pan){
      await save(key+'-zoom');
      const initial=record.enlarged.offset;
      if(record.enlarged.pan[0]>40){
        await drag(-1);
        record.drag=await view();
        assert.ok(record.drag.offset[0]>initial[0]+10,'drag did not move photo');
      }
      if(!mobile){
        await toggle.focus();await page.keyboard.press('ArrowUp');await settle();
        const after=await view();
        assert.ok(after.offset[1]<initial[1]-10,'up key did not pan');
      }
      await viewer.locator('.media-license').scrollIntoViewIfNeeded();
      assert.ok((await view()).fit);
      await toggle.focus();
      for(const end of [false,true]){
        const direction=end?['ArrowRight','ArrowDown']:['ArrowLeft','ArrowUp'];
        for(let n=0;n<7;n++)for(const key of direction)await page.keyboard.press(key);
        const v=await view();
        assert.ok(v.offset.every((offset,i)=>Math.abs(offset-(end?v.pan[i]:0))<2),key+' unreachable corner');
      }
      if(width===390&&key==='cover'){
        await page.setViewportSize({width:height,height:width});await settle();
        assert.ok((await view()).fit,'landscape toolbar');
        await page.setViewportSize({width,height});await settle();
        assert.ok((await view()).fit,'portrait toolbar');
      }
      await page.waitForFunction(()=>history.state?.atlas.media?.enlarged===true);
      await page.goBack();await viewer.waitFor({state:'hidden'});await settle();
      assert.equal(page.url(),record.route);
      assert.ok(await button.evaluate(n=>n===document.activeElement));
      assert.ok(Math.abs((await q('#ha-column-view').evaluate(n=>n.scrollTop))-departure.scroll)<2);
      assert.equal(await q('dialog[open]').count(),0);
      await page.goForward();await viewer.waitFor();await checkImageDecode(largeImg,12000);await settle();
      assert.equal(await q('dialog[open]').count(),1);
      assert.equal(await img.getAttribute('src')===await largeImg.getAttribute('src'),true);
      assert.deepEqual(await pixel(largeImg),record.zoom);
      record.forward=await view();
      if(width===1378&&key==='cover'){
        await page.reload({timeout:60000,waitUntil:'domcontentloaded'});
        await viewer.waitFor();await checkImageDecode(largeImg,12000);await settle();
        assert.deepEqual(await pixel(largeImg),record.zoom);
      }
    }
    await press(toggle);await settle();
    assert.deepEqual(await pixel(largeImg),record.fit);
    assert.deepEqual((await view()).offset,[0,0]);
    if(mobile||!pan)await press(close);
    else await page.keyboard.press('Escape');
    await viewer.waitFor({state:'hidden'});
    await settle();
    assert.equal(page.url(),record.route);
    assert.deepEqual(await page.evaluate(()=>({pose:history.state.atlas.camera,depth:history.state.atlas.depth})),before);
    assert.ok(await button.evaluate(n=>n===document.activeElement));
    record.after=await q('#ha-column-view').evaluate(n=>n.scrollTop);
    assert.ok(Math.abs(record.after-departure.scroll)<2,key+' reading scroll');
  }
  try{
    await story(photo);
    await check('cover',q('#ha-column-cover figure').first(),true);
    await check('panorama',q('#ha-column-section-1 .field-photo').last());
    if([390,1378].includes(width)){
      for(const [i,node] of (await q('#ha-column-body .field-photo').all()).entries()){
        if(i!==1)await check('dawn-'+i,node);
      }
      await story(ice);
      for(const [i,node] of (await q('#ha-column-body .field-photo').all()).entries())await check('season-'+i,node,i===0);
    }else{
      await story(ice);
      await check('season',q('#ha-column-body .field-photo').nth(1));
    }
    assert.deepEqual(result.external,[]);assert.deepEqual(result.errors,[]);
    const r=result.frames[0];
    console.log('PASS',width,height,theme,result.frames.length,'photos',r.inline.w,r.fit.w,r.zoom.w);
    result.status='pass';
  }catch(error){
    result.status='failure';result.error=error.stack;
    await save('failure').catch(()=>{});
    console.error('FAIL',width,result.frames.at(-1)?.key,error);
    process.exitCode=1;
  }finally{
    fs.writeFileSync(path.resolve(out,width+'.json'),JSON.stringify(result,null,2)+'\n');
    await page.close();
  }
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of sizes)await inspect(browser,width)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
