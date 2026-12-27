// Pause the real responses halfway. No timers fake a byte count on the page.
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const base=process.argv[2]||'http://127.0.0.1:8890/';

// Compare what the browser actually unpacked with the original coordinates and
// all four terrain channels. The compressed and compatibility paths run once each.
async function checkOverview(page){
  const {ridge,...lines}=await page.evaluate(async()=>{
    const {waterSource,principalRiverPaths,rangeWater,localWater,lixiaoRoad,passRoads,
           provincialBoundaries,iceSource,ridge}=await window.testOpening;
    delete window.testOpening;
    let bytes='';
    for(let i=0;i<ridge.length;i+=16384)bytes+=String.fromCharCode(...ridge.subarray(i,i+16384));
    return {waterSource,principalRiverPaths,rangeWater,localWater,lixiaoRoad,passRoads,
            provincialBoundaries,iceSource,ridge:btoa(bytes)};
  });
  function source(name){
    const text=readFileSync(resolve(__dirname,'../data/'+name+'.js'),'utf8');
    return JSON.parse(text.slice(text.indexOf('=')+1).trim().replace(/;$/,''));
  }
  for(const [key,file] of Object.entries({
    waterSource:'three-rivers',principalRiverPaths:'principal-rivers',rangeWater:'range-water',
    localWater:'local-water',lixiaoRoad:'lixiao',passRoads:'pass-roads',
    provincialBoundaries:'provincial-boundaries',iceSource:'glaciers'
  }))assert.deepEqual(lines[key],source('vectors/'+file),file);
  assert.ok(ridge===source('terrain/ridge-colors').height,'Terrain colours differ from source');
}
// Block selected transfers before the headers. Observe the signal handed
// to fetch, then deliberately deliver a stale failure after revisiting.
async function checkSwitch(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.addInitScript(()=>{
      const native=window.fetch, jobs=window.tileJobs={};
      window.fetch=async(path,options)=>{
        const id=String(path).match(/tiles\/(.+)-[0-9a-f]{12}\.json$/)?.[1];
        if(id){
          const item={signal:options?.signal};
          const count=(jobs[id]??=[]).push(item);
          if(count===1&&['close-gongga','core-gongga','close-jiuzhai','core-five-flower-lake',
                         'close-xindu-group','close-lijiang'].includes(id)){
            await new Promise(resolve=>{item.release=resolve});
            if(item.signal?.aborted) throw new Error('Old response');
          }
        }
        return native(path,options);
      };
    });
    const change=id=>page.evaluate(id=>location.hash='place='+id,id);
    const started=id=>page.waitForFunction(id=>window.tileJobs[id]?.length,id);
    await page.goto(new URL('#place=gongga',base).href,{waitUntil:'commit'});
    await started('core-gongga');
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    await change('five-flower-lake');
    await started('core-five-flower-lake');
    await page.waitForFunction(()=>tileJobs['close-gongga'][0].signal?.aborted&&tileJobs['core-gongga'][0].signal?.aborted);
    await change('long-lake');
    await started('core-long-lake');
    await page.waitForFunction(()=>tileJobs['core-five-flower-lake'][0].signal?.aborted);
    await change('five-flower-lake');
    await page.waitForFunction(()=>tileJobs['core-five-flower-lake'].length===2);
    assert.deepEqual(await page.evaluate(()=>[
      tileJobs['close-jiuzhai'].length,tileJobs['close-jiuzhai'][0].signal.aborted,
      !!tileJobs['overview-context'],!!tileJobs.regional
    ]),[1,false,false,false]);
    await page.evaluate(()=>Object.values(tileJobs).flat().forEach(job=>job.release?.()));
    await page.waitForFunction(()=>{
      const c=document.querySelector('#ha-scene>canvas').dataset;
      return c.imagery==='close-jiuzhai'&&c.core==='core-five-flower-lake';
    });
    assert.equal(await page.evaluate(()=>tileJobs['close-gongga'].length),1);
    assert.ok(await page.locator('#ha-layer-load').isHidden());
    // Both the mountain and the observer's foreground must survive a redraw.
    for(const [place,area,station] of [
      ['juli-platform','close-gongga-group','close-xindu-group'],
      ['lijiang-black-dragon','close-yulong-group','close-lijiang']
    ]){
      await change(place);
      await started(station);
      await page.waitForFunction(area=>document.querySelector('#ha-scene>canvas').dataset.imagery===area,area);
      await page.setViewportSize({width,height:790});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      assert.deepEqual(await page.evaluate(([area,station])=>[area,station].map(id=>
        [tileJobs[id].length,tileJobs[id][0].signal.aborted]),[area,station]),[[1,false],[1,false]]);
      // Release the actual held request once. Require its own successful
      // response before checking that both optical layers survived the redraw.
      const [response]=await Promise.all([
        page.waitForResponse(r=>new URL(r.url()).pathname.match(/\/tiles\/(.+)-[a-f0-9]{12}\.json$/)?.[1]===station),
        page.evaluate(id=>tileJobs[id][0].release(),station)
      ]);
      assert.ok(response.ok(),station+' HTTP '+response.status());
      await page.waitForFunction(({area,station})=>{
        const frame=document.querySelector('#ha-scene>canvas').dataset;
        return frame.imagery===area&&frame.stationImagery===station;
      },{area,station},{timeout:30000,polling:100});
      await page.setViewportSize({width,height:800});
    }
    assert.deepEqual(errors,[]);
    console.log(width,'abandoned deep link, shared valley, delayed backdrops, same-tile revisit and paired viewpoints passed');
  }finally{await page.close()}
}
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:800},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.addInitScript(legacy=>{
      if(legacy) Object.defineProperty(window,'DecompressionStream',{value:undefined});
      const fetchNative=window.fetch;
      const attempts={};
      window.fetch=async(path,...rest)=>{
        const result=await fetchNative(path,...rest);
        if(!/overview-.*\.bin|core-(five-flower-lake|yala)-.*\.json/.test(path)) return result;
        if(attempts[path]) return result;
        attempts[path]=true;
        const bytes=new Uint8Array(await result.arrayBuffer());
        const half=Math.floor(bytes.length/2);
        return new Response(new ReadableStream({
          start(controller){
            controller.enqueue(bytes.subarray(0,half));
            window.resumeTestStream=ok=>{
              if(!ok) return controller.error(new Error('Test stream interrupted'));
              controller.enqueue(bytes.subarray(half));
              controller.close();
            };
          }
        }));
      };
    },!mobile);
    const resume=ok=>page.evaluate(ok=>window.resumeTestStream(ok),ok);
    await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit'});
    await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.waitForFunction(()=>document.querySelector('.atlas-loading-progress')?.value>=49);
    assert.ok(await page.locator('.atlas-loading-percent').innerText().then(text=>/^(49|50)%$/.test(text)));
    assert.equal(await page.locator('.atlas').evaluate(n=>n.inert),true);
    await page.evaluate(()=>{window.testOpening=window.atlasOpening});
    await resume(true);
    const canvas=page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas');
    await canvas.waitFor();
    const packs=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>r.name).filter(n=>n.endsWith('.bin')));
    assert.equal(packs.length,1);
    assert.equal(packs[0].includes('overview-raw-'),!mobile);
    await checkOverview(page);
    const notice=page.locator('#ha-layer-load');
    const change=id=>page.evaluate(id=>location.hash=id,id);
    const stalled=()=>page.waitForFunction(()=>{
      const m=document.querySelector('#ha-layer-load');
      const value=m.querySelector('progress').value;
      return !m.hidden&&value>=49&&value<=50;
    });
    await change('place=five-flower-lake');
    await stalled();
    assert.equal(await notice.locator('b').innerText(),'载入高清影像');
    await resume(false);
    const retry=notice.locator('button');
    await retry.waitFor();
    const before=await page.evaluate(()=>history.state.atlas.camera);
    if(mobile)await retry.tap();else await retry.click();
    await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas').dataset.core==='core-five-flower-lake');
    assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),before);
    assert.ok(await notice.isHidden());
    await change('place=yala');
    await stalled();
    await change('story=overview');
    await notice.waitFor({state:'hidden'});
    await resume(false);
    await page.waitForFunction(()=>document.querySelector('#ha-scene').dataset.model==='true');
    assert.ok(await notice.isHidden());
    assert.deepEqual(errors,[]);
    console.log(width,'cover, byte counts, interrupted transfer, retry and obsolete layer passed');
  }finally{await page.close()}
}

