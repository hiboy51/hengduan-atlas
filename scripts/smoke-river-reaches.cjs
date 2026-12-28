// node scripts/smoke-river-reaches.cjs [web URL] [--2d] [--shots]
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pressFrom,checkImageDecode}=require('./check-interaction.cjs');
const {readFileSync,mkdirSync}=require('node:fs');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
const args=process.argv.slice(2),flat=args.includes('--2d'),shots=args.includes('--shots');
const base=args.find(s=>!s.startsWith('--'))||pathToFileURL(resolve('dist/index.html')).href;
const reaches=JSON.parse(readFileSync(resolve(__dirname,'../content/river-reaches.js'),'utf8').split('=')[1].trim().slice(0,-1));
const tiles=JSON.parse(readFileSync(resolve(__dirname,'../data/terrain/closeup-index.js'),'utf8').split('=')[1].trim().slice(0,-1));
const groups={'danba-mouth':'danba-valley','qamdo-town':'karuo-valley','sequ-mouth':'gangtuo-crossing',yushu:'yushu-valley'};
const folder=resolve('dist/river-reaches',base.startsWith('file:')?'file':'web',flat?'2d':'3d');
const route=({river,from})=>'#story=overview&river='+river+'&reach='+from;
const panel='#ha-reading-panel',canvas='#ha-scene>canvas';
async function check(browser,width,height,font){
  const mobile=width<960,errors=[];
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    reducedMotion:'reduce',colorScheme:width===334||(!mobile&&flat)?'dark':'light'});
  const get=s=>page.locator(s),hit=el=>mobile?el.tap():el.click();
  page.on('pageerror',error=>errors.push(error.message));
  if(base.startsWith('file:'))page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  page.setDefaultTimeout(24000);
  if(flat)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:original.call(this,type,...args)};
  });
  const ready=async hash=>{
    await page.waitForFunction(({hash,flat})=>{
      const s=history.state?.atlas,d=document.querySelector('#ha-scene>canvas')?.dataset;
      return s?.route===hash&&location.hash===hash&&!document.querySelector('[data-atlas-loading]')&&
        (flat?d?.mode==='relief':d?.mode==='webgl'&&Math.abs(+d.cameraZoom-s.camera.zoom)<.002&&
          Math.abs(+d.cameraPitch-s.camera.angle)<.002&&
          (hash.startsWith('#story')?document.querySelector('#ha-scene').dataset.model==='true'&&+d.modelBlend===1:Boolean(d.core)));
    },{hash,flat},{polling:100});
    return page.evaluate(()=>history.state.atlas.camera);
  };
  const set=async hash=>{await page.evaluate(hash=>location.hash=hash,hash);return ready(hash)};
  const read=async()=>{if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await hit(get('button[data-mobile-view=reading]'))};
  const shot=async key=>{if(shots)await page.screenshot({path:resolve(folder,width+'-'+key+'.jpg'),quality:88})};
  const back=async hash=>{
    await hit(get('[data-primary-back]:visible'));
    return ready(hash);
  };
  const both=async r=>{
    const hashes=[r.from,r.to].map(id=>'#place='+id);
    if(r.paths)await get(canvas+'[data-terrain="'+tiles[r.from]+'"]').waitFor();
    await page.waitForFunction(()=>[...document.querySelectorAll('[data-geography-label]')].filter(n=>n.offsetWidth&&!n.hidden).length===2);
    assert.deepEqual(await get('[data-geography-label]:visible').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),hashes);
    assert.equal(await get('#ha-title').textContent(),r.title);
    if(!mobile&&!flat){
      const {writing,parts}=await get('#ha-title').evaluate(title=>({
        writing:getComputedStyle(title).writingMode,
        parts:[...title.querySelectorAll('.geographic-token')].map(node=>{
          const range=document.createRange();
          range.selectNodeContents(node);
          return [node.textContent,range.getClientRects().length];
        })
      }));
      assert.equal(writing,'vertical-rl');
      assert.deepEqual(parts,r.title.split(/(?=到)/).map(text=>[text,1]),'One column per endpoint');
    }
    assert.equal(await get('.reading-header .plate').getAttribute('data-cover'),r.to);
    const traced=get('.river-traces [data-reach][d]');
    if(r.paths){
      assert.equal(await traced.count(),2,'outline and water');
      const paths=await traced.evaluateAll(els=>els.map(p=>p.getAttribute('d')));
      assert.equal(paths[0],paths[1]);
      const arms=paths[1].split('M').slice(1).map(line=>line.split('L'));
      assert.deepEqual(arms.map(line=>line.length),r.paths.map(line=>line.length));
      assert.ok(arms[0].includes(arms[1].at(-1)),'Both projected channels meet');
      const visible=await traced.last().evaluate((path,point)=>{
        const {left,top,width,height}=path.ownerSVGElement.getBoundingClientRect();
        const [x,y]=point.split(' ').map(Number);
        const blocked=[...document.querySelectorAll('[data-geography-label],.map-intro')].some(n=>{
          const rect=n.getBoundingClientRect();
          return left+x>rect.left-4&&left+x<rect.right+4&&top+y>rect.top-4&&top+y<rect.bottom+4;
        });
        return !blocked&&x>4&&y>4&&x<width-4&&y<height-4;
      },arms[1].at(-1));
      assert.ok(visible,'The river junction must not sit underneath a label');
      assert.equal(await get('.range-caption').textContent(),r.name);
    }else assert.equal(await traced.count(),0,'Local overlay leaked into another watershed');
    for(const id of [r.from,r.to]){
      const element=get('[data-geography-label="'+id+'"]');
      const visible=await element.evaluate(n=>{
        const r=n.getBoundingClientRect();
        return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1&&
          n.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
      });
      assert.ok(visible,width+' '+id+' hidden or obstructed');
    }
  };
  try{
    const inset=reaches.find(r=>r.paths);
    if(inset&&width!==844&&!base.startsWith('file:')){
      // Cancel a slow relief tile, revisit, then fail and retry. The late
      // error from the first visit must not replace the second request.
      await page.addInitScript(({area,hash})=>{
        if(location.hash!==hash)return;
        const original=window.fetch,jobs=window.valleyJobs=[];
        window.fetch=async(path,options)=>{
          if(String(path).includes('tiles/'+area+'-')){
            const job={signal:options?.signal};
            if(jobs.push(job)<=2){
              await new Promise(resolve=>job.finish=resolve);
              throw Error('Test tile unavailable');
            }
          }
          return original(path,options);
        };
      },{area:tiles[inset.from],hash:route(inset)});
      const status=get('#ha-layer-load [role=status]'),retry=get('#ha-layer-load button');
      await page.goto(new URL(route(inset),base).href,{waitUntil:'domcontentloaded',timeout:66000});
      await status.waitFor();
      assert.equal(await status.textContent(),'载入地形');
      await set(route(reaches.find(r=>!r.paths)));
      await page.waitForFunction(()=>window.valleyJobs[0].signal.aborted);
      assert.ok(!await status.isVisible());
      await set(route(inset));
      await page.waitForFunction(()=>window.valleyJobs.length===2);
      await page.evaluate(()=>window.valleyJobs[0].finish());
      await status.waitFor();
      assert.ok(!await retry.isVisible());
      await page.evaluate(()=>window.valleyJobs[1].finish());
      await retry.waitFor();
      assert.equal(await status.textContent(),'地形未载入');
      await hit(retry);
      await both(inset);
      assert.ok(!await status.isVisible());
      assert.equal(await page.evaluate(()=>window.valleyJobs.length),3);
      console.log(width,'local relief interrupt, stale response and retry passed');
    }
    await page.goto(new URL(route(reaches[0]),base).href,{waitUntil:'domcontentloaded',timeout:66000});
    await ready(route(reaches[0]));
    if(font!==100)await page.addStyleTag({content:'html{font-size:'+font+'%!important}'});
    for(const r of reaches){
      const hash=route(r);
      if(new URL(page.url()).hash!==hash)await set(hash);
      await both(r);
      await shot(r.from+'-river');
      if(width===844) continue;
      for(const inGroup of [false,true]){
        const origin=inGroup?'#group='+groups[r.from]+'&member='+r.from+'&detail=1':'#place='+r.from;
        const start=await set(origin);
        await read();
        const button=get('[data-river-reach="'+r.from+'"]:visible');
        await button.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
        if(!inGroup)await shot(r.from+'-source');
        const left=await pressFrom(button,mobile,panel);
        const riverCamera=await ready(hash);
        await both(r);
        if(inGroup){
          await read();
          const plate=get('.reading-header .plate');
          await plate.locator('img').scrollIntoViewIfNeeded();
          await checkImageDecode(plate.locator('img'),20000);
          await shot(r.from+'-plate');
          await hit(plate.locator('button[data-place="'+r.to+'"]'));
        }else{
          await hit(get('[data-geography-label="'+r.to+'"]'));
        }
        const there='#place='+r.to;
        await ready(there);
        assert.deepEqual(await back(hash),riverCamera,'restore river framing');
        if(inGroup&&mobile)await get('#ha-map-view[data-mobile-view=reading]').waitFor();
        assert.deepEqual(await back(origin),start,'restore source framing');
        await page.waitForFunction(({left,panel})=>history.state.atlas.depth===left.depth&&
          Math.abs(document.querySelector(panel).scrollTop-left.scroll)<2,{left,panel});
      }
      console.log(width,r.from,'→',r.river,'→',r.to,'and two returns, place and group passed');
    }
    if(width!==844){
      const normal='#story=overview&river=15';
      await page.evaluate(hash=>location.hash=hash,normal+'&reach=qamdo-town');
      await ready(normal);
      assert.equal(await get('.reading-header .plate').getAttribute('data-cover'),'yangtze-first-bend');
      assert.equal(await get('[data-geography-label="qamdo-town"]').count(),0);
      await set('#place=nangqen');
      assert.equal(await get('[data-river-reach]').count(),0,'No regional shortcut for the wrong watershed');
      for(const r of reaches.filter(r=>r.paths)){
        for(const suffix of ['', '&reach=danba-mouth']){
          await page.evaluate(hash=>location.hash=hash,'#story=overview&river='+r.river+suffix);
          await ready('#story=overview');
          assert.equal(await get('.river-traces [data-reach][d]').count(),0);
          assert.equal(await get('.overview-guide .range-river-toggle').count(),6);
        }
      }
    }
    assert.deepEqual(errors,[]);
    console.log(width,flat?'2D':'WebGL',reaches.length,'pairs visible and clickable');
  }catch(e){
    mkdirSync(folder,{recursive:true});
    await page.screenshot({path:resolve(folder,width+'-failure.jpg'),quality:88});
    console.error(width,page.url(),errors,await page.evaluate(()=>[history.state?.atlas?.depth,document.querySelector('#ha-reading-panel')?.scrollTop,
      [...document.querySelectorAll('[data-geography-label]')].map(n=>[n.textContent,n.hidden])]));
    throw e;
  }finally{await page.close()}
}
(async()=>{
  if(shots)mkdirSync(folder,{recursive:true});
  const browser=await launchAtlasBrowser();
  try{
    for(const [w,h,font] of [[334,735,145],[1378,900,100],[844,390,100]])await check(browser,w,h,font);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
