// Exercise real satellite tiers on a built web route. Pass an optional capture
// directory for atlas-sized snapshots (run on both builds for visual review).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkViewport}=require('./check-interaction.cjs');
const {documentHash}=require('./atlas-web.cjs');

const base = new URL(process.argv[2] || 'http://127.0.0.1:8765/web/');
const args = process.argv.slice(3);
const device = args[0]?.startsWith('--') ? args.shift().slice(2) : 'both';
assert.ok(['desktop', 'mobile', 'both'].includes(device), 'Unknown satellite viewport');
assert.ok(args.length <= 1 && !args[0]?.startsWith('--'), 'Expected a single viewport and capture directory');
const captures = args[0];
const timeout = 30000;
const scenarios = [
  ['songduo','#place=songduo-pass','close-yading','core-songduo-pass'],
  ['dege','#place=dege-press','close-dege','core-dege-press'],
  ['lugu','#place=lugu','close-lugu','core-lugu'],
  ['lugu-lake','#group=lugu-lake','close-lugu'],
  ['xindu','#group=xindu','close-xindu-group'],
  ['sanjiangyuan','#group=sanjiangyuan','close-sanjiangyuan-group'],
  ['cuopu-sisters','#place=cuopu-sisters','close-cuopu','core-cuopu-lake'],
  ['zhuka-village','#place=zhuka-village','close-zhuka-village','core-zhuka-village'],
  ['qamdo-town','#place=qamdo-town','close-qamdo-town','core-qamdo-town'],
  ['genie-south','#group=genie-south','close-genie-south'],
  ['zoige','#group=zoige','close-zoige-group'],
  ['siguniang','#group=siguniang','close-siguniang'],
  ['jiuzhai-core','#group=jiuzhai&member=jiuzhai-five-color&detail=1','close-jiuzhai','core-jiuzhai-five-color'],
  ['lijiang','#place=old-lijiang','close-lijiang'],
  ['black-dragon','#place=lijiang-black-dragon','close-yulong-group',null,'close-lijiang'],
  ['maobiliang','#place=maobiliang','close-view-maobiliang'],
  ['qingrao','#place=qingrao','close-view-qingrao'],
  ['feilai','#place=feilai','close-view-feilai'],
  ['s434','#group=road-s434','close-road-s434'],
  ['g248','#group=road-g248','close-road-s434'],
  ['g350','#group=road-g350','close-road-g350'],
  ['g214','#group=road-g214','close-road-g214'],
  ['g317','#group=road-g317','close-road-g317'],
  ['g318','#group=road-g318','close-road-g318'],
  ['g219','#group=road-g219','close-road-g219'],
  ['lixiao','#group=lixiao','close-lixiao'],
  ['yuzixi','#place=yuzixi','close-yala',null,'close-xindu'],
  ['ge-di-la-mu','#place=ge-di-la-mu','close-yala',null,'close-xindu'],
  ['minor-rock','#place=minor-rock','close-gongga-group',null,'close-xindu'],
  ['juli-platform','#place=juli-platform','close-gongga-group',null,'close-xindu-group'],
  ['gongga','#group=gongga','close-gongga-group'],
  ['meili','#place=kawagebo','close-meili']
];
const waitForLayers=(page,imagery,core,station)=>page.waitForFunction(({imagery,core,station})=>{
  const canvas=document.querySelector('#ha-scene > canvas');
  return canvas?.dataset.mode==='webgl'&&canvas.dataset.imagery===imagery&&canvas.dataset.modelBlend==='0.000'&&
    (!core||canvas.dataset.core===core)&&(!station||canvas.dataset.stationImagery===station)&&
    (!imagery.startsWith('close-road-')||canvas.dataset.regionalImagery==='true')&&
    (!imagery.startsWith('close-view-')||canvas.dataset.rimImagery&&canvas.dataset.rimImagery===canvas.dataset.stationImagery);
},{imagery,core,station},{timeout});

// Check the framebuffer, not the CSS backdrop. Even a partially uncovered
// multisample pixel can form a dotted line along the parent tile's cutout.
async function checkCoverage(scene,label){
  const gaps=await scene.locator(':scope > canvas').evaluate(canvas=>{
    const gl=canvas.getContext('webgl2');
    const pixels=new Uint8Array(canvas.width*canvas.height*4);
    gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
    let total=0;
    for(let i=3;i<pixels.length;i+=4) if(pixels[i]!==255) total++;
    return total;
  });
  assert.equal(gaps,0,label+' incomplete terrain coverage');
}

