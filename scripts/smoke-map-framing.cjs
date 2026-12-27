// Verify the landing composition, not just the route or the loaded tiles.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkReadingClick}=require('./check-interaction.cjs');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const timeout = 30000;
const data = file => {
  const source=fs.readFileSync(path.join(__dirname,'../content',file),'utf8');
  return JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/, ''));
};
const observations = data('viewpoint-relations.js');
const groups = {gongga:data('gongga-group.js'),...data('travel-groups.js')};

async function checkExtent(browser, viewport, flat=false) {
  const mobile=viewport.width <= 760;
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile});
  try {
    if(flat) await page.addInitScript(()=>{
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.startsWith('webgl')?null:context.call(this,type,...args);
      };
    });
    await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit',timeout});
    await page.waitForFunction(mode=>document.querySelector('#ha-scene > canvas')?.dataset.mode===mode,flat?'relief':'webgl',{timeout});
    // WebGL is initialized before the national opening releases pointer input.
    await page.locator('#hengduan-atlas:not([data-atlas-loading]):not([data-scale-flight]) #ha-scene[data-scale-view=regional]').waitFor({state:'visible',timeout});
    if(mobile) await checkReadingClick(page,timeout);
    const toggleExtent=async()=>{
      const scope=page.locator('details').filter({has:page.locator('.extent-button')});
      if(!await scope.evaluate(node=>node.open)) await scope.locator('summary').click({timeout});
      await scope.locator('.extent-button').click({timeout});
    };
    await toggleExtent();
    await page.waitForFunction(()=>{
      const snapshot=history.state?.atlas;
      // History already stores the destination while WebGL is still flying.
      // Flat relief uses a fixed projection and has no animated camera.
      const view=document.querySelector('#ha-scene > canvas').dataset;
      return snapshot?.map.extent && snapshot.camera.angle>=83.5 &&
        (view.mode==='relief'||(view.cameraPitch===snapshot.camera.angle.toFixed(3)&&view.cameraZoom===snapshot.camera.zoom.toFixed(3))) &&
        document.querySelectorAll('.extent-label:not([hidden])').length===4;
    },null,{timeout}).catch(async error=>{
      const rendered=await page.evaluate(()=>{
        const scene=document.querySelector('#ha-scene');
        return {snapshot:history.state?.atlas, pitch:scene.querySelector('canvas').dataset.cameraPitch,
          size:[scene.clientWidth,scene.clientHeight],
          labels:[...scene.querySelectorAll('.extent-label')].map(label=>[label.textContent,label.hidden])};
      }).catch(()=>null);
      console.error('The overview did not settle',{viewport,flat,rendered});
      throw error;
    });
    const boxes=await page.evaluate(async()=>{
      const scene=document.querySelector('#ha-scene');
      const full=()=>{
        const {left,top}=scene.getBoundingClientRect();
        return [...scene.querySelectorAll('.extent-label:not([hidden])')].map(node=>{
          const rect=node.getBoundingClientRect();
          return [node.textContent,Math.round(rect.left-left),Math.round(rect.top-top),
            Math.round(rect.right-left),Math.round(rect.bottom-top)];
        });
      };
      const arrived=full();
      // A redraw with OrbitControls active must not re-clamp the arrived camera.
      const help=document.querySelector('.map-help');
      help.dispatchEvent(new Event('toggle'));
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      return {arrived,after:full(),w:scene.clientWidth,h:scene.clientHeight};
    });
    assert.deepEqual(boxes.after,boxes.arrived,'The camera must not snap after landing');
    assert.deepEqual(boxes.after.map(([name])=>name),['北缘 · 若尔盖','西缘 · 腾冲','南缘 · 攀枝花','东缘 · 都江堰']);
    for(const [name,left,top,right,bottom] of boxes.after){
      assert.ok(left>=0&&top>=0&&right<=boxes.w&&bottom<=boxes.h,name+' is clipped');
    }
    if(mobile) await checkReadingClick(page,timeout);
    await toggleExtent();
    assert.equal(await page.locator('.extent-label').count(),0);
    console.log('Extent enter, landing and exit:',viewport.width,viewport.height,flat?'2D':'3D');
  } finally { await page.close(); }
}

