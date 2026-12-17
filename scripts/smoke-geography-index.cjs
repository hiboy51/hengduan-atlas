// Verify the overview cues for all seven ranges and six rivers.
const {chromium}=require('playwright');
const {checkMapClick}=require('./check-interaction.cjs');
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
// A settled screenshot misses a layout change in the frame before the zoom.
async function checkRangeFlight(browser,width,height){
  const mobile=width<=760;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'no-preference'});
  try{
    await page.goto(new URL('#story=overview',base).href);
    const marker=page.locator('.range-marker[data-mountain=shaluli]');
    await marker.waitFor({timeout});
    const start=await page.evaluate(()=>{
      const canvas=document.querySelector('#ha-scene > canvas');
      const measure=()=>{
        const {x,y,width,height}=canvas.getBoundingClientRect();
        return [x,y,width,height,canvas.width,canvas.height,document.querySelector('.map-intro').getBoundingClientRect().height];
      };
      const initial=measure();
      window.travel={zooms:[],changes:[]};
      function sample(){
        const values=measure();
        if(!canvas.isConnected||values.some((n,i)=>n!==initial[i]))travel.changes.push(values);
        const z=Number(canvas.dataset.cameraZoom);
        if(travel.zooms.at(-1)!==z){
          travel.zooms.push(z);
          travel.lastChange=performance.now();
        }
        requestAnimationFrame(sample);
      }
      sample();
      return travel.zooms[0];
    });
    const settle=async hash=>{
      // A software renderer can take over 20 seconds to produce the required
      // intermediate zooms. Fail a missed click or a motionless map separately.
      await page.waitForURL(url=>url.hash===hash,{timeout,waitUntil:'commit'});
      const startTime=await page.evaluate(()=>performance.now());
      await page.waitForFunction(({hash,startTime,idle})=>{
        const snapshot=history.state?.atlas;
        if(location.hash===hash&&snapshot?.route===hash&&travel.zooms.length>1&&
          travel.zooms.at(-1)===Number(snapshot.camera.zoom.toFixed(3)))return true;
        if(performance.now()-Math.max(startTime,travel.lastChange)>idle){
          throw new Error('No camera progress for '+hash+': '+JSON.stringify({
            route:snapshot?.route,target:snapshot?.camera?.zoom,zooms:travel.zooms
          }));
        }
        return false;
      },{hash,startTime,idle:timeout},{polling:150,timeout:60000});
      await page.waitForFunction(async()=>{
        for(let i=0;i<3;i++)await new Promise(requestAnimationFrame);
        return true;
      },null,{timeout});
      return page.evaluate(()=>{
        const zooms=travel.zooms;
        travel.zooms=[zooms.at(-1)];
        return zooms;
      });
    };
    await marker[mobile?'tap':'click']({timeout});
    const inward=await settle('#story=overview&range=shaluli');
    if(mobile)await page.locator('.map-intro').getByText(/沙鲁里山/).waitFor({timeout});
    await page.goBack({waitUntil:'commit'});
    const outward=await settle('#story=overview');
    assert.deepEqual(await page.evaluate(()=>travel.changes),[],width+'px: map resized during range selection or return');
    assert.equal(outward.at(-1),start);
    for(const zooms of [inward,outward]){
      const span=Math.log(zooms.at(-1)/zooms[0]);
      assert.ok(zooms.length>=9,'Insufficient intermediate zooms: '+zooms);
      for(let i=1;i<zooms.length;i++){
        const part=Math.log(zooms[i]/zooms[i-1])/span;
        assert.ok(part>=0&&part<.2,'Zoom reversed or skipped a phase: '+zooms);
      }
    }
    console.log(width+'px: Shaluli entry and return kept the canvas fixed, '+inward.length+'/'+outward.length+' zoom samples.');
  }finally{await page.close()}
}
(async()=>{
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
  await checkRangeFlight(b,596,1187);
  await checkRangeFlight(b,1378,900);
  for(const width of [320,1378]){
   const p=await b.newPage({viewport:{width,height:width===320?680:900},hasTouch:width===320,isMobile:width===320,reducedMotion:'reduce'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.goto(new URL('#story=overview',base).href);
   await p.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
   const mapRect=()=>p.locator('#ha-scene > canvas').boundingBox();
   const initial=await mapRect();
   for(const [type,ids] of Object.entries(cases)){
    for(const id of ids){
     const route='#story=overview&'+type+'='+id;
     await p.evaluate(hash=>{location.hash=hash;},route);
     await p.waitForFunction(h=>{
       const target=history.state?.atlas;
       const view=document.querySelector('#ha-scene > canvas').dataset;
       return location.hash===h&&target?.route===h&&view.cameraZoom===target.camera.zoom.toFixed(3)&&
         view.cameraPitch===target.camera.angle.toFixed(3);
     },route,{polling:100,timeout});
     const cue=hasGroup[type].has(id) ? '[data-geography-kind=group]' : '[data-geography-label]';
     await p.locator(cue+':visible').first().waitFor({timeout});
     assert.deepEqual(await mapRect(),initial,width+'px: '+route+' changed the map bounds');
    }
   }
   for(const [river,place,toHash] of [['146','ugong','#place=ugong'],['15','yulong','#group=yulong']]){
    const selector=p.locator('.range-river-toggle[data-river='+JSON.stringify(river)+']').first();
    await readIfNeeded(p,selector);
    const riverHash='#story=overview&river='+river;
    const label=p.locator('[data-geography-label='+JSON.stringify(place)+']');
    const waitForRiverMap=()=>p.waitForFunction(({riverHash,place})=>{
      const view=document.querySelector('#ha-scene > canvas').dataset;
      const target=history.state?.atlas;
      const pin=document.querySelector('[data-geography-label="'+place+'"]');
      return location.hash===riverHash&&target?.route===riverHash&&
        view.cameraPitch===target.camera.angle.toFixed(3)&&view.cameraZoom===target.camera.zoom.toFixed(3)&&
        pin?.checkVisibility({visibilityProperty:true})&&
        pin.offsetWidth>0&&pin.offsetHeight>0;
    },{riverHash,place},{polling:100,timeout});
    await checkMapClick(selector,riverHash,
      budget=>p.waitForURL(url=>url.hash===riverHash,{waitUntil:'commit',timeout:budget}),timeout);
    await waitForRiverMap();
    const position=await label.boundingBox();
    await checkMapClick(label,toHash,
      budget=>p.waitForURL(url=>url.hash===toHash,{waitUntil:'commit',timeout:budget}),timeout);
    await p.goBack({waitUntil:'commit',timeout});
    await waitForRiverMap();
    const restored=await label.boundingBox();
    assert.ok(Math.hypot(restored.x-position.x,restored.y-position.y)<6,'History should restore the selected map and its camera.');
   }
   assert.deepEqual(errors,[]);
   console.log(width+'px: 13 selected maps have helpful labels; Nu and Jinsha links restore the terrain view.');
   await p.close();
  }
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
