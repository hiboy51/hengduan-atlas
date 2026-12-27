const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const output=path.resolve(process.argv[3]||'dist/route-check/fresh');
fs.mkdirSync(output,{recursive:true});
const folder=path.resolve(process.argv[2]||'dist/routes');
async function run(browser,key,hash,expected,mode,width,height){
  const flat=mode==='relief',mobile=width!==1365;
  const start=path.join(folder,key+'.html'),url=pathToFileURL(start).href;
  const manifest=JSON.parse(fs.readFileSync(start.replace(/\.html$/,'.json')));
  assert.equal(createHash('sha256').update(fs.readFileSync(start)).digest('hex'),manifest.sha256);
  const context=await browser.newContext({offline:true,viewport:{width,height},reducedMotion:'reduce',
     isMobile:mobile,hasTouch:mobile,colorScheme:mobile?'dark':'light'});
  const page=await context.newPage();
  const label=[key,width,mode,hash.includes('lancang-confluence')?'legacy':hash.includes('terrain')?'terrain':hash.slice(1,6)].join('-');
  const report={key,hash,expected,width,height,mode,errors:[],requests:[],sha256:manifest.sha256};
  if(flat)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(t,...rest){return t.includes('webgl')?null:get.call(this,t,...rest);};
  });
  page.on('pageerror',e=>report.errors.push(e.stack));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,300));});
  page.on('request',r=>{if(!/^(data:|blob:)/.test(r.url())&&r.url().split('#')[0]!==url)report.requests.push(r.url().slice(0,300));});
  try{
    await page.goto(url+hash,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(({expected,mode,key,flat,manifest})=>{
       const q=selector=>document.querySelector(selector),canvas=q('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas');
       const data=canvas?.dataset;
       if(!data||data.mode!==mode||location.hash!==expected||history.state?.atlas?.route!==expected)return false;
       if(expected.startsWith('#trail='))return q('#atlas-explore')?.open;
       if(expected.startsWith('#topic='))return !q('#ha-column-view').hidden&&q('#ha-column-body').childElementCount;
       if(expected.startsWith('#group=')){
         const active=data.terrain==='close-context-zhaling';
         return active&&(mode==='relief'||data.core==='core-zhaling'&&data.rimImagery===data.terrain);
       }
       if(expected.startsWith('#place='))return data.terrain===(key==='view'?'close-xindu-group':'close-siguniang') && (flat||data.core===manifest.targets[expected.split('=')[1].split('&')[0]].core);
    },{expected,mode,key,flat,manifest},{timeout:25000});
    report.state=await page.evaluate(()=>{
       const q=selector=>document.querySelector(selector),canvas=q('#ha-scene>canvas'),c=canvas.getBoundingClientRect(),a=q('.closeup-anchor')?.getBoundingClientRect();
       return {hash:location.hash,online:navigator.onLine,canvas:{...canvas.dataset},
         title:q('#ha-title')?.innerText,article:q('#ha-column-title')?.innerText,scroll:q('#ha-column-view')?.scrollTop,
         inBounds:a&&a.width>0&&a.height>0&&a.left>=c.left&&a.top>=c.top&&a.right<=c.right&&a.bottom<=c.bottom};
    });
    assert.equal(report.state.online,false);
    if(expected.startsWith('#group='))assert.ok(report.state.inBounds);
    if(expected.startsWith('#topic='))assert.ok(report.state.scroll>0);
    assert.deepEqual(report.errors,[]);
    assert.deepEqual(report.requests,[]);
    report.status='pass';
    console.log(label,'PASS',expected);
  }catch(e){
    report.status='fail';report.error=e.stack;
    console.log(label,'FAIL',e.message,await page.evaluate(()=>({hash:location.hash,route:history.state?.atlas?.route,data:{...document.querySelector('#ha-scene>canvas')?.dataset}})));
  }finally{
    await page.screenshot({path:path.join(output,label+'.jpg'),quality:86});
    fs.writeFileSync(path.join(output,label+'.json'),JSON.stringify(report,null,2));
    await context.close();
  }
  return report.status==='pass';
}
(async()=>{
  const browser=await launchAtlasBrowser();let ok=true;
  try{
    for(const [width,height] of [[1365,900],[390,844]]){
      for(const [key,hash,expected] of [
        ['headwaters','#topic=climate&article=lancang-confluence&section=1','#topic=rivers&article=jiegu-valleys&section=2'],
        ['heqing','#topic=ice&article=glacial-landforms','#trail=heqing'],
        ['lixiao','#group=siguniang&member=shuangqiao&detail=1','#place=shuangqiao'],
        ['palung','#place=gongga','#trail=palung'],
        ['view','#group=xindu&member=juli-platform&detail=1','#place=juli-platform&view=photo'],
        ['view','#group=xindu&member=juli-platform&view=terrain','#place=juli-platform&view=photo'],
        ['heqing','#category=peak&photo=any&media=none','#trail=heqing'],
        ['heqing','#trail=heqing&category=peak','#trail=heqing'],
      ])for(const mode of ['relief','webgl'])ok=await run(browser,key,hash,expected,mode,width,height)&&ok;
    }
    for(const mode of ['relief','webgl'])ok=await run(browser,'headwaters','#place=zhaling','#group=sanjiangyuan&member=zhaling&detail=1',mode,844,390)&&ok;
    if(!ok)process.exitCode=1;
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