async function checkRawChecksum(page){
  let altered=false;
  await page.addInitScript(()=>Object.defineProperty(window,'DecompressionStream',{value:undefined}));
  await page.route('**/tiles/overview-raw-*.bin',async route=>{
    const response=await route.fetch();
    const body=await response.body();
    // One changed byte can silently remove the attribution on every photograph.
    // Keep the original length and a valid JSON string in the dictionary.
    const position=body.indexOf('"author"\n',4);
    assert.ok(position>=4,'Missing author dictionary entry');
    body[position+6]^=1;
    altered=true;
    await route.fulfill({response,body});
  },{times:1});
  await page.goto(new URL('#place=five-flower-lake',base).href);
  await page.locator('.atlas-loading-retry').click();
  await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas')?.dataset.core==='core-five-flower-lake');
  assert.ok(altered&&page.url().endsWith('#place=five-flower-lake'));
  console.log('Same-length corruption rejected, raw retry retained the deep link');
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const width of [320,761])await check(browser,width);
    for(const width of [390,1378])await checkSwitch(browser,width);
    const page=await browser.newPage();
    await page.route('**/tiles/overview-*.bin',route=>route.abort(),{times:1});
    await page.goto(new URL('#group=bipeng',base).href);
    await page.locator('.atlas-loading-retry').click();
    await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas')?.dataset.imagery==='close-bipeng');
    assert.ok(page.url().endsWith('#group=bipeng'));
    console.log('Cover retry retained the deep link');
    // A hash change inside the previous map would never reload the overview.
    await page.close();
    await checkRawChecksum(await browser.newPage());
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
