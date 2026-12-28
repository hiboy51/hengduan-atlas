// Exercise marker handlers with animation enabled, including markers hidden by label collisions.
// Run locally against a streaming build. Optional third argument selects a group or a CI shard, e.g. 1/4. Fourth argument optionally selects mobile or desktop.
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
const timeout=30000;

// Compare the build with the source catalogue before slicing. A stale build
// or a duplicate straddling a shard boundary must not shorten the itinerary.
function mapping(members){
  return Array.from(members,({id,place,target})=>[id,place||null,target||null]);
}
function sourceGroups(){
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
  const parts=read('src/map/groups.js').split('function groupMemberPoint(');
  assert.equal(parts.length,2,'Cannot identify the landmark group catalogue');
  const source=parts[0].replace(/\/\* @include (\S+) \*\//g,(_,file)=>read(file)+'\n');
  const groups=vm.runInNewContext(source+'\nlandmarkGroups');
  return new Map(Object.entries(groups).map(([group,{members}])=>{
    const rows=mapping(members);
    assert.ok(rows.length&&rows.every(([id])=>id),'Missing member in '+group);
    assert.equal(new Set(rows.map(([id])=>id)).size,rows.length,'Duplicate member in '+group);
    return [group,rows];
  }));
}
const catalogue=sourceGroups();

// The map clock is clamped on long frames. Only a larger tween time counts as
// progress. Polling the clock separately also bounds a missing next RAF.
async function waitForMotion(page,label,group){
  const progress=await bounded(page.evaluateHandle(()=>({elapsed:0,last:performance.now()})),label+' evaluateHandle');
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
    const value=await bounded(result.jsonValue(),label+' jsonValue');
    await bounded(result.dispose(),label+' result.dispose',5000);
    return value;
  }catch(error){
    const state=await bounded(page.evaluate(({progress,group})=>({
      frame:group?progress.frame:window.lastMemberFrame,elapsed:motionProbe().elapsed,
      layers:{...document.querySelector('#ha-scene canvas')?.dataset}
    }),{progress,group}),label+' snapshot',2000).catch(()=>null);
    console.error('Group motion failed during',label,page.url(),JSON.stringify(state),error.message);
    throw error;
  }finally{await bounded(progress.dispose(),label+' progress.dispose',5000)}
}

// Protocol reads and teardown have no Playwright timeout. Use a Node timer
// independent of the page clock, without shortening the 60 s motion wait.
async function bounded(action,label,ms=timeout){
  let timer;
  try{
    return await Promise.race([action,new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(new Error(label+' timed out after '+ms+' ms')),ms);
    })]);
  }finally{clearTimeout(timer)}
}