async function main(){
  if(captures) fs.mkdirSync(captures,{recursive:true});
  const browser=await launchAtlasBrowser();
  try{
    for(const viewport of [{width:1378,height:930},{width:320,height:750}]){
      const mobile=viewport.width<=760;
      if(device!=='both' && device!==(mobile?'mobile':'desktop')) continue;
      await checkViewport(browser,viewport.width,async()=>{
        const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
        const errors=[];
        page.on('pageerror',e=>errors.push(e.message));
        page.on('console',m=>{if(m.type()==='error'&&/shader|webgl/i.test(m.text())) errors.push(m.text());});
        try{
          const scene=page.locator('#ha-scene');
          // The local image must actually replace the simulated relief even
          // if neither of the larger basemap requests completes.
          const backgrounds=/\/tiles\/(overview-context|regional)-[a-f\d]+\.json$/;
          const blocked=new Set();
          await page.route(backgrounds,route=>{
            blocked.add(route.request().url().match(backgrounds)[1]);
            return route.abort('failed');
          });
          const response=await page.goto(new URL('?satellite-seam-check=local-only#place=yala',base).href);
          console.log(viewport.width,await documentHash(response));
          await waitForLayers(page,'close-yala');
          assert.equal(blocked.size,2,'Test must withhold both backgrounds');
          assert.deepEqual(errors,[]);
          await page.unroute(backgrounds);
          console.log(viewport.width,'Yala visible without regional or wide imagery');
          // A delayed mountain sheet must neither block the 10 m subject nor
          // leave a cached mesh without its rim once the request finishes.
          const yala=/\/tiles\/close-yala-[a-f\d]+\.json$/;
          let resume,held=false;
          const gate=new Promise(resolve=>{resume=resolve});
          await page.route(yala,async route=>{held=true;await gate;await route.continue()});
          try{
            await page.goto(new URL('?satellite-seam-check=late-rim#place=qingrao',base).href,{waitUntil:'commit',timeout});
            await page.waitForSelector('#ha-scene > canvas[data-imagery="close-view-qingrao"][data-rim-imagery=""]',{timeout});
            assert.ok(held,'Expected a paused Yala backdrop');
            await checkCoverage(scene,'Qingrao without backdrop');
          }finally{resume()}
          await waitForLayers(page,'close-view-qingrao');
          await checkCoverage(scene,'Qingrao after backdrop');
          await page.unroute(yala);
          console.log(viewport.width,'Qingrao visible before and after the delayed Yala sheet');
          for(const [name,hash,imagery,core,station] of scenarios){
            const url=new URL(base);
            url.searchParams.set('satellite-seam-check',name);
            url.hash=hash;
            const shot=async suffix=>{
              if(!captures) return;
              const prefix=path.join(captures,viewport.width+'-'+name+suffix);
              await scene.screenshot({path:prefix+'.png'});
              const pose=await scene.locator(':scope > canvas').evaluate(canvas=>({
                camera:history.state?.atlas?.camera,rendered:{...canvas.dataset},
                bounds:canvas.getBoundingClientRect().toJSON(),scale:document.querySelector('#ha-image-scale').textContent
              }));
              fs.writeFileSync(prefix+'.json',JSON.stringify(pose,null,2));
            };
            if(name==='g350'){
              const waiting=new Set(),continuations=[];
              let release;
              const deferred=new Promise(resolve=>{release=resolve});
              await page.route(backgrounds,route=>{
                waiting.add(route.request().url().match(backgrounds)[1]);
                const continuation=deferred.then(()=>route.continue());
                continuations.push(continuation);
                return continuation;
              });
              try{
                await page.goto(url.href,{waitUntil:'commit',timeout});
                await page.waitForSelector('#ha-scene > canvas[data-imagery="close-road-g350"][data-regional-imagery="false"][data-model-blend="0.000"]',{timeout});
                assert.equal(waiting.size,2,'Both road basemaps must still be pending');
                await checkCoverage(scene,'G350 before either basemap');
                await shot('-local-only');
              }finally{
                release();
                await Promise.all(continuations);
                await page.unroute(backgrounds);
              }
            }else await page.goto(url.href,{waitUntil:'commit',timeout});
            await waitForLayers(page,imagery,core,station);
            assert.deepEqual(errors,[],name+' failed to render all satellite layers');
            if(name==='genie-south'||name==='siguniang'){
              await page.waitForFunction(id=>document.querySelector('#ha-scene > canvas').dataset.rimImagery===id,imagery,{timeout});
              const credit=page.locator('#ha-secondary-credit');
              assert.equal(await credit.getAttribute('hidden'),null);
              assert.match(await credit.textContent(),/过渡影像 Sentinel-2 L2A · .*?约 \d+ 米/);
            }
            if(imagery.startsWith('close-view-')){
              const credit=await page.locator('#ha-secondary-credit').textContent();
              assert.match(credit,/外围影像 Sentinel-2 L2A · .*?约 \d+ 米/,name);
              assert.match(credit,/过渡影像 Sentinel-2 L2A · .*?约 \d+ 米/,name);
              assert.match(await page.locator('#ha-image-scale').textContent(),/影像约 10 米$/,name);
            }
            if(name==='zoige'||name==='sanjiangyuan') assert.equal(await scene.locator(':scope > canvas').getAttribute('data-rim-imagery'),'');
            const corridor=imagery.startsWith('close-road-')||name==='lixiao';
            const inspect=corridor||['maobiliang','qingrao','feilai','genie-south','siguniang','zoige','gongga','meili','jiuzhai-core','cuopu-sisters','zhuka-village','qamdo-town','songduo','dege','lugu','lugu-lake','xindu','sanjiangyuan'].includes(name);
            if(inspect) await checkCoverage(scene,name);
            if(station){
              const credit=page.locator('#ha-secondary-credit');
              assert.match(await credit.textContent(),/站位影像 .+ · \d{4}.* · 约 \d+ 米/,name);
              assert.ok(await credit.locator('a').count(),name+' station source');
              assert.equal(await page.locator('#ha-primary-caption').textContent(),'目标区影像');
            }else{
              assert.doesNotMatch(await page.locator('#ha-secondary-credit').textContent(),/站位影像/);
            }
            await shot('');
            if(corridor||['maobiliang','qingrao','feilai','siguniang','genie-south','cuopu-sisters','zhuka-village','qamdo-town','songduo','dege','lugu','lugu-lake','xindu','sanjiangyuan'].includes(name)){
              const canvas=scene.locator(':scope > canvas');
              // A cluster label can sit at the old fixed start, especially at 320px.
              const {sx,sy,ex,ey}=await canvas.evaluate(node=>{
                const box=node.getBoundingClientRect();
                for(const v of [.50,.70,.32,.62,.22]) for(const u of [.31,.18,.42,.53]){
                  const sx=box.x+box.width*u,sy=box.y+box.height*v;
                  if([-6,0,6].every(dx=>document.elementFromPoint(sx+dx,sy)===node))
                    return {sx,sy,ex:sx+box.width*.24,ey:sy-box.height*.06};
                }
                throw Error('No clear drag start on the terrain canvas');
              });
              const heading=await page.evaluate(()=>history.state?.atlas?.camera?.yaw);
              if(mobile){
                const cdp=await page.context().newCDPSession(page);
                const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
                await touch('touchStart',[{x:sx,y:sy}]);
                for(let i=1;i<=8;i++) await touch('touchMove',[{x:sx+(ex-sx)*i/8,y:sy+(ey-sy)*i/8}]);
                await touch('touchEnd',[]);
                await cdp.detach();
              }else{
                await page.mouse.move(sx,sy);await page.mouse.down();
                await page.mouse.move(ex,ey,{steps:8});await page.mouse.up();
              }
              await page.waitForFunction(yaw=>{
                const now=history.state?.atlas?.camera?.yaw;
                return Number.isFinite(now)&&Number.isFinite(yaw)&&Math.abs(now-yaw)>.15;
              },heading,{timeout});
              await waitForLayers(page,imagery,core,station);
              assert.deepEqual(errors,[],name+' failed under rotation');
              await checkCoverage(scene,name+' rotated');
              await shot('-rotated');
            }
            console.log(viewport.width,name,'satellite layers verified');
          }
        }finally{await page.close();}
      },300000);
    }
  }finally{await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
