// Local streaming build only. Never add timing probes to the shipped atlas.
const {chromium}=require('playwright');
const base=process.argv.slice(2).find(arg=>!arg.startsWith('--'))||'http://127.0.0.1:8875/web/';
// Keep the normal return tour unchanged. Pass --yala to compare the first
// flight and a repeat with the same renderer, camera and resident textures.
const repeatYala=process.argv.includes('--yala');
// --switch isolates network contention. Use a fresh, uncached page for each
// pass and only throttle after the overview is ready. Keep animation out.
async function measureSwitch(browser,width){
 const mobile=width===390;
 const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
 try{
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
  await page.goto(base);
  await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas')?.dataset.shade==='detail');
  const requests=new Map();
  cdp.on('Network.requestWillBeSent',({request,requestId})=>{
   const tile=request.url.match(/\/tiles\/(.+)-[0-9a-f]{12}\.json$/)?.[1];
   if(tile) requests.set(requestId,{tile,bytes:0,status:'pending'});
  });
  cdp.on('Network.dataReceived',({requestId,dataLength})=>{
   const job=requests.get(requestId);
   if(job) job.bytes+=dataLength;
  });
  for(const status of ['loadingFinished','loadingFailed']){
   cdp.on('Network.'+status,({requestId})=>{
    const job=requests.get(requestId);
    if(job) job.status=status;
   });
  }
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:80,downloadThroughput:1e6,uploadThroughput:1e6});
  await page.evaluate(()=>{location.hash='place=gongga'});
  await page.waitForTimeout(350);
  const start=await page.evaluate(()=>{location.hash='place=five-flower-lake';return performance.now()});
  await page.waitForFunction(()=>document.querySelector('#ha-scene>canvas')?.dataset.core==='core-five-flower-lake',null,{timeout:60000});
  const ms=Math.round(await page.evaluate(()=>performance.now())-start);
  console.log(width,'gongga → five-flower-lake',JSON.stringify({ms,requests:[...requests.values()]}));
 }finally{await page.close()}
}
async function measure(browser,width){
 const page=await browser.newPage({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
 try{
  if(repeatYala)await page.addInitScript(()=>{
   const gl=WebGL2RenderingContext.prototype,read=gl.getParameter;
   window.filterChecks=[];
   gl.getParameter=function(key){
    if(key!==0x84ff)return read.call(this,key); // MAX_TEXTURE_MAX_ANISOTROPY_EXT
    const start=performance.now(),value=read.call(this,key);
    filterChecks.push({phase:performance.getEntriesByName('atlas-map-interactive').length?'flight':'startup',
      ms:Math.round((performance.now()-start)*10)/10,value});
    return value;
   };
  });
  await page.route('**/tiles/atlas-*.js',async route=>{
   const response=await route.fetch();
   const body=(await response.text()).replace('function prepareGroupFlight(){',`
    window.readFlight=()=>({moving:!!flight,area:state.area,
      travel:[...rendererCache.get(canvas).terrain.values()].some(tile=>
        tile.mesh.visible&&tile.material.uniforms.travelLod?.value===1)});
    function prepareGroupFlight(){`);
   await route.fulfill({response,body});
  });
  await page.goto(base);
  await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
  const settle=route=>page.waitForFunction(route=>{
   const c=document.querySelector('#ha-scene>canvas').dataset;
   return history.state?.atlas?.route===route&&!readFlight().moving&&c.imagery===readFlight().area;
  },route,{timeout:60000});
  const begin=()=>page.evaluate(()=>{
   window.ticks=[performance.now()];
   window.travelFrames=0;
   const record=()=>{
    ticks.push(performance.now());
    if(readFlight().travel)window.travelFrames++;
    window.sample=requestAnimationFrame(record);
   };
   window.sample=requestAnimationFrame(record);
  });
  const end=async name=>console.log(width,name,await page.evaluate(()=>{
   cancelAnimationFrame(sample);
   const intervals=ticks.slice(1).map((t,i)=>Math.round(t-ticks[i])).sort((a,b)=>a-b);
   if(readFlight().travel)throw new Error('Texture filtering did not return to full quality');
   return {ms:Math.round(performance.now()-ticks[0]),frames:intervals.length,travelFrames,p95:intervals[Math.floor(.95*intervals.length)],max:intervals.at(-1)};
  }));
  await begin();
  await page.evaluate(()=>location.hash='place=yala');
  await settle('#place=yala');
  await end('yala');
  if(repeatYala){
   await page.evaluate(()=>history.back());
   await page.waitForFunction(()=>history.state?.atlas?.route==='#story=overview'&&!readFlight().moving&&
    document.querySelector('#ha-scene>canvas').dataset.modelBlend==='1.000',null,{timeout:60000});
   await begin();
   await page.evaluate(()=>location.hash='place=yala');
   await settle('#place=yala');
   await end('yala-repeat');
   console.log(width,'anisotropy',await page.evaluate(()=>filterChecks));
   return;
  }
  for(const [group,id] of [['gongga','yaha'],['meili','feilai']]){
   const route='#group='+group;
   await page.evaluate(h=>location.hash=h,route);
   await settle(route);
   await page.evaluate(id=>document.querySelector('[data-group-marker="'+id+'"]').click(),id);
   await page.waitForFunction(h=>history.state.atlas.route!==h&&!readFlight().moving,route,{timeout:60000});
   await begin();
   await page.evaluate(()=>history.back());
   await settle(route);
   await end(group);
  }
 }finally{await page.close();}
}
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const run=process.argv.includes('--switch')?measureSwitch:measure;
 try{for(const width of [390,1350])await run(browser,width);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