async function gotoScenic(page,hash,{area,stationArea,label,regional},group){
  const progress=await page.evaluateHandle(hash=>{
    const start=performance.now();
    location.hash=hash;
    return {start,last:start,ms:{}};
  },hash);
  // A shared tile can still show the previous viewpoint. Keep the two original
  // 30 s windows as a hard cap. Only a new destination milestone resets idle.
  try {
    await page.waitForFunction(({hash,area,stationArea,label,member,progress,idle})=>{
      const scene=document.querySelector('#ha-scene'),view=scene.querySelector('canvas').dataset;
      const snapshot=history.state?.atlas;
      const selected=location.hash===hash&&snapshot?.route===hash&&
        (member?scene.dataset.groupMember===member:scene.querySelector('[data-kind=站位] b')?.textContent==='观景点 · '+label)&&
        scene.dataset.scenic==='true';
      const now=performance.now();
      const stages={selected};
      if(selected){
        stages.camera=view.cameraZoom===snapshot.camera.zoom.toFixed(3)&&view.cameraPitch===snapshot.camera.angle.toFixed(3);
        stages.terrain=view.terrain===area;
        stages.imagery=view.imagery===area;
        stages.satellite=view.modelBlend==='0.000';
        if(stationArea)stages.station=view.stationImagery===stationArea;
      }
      for(const [stage,ready] of Object.entries(stages)){
        if(ready&&!Object.hasOwn(progress.ms,stage)){
          progress.ms[stage]=Math.round(now-progress.start);
          progress.last=now;
        }
      }
      // A long first frame may already contain the complete destination.
      // Consume newly observed milestones before checking for a stall.
      if(now-progress.last>idle)throw new Error('Scenic view stalled at '+hash+' '+JSON.stringify(progress.ms));
      return Object.values(stages).every(Boolean);
    },{hash,area,stationArea,label,member:group?.id,progress,idle:timeout},{timeout:timeout*2,polling:120});
  } catch(error) {
    const actual=await progress.evaluate(({ms})=>({ms,hash:location.hash,route:history.state?.atlas?.route,
      layers:{...document.querySelector('#ha-scene > canvas')?.dataset}})).catch(()=>null);
    console.error('Scenic view did not settle',JSON.stringify({hash,area,stationArea,actual}));
    throw error;
  } finally {
    await progress.dispose();
  }
  const result=await page.evaluate(({group})=>{
    const scene=document.querySelector('#ha-scene');
    const overlay=scene.querySelector(group?'.group-overlay':'.viewpoint-graphic');
    const line=overlay.querySelector('line');
    const s=scene.getBoundingClientRect();
    const distance=overlay.querySelector('.sight-distance');
    const complete=el=>{
      const r=el.getBoundingClientRect();
      return r.width>0&&r.height>0&&r.left>=s.left-.5&&r.top>=s.top-.5&&r.right<=s.right+.5&&r.bottom<=s.bottom+.5;
    };
    const labels=group?[group.id,group.target].map(id=>overlay.querySelector('[data-group-marker="'+id+'"]'))
      :[...overlay.querySelectorAll('.viewpoint-marker b')];
    return {
      visible:!overlay.hidden&&getComputedStyle(line).visibility==='visible',
      points:[1,2].map(n=>[Number(line.getAttribute('x'+n)),Number(line.getAttribute('y'+n))]),
      labels:labels.map(el=>el&&complete(el)?el.textContent:null),
      distance:distance?.textContent,
      badgeVisible:!distance?.hidden&&complete(distance),
      reading:document.querySelector(group?'.group-map-tip':'.sight-distance-reading')?.textContent,
      regionalNote:!group&&!document.querySelector('.viewpoint-reading small').hidden,
      w:scene.clientWidth,h:scene.clientHeight
    };
  },{group});
  assert.ok(result.visible,hash+' is missing the sightline '+JSON.stringify(result));
  assert.equal(result.labels.length,2,hash);
  assert.ok(result.labels.every(Boolean),hash+' is missing a label '+JSON.stringify(result));
  assert.ok(result.points.every(([x,y])=>x>0&&x<result.w&&y>0&&y<result.h),hash+' has an offscreen endpoint');
  assert.match(result.distance,/^直线(?:约 [\d.]+ (?:米|公里)|不足 10 米)$/);
  assert.equal(result.reading,result.distance+(regional?' · 区域地形示意':' · 地形示意'),hash);
  assert.equal(result.regionalNote,Boolean(regional),hash+' regional imagery note');
  const expected={
    '#place=jianziwan-bends-view':'直线约 840 米',
    '#place=lijiang-black-dragon':'直线约 24.1 公里',
    '#place=nuorilang-lookout':'直线约 70 米',
    '#group=gongga&member=yaha':'直线约 22.2 公里',
    '#group=gongga&member=zesangla':'直线约 32.7 公里',
    '#group=jiuzhai&member=nuorilang-lookout':'直线约 70 米'
  }[hash];
  if(expected){
    assert.equal(result.distance,expected,hash);
  }
  assert.ok(result.badgeVisible,hash+' is missing the annotation next to the line');
}

