// node scripts/smoke-saddles.cjs <base-url> [all|desktop|mobile] [--2d]
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {documentHash}=require('./atlas-web.cjs');
const {checkViewport,pressFrom}=require('./check-interaction.cjs');
function content(name){
  const source=fs.readFileSync(path.join(__dirname,'../content/'+name+'.js'),'utf8');
  return JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/,''));
}
const saddles=content('saddle-data'),places=content('extra-landmarks'),categories=content('landmark-categories');
const views=content('viewpoint-relations');
const groups={gongga:content('gongga-group'),...content('other-peak-groups'),...content('travel-groups')};
const passes=Object.keys(places).filter(id=>places[id].type==='pass'||categories[id]?.includes('pass'));
const dual=passes.filter(id=>views[id]);
const closeups=[],sightlines=[];
for(const [group,data] of Object.entries(groups)){
  for(const member of data.members){
    const id=member.place||member.id;
    if(!member.place&&(member.kind==='pass'||member.categories?.includes('pass'))) passes.push(id);
    if(passes.includes(id)){
      const list=member.target?sightlines:closeups;
      list.push({group,id,member:member.id||id});
    }
  }
}
assert.deepEqual(Object.keys(saddles).sort(),passes.slice().sort(),'Pass inventory and generated saddle IDs differ');
for(const id of passes)assert.ok(saddles[id],id+' missing both sections');
const reviewed={
  'haizi-mountain':[4710,4680,4710,4670,4680,4670],
  'maerke-pass':[4230,4190,4230,4150,4190,4140],
  'yilaka-pass':[4110,4080,4160,4060,4080,4060],
};
const grouped=({group,member})=>'#group='+group+'&member='+member+'&detail=1';
const route=id=>places[id]?'#place='+id+(dual.includes(id)?'&view=saddle':''):
  grouped(closeups.find(item=>item.id===id))+'&view=saddle';
const base=new URL(process.argv[2]||'http://127.0.0.1:8765/web/');
const timeout=24000;
const device=process.argv[3]||'all';
const flat=process.argv[4]==='--2d';
assert.ok(process.argv.length<=5&&(!process.argv[4]||flat),'Optional fourth argument must be --2d');
assert.ok(['all','mobile','desktop'].includes(device),'Expected all, mobile or desktop');
const canvas='#ha-scene > canvas';

