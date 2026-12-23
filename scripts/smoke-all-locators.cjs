// node scripts/smoke-all-locators.cjs URL [desktop|mobile|both] [all|N/M|group-id|place:id] [report.json] [sample]
// Each shard enumerates the catalogue from the tested streaming build itself.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

const [url='http://127.0.0.1:8875/web/',device='both',filter='all',report,roundTrips='all']=process.argv.slice(2);
const widths={desktop:[1378],mobile:[390],both:[1378,390]};
assert.ok(widths[device],'Unknown device '+device);
assert.ok(['all','sample'].includes(roundTrips),'Unknown round-trip mode '+roundTrips);
const rows=[];

// Inject this read-only probe into the served application closure. The
// catalogue is independent of its rendered selection, imagery and controls.
function readCatalogue(){
  const make=(id,group,member)=>{
    const place=member?member.place:id;
    const scenic=Boolean(member?.target||viewpointRelations[place]);
    const saddle=!scenic&&Boolean(passSaddles[place]);
    const point=place?geographicPlaces[place]:member.point;
    const route=place?'#place='+place:'#group='+group+'&member='+id+(scenic?'':'&detail=1');
    const candidate=place?closeupForPlace[place]||areaForPlace[place]:member.area||landmarkGroups[group].area;
    const bounds=demSource[candidate]?.bounds;
    const covered=bounds&&point[0]>=bounds[0]&&point[1]>=bounds[1]&&point[0]<=bounds[2]&&point[1]<=bounds[3]&&satelliteData[candidate];
    const siteArea=covered?candidate:'regional';
    const area=scenic&&viewpointRelations[place]?.area||siteArea;
    const core='core-'+(catalogAdditions[place]?.sharedCore||place||id);
    return {id,group,groupArea:group?landmarkGroups[group].area:null,memberArea:member?.area,place,route,point,area,core:!scenic&&!saddle&&(member?.detailCore||demSource[core]?.parent===area)?core:null,
      siteArea,siteCore:demSource[core]?.parent===siteArea?core:null,
      kind:member?.kind||places[place][1],mode:scenic?'direction':saddle?'saddle':'point'};
  };
  return [...Object.entries(landmarkGroups).flatMap(([group,data])=>data.members.map(m=>make(m.id,group,m))),
    ...Object.keys(places).map(id=>make(id,null,null))];
}

function readScene(){
  const find=s=>document.querySelector(s);
  const shown=s=>!!find(s)?.getClientRects().length;
  const dot=find('.locator-dot'),svg=dot.ownerSVGElement.viewBox.baseVal;
  const x=dot.cx.baseVal.value,y=dot.cy.baseVal.value,r=dot.r.baseVal.value;
  const scene=find('#ha-scene');
  return {route:atlasRoute(),camera:{...camera},moving:!!flight,scope:scene.dataset.placeScope,
    scenic:scene.dataset.scenic==='true',locator:shown('.place-locator'),action:find('.locator-action').textContent,
    dot:[x,y],dotInside:x-r>=svg.x&&y-r>=svg.y&&x+r<=svg.x+svg.width&&y+r<=svg.y+svg.height,
    groupFocus:shown('[data-locator-group][aria-current=location]'),
    pin:shown('.closeup-anchor'),groupOverlay:shown('.group-overlay'),direction:shown('.viewpoint-graphic')||shown('.group-overlay line'),
    saddle:shown('.saddle-graphic'),imagery:canvas.dataset.imagery,core:canvas.dataset.core,model:scene.dataset.model,
    webgl:canvas.dataset.mode==='webgl',kind:find('#ha-map-kind').textContent};
}

function sameCamera(a,b){
  return ['u','v','zoom','angle'].every(key=>Math.abs(a[key]-b[key])<.0001)&&Math.cos(a.yaw-b.yaw)>.999999;
}

