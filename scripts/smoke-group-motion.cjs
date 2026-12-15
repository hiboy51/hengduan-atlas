// Exercise marker handlers with animation enabled, including markers hidden by label collisions.
// Run locally against a streaming build. Optional third argument selects a group or a CI shard, e.g. 1/4. Fourth argument optionally selects mobile or desktop.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
async function walk(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Read live flight and rendered orbit without shipping test hooks in the atlas.
  await page.route('**/tiles/atlas-*.js',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    const body=source.replace('function prepareGroupFlight(){',`
      window.motionCases=()=>Object.entries(landmarkGroups).flatMap(([id,g])=>g.members.map(m=>[id,m.id]));
      window.motionProbe=()=>({members:selectedGroup()?.members,
        area:state.area,pose:{...camera},moving:!!flight,smooth:flight?.localApproach,
        duration:flight?.duration,focus:rendererCache.get(canvas)?.orbit.target.y});
      function prepareGroupFlight(){`);
    await route.fulfill({response,body});
  });
  try{
    await page.goto(new URL('#group=gongga',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const cases=await page.evaluate(()=>motionCases());
    const filter=process.argv[3],shard=filter?.match(/^([1-9]\d*)\/([1-9]\d*)$/);
    // Split the ordered member list, not group names. Every case returns to
    // the same group overview, so a shard can start partway through a group.
    let selected=cases.filter(([id])=>!filter||filter===id);
    if(shard){
      const index=Number(shard[1]),count=Number(shard[2]);
      const boundary=n=>Math.floor(cases.length*n/count);
      selected=cases.slice(boundary(index-1),boundary(index));
    }
    assert.ok(selected.length,'Unknown group or empty shard '+filter);
    console.log(width,selected.length,'of',cases.length,'member flights');
    let completed=0;
    for(const group of new Set(selected.map(([id])=>id))){
      const ids=new Set(selected.filter(([id])=>id===group).map(([,member])=>member));
      await page.evaluate(id=>{location.hash='group='+id},group);
      await page.waitForFunction(id=>history.state?.atlas?.route==='#group='+id&&!motionProbe().moving&&
        document.querySelector('#ha-scene canvas').dataset.imagery===motionProbe().area,group);
      const {members}=await page.evaluate(()=>motionProbe());
      for(const member of members){
        if(!ids.has(member.id))continue;
        completed++;
        const label=width+' '+group+'/'+member.id;
        const result=await page.evaluate(async id=>{
          const before=motionProbe().pose,depth=history.state.atlas.depth;
          const canvas=document.querySelector('#ha-scene canvas');
          const geometry=()=>{
            const {x,y,width,height}=canvas.getBoundingClientRect();
            return [x,y,width,height,canvas.width,canvas.height].join(',');
          };
          const initial=geometry();
          let shifted=false;
          document.querySelector('[data-group-marker="'+id+'"]').click();
          const start=motionProbe(),height=[];
          do{
            await new Promise(requestAnimationFrame);
            height.push(motionProbe().focus);
            if(geometry()!==initial) shifted=true;
          }while(motionProbe().moving);
          const a=history.state.atlas;
          return {before,shifted,depth:a.depth-depth,pose:motionProbe().pose,smooth:start.smooth,duration:start.duration,
            same:canvas===document.querySelector('#ha-scene canvas'),height,place:a.map.place,member:a.map.groupMember,
            scenic:a.map.groupDirection||a.map.placeRelation,anchor:!!document.querySelector('.closeup-anchor:not([hidden])')};
        },member.id);
        assert.equal(result.depth,1,label);
        if(mobile)assert.equal(result.shifted,false,label+' canvas changed during flight');
        assert.equal(result.place||result.member,member.place||member.id,label);
        assert.ok(result.same&&result.smooth&&result.duration===1100&&result.height.length>=10&&result.height.every(Number.isFinite),label+' '+JSON.stringify(result));
        if(!result.scenic){
          assert.ok(Math.abs(result.pose.yaw-result.before.yaw)<.001,label+' heading');
          if(group!=='sanjiangyuan'&&!member.target)assert.ok(result.anchor,label+' missing pin');
        }
        if(group==='gongga'&&!member.place&&!member.target){
          const h=result.height;
          const variation=h.slice(1).reduce((n,y,i)=>n+Math.abs(y-h[i]),0);
          assert.ok(variation<=Math.abs(h.at(-1)-h[0])+.001,label+' focus reversals '+h);
        }
        await page.goBack({waitUntil:'commit'});
        await page.waitForFunction(id=>location.hash==='#group='+id&&!motionProbe().moving,group);
        const restored=await page.evaluate(()=>motionProbe().pose);
        for(const key of ['u','v','zoom','angle'])assert.ok(Math.abs(restored[key]-result.before[key])<.0001,label+' return '+key);
        assert.ok(Math.cos(restored.yaw-result.before.yaw)>.999999,label+' return yaw');
        console.log(label,'passed',result.height.length,'frames');
      }
    }
    assert.equal(completed,selected.length);
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const widths={mobile:[390],desktop:[1378],both:[390,1378]};
  try{for(const width of widths[process.argv[4]||"both"])await walk(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
