// Compare against the full mesh and full optical blend with identical textures and pose.
// The switches below exist only in the intercepted copy of the streaming build.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
const scenes=[
  ['#story=overview'],
  ['#story=overview&range=shaluli','range-shaluli'],
  ['#group=genie-south','close-genie-south'],
  ['#group=zoige','close-zoige-group'],
  ['#group=zoige&member=zoige-observation','close-zoige-group'],
  ['#place=five-flower-lake','close-jiuzhai','core-five-flower-lake'],
  ['#place=lijiang-black-dragon','close-yulong-group',null,'close-lijiang'],
  ['#place=yala','close-yala','core-yala'],
  ['#place=kawagebo','close-meili','core-kawagebo']
];
async function compare(browser,width,height){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/tiles/atlas-*.js',async route=>{
    const response=await route.fetch();
    const source=await response.text();
    const shortcuts=['if(edge>=1.38*feather) return 1.0;','if(covered) return underlay;','if(!covered)'];
    for(const statement of shortcuts) assert.ok(source.includes(statement),'Missing shader shortcut: '+statement);
    const body=source.replace('selectTerrainBlocks(tile,planes);',`
      const shader=window.drawAll?window.fullBlend:terrainFragment;
      if(tile.material.fragmentShader!==shader){
        tile.material.fragmentShader=shader;
        tile.material.needsUpdate=true;
      }
      if(window.drawAll){
        const g=tile.mesh.geometry;
        g.clearGroups();
        g.addGroup(0,g.index.count,0);
        tile.mesh.visible=true;
      }else selectTerrainBlocks(tile,planes);
    `).replace('function prepareGroupFlight(){',`
      window.terrainReady=()=>{
        const view=rendererCache.get(canvas);
        return !flight&&!nextPose&&frame===undefined&&!view.rimMixFlight&&
          (!view.detail?.rim?.image||!satelliteScene()||view.rimMix===1)&&
          (!satelliteScene()||(view.images.get('overview-context')?.texture&&
            (camera.zoom<8||view.images.get('regional')?.texture)));
      };
      window.compareMesh=()=>{
        window.fullBlend=${JSON.stringify(shortcuts)}.reduce((s,part)=>s.replace(part,''),terrainFragment);
        const {renderer}=rendererCache.get(canvas);
        const gl=renderer.getContext();
        const pixels=()=>{
          draw(false,false);
          const data=new Uint32Array(canvas.width*canvas.height);
          gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(data.buffer));
          return {data,triangles:renderer.info.render.triangles};
        };
        const selected=pixels();
        window.drawAll=true;
        const full=pixels();
        window.drawAll=false;
        let differences=0,example;
        for(let i=0;i<full.data.length;i++)if(full.data[i]!==selected.data[i]){
          differences++;
          example??=[i%canvas.width,Math.floor(i/canvas.width),full.data[i].toString(16),selected.data[i].toString(16)];
        }
        return {differences,example,selected:selected.triangles,full:full.triangles,error:gl.getError()};
      };
      function prepareGroupFlight(){`);
    await route.fulfill({response,body});
  });
  try{
    await page.goto(new URL('#story=overview',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    for(const [hash,area,core,station] of scenes){
      await page.evaluate(hash=>{location.hash=hash},hash);
      await page.waitForFunction(([hash,area,core,station])=>{
        const data=document.querySelector('#ha-scene > canvas').dataset;
        return history.state?.atlas?.route===hash&&terrainReady()&&data.mode==='webgl'&&
          (!area||(area.startsWith('range-')?data.terrain:data.imagery)===area)&&
          (!core||data.core===core)&&(!station||data.stationImagery===station);
      },[hash,area,core,station]);
      const stats=await page.evaluate(()=>compareMesh());
      console.log(width,hash,stats);
      assert.equal(stats.error,0);
      assert.equal(stats.differences,0,'Visible terrain changed at '+hash);
      assert.ok(stats.selected>0&&stats.selected<=stats.full);
      if(hash.includes('zoige-observation'))assert.ok(stats.selected<stats.full/10);
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const [w,h] of [[390,844],[1378,900]])await compare(browser,w,h)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
