const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const input=fs.readFileSync(path.join(__dirname,'../content/saddle-data.js'),'utf8');
const saddles=JSON.parse(input.slice(input.indexOf('=')+1).trim().replace(/;$/,''));
const catalogue=fs.readFileSync(path.join(__dirname,'../content/extra-landmarks.js'),'utf8');
const places=JSON.parse(catalogue.slice(catalogue.indexOf('=')+1).trim().replace(/;$/,''));
const base=new URL(process.argv[2]||'http://127.0.0.1:8765/web/');
const timeout=24000;
const device=process.argv[3]||'all';
assert.ok(['all','mobile','desktop'].includes(device),'Expected all, mobile or desktop');
const dual=['zimei-pass','yaha-pass'];
const canvas='#ha-scene > canvas';

async function testSaddles(browser,viewport){
  const mobile=viewport.width<=760;
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    for(const [id,data] of Object.entries(saddles)){
      const hash='#place='+id+(dual.includes(id)?'&view=saddle':'');
      await page.goto(new URL(hash,base).href,{waitUntil:'commit',timeout});
      const core='core-'+(places[id].sharedCore||id);
      await page.waitForFunction(({core,hash,canvas})=>location.hash===hash&&
        document.querySelector(canvas)?.dataset.core===core&&
        document.querySelector('#hengduan-atlas:not([data-atlas-loading])'),{core,hash,canvas},{timeout,polling:100}).catch(async error=>{
        const state=await page.evaluate(canvas=>({hash:location.hash,core:document.querySelector(canvas)?.dataset.core,
          imagery:document.querySelector(canvas)?.dataset.imagery,
          active:document.visibilityState,loading:document.querySelector('#hengduan-atlas')?.hasAttribute('data-atlas-loading')}),canvas).catch(()=>null);
        console.error('Saddle core did not render', {id,viewport,state,errors});
        throw error;
      });
      const result=await page.evaluate(()=>{
        const scene=document.querySelector('#ha-scene');
        const frame=scene.getBoundingClientRect();
        const graphic=scene.querySelector('.saddle-graphic');
        const valid=element=>{
          const r=element.getBoundingClientRect();
          return r.width>0&&r.height>0&&r.left>=frame.left-.5&&r.top>=frame.top-.5&&r.right<=frame.right+.5&&r.bottom<=frame.bottom+.5;
        };
        return {
          angle:history.state.atlas.camera.angle,hidden:graphic.hidden,
          labels:[...graphic.querySelectorAll('.saddle-marker b')].filter(valid).map(x=>x.textContent),
          profile:document.querySelector('.saddle-profile').hidden?null:document.querySelector('.saddle-profile figcaption').textContent,
          lines:['.saddle-ridge','.saddle-cross'].map(selector=>graphic.querySelector(selector)?.getAttribute('d')),
          offered:[...document.querySelectorAll('.saddle-controls:not([hidden]) button:not([hidden])')].map(x=>x.textContent),
          guidance:document.querySelector('.saddle-reading h2').textContent,
          overflow:[...document.querySelectorAll('.saddle-controls:not([hidden]),.saddle-controls:not([hidden]) button:not([hidden])')].some(el=>el.scrollWidth>el.clientWidth+1),
        };
      });
      assert.ok(result.angle>=33&&result.angle<=57,id+' is not an oblique view: '+result.angle);
      if(data){
        assert.ok(!result.hidden&&result.labels.length===3,id+' is missing terrain labels '+JSON.stringify(result.labels));
        assert.ok(result.lines.every(x=>/^M.+L/.test(x)),id+' is missing a profile trace');
        assert.match(result.profile,/顺山脊（[东南西北]+ → [东南西北]+）.+横切（[东南西北]+ → [东南西北]+）.+30 米网格.+每隔约 [0-9、]+ 米取一点/);
        assert.deepEqual(result.offered,dual.includes(id)?['鞍部读图','观景视角','仅看卫星']:['鞍部读图','仅看卫星']);
        assert.equal(result.overflow,false,id+' tools overflow');
      }else{
        assert.ok(result.hidden&&result.profile===null&&result.offered.length===0,id+' should not draw an unsupported saddle');
        assert.equal(result.guidance,'看山口周边');
      }
      if(['zheduo-pass','zimei-pass','lenggacuo-pass','maerke-pass'].includes(id)&&process.env.ATLAS_SCREENSHOTS){
        await page.locator('#ha-scene').screenshot({path:'/tmp/ha-pass-'+viewport.width+'-'+id+'.png'});
      }
    }
    // Both filters lead to the same landmark, but the requested view is ready immediately.
    for(const id of dual){
      for(const [category,mode] of [['pass','saddle'],['viewpoint','viewpoint']]){
        await page.goto(new URL('#view=places&category='+category,base).href,{waitUntil:'commit',timeout});
        const result=page.locator('.stop-list button[data-place="'+id+'"]');
        assert.ok(await result.textContent({timeout}).then(text=>text.includes('垭口')&&text.includes('观景台')));
        assert.equal(await result.count(),1);
        await result.click({timeout});
        const controls=page.getByRole('group',{name:'垭口地图视图'});
        const active=controls.locator('[data-pass-view='+mode+']');
        await active.waitFor({timeout});
        assert.equal(await active.getAttribute('aria-pressed'),'true');
        assert.equal(await page.locator('.viewpoint-controls').isVisible(),false);
        const other=mode==='saddle'?'viewpoint':'saddle';
        await controls.locator('[data-pass-view='+other+']').click({timeout});
        assert.equal(await controls.locator('[data-pass-view='+other+']').getAttribute('aria-pressed'),'true');
        // Same place and viewport, no history/fullscreen reset on entering a different view.
        assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('place'),id);
        await page.goBack({waitUntil:'commit',timeout});
        assert.equal(await active.getAttribute('aria-pressed'),'true');
        await page.goBack({waitUntil:'commit',timeout});
        await page.waitForURL('**#view=places&category='+category,{timeout});
        await result.waitFor({timeout});
      }
    }
    assert.deepEqual(errors,[]);
    const count=Object.values(saddles).filter(Boolean).length;
    console.log(viewport.width+'px: '+count+' saddle views, '+(Object.keys(saddles).length-count)+' satellite fallbacks, and both dual-use category flows');
  }finally{await page.close();}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    // Only one active page per software renderer. Competing WebGL pages can
    // stall animation callbacks and hide a valid page behind another viewport.
    if(device!=='mobile') await testSaddles(browser,{width:1378,height:900});
    if(device!=='desktop') await testSaddles(browser,{width:320,height:640});
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
