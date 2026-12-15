// Exercise a live system setting change without shipping probes in the map.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('**/tiles/atlas-*.js',async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace('function prepareGroupFlight(){',`
      motion.addEventListener('change',event=>{window.motionChanged=event.matches});
      window.motionProbe=()=>{
        const view=rendererCache.get(canvas);
        return {pose:{...camera},vertical,moving:!!flight,reduced:motion.matches,
          damping:view?.orbit.enableDamping,imagery:canvas.dataset.imagery,
          blending:!!(view?.elevationHandoff||view?.coreRevealFlight||view?.modelBlendFlight||view?.modelScaleFlight)};
      };
      function prepareGroupFlight(){`);
    await route.fulfill({response,body});
  });
  const preference=async reduce=>{
    await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
    // Chromium can expose matches before dispatching the media change event.
    await page.waitForFunction(reduce=>window.motionChanged===reduce&&motionProbe().reduced===reduce,reduce);
    return page.evaluate(async()=>{
      await new Promise(requestAnimationFrame);
      return motionProbe();
    });
  };
  const samePose=(actual,expected)=>{
    for(const [key,value] of Object.entries(expected))assert.ok(Math.abs(actual[key]-value)<.0001,
      width+' '+key+' '+actual[key]+' expected '+value);
  };
  try{
    await page.goto(new URL('#group=jiuzhai',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    await page.waitForFunction(()=>motionProbe().imagery===history.state.atlas.map.area&&!motionProbe().moving);
    const initial=await page.evaluate(()=>motionProbe());
    assert.equal(initial.damping,true);
    const quiet=await preference(true);
    assert.equal(quiet.damping,false,'idle controls must stop damping');
    samePose(quiet.pose,initial.pose);
    assert.equal((await preference(false)).damping,true);
    const enter=()=>page.evaluate(async()=>{
      document.querySelector('[data-group-marker="five-flower"]').click();
      const {camera,vertical}=history.state.atlas;
      await new Promise(requestAnimationFrame);
      return {camera,vertical,...motionProbe()};
    });
    const start=await enter();
    assert.ok(start.moving&&start.pose.zoom<start.camera.zoom);
    const stopped=await preference(true);
    assert.ok(!stopped.moving&&!stopped.blending&&!stopped.damping,'motion continued after reduced motion was requested');
    samePose(stopped.pose,start.camera);
    assert.equal(stopped.vertical,start.vertical);
    await page.goBack({waitUntil:'commit'});
    await page.waitForFunction(()=>location.hash==='#group=jiuzhai');
    const returned=await page.evaluate(()=>motionProbe());
    assert.ok(!returned.moving);
    samePose(returned.pose,initial.pose);
    const resumed=await preference(false);
    assert.ok(!resumed.moving&&resumed.damping);
    samePose(resumed.pose,initial.pose);
    // Open the associated article before the flight can finish, then return.
    const second=await enter();
    assert.ok(second.moving);
    const readingTop=await page.evaluate(mobile=>{
      if(!motionProbe().moving)throw new Error('Article opened too late');
      if(mobile)document.querySelector('button[data-mobile-view=reading]').click();
      const article=document.querySelector('#ha-place-facts .trip-article');
      article.scrollIntoView({block:'center',behavior:'instant'});
      const panel=document.querySelector('#ha-reading-panel');
      const top=panel.scrollTop;
      addEventListener('popstate',()=>{window.restoredTop=panel.scrollTop},{once:true});
      article.click();
      return top;
    },mobile);
    assert.ok(readingTop>0);
    assert.match(page.url(),/article=five-flower-water/);
    await page.goBack({waitUntil:'commit'});
    await page.waitForFunction(()=>location.hash==='#place=five-flower-lake'&&!motionProbe().moving);
    samePose((await page.evaluate(()=>motionProbe())).pose,second.camera);
    assert.equal(await page.evaluate(()=>window.restoredTop),readingTop,'reading panel jumped on return');
    assert.equal(await page.locator('#ha-reading-panel').evaluate(panel=>panel.scrollTop),readingTop);
    assert.deepEqual(errors,[]);
    console.log('Live reduced motion, return and early article entry passed at',width);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [390,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