async function testSaddles(browser,viewport){
  const mobile=viewport.width<=760;
  const page=await browser.newPage({viewport,hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',colorScheme:mobile?'dark':'light'});
  page.setDefaultTimeout(timeout);
  if(flat)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return type.includes('webgl')?null:original.call(this,type,...args);
    };
  });
  const press=target=>mobile?target.tap():target.click();
  const at=hash=>page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);
  const pose=()=>page.evaluate(()=>history.state.atlas.camera);
  const button=mode=>page.locator('.saddle-controls [data-pass-view='+mode+']');
  const back=async hash=>{
    await page.goBack({waitUntil:'commit',timeout});
    await at(hash);
  };
  const capture=async key=>{
    if(process.env.ATLAS_SCREENSHOTS) await page.screenshot({path:path.resolve('dist/saddles-qa',viewport.width+(flat?'-2d-':'-')+key+'.png')});
  };
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    for(const id of passes){
      const data=saddles[id],hash=route(id);
      const response=await page.goto(new URL(hash,base).href,{waitUntil:'commit',timeout});
      if(response)console.log(viewport.width,'SHA-256',await documentHash(response));
      const core='core-'+(places[id]?.sharedCore||id);
      await page.waitForFunction(({core,hash,canvas,flat})=>location.hash===hash&&history.state?.atlas?.route===hash&&
        (flat?document.querySelector(canvas)?.dataset.mode==='relief':document.querySelector(canvas)?.dataset.core===core)&&
        document.querySelector('.saddle-reading:not([hidden]) figure:not([hidden])')&&
        document.querySelector('#hengduan-atlas:not([data-atlas-loading])'),{core,hash,canvas,flat},{timeout,polling:100}).catch(async error=>{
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
        const reading=document.querySelector('.saddle-reading');
        return {
          angle:history.state.atlas.camera.angle,hidden:graphic.hidden,
          labels:[...graphic.querySelectorAll('.saddle-marker b')].filter(valid).map(x=>x.textContent),
          profile:reading.hidden||reading.querySelector('.saddle-profile').hidden?null:reading.querySelector('figcaption').textContent,
          traces:[...reading.querySelectorAll('polyline')].map(node=>node.points.length),
          foot:reading.querySelector('.saddle-foot').textContent,
          pin:!scene.querySelector('.closeup-anchor').hidden,
          elevation:document.querySelector('#ha-place-facts .summit-elevation').textContent,
          lines:['.saddle-ridge','.saddle-cross'].map(selector=>graphic.querySelector(selector)?.getAttribute('d')),
          offered:[...document.querySelectorAll('.saddle-controls:not([hidden]) button:not([hidden])')].map(x=>x.textContent),
          overflow:[...document.querySelectorAll('.saddle-controls:not([hidden]),.saddle-controls:not([hidden]) button:not([hidden])')].some(el=>el.scrollWidth>el.clientWidth+1),
        };
      });
      assert.ok(result.angle>=33&&result.angle<=57,id+' is not an oblique view: '+result.angle);
      assert.ok(!result.hidden&&result.labels.length===3,id+' is missing terrain labels '+JSON.stringify(result.labels));
      assert.ok(result.lines.every(x=>/^M[^M]+$/.test(x)&&x.split('L').length===41),id+' is missing a map trace');
      assert.deepEqual(result.traces,[41,41],id+' profile traces');
      assert.match(result.profile,/顺山脊（[东南西北]+ → [东南西北]+）.+横切（[东南西北]+ → [东南西北]+）.+30 米网格.+每隔约 [0-9、]+ 米取一点/);
      assert.equal(result.pin,Boolean(data.offset),id+' separate map pin');
      assert.ok(result.foot.includes(data.offset?'约 '+data.offset+' 米':'穿过图钉'),id+' section location');
      const bare=flat?'仅看地形':'仅看卫星';
      assert.deepEqual(result.offered,dual.includes(id)?['鞍部读图','观景视角',bare]:['鞍部读图',bare]);
      assert.equal(result.overflow,false,id+' tools overflow');
      const values=result.profile.match(/\d+/g).slice(0,6).map(Number);
      const [a,h,b,c,h2,d]=values;
      assert.ok(h===h2&&Math.min(a,b)>h&&Math.max(c,d)<h,id+' '+result.profile);
      if(id==='haizi-mountain')assert.match(result.elevation,/公路牌标示.*4685 米/);
      await capture(id);
      if(reviewed[id]){
        assert.deepEqual(values,reviewed[id],id+' grid values');
        console.log(viewport.width,id,result.elevation,result.foot,result.profile);
        if(mobile)await press(page.locator('button[data-mobile-view=reading]'));
        await page.locator('.saddle-reading figure').scrollIntoViewIfNeeded();
        await capture(id+'-reading');
        if(mobile)await press(page.locator('button[data-mobile-view=map]'));
        const camera=await pose();
        await press(button('photo'));
        await page.locator('.saddle-graphic').waitFor({state:'hidden'});
        assert.equal(await button('photo').getAttribute('aria-pressed'),'true');
        await back(hash);
        await page.locator('.saddle-graphic').waitFor();
        assert.deepEqual(await pose(),camera);
        await press(page.locator('button[data-locator-scale=region]:visible'));
        await page.locator('.saddle-graphic').waitFor({state:'hidden'});
        await press(page.locator('button[data-locator-scale=local]:visible'));
        await page.locator('.saddle-graphic').waitFor();
        assert.deepEqual(await pose(),camera);
      }
    }
    for(const item of closeups){
      const hash=grouped(item);
      await page.goto(new URL(hash,base).href,{waitUntil:'commit',timeout});
      await at(hash);
      assert.equal(await button('photo').getAttribute('aria-pressed'),'true',hash);
      const initial=await pose();
      await press(button('saddle'));
      await at(hash+'&view=saddle');
      await page.locator('.saddle-graphic').waitFor();
      await page.locator('.saddle-reading:not([hidden]) figure:not([hidden])').waitFor({state:'attached'});
      await back(hash);
      assert.deepEqual(await pose(),initial);
      if(reviewed[item.id]){
        const overview='#group='+item.group;
        await page.goto(new URL(overview,base).href,{waitUntil:'commit',timeout});
        await at(overview);
        const origin=await pose();
        const marker=page.locator('[data-group-marker="'+item.member+'"]');
        await press(marker);
        const photo=places[item.id]?'#place='+item.id+'&view=photo':hash;
        await at(photo);
        const station=await pose();
        await press(button('saddle'));
        await at(route(item.id));
        await page.locator('.saddle-graphic').waitFor();
        await back(photo);
        assert.deepEqual(await pose(),station);
        await back(overview);
        assert.deepEqual(await pose(),origin);
        await marker.and(page.locator('[data-last-visited]')).waitFor();
        console.log(viewport.width,item.group,item.id,'marker,',flat?'relief,':'satellite,','saddle and both returns');
      }
    }
    // Viewpoints with a target use the standalone landmark, so a route
    // inventory of ordinary group close-ups alone would miss both passes.
    assert.deepEqual(sightlines.map(item=>item.id).sort(),['yaha-pass','zimei-pass']);
    for(const item of sightlines){
      const overview='#group='+item.group,station='#place='+item.id;
      await page.goto(new URL(overview,base).href,{waitUntil:'commit',timeout});
      await at(overview);
      await page.locator('#hengduan-atlas:not([data-atlas-loading])').waitFor();
      await press(page.locator('[data-group-marker="'+item.member+'"]'));
      await at(station);
      assert.equal(await button('viewpoint').getAttribute('aria-pressed'),'true',item.id);
      const origin=await pose();
      await press(button('saddle'));
      await at(route(item.id));
      await page.locator('.saddle-graphic').waitFor();
      await page.locator('.saddle-reading:not([hidden]) figure:not([hidden])').waitFor({state:'attached'});
      await back(station);
      assert.deepEqual(await pose(),origin);
      await back(overview);
      await page.locator('[data-group-marker="'+item.member+'"][data-last-visited]').waitFor();
      console.log(viewport.width,item.group,item.id,'sightline, profile and both returns');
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
    await press(page.locator('.head [data-mode=places]'));
    const dialog=page.locator('#atlas-explore');
    await press(dialog.locator('[data-kind=pass]'));
    const rows=dialog.locator('[data-destination]');
    assert.deepEqual((await rows.evaluateAll(rows=>rows.map(row=>row.dataset.destination))).sort(),passes.slice().sort());
    for(const id of Object.keys(reviewed)){
      const row=dialog.locator('[data-destination="'+id+'"]');
      const departure=await pressFrom(row,mobile,'.explore-scroll');
      await at(route(id));
      await page.locator('.saddle-graphic').waitFor();
      if(id==='haizi-mountain'){
        const camera=await pose(),panel='#ha-reading-panel';
        if(mobile)await press(page.locator('button[data-mobile-view=reading]'));
        const lake=page.locator(panel+' [data-trip-target=haizi-sisters]');
        const from=await pressFrom(lake,mobile,panel);
        await at('#place=haizi-sisters');
        await page.locator('.saddle-controls').waitFor({state:'hidden'});
        if(!flat)await page.locator(canvas+'[data-core=core-haizi-sisters]').waitFor();
        await press(page.locator('[data-primary-back]:visible'));
        await at(route(id));
        await page.waitForFunction(y=>Math.abs(document.querySelector('#ha-reading-panel').scrollTop-y)<2,from.scroll);
        assert.deepEqual(await pose(),camera);
        if(mobile)await press(page.locator('button[data-mobile-view=map]'));
        await page.locator('.saddle-graphic').waitFor();
        console.log(viewport.width,'pass to lakes and back to profile, camera and reading position');
      }
      await page.goBack({waitUntil:'commit',timeout});
      await row.waitFor();
      assert.equal(await dialog.locator('[data-kind=pass]').getAttribute('aria-pressed'),'true');
      await page.waitForFunction(y=>Math.abs(document.querySelector('.explore-scroll').scrollTop-y)<2,departure.scroll);
    }
    assert.deepEqual(errors,[]);
    console.log(viewport.width+'px: '+passes.length+' pass profiles, '+closeups.length+' group close-ups, '+dual.length+' dual-use category flows');
  }catch(error){
    console.error('Failed at',page.url(),errors);
    await capture('failed').catch(()=>{});
    throw error;
  }finally{await page.close();}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    // Only one active page per software renderer. Competing WebGL pages can
    // stall animation callbacks and hide a valid page behind another viewport.
    if(device!=='mobile') await checkViewport(browser,1378,()=>testSaddles(browser,{width:1378,height:900}));
    if(device!=='desktop') await checkViewport(browser,320,()=>testSaddles(browser,{width:320,height:640}));
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