async function walk(browser,width){
  const mobile=width<760;
  const page=await bounded(browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'no-preference'}),width+' newPage');
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Read live flight and rendered orbit without shipping test hooks in the atlas.
  await page.route('**/tiles/atlas-*.js',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    const body=source.replace('function prepareGroupFlight(){',`
      window.motionCases=()=>Object.entries(landmarkGroups).map(([id,g])=>[id,g.members]);
      window.motionProbe=()=>({members:selectedGroup()?.members,group:state.group,member:state.groupMember,elapsed:flight?.elapsed,
        place:state.place,origin:state.groupReturn?.id,
        area:state.area,pose:{...camera},moving:!!flight,smooth:flight?.localApproach,
        duration:flight?.duration,focus:rendererCache.get(canvas)?.orbit.target.y});
      function prepareGroupFlight(){`);
    await route.fulfill({response,body});
  });
  try{
    await page.goto(new URL('#group=gongga',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const live=await bounded(page.evaluate(()=>motionCases()),width+' catalogue');
    assert.deepEqual(live.map(([id,members])=>[id,mapping(members)]),[...catalogue],width+' group/member catalogue');
    const cases=live.flatMap(([id,members])=>members.map(m=>[id,m.id]));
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
    const completed=[];
    for(const group of new Set(selected.map(([id])=>id))){
      const ids=new Set(selected.filter(([id])=>id===group).map(([,member])=>member));
      console.log(width,group,'entering overview for',ids.size,'flights');
      await bounded(page.evaluate(id=>{location.hash='group='+id},group),width+' '+group+' overview navigation');
      const {members}=await waitForMotion(page,width+' '+group+' overview',group);
      assert.deepEqual(mapping(members),catalogue.get(group),width+' '+group+' overview members');
      // The target terrain can arrive before its decoded optical image.
      await page.waitForFunction(id=>history.state?.atlas?.route==='#group='+id&&!motionProbe().moving&&
        document.querySelector('#ha-scene canvas').dataset.imagery===motionProbe().area,group,{polling:120,timeout});
      for(const member of members){
        if(!ids.has(member.id))continue;
        const label=width+' '+group+'/'+member.id;
        const started=Date.now();
        await bounded(page.evaluate(id=>{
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
          const markers=document.querySelectorAll('[data-group-marker="'+id+'"]');
          if(markers.length!==1)throw new Error(id+' matched '+markers.length+' markers');
          const clicked=markers[0].dataset.groupMarker;
          markers[0].click();
          const start=motionProbe(),height=[];
          const sample=()=>{
            const frame=motionProbe();
            window.lastMemberFrame={at:performance.now(),number:height.length+1,elapsed:frame.elapsed};
            height.push(frame.focus);
            if(geometry()!==initial) shifted=true;
            if(frame.moving)return requestAnimationFrame(sample);
            const a=history.state.atlas;
            window.memberResult={before,shifted,depth:a.depth-depth,pose:frame.pose,smooth:start.smooth,duration:start.duration,
              clicked,hash:location.hash,route:a.route,group:a.map.group,origin:a.map.groupReturn?.id,
              live:[frame.group,frame.member,frame.place,frame.origin],
              same:canvas===document.querySelector('#ha-scene canvas'),height,place:a.map.place,member:a.map.groupMember,
              scenic:a.map.groupDirection||a.map.placeRelation,anchor:!!document.querySelector('.closeup-anchor:not([hidden])')};
          };
          requestAnimationFrame(sample);
        },member.id),label+' marker click');
        const result=await waitForMotion(page,label+' entry');
        assert.equal(result.depth,1,label);
        if(mobile)assert.equal(result.shifted,false,label+' canvas changed during flight');
        assert.equal(result.place||result.member,member.place||member.id,label);
        assert.equal(result.clicked,member.id,label+' marker');
        assert.equal(result.hash,result.route,label+' history route');
        const route=new URLSearchParams(result.hash.slice(1));
        const destination=member.place?[null,null,member.place]:[group,member.id,null];
        assert.deepEqual(['group','member','place'].map(key=>route.get(key)),destination,label+' URL');
        assert.deepEqual([result.group,result.member,result.place],destination,label+' history destination');
        assert.deepEqual(result.live,[...destination,result.origin],label+' live destination');
        if(member.place)assert.equal(result.origin,group,label+' origin');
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
        const {pose:restored,group:returned}=await waitForMotion(page,label+' return',group);
        for(const key of ['u','v','zoom','angle'])assert.ok(Math.abs(restored[key]-result.before[key])<.0001,label+' return '+key);
        assert.ok(Math.cos(restored.yaw-result.before.yaw)>.999999,label+' return yaw');
        completed.push([returned,result.clicked]);
        console.log(label,'passed',result.height.length,'frames, entry',entered-started,'ms, return',Date.now()-entered,'ms');
      }
    }
    assert.deepEqual(completed,selected,width+' completed round trips');
    assert.deepEqual(errors,[]);
  }catch(error){
    console.error(width,'group motion failed:',error.message);
    throw error;
  }finally{await bounded(page.close(),width+' page.close',5000)}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  const widths={mobile:[390],desktop:[1378],both:[390,1378]};
  try{for(const width of widths[process.argv[4]||"both"])await walk(browser,width)}
  finally{await bounded(browser.close(),'browser.close',5000)}
})().catch(e=>{
  // A stalled close can leave the Playwright transport open indefinitely.
  process.stderr.write(String(e.stack||e)+'\n',()=>process.exit(1));
});
