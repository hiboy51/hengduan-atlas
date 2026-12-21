// Exercise marker handlers with animation enabled, including markers hidden by label collisions.
// Run locally against a streaming build. Optional third argument selects a group or a CI shard, e.g. 1/4. Fourth argument optionally selects mobile or desktop.
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
const timeout=30000;

// The map clock is clamped on long frames. Only a larger tween time counts as
// progress. Polling the clock separately also bounds a missing next RAF.
async function waitForMotion(page,label,group){
  const progress=await page.evaluateHandle(()=>({elapsed:0,last:performance.now()}));
  try{
    const result=await page.waitForFunction(({progress,group,idle})=>{
      const probe=motionProbe(),now=performance.now();
      if(group){
        const hash='#group='+group;
        if(location.hash!==hash||history.state?.atlas?.route!==hash||probe.group!==group||probe.member){
          if(now-progress.last>idle)throw new Error('Group route did not reach '+hash);
          return false;
        }
        if(!probe.moving)return probe;
        // Overview and back have no member sampler. Observe at most one
        // outstanding RAF, scoped to this flight, independently of polling.
        if(!progress.pending){
          progress.pending=true;
          requestAnimationFrame(()=>{
            progress.pending=false;
            progress.frame={at:performance.now(),number:(progress.frame?.number||0)+1};
          });
        }
      }else if(window.memberResult)return window.memberResult;
      const sampled=group?progress.frame:window.lastMemberFrame;
      if(probe.elapsed>progress.elapsed){
        progress.elapsed=probe.elapsed;
        progress.last=now;
      }else if(sampled?.number>1&&sampled.at-progress.last>idle){
        throw new Error('No camera progress at '+progress.elapsed+' ms');
      }
      return false;
    },{progress,group,idle:timeout},{polling:100,timeout:timeout*2});
    const value=await result.jsonValue();
    await result.dispose();
    return value;
  }catch(error){
    const state=await Promise.race([page.evaluate(({progress,group})=>({
      frame:group?progress.frame:window.lastMemberFrame,elapsed:motionProbe().elapsed,
      layers:{...document.querySelector('#ha-scene canvas')?.dataset}
    }),{progress,group}).catch(()=>null),new Promise(resolve=>setTimeout(resolve,2000,null))]);
    console.error('Group motion failed during',label,page.url(),JSON.stringify(state));
    throw error;
  }finally{await progress.dispose()}
}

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
      window.motionProbe=()=>({members:selectedGroup()?.members,group:state.group,member:state.groupMember,elapsed:flight?.elapsed,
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
      console.log(width,group,'entering overview for',ids.size,'flights');
      await page.evaluate(id=>{location.hash='group='+id},group);
      const {members}=await waitForMotion(page,group+' overview',group);
      // The target terrain can arrive before its decoded optical image.
      await page.waitForFunction(id=>history.state?.atlas?.route==='#group='+id&&!motionProbe().moving&&
        document.querySelector('#ha-scene canvas').dataset.imagery===motionProbe().area,group,{polling:120,timeout});
      for(const member of members){
        if(!ids.has(member.id))continue;
        completed++;
        const label=width+' '+group+'/'+member.id;
        const started=Date.now();
        await page.evaluate(id=>{
          const before=motionProbe().pose,depth=history.state.atlas.depth;
          const canvas=document.querySelector('#ha-scene canvas');
          const geometry=()=>{
            const {x,y,width,height}=canvas.getBoundingClientRect();
            return [x,y,width,height,canvas.width,canvas.height].join(',');
          };
          const initial=geometry();
          let shifted=false;
          window.memberResult=null;
          window.lastMemberFrame=null;
          document.querySelector('[data-group-marker="'+id+'"]').click();
          const start=motionProbe(),height=[];
          const sample=()=>{
            const frame=motionProbe();
            window.lastMemberFrame={at:performance.now(),number:height.length+1,elapsed:frame.elapsed};
            height.push(frame.focus);
            if(geometry()!==initial) shifted=true;
            if(frame.moving)return requestAnimationFrame(sample);
            const a=history.state.atlas;
            window.memberResult={before,shifted,depth:a.depth-depth,pose:frame.pose,smooth:start.smooth,duration:start.duration,
              same:canvas===document.querySelector('#ha-scene canvas'),height,place:a.map.place,member:a.map.groupMember,
              scenic:a.map.groupDirection||a.map.placeRelation,anchor:!!document.querySelector('.closeup-anchor:not([hidden])')};
          };
          requestAnimationFrame(sample);
        },member.id);
        const result=await waitForMotion(page,label+' entry');
        assert.equal(result.depth,1,label);
        if(mobile)assert.equal(result.shifted,false,label+' canvas changed during flight');
        assert.equal(result.place||result.member,member.place||member.id,label);
        assert.ok(result.same&&result.smooth&&result.duration===1100&&result.height.length>=10&&result.height.every(Number.isFinite),label+' '+JSON.stringify(result));
        if(!result.scenic){
          assert.ok(Math.abs(result.pose.yaw-result.before.yaw)<.001,label+' heading');
          if(!member.target)assert.ok(result.anchor,label+' missing pin');
        }
        if(group==='gongga'&&!member.place&&!member.target){
          const h=result.height;
          const variation=h.slice(1).reduce((n,y,i)=>n+Math.abs(y-h[i]),0);
          assert.ok(variation<=Math.abs(h.at(-1)-h[0])+.001,label+' focus reversals '+h);
        }
        const entered=Date.now();
        await page.goBack({waitUntil:'commit'});
        const {pose:restored}=await waitForMotion(page,label+' return',group);
        for(const key of ['u','v','zoom','angle'])assert.ok(Math.abs(restored[key]-result.before[key])<.0001,label+' return '+key);
        assert.ok(Math.cos(restored.yaw-result.before.yaw)>.999999,label+' return yaw');
        console.log(label,'passed',result.height.length,'frames, entry',entered-started,'ms, return',Date.now()-entered,'ms');
      }
    }
    assert.equal(completed,selected.length);
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  const widths={mobile:[390],desktop:[1378],both:[390,1378]};
  try{for(const width of widths[process.argv[4]||"both"])await walk(browser,width)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
