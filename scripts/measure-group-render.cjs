// node scripts/measure-group-render.cjs <streaming-base> [group] [member] [runs=3]
// Repeat on the same map. Measure submitted flight draws, excluding idle RAFs,
// navigation delays and post-flight label updates. Times are not GPU fences.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const [base,group='zoige',member='zoige-observation',count='3']=process.argv.slice(2);
const runs=Number(count),route='#group='+group;
assert.ok(base&&Number.isSafeInteger(runs)&&runs>0,'Expected a streaming URL and a positive run count');
const median=values=>{
  const a=values.slice().sort((x,y)=>x-y),i=Math.floor(a.length/2);
  return a.length%2?a[i]:(a[i-1]+a[i])/2;
};
const ms=n=>Math.round(n*10)/10;
function summarize(rows){
  assert.ok(rows.length>1,'Missing animated WebGL draws');
  return {
    frames:rows.length,elapsedMs:ms(rows.at(-1).end-rows[0].start),
    maxGapMs:ms(Math.max(...rows.slice(1).map((r,i)=>r.start-rows[i].start))),
    trianglesPerFrame:median(rows.map(r=>r.triangles)),callsPerFrame:median(rows.map(r=>r.calls))
  };
}

async function measure(browser,width){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    // Only the intercepted response in this browser gets the probe.
    await page.route('**/tiles/atlas-*.js',async request=>{
      const response=await request.fetch(),source=await response.text();
      const hook='function prepareGroupFlight(){',draw='draw(moveCamera,labelSettleTimer!==undefined);';
      if(!source.includes(hook)||!source.includes(draw))return request.abort();
      console.log(width,new URL(request.request().url()).pathname);
      const body=source.replace(hook,`
        window.groupRender={
          rows:[],canvas,
          ready:()=>!flight&&!nextPose&&frame===undefined&&labelSettleTimer===undefined,
          pose:()=>({...camera}),member:()=>selectedGroupMember()?.id||state.place,
          expected:id=>selectedGroup().members.find(m=>m.id===id)?.place||id
        };
        ${hook}`).replace(draw,`
        const drawStart=performance.now();
        ${draw}
        if(flying){
          const {triangles,calls}=rendererCache.get(canvas).renderer.info.render;
          groupRender.rows.push({start:drawStart,end:performance.now(),triangles,calls});
        }`);
      await request.fulfill({response,body});
    });
    await page.goto(new URL(route,base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const collect=async hash=>{
      await page.waitForFunction(hash=>location.hash===hash&&groupRender.ready()&&
        groupRender.canvas.dataset.imagery===history.state?.atlas?.map.area,hash,{timeout:60000});
      return page.evaluate(()=>({
        pose:groupRender.pose(),id:groupRender.member(),rows:groupRender.rows.splice(0),
        same:groupRender.canvas===document.querySelector('#ha-scene > canvas')
      }));
    };
    const origin=await collect(route),stats={enter:[],back:[]};
    for(let run=1;run<=runs;run++){
      const {hash,id}=await page.evaluate(member=>{
        const pin=document.querySelector('[data-group-marker="'+CSS.escape(member)+'"]');
        if(!pin)throw new Error('Unknown group marker '+member);
        const id=groupRender.expected(member);
        pin.click();
        return {hash:location.hash,id};
      },member);
      assert.notEqual(hash,route);
      const enter=await collect(hash);
      assert.equal(enter.id,id);
      await page.goBack({waitUntil:'commit'});
      const back=await collect(route);
      assert.ok(enter.same&&back.same,'Map canvas replaced');
      for(const key of ['u','v','zoom','angle'])assert.ok(Math.abs(back.pose[key]-origin.pose[key])<.0001,'Return '+key);
      assert.ok(Math.cos(back.pose.yaw-origin.pose.yaw)>.999999,'Return yaw');
      for(const [direction,{rows}] of Object.entries({enter,back})){
        const result=summarize(rows);
        stats[direction].push(result);
        console.log(width,direction,run,JSON.stringify({...result,triangles:rows.map(r=>r.triangles),calls:rows.map(r=>r.calls)}));
      }
    }
    for(const [direction,samples] of Object.entries(stats)){
      console.log(width,direction,'median',JSON.stringify(Object.fromEntries(
        Object.keys(samples[0]).map(k=>[k,median(samples.map(s=>s[k]))]))));
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    console.log('Chromium',browser.version(),group,member,runs,'runs');
    for(const width of [390,1378])await measure(browser,width);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
