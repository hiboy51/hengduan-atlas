// Verify the overview cues for all seven ranges and six rivers.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=new URL(process.argv[2]||'http://127.0.0.1:8813/web/');
const cases={
 range:['minshan','qionglai','daxue','shaluli','yunling','nu','gaoligong'],
 river:['367','309','540','15','40','146']
};
const hasGroup={range:new Set(['minshan','qionglai','daxue','shaluli','nu']),river:new Set(['15','40'])};
const timeout=20000;
async function readIfNeeded(page,control){
  if(!await control.isVisible()){
    const reading=page.locator('[data-mobile-view=reading]');
    if(await reading.isVisible()) await reading.click({timeout});
  }
}
(async()=>{
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  for(const width of [320,1378]){
   const p=await b.newPage({viewport:{width,height:width===320?680:900},hasTouch:width===320,isMobile:width===320,reducedMotion:'reduce'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(new URL('#story=overview',base).href);
   await p.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
   for(const [type,ids] of Object.entries(cases)){
    for(const id of ids){
     const route='#story=overview&'+type+'='+id;
     await p.evaluate(hash=>{location.hash=hash;},route);
     await p.waitForFunction(h=>location.hash===h&&history.state?.atlas?.route===h,route,{timeout});
     const cue=hasGroup[type].has(id) ? '[data-geography-kind=group]' : '[data-geography-label]';
     await p.locator(cue+':visible').first().waitFor({timeout});
    }
   }
   for(const [river,place,toHash] of [['146','ugong','#place=ugong'],['15','yulong','#group=yulong']]){
    const selector=p.locator('.range-river-toggle[data-river='+JSON.stringify(river)+']').first();
    await readIfNeeded(p,selector);
    await selector.click({timeout});
    const label=p.locator('[data-geography-label='+JSON.stringify(place)+']');
    await label.waitFor({state:'visible',timeout});
    const position=await label.boundingBox();
    await label.click({timeout});
    await p.waitForFunction(hash=>location.hash===hash,toHash,{timeout});
    await p.goBack({waitUntil:'commit',timeout});
    await p.waitForFunction(h=>location.hash===h,'#story=overview&river='+river,{timeout});
    await label.waitFor({state:'visible',timeout});
    const restored=await label.boundingBox();
    assert.ok(Math.hypot(restored.x-position.x,restored.y-position.y)<6,'History should restore the selected map and its camera.');
   }
   assert.deepEqual(errors,[]);
   console.log(width+'px: 13 selected maps have helpful labels; Nu and Jinsha links restore the terrain view.');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
