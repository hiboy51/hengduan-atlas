// Local streaming build only. Never add timing probes to the shipped atlas.
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
async function measure(browser,width){
 const page=await browser.newPage({viewport:{width,height:width===390?844:900},isMobile:width===390,hasTouch:width===390});
 try{
  await page.route('**/tiles/atlas-*.js',async route=>{
   const response=await route.fetch();
   const body=(await response.text()).replace('function prepareGroupFlight(){',
    'window.readFlight=()=>({moving:!!flight,area:state.area}); function prepareGroupFlight(){');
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
   const record=()=>{ticks.push(performance.now());window.sample=requestAnimationFrame(record)};
   window.sample=requestAnimationFrame(record);
  });
  const end=async name=>console.log(width,name,await page.evaluate(()=>{
   cancelAnimationFrame(sample);
   const intervals=ticks.slice(1).map((t,i)=>Math.round(t-ticks[i])).sort((a,b)=>a-b);
   return {ms:Math.round(performance.now()-ticks[0]),frames:intervals.length,p95:intervals[Math.floor(.95*intervals.length)],max:intervals.at(-1)};
  }));
  await begin();
  await page.evaluate(()=>location.hash='place=yala');
  await settle('#place=yala');
  await end('yala');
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
 try{for(const width of [390,1350])await measure(browser,width);}
 finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