function select(cases){
  if(filter==='all') return cases;
  const shard=filter.match(/^(\d+)\/(\d+)$/);
  if(filter.startsWith('place:'))return cases.filter(c=>!c.group&&c.id===filter.slice(6));
  if(!shard) return cases.filter(c=>c.group===filter);
  const [,n,m]=shard.map(Number);
  assert.ok(n>=1&&n<=m&&m<=cases.length,'Invalid shard '+filter);
  return cases.slice(Math.floor(cases.length*(n-1)/m),Math.floor(cases.length*n/m));
}
function save(){
  if(!report)return;
  fs.mkdirSync(path.dirname(report),{recursive:true});
  fs.writeFileSync(report,JSON.stringify(rows,null,2)+'\n');
}
// Inspect the separate intermediate tile at a real user-selected zoom, after
// the detailed point image has settled. The canvas remains the gesture target.
async function zoomToMiddle(page,mobile,initialZoom){
  const box=await page.locator('#ha-scene > canvas').boundingBox();
  const x=box.x+box.width*.5,y=box.y+box.height*.54;
  if(mobile){
    const session=await page.context().newCDPSession(page);
    const touch=(type,d)=>session.send('Input.dispatchTouchEvent',{type,
      touchPoints:type==='touchEnd'?[]:[{x:x-d,y,id:1},{x:x+d,y,id:2}]});
    const start=70,end=start*(75/initialZoom)**(1/.82);
    try{
      await touch('touchStart',start);
      for(let i=1;i<=6;i++)await touch('touchMove',start+(end-start)*i/6);
      await touch('touchEnd',0);
    }finally{await session.detach()}
  }else{
    await page.mouse.move(x,y);
    await page.mouse.wheel(0,Math.log(initialZoom/75)/.00042);
  }
}
async function walk(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/tiles/atlas-*.js',async route=>{
    const response=await route.fetch(),source=await response.text();
    const marker='function prepareGroupFlight(){';
    assert.ok(source.includes(marker),'Cannot attach catalogue probe to this build');
    const probe='window.locatorCases='+readCatalogue.toString()+';window.locatorScene='+readScene.toString()+';window.locatorProjection=locatorPoint;';
    await route.fulfill({response,body:source.replace(marker,()=>probe+marker)});
  });
  async function settle(hash){
    await page.waitForFunction(hash=>window.locatorScene?.().route===hash&&!window.locatorScene().moving,hash);
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  }
  async function open(hash){
    await page.evaluate(hash=>{location.hash=hash},hash);
    await settle(hash);
  }
  try{
    await page.goto(new URL('#place=yala',url).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    const cases=await page.evaluate(()=>locatorCases());
    const selected=select(cases);
    assert.ok(selected.length,'No cases for '+filter);
    console.log(width,selected.length,'selected of',cases.length,'entries in',new Set(cases.map(c=>c.group).filter(Boolean)).size,'groups plus',cases.filter(c=>!c.group).length,'place routes');
    const sampled=new Set();
    const groupsChecked=new Set();
    for(const c of selected){
      const started=Date.now();
      const row={width,...c,issues:[]};
      rows.push(row);
      const expect=(value,message)=>{if(!value)row.issues.push(message)};
      try{
        let before;
        if(c.group){
          const hash='#group='+c.group;
          await open(hash);
          before=await page.evaluate(()=>locatorScene());
          if(!groupsChecked.has(c.group)){
            groupsChecked.add(c.group);
            row.groupOverview=true;
            try{
              await page.waitForFunction(area=>locatorScene().imagery===area,c.groupArea,{timeout:5500});
            }catch{row.issues.push('group overview imagery '+c.groupArea);}
            before=await page.evaluate(()=>locatorScene());
            expect(before.groupOverlay&&before.locator&&before.scope==='local'&&before.dotInside,'group overview controls');
            if(before.locator){
              const toggle=page.locator('.place-locator');
              await toggle.click({timeout:4000});
              await settle(hash);
              const wide=await page.evaluate(()=>locatorScene());
              expect(wide.scope==='region'&&wide.model==='true'&&!wide.pin&&wide.groupFocus&&wide.dotInside&&wide.action==='飞回群景','group regional position');
              await toggle.click({timeout:4000});
              await settle(hash);
              const restored=await page.evaluate(()=>locatorScene());
              expect(restored.scope==='local'&&restored.groupOverlay&&!restored.scenic&&sameCamera(before.camera,restored.camera),'return to group');
            }
          }
          const markers=await page.locator('[data-group-marker]').evaluateAll(nodes=>nodes.map(n=>n.dataset.groupMarker));
          assert.deepEqual(markers,cases.filter(entry=>entry.group===c.group).map(entry=>entry.id));
          // Crowded labels can be suppressed. Exercise the real button handler even in that case.
          const marker=page.locator('[data-group-marker="'+c.id+'"]');
          const reachable=await marker.evaluate(button=>{
            const rect=button.getBoundingClientRect();
            return document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2)===button;
          });
          if(reachable){
            if(mobile)await marker.tap();
            else await marker.click();
            row.entry=mobile?'tap':'click';
          }else{
            await marker.evaluate(button=>button.click());
            row.entry='marker handler';
          }
          await settle(c.route);
        }else await open(c.route);
        // Wait for the declared local texture and optional point core to be drawn.
        // A cross-valley sightline may deliberately retain a wider layer.
        if(c.mode!=='direction'){
          try{
            await page.waitForFunction(({area,core})=>{
              const s=locatorScene();
              return (area==='regional'?['overview-context','regional'].includes(s.imagery):s.imagery===area)&&(!core||s.core===core);
            },c,{timeout:5500});
          }catch{row.issues.push('expected imagery '+c.area+(c.core?' and '+c.core:''));}
        }
        const scene=await page.evaluate(()=>locatorScene());
        row.layers=[scene.imagery,scene.core];
        expect(scene.webgl,'WebGL');
        if(c.mode==='direction')expect(scene.scenic&&scene.direction,'sightline');
        else if(c.mode==='saddle')expect(scene.saddle,'saddle graphic');
        else expect(scene.pin&&!scene.groupOverlay,'local pin');
        expect(scene.scope==='local'&&scene.locator&&scene.action==='查看全局位置','local locator');
        if(scene.locator){
          expect(scene.dotInside,'mini-map dot clipped');
          const projected=await page.evaluate(point=>locatorProjection(point),c.point);
          expect(scene.dot.every((v,i)=>Math.abs(v-projected[i])<.001),'mini-map wrong coordinates');
        }
        const key=(c.group||'place-'+c.kind)+'/'+c.mode;
        if(scene.locator&&(roundTrips==='all'||!sampled.has(key))){
          sampled.add(key);
          row.roundTrip=true;
          const toggle=page.locator('.place-locator');
          await toggle.click({timeout:4000});
          await settle(c.route);
          const wide=await page.evaluate(()=>locatorScene());
          const backAction=c.mode==='direction'&&!c.place?'飞回观景视角':'飞回卫星近景';
          expect(wide.scope==='region'&&wide.model==='true'&&wide.pin&&wide.dotInside&&wide.action===backAction,'regional pin or return action');
          await toggle.click({timeout:4000});
          await settle(c.route);
          const local=await page.evaluate(()=>locatorScene());
          expect(local.scope==='local'&&local.scenic===scene.scenic&&local.pin===scene.pin&&sameCamera(scene.camera,local.camera),'return to local scene');
        }
        // The station itself should also render as an ordinary point when
        // a reader leaves the directional or saddle interpretation.
        if(!c.group&&c.mode!=='point'){
          const photo=page.locator('.viewpoint-controls:visible button:last-child,.saddle-controls:visible [data-pass-view=photo]');
          await photo.click({timeout:4000});
          await settle(await page.evaluate(()=>location.hash));
          row.siteView=true;
          try{
            await page.waitForFunction(({siteArea,siteCore})=>{
              const s=locatorScene();
              return s.pin&&s.locator&&!s.scenic&&!s.saddle&&s.imagery===siteArea&&(!siteCore||s.core===siteCore);
            },c,{timeout:5500});
          }catch{row.issues.push('station photo or local pin');}
        }
        if(c.memberArea&&c.core){
          await zoomToMiddle(page,mobile,scene.camera.zoom);
          try{
            await page.waitForFunction(area=>{
              const s=locatorScene();
              return s.camera.zoom<106&&s.camera.zoom>=18&&s.imagery===area&&!s.core&&s.pin;
            },c.memberArea,{timeout:5500});
            row.middle=(await page.evaluate(()=>locatorScene())).camera.zoom;
          }catch{row.issues.push('intermediate tile or map gesture');}
        }
        if(c.group){
          await page.goBack({waitUntil:'commit'});
          await settle('#group='+c.group);
          const restored=await page.evaluate(()=>locatorScene());
          expect(sameCamera(restored.camera,before.camera),'restore group camera');
        }
      }catch(error){row.issues.push(error.message.split('\n')[0]);}
      if(row.issues.length)row.lastScene=await page.evaluate(()=>locatorScene());
      if(errors.length) row.issues.push(...errors.splice(0));
      if(row.issues.length)console.error(width,c.group||'place',c.id,row.issues.join(', '));
      row.elapsedMs=Date.now()-started;
      save();
    }
  }finally{await page.close()}
}
(async()=>{
  const started=Date.now();
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of widths[device])await walk(browser,width)}finally{await browser.close()}
  const failed=rows.filter(r=>r.issues.length);
  console.log(rows.length+' checked, '+failed.length+' failed in '+((Date.now()-started)/1000).toFixed(1)+' seconds');
  if(failed.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