async function checkScenic(browser,viewport){
  const mobile=viewport.width<=760;
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&/WebGL|shader/i.test(message.text())) errors.push(message.text());});
  try {
    await page.goto(new URL('#view=places',base).href,{waitUntil:'commit',timeout});
    await page.locator('#ha-place-query').fill('黑龙潭',{timeout});
    await page.locator('.stop-list button[data-place=lijiang-black-dragon]').click({timeout});
    const canvas=await page.locator('#ha-scene > canvas').elementHandle();
    await gotoScenic(page,'#place=lijiang-black-dragon',observations['lijiang-black-dragon']);
    await page.getByRole('button',{name:'查看观景点',exact:true}).click({timeout});
    await page.waitForFunction(()=>{
      const s=document.querySelector('#ha-scene');
      return location.hash==='#place=lijiang-black-dragon&view=photo'&&s.dataset.scenic==='false'&&
        s.querySelector('canvas').dataset.imagery==='close-lijiang'&&s.querySelector('.viewpoint-graphic').hidden;
    },null,{timeout});
    // Open the link without the old tab's history. A fresh visitor needs the pool, too.
    const site=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
    try{
      await site.goto(page.url(),{waitUntil:'domcontentloaded',timeout});
      await site.waitForFunction(()=>{
        const s=document.querySelector('#ha-scene');
        return history.state?.atlas?.route==='#place=lijiang-black-dragon&view=photo'&&s.dataset.scenic==='false'&&
          s.querySelector('canvas').dataset.core==='core-lijiang-black-dragon'&&s.querySelector('.viewpoint-graphic').hidden;
      },null,{timeout});
    }finally{await site.close()}
    await page.getByRole('button',{name:'观景视角',exact:true}).click({timeout});
    await page.waitForFunction(()=>location.hash==='#place=lijiang-black-dragon',null,{timeout});
    for(const [id,view] of Object.entries(observations)) await gotoScenic(page,'#place='+id,view);
    let memberViews=0;
    for(const [group,info] of Object.entries(groups)){
      for(const member of info.members.filter(item=>item.target)){
        await gotoScenic(page,'#group='+group+'&member='+member.id,info,member);
        memberViews++;
      }
    }
    for(const id of ['yunrao-yala','balang-shengdu']){
      await gotoScenic(page,'#group=yala&member='+id,{area:'close-yala'},{id,target:'yala'});
      memberViews++;
    }
    assert.ok(await canvas.evaluate(node=>node===document.querySelector('#ha-scene > canvas')),'Scenic tour replaced the map');
    assert.deepEqual(errors,[]);
    console.log('Observation point, subject and sightline:',viewport.width,Object.keys(observations).length,'standalone,',memberViews,'within groups');
  } finally { await page.close(); }
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try {
    const cases={
      'extent-desktop':()=>checkExtent(browser,{width:1378,height:900}),
      'extent-mobile':()=>checkExtent(browser,{width:320,height:640}),
      'extent-short':()=>checkExtent(browser,{width:1440,height:560}),
      'extent-flat':()=>checkExtent(browser,{width:320,height:640},true),
      'scenic-desktop':()=>checkScenic(browser,{width:1378,height:900}),
      'scenic-mobile':()=>checkScenic(browser,{width:320,height:640}),
    };
    const selected=process.argv[3];
    if(selected&&!Object.hasOwn(cases,selected)) throw new Error('Unknown framing case: '+selected);
    for(const name of selected?[selected]:Object.keys(cases)) await cases[name]();
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
