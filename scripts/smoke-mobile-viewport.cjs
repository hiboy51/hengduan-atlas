// Chromium simulations, not measurements of Android system fonts or browser chrome.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
const portrait={width:390,height:844};

async function check(browser){
  const page=await browser.newPage({viewport:portrait,isMobile:true,hasTouch:true,deviceScaleFactor:2,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const tap=selector=>page.locator(selector).tap();
  const camera=()=>page.evaluate(()=>history.state.atlas.camera);
  const explore='.head [data-mode=places]',search=page.locator('#atlas-explore input');
  const map='button[data-mobile-view=map]',read='button[data-mobile-view=reading]';
  try{
    await page.addInitScript(()=>{
      window.AudioContext=class extends AudioContext{
        constructor(...args){super(...args);window.liveAudio=this}
      };
    });
    await page.goto(new URL('#story=overview',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    await page.addStyleTag({content:'html{font-size:200%!important}'});
    const canvas=await page.locator('#ha-scene > canvas').elementHandle();
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    await tap(explore);
    await tap('#atlas-explore [data-kind=lake]');
    await search.fill('whh');
    await tap('#atlas-explore [data-destination=five-flower-lake]');
    const lake='#ha-scene > canvas[data-core=core-five-flower-lake]';
    await page.waitForSelector(lake);

    // Wait for the WebGL backing store as well as the visible CSS rectangle.
    async function resize(viewport){
      await page.setViewportSize(viewport);
      await page.waitForFunction(({width,height})=>{
        const c=document.querySelector('#ha-scene > canvas');
        return innerWidth===width&&innerHeight===height&&c.clientHeight>0&&
          Math.abs(c.width/c.clientWidth-c.height/c.clientHeight)<.01;
      },viewport);
      const blocked=await page.evaluate(()=>{
        const controls=document.querySelectorAll('.mobile-map-switch button,.sheet-handle:not([hidden]),.head [data-mode=places]');
        return [...controls].filter(el=>{
          const r=el.getBoundingClientRect();
          return !r.width||r.left<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5||
            !el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
        }).map(el=>el.textContent);
      });
      assert.deepEqual(blocked,[],JSON.stringify(viewport));
    }
    async function gesture(pinch=false){
      const {x,y}=await canvas.evaluate(c=>{
        const r=c.getBoundingClientRect(),x=r.x+r.width/2;
        for(const ratio of [.6,.4,.7,.3]){
          const y=r.y+r.height*ratio;
          if([-72,-36,0,36,72].every(dx=>document.elementFromPoint(x+dx,y)===c))return {x,y};
        }
        throw Error('No free strip for a two-finger gesture');
      });
      const before=await camera();
      const points=d=>pinch?[{id:1,x:x-d,y},{id:2,x:x+d,y}]:[{id:1,x:x+d,y}];
      await touch('touchStart',points(pinch?72:0));
      for(const d of pinch?[60,48,36]:[12,24,36])await touch('touchMove',points(d));
      await touch('touchEnd');
      // A slow frame may let history save an intermediate movement. Wait for
      // the final rendered zoom and compass heading before recording the pose.
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      await page.waitForFunction(({pinch,before})=>{
        const after=history.state.atlas.camera;
        const heading=parseFloat(document.querySelector('.compass i').style.transform.slice(7));
        if(Math.abs(heading-after.yaw*180/Math.PI)>.001||
          document.querySelector('#ha-scene > canvas').dataset.cameraZoom!==after.zoom.toFixed(3))return false;
        return pinch?after.zoom<before.zoom*.9:Math.abs(after.yaw-before.yaw)>.05;
      },{pinch,before});
      const after=await camera();
      // Rotation must not apply a zoom left over from the previous aspect ratio.
      if(!pinch)assert.ok(Math.abs(after.zoom-before.zoom)<.001,'rotation changed zoom '+before.zoom+' → '+after.zoom);
      assert.equal(await page.evaluate(()=>visualViewport.scale),1);
    }
    await resize({width:390,height:738});
    await gesture();
    await gesture(true);
    const pinched=await camera();
    await tap(read);
    await page.waitForSelector('[data-sheet=half] .sheet-handle');
    await resize({width:844,height:390});
    await tap('.sheet-handle');
    await page.waitForSelector('[data-sheet=full] .sheet-handle');
    await tap(map);
    assert.deepEqual(await camera(),pinched);
    await gesture();
    await resize(portrait);
    await gesture();
    const turned=await camera();

    // Simulate a persisted page interruption. No physical lock screen is involved.
    await tap('#ha-sound-toggle');
    await tap('[data-sound=cue]');
    await tap('#ha-sound form button');
    await page.waitForFunction(()=>window.liveAudio?.state==='running');
    for(const [event,state] of [['pagehide','suspended'],['pageshow','running']]){
      await page.evaluate(type=>window.dispatchEvent(new PageTransitionEvent(type,{persisted:true})),event);
      await page.waitForFunction(state=>liveAudio.state===state,state);
    }
    await tap('#ha-sound-toggle');
    await tap('#ha-mute-all');
    assert.deepEqual(await camera(),turned);

    await tap(read);
    await tap('#ha-place-facts .trip-article');
    await tap('.journal-tools button:last-child');
    const inline=page.locator('#ha-column-body [data-trip-target=jiuzhai-panda]');
    await inline.scrollIntoViewIfNeeded();
    const y=await page.locator('#ha-column-view').evaluate(n=>n.scrollTop);
    assert.ok(y>0);
    await inline.tap();
    await page.waitForSelector('#ha-scene > canvas[data-core=core-jiuzhai-panda]');
    await tap('.mobile-place-rail [data-place-directory]');
    await page.waitForFunction(y=>location.hash.includes('article=five-flower-water')&&
      Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,y);
    await tap('.journal-tools button:first-child');
    await page.waitForSelector('[data-sheet=half] .sheet-handle');
    await tap(map);
    await page.waitForSelector(lake);
    await tap(explore);
    assert.equal(await search.inputValue(),'whh');
    assert.equal(await page.locator('#atlas-explore [data-kind=lake]').getAttribute('aria-pressed'),'true');
    await tap('#atlas-explore [data-dismiss]');
    await page.waitForSelector('#atlas-explore',{state:'hidden'});
    assert.deepEqual(await camera(),turned);
    assert.ok(await canvas.evaluate(c=>c===document.querySelector('#ha-scene > canvas')));
    assert.deepEqual(errors,[]);
    console.log('Mobile 200% text, viewport height, landscape, zoom, rotation, audio events and article return passed.');
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{await check(browser)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
