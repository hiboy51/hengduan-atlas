// Record landing geometry and render timings. Review the saved pictures for subject visibility.
const fs=require('node:fs');
const {chromium}=require('playwright');
const read=name=>JSON.parse(fs.readFileSync('content/'+name+'.js','utf8').split(/=(.*)/s)[1].trim().replace(/;$/,''));
const views=read('viewpoint-relations'), places=Object.keys(read('landmark-geography'));
const tiles=JSON.parse(fs.readFileSync('data/terrain/closeup-index.js','utf8').split('=')[1].trim().slice(0,-1));
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
const dir=process.env.AUDIT_DIR||'dist/first-views';
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 try{
 for(const width of [390,1350]){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  await page.goto(base);
  await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
  const report=[];
  for(const id of places){
   if(process.argv.length>3&&!process.argv.slice(3).includes(id))continue;
   const start=Date.now(),route='#place='+id;
   await page.evaluate(route=>location.hash=route,route);
   try{
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    await page.waitForFunction(({route,area})=>{
     const c=document.querySelector('#ha-scene>canvas').dataset;
     return history.state?.atlas?.route===route&&c.modelBlend==='0.000'&&
      c.imagery===area;
    },{route,area:views[id]?.area||tiles[id]},{timeout:30000});
    const ms=Date.now()-start;
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
    const stats=await page.evaluate(()=>{
     const scene=document.querySelector('#ha-scene'), box=scene.getBoundingClientRect();
     const line=scene.querySelector('.viewpoint-graphic:not([hidden]) line');
     const point=scene.querySelector('.closeup-anchor:not([hidden]),.saddle-graphic:not([hidden]) .saddle-marker[data-kind=pass]:not([hidden])');
     const pos=point&&new DOMMatrix(getComputedStyle(point).transform);
     const x=pos?.e??Number(line?.getAttribute('x2')),y=pos?.f??Number(line?.getAttribute('y2'));
     const {zoom,angle}=history.state.atlas.camera;
     const covered=[...scene.querySelectorAll('button,.map-brand,.map-status,.map-help')].some(el=>{
      const r=el.getBoundingClientRect();
      return r.width&&r.height&&r.left<=x+box.left&&r.right>=x+box.left&&r.top<=y+box.top&&r.bottom>=y+box.top;
     });
     return {zoom,angle,imagery:scene.querySelector('canvas').dataset.imagery,x:x/box.width,y:y/box.height,covered};
    });
    if(![stats.x,stats.y].every(v=>Number.isFinite(v)&&v>0&&v<1)||stats.covered){
     console.error('Check framing',id,stats);process.exitCode=1;
    }
    await page.screenshot({clip:await page.locator('#ha-scene').boundingBox(),path:dir+'/'+width+'-'+id+'.jpg',quality:74});
    report.push({id,ms,...stats});
   }catch(error){console.error(id,error.message);report.push({id,error:error.message});process.exitCode=1;}
   fs.writeFileSync(dir+'/'+width+'.json',JSON.stringify(report,null,2));
   if(report.length%10===0)console.log(width,report.length);
  }
  await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
