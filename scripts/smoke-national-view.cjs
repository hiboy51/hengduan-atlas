// Exercise a real wheel and a single, unbroken two-finger pinch in each direction.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:8890/';
const home='#story=overview',scene='#ha-scene',map=scene+'>canvas';
const replay=home+'&intro=1',introKey='hengduan.nationalIntro.v1';
const introMark=page=>page.evaluate(key=>localStorage.getItem(key),introKey);
const ready='#hengduan-atlas:not([data-atlas-loading])';
const phase=(page,name)=>page.waitForFunction(expected=>
  document.querySelector('#ha-scene')?.dataset.scaleView===expected,name);
const log=page=>page.evaluate(()=>window.scaleLog);

// Observe before the first script runs. An intro that ends before page.goto
// resolves should still count, including when opening the offline file.
async function session(browser,touch=false,reduce=false){
  const context=await browser.newContext({
    viewport:touch?{width:390,height:844}:{width:1280,height:890},
    hasTouch:touch,isMobile:touch,reducedMotion:reduce?'reduce':'no-preference'
  });
  const errors=[];
  context.on('page',p=>p.on('pageerror',e=>errors.push(e.message)));
  await context.addInitScript(key=>{
    const seen=window.scaleLog=[];
    // Sample the actual blend sent to WebGL. Merely observing the start
    // and end DOM states missed an entire skipped arrival on cold startup.
    const weights=window.scaleWeights={intro:[],outward:[],inward:[]};
    const gl=WebGL2RenderingContext.prototype,tracked=new WeakSet();
    const locate=gl.getUniformLocation,send=gl.uniform1f;
    gl.getUniformLocation=function(program,name){
      const location=locate.call(this,program,name);
      if(location&&name==='visibility')tracked.add(location);
      return location;
    };
    gl.uniform1f=function(location,value){
      if(tracked.has(location)){
        const stage=weights[this.canvas.parentElement?.dataset.scaleView];
        if(stage)stage.push([value,this.canvas.dataset.shade]);
        if(stage===weights.intro&&window.sampleLanding){
          if(localStorage.getItem(key))window.markedDuringIntro=true;
          if(value<.01)queueMicrotask(()=>window.sampleLanding(this.canvas));
        }
      }
      return send.call(this,location,value);
    };
    new MutationObserver(records=>{
      for(const {target} of records){
        if(target.id!=='ha-scene'||seen.at(-1)===target.dataset.scaleView)continue;
        seen.push(target.dataset.scaleView);
        if(target.dataset.scaleView==='national'){
          // A later locator query can miss an unpositioned first frame.
          const button=target.querySelector('.national-target');
          const css=getComputedStyle(button),box=button.getBoundingClientRect();
          window.nationalHitReady=Boolean(css.getPropertyValue('--focus-x')&&css.getPropertyValue('--focus-y')&&
            box.width>=44&&box.height>=44&&!button.disabled);
        }
      }
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-scale-view']});
  },introKey);
  context.setDefaultTimeout(30000);
  return {context,errors};
}

async function openHome(context,hash,intro){
  const page=await context.newPage();
  await page.goto(new URL(hash,base).href,{waitUntil:'domcontentloaded'});
  await checkHome(page,intro);
  return page;
}

async function checkHome(page,intro){
  await page.waitForSelector(ready+' '+map+'[data-mode=webgl]');
  await page.waitForFunction(()=>performance.getEntriesByName('atlas-map-interactive').length>0);
  await phase(page,'regional');
  const steps=await log(page);
  assert.equal(steps.filter(s=>s==='intro').length,+intro,'unexpected opening '+steps);
  if(intro)assert.equal(await page.locator(map).getAttribute('data-shade'),'detail');
  assert.equal(new URL(page.url()).hash,home);
}

async function checkHighlight(page){
  assert.ok(await page.evaluate(()=>window.nationalHitReady),'national highlight must be positioned on its first frame');
  const target=page.locator('.national-target');
  assert.equal(await target.getAttribute('aria-label'),'回到横断山区');
  assert.equal((await target.textContent()).trim(),'');
  assert.ok(await target.evaluate(button=>['::before','::after'].every(pseudo=>
    ['none','normal'].includes(getComputedStyle(button,pseudo).content)
  )),'highlight still has a leader or caption');
  assert.ok(await target.evaluate(button=>{
    const css=getComputedStyle(button),box=button.getBoundingClientRect();
    const bounds=button.parentElement.getBoundingClientRect();
    const x=bounds.left+parseFloat(css.getPropertyValue('--focus-x'));
    const y=bounds.top+parseFloat(css.getPropertyValue('--focus-y'));
    return css.backgroundColor==='rgba(0, 0, 0, 0)'&&box.width>=44&&box.height>=44&&
      Math.hypot(box.left+box.width/2-x,box.top+box.height/2-y)<1;
  }),'return hit area must be transparent and centered on the highlight');
  assert.ok(await target.isEnabled());
  return target;
}

async function target(page){
  return page.locator(map).evaluate(c=>{
    const r=c.getBoundingClientRect();
    for(const v of [.55,.4,.68,.32,.76,.25])for(const u of [.5,.45,.55]){
      const x=r.x+r.width*u,y=r.y+r.height*v;
      if([-100,-40,0,40,100].every(dx=>{
        const hit=document.elementFromPoint(x+dx,y);
        return hit?.closest('#ha-scene')&&!hit.closest('button,a,summary,input');
      }))return {x,y};
    }
    throw Error('No unobstructed two-finger area on '+c.parentElement.dataset.scaleView);
  });
}

async function cross(page,cdp,out,reduce){
  const {x,y}=await target(page);
  const moving=out?'outward':'inward',end=out?'national':'regional';
  const transition=()=>phase(page,reduce?end:moving);
  if(cdp){
    const touch=(type,d)=>cdp.send('Input.dispatchTouchEvent',{type,
      touchPoints:d?[{id:1,x:x-d,y},{id:2,x:x+d,y}]:[]});
    const start=out?100:40;
    await touch('touchStart',start);
    try{
      for(const d of (out?[85,65,40]:[55,75,100]))await touch('touchMove',d);
      // Crossing must start without lifting either finger or confirming again.
      await transition();
      if(!reduce)await touch('touchMove',start);
    }finally{await touch('touchEnd')}
  }else{
    await page.mouse.move(x,y);
    const delta=out?880:-880;
    await page.mouse.wheel(0,delta);
    await transition();
    if(!reduce)await page.mouse.wheel(0,-delta);
  }
  await phase(page,end);
  assert.equal(new URL(page.url()).hash,home);
}

async function check(browser,touch,reduce){
  const {context,errors}=await session(browser,touch,reduce);
  try{
    const page=await openHome(context,touch?home:'',!reduce);
    assert.equal(await introMark(page),reduce?null:'1');
    const canvas=await page.locator(map).elementHandle();
    const cdp=touch?await context.newCDPSession(page):null;
    const start=await page.evaluate(()=>history.state.atlas);
    const before=(await log(page)).length;
    await cross(page,cdp,true,reduce);
    await checkHighlight(page);
    assert.ok(await page.locator('.compass').isDisabled());
    if(!touch){
      await page.locator('#ha-reading-panel h1, #ha-reading-panel h2').first().click();
      assert.equal(await page.locator(scene).getAttribute('data-scale-view'),'national');
    }
    await cross(page,cdp,false,reduce);
    assert.ok(await page.locator('.compass').isEnabled());
    await page.waitForFunction(zoom=>document.querySelector('#ha-scene>canvas').dataset.cameraZoom===zoom.toFixed(3)
      &&history.state.atlas.camera.zoom.toFixed(3)===zoom.toFixed(3),start.camera.zoom);
    const after=await page.evaluate(()=>history.state.atlas);
    for(const key of ['u','v','yaw','angle','zoom']){
      assert.ok(Math.abs(after.camera[key]-start.camera[key])<.001,'changed regional '+key);
    }
    assert.equal(after.depth,start.depth);
    const steps=(await log(page)).slice(before);
    assert.deepEqual(steps,reduce?['national','regional']:['outward','national','inward','regional']);
    if(!reduce){
      for(const [name,frames] of Object.entries(await page.evaluate(()=>window.scaleWeights))){
        const values=frames.map(f=>f[0]);
        const samples=values.filter(x=>x>0&&x<1);
        assert.ok(samples.length>=6,name+' skipped the overlap');
        assert.ok(frames.every(f=>f[1]==='detail'),name+' used incomplete relief');
        const ascending=name==='outward';
        const stops=[ascending?0:1,...values,ascending?1:0];
        const steps=stops.slice(1).map((w,i)=>(ascending?1:-1)*(w-stops[i]));
        assert.ok(steps.every(s=>s>=0&&s<.20),name+' blend discontinuity '+steps);
        console.log(name,samples.length,'mixed frames, max step',Math.max(...steps).toFixed(3));
      }
    }
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    if(reduce){
      await cross(page,cdp,true,true);
      for(const key of ['relief','overview']){
        await page.locator('button[data-story='+key+']').click();
        await page.waitForURL(url=>url.hash==='#story='+key);
        await phase(page,'regional');
      }
      assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene>canvas')));
    }
    await page.close();
    if(!reduce){
      // A fresh tab shares localStorage, but has no previous history snapshot.
      const second=await openHome(context,touch?'':home,false);
      await second.close();
    }
    if(!touch)await openHome(context,replay,!reduce);
    assert.deepEqual(errors,[]);
    console.log(touch?'pinch':'wheel',reduce?'reduced motion and chapter reset':'intro once and locked return',steps);
  }finally{await context.close()}
}

async function deepLink(browser,hash,selector,expected=hash){
  const {context,errors}=await session(browser);
  try{
    const page=await context.newPage();
    await page.goto(new URL(hash,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(ready+' '+selector);
    assert.equal(new URL(page.url()).hash,expected);
    assert.ok(!(await log(page)).includes('intro'),'intro on deep link '+hash);
    assert.deepEqual(errors,[]);
  }finally{await context.close()}
}

async function recovery(browser,flat){
  const {context,errors}=await session(browser,true);
  try{
    const page=await context.newPage();
    if(flat)await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl')?null:get.call(this,type,...args);
      };
    });
    const resource='**/tiles/national-view-*.bin';
    let failed=0;
    if(!flat)await page.route(resource,r=>{failed++;return r.abort()});
    await page.goto(new URL(home,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(ready+' '+map);
    await phase(page,'regional');
    assert.ok(!(await log(page)).includes('intro'));
    assert.equal(await introMark(page),null);
    if(!flat){
      assert.equal(failed,1);
      await page.unroute(resource);
    }
    await page.locator(map).press('-');
    await phase(page,'national');
    const highlight=await checkHighlight(page);
    await highlight.click();
    await phase(page,'regional');
    assert.equal(new URL(page.url()).hash,home);
    if(!flat){
      // A successful manual round trip never consumed the missed opening.
      assert.equal(await introMark(page),null);
      await page.reload({waitUntil:'domcontentloaded'});
      await checkHome(page,true);
      assert.equal(await introMark(page),'1');
    }
    assert.deepEqual(errors,[]);
    console.log(flat?'2D direct switch':'Failed national layer, manual retry and first intro on reload','passed');
  }finally{await context.close()}
}

async function blockedStorage(browser){
  const {context,errors}=await session(browser,true);
  try{
    await context.addInitScript(()=>Object.defineProperty(window,'localStorage',{
      get(){throw new DOMException('Storage unavailable','SecurityError')}
    }));
    const page=await openHome(context,home,true);
    await page.reload({waitUntil:'domcontentloaded'});
    await checkHome(page,false);
    assert.deepEqual(errors,[]);
    console.log('Blocked localStorage still plays once in this tab');
  }finally{await context.close()}
}

// Check the actual pixels at the end of the 556px flight. RC2 had a straight
// frame inside the canvas even when its GPU weights changed continuously.
function watchLanding(){
  const probe=document.createElement('canvas');
  const ctx=probe.getContext('2d',{willReadFrequently:true});
  window.landings=[];
  window.sampleLanding=canvas=>{
    const {width:w,height:h}=canvas;
    probe.width=w;
    probe.height=h;
    ctx.drawImage(canvas,0,0);
    const pixels=ctx.getImageData(0,0,w,h).data;
    // The median signed step across a whole line ignores isolated mountain ridges.
    function edge(size,length,normal,tangent){
      const row=new Int16Array(length);
      let peak=0;
      for(let i=Math.floor(size*.87);i<size-9;i++){
        for(let c=0;c<3;c++){
          let p=normal*i+c;
          for(let j=0;j<length;j++,p+=tangent)row[j]=pixels[p+9*normal]-pixels[p];
          row.sort();
          peak=Math.max(peak,Math.abs(row[length>>1]));
        }
      }
      return peak;
    }
    window.landings.push([edge(h,w,w*4,4),edge(w,h,4,w*4)]);
  };
  window.progressLog=[];
  const meter=document.querySelector('.atlas-loading-progress');
  new MutationObserver(()=>window.progressLog.push(meter.value))
    .observe(meter,{attributes:true,attributeFilter:['value']});
}

async function lateShade(browser){
  const {context,errors}=await session(browser,true);
  let resume;
  const delayed=new Promise(resolve=>{resume=resolve});
  try{
    const page=await context.newPage();
    await page.setViewportSize({width:556,height:1187});
    const shade='**/tiles/atlas-shade-*.webp';
    await page.route(shade,async route=>{
      await delayed;
      await route.continue();
    });
    const requested=page.waitForRequest(shade);
    await page.goto(new URL(home,base).href,{waitUntil:'domcontentloaded'});
    await requested;
    // Hold the actual response beyond RC2's 2100 ms cancellation deadline.
    await page.waitForTimeout(2350);
    const meter=page.locator('[data-atlas-loading] .atlas-loading-progress');
    assert.ok(await meter.isVisible(),'cover disappeared while waiting for hillshade');
    const value=await meter.getAttribute('value');
    assert.match(value,/^\d{1,2}$/,'missing or premature progress '+value);
    assert.equal(await page.locator('.atlas-loading-percent').textContent(),value+'%');
    assert.ok(!(await log(page)).includes('intro'));
    assert.equal(await introMark(page),null);
    await page.evaluate(watchLanding);
    resume();
    await checkHome(page,true);
    assert.ok(await page.evaluate(()=>window.scaleWeights.intro.length>0&&
      window.scaleWeights.intro.every(([,shade])=>shade==='detail')&&!window.markedDuringIntro),
      'intro used unfinished relief or was marked as seen before the last frame');
    assert.equal(await introMark(page),'1');
    const [scores,progress]=await page.evaluate(()=>[landings,progressLog]);
    assert.ok(scores.length&&Math.max(...scores.flat())<9,'straight edge during arrival '+JSON.stringify(scores));
    assert.ok(progress.at(-1)===100&&progress.every((v,i)=>!i||v>=progress[i-1]),'opening progress '+progress);
    assert.deepEqual(errors,[]);
    console.log('Arrival edges',scores,'progress after release',progress);
    console.log('556 × 1187 delayed hillshade waited at '+value+'%, then completed the opening once');
  }finally{resume();await context.close()}
}

(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    await check(browser,false,false);
    await check(browser,true,false);
    await check(browser,false,true);
    await recovery(browser,true);
    await blockedStorage(browser);
    if(base.startsWith('http')){
      await recovery(browser,false);
      await lateShade(browser);
    }
    await deepLink(browser,home+'&range=shaluli',scene+'[data-range=shaluli] [data-geography-label]');
    await deepLink(browser,'#topic=ranges&article=feilai-morning','#ha-column-body');
    await deepLink(browser,'#topic=ranges&article=what-is-hengduan','#ha-column-section-3',
      '#topic=wetlands&article=lakes-and-pools&section=3');
    console.log('Fresh range and article links bypassed the national intro.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
