const {checkImageDecode,pressFrom,checkViewport}=require('./check-interaction.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=process.argv[2]||require('node:url').pathToFileURL(path.resolve('dist/index.html')).href;

// Keep expectations independent of the generated catalog and search index.
const excluded=new Set(['zhuka-village','qamdo-town','cuopu-zhima','cuopu-kangzhu']);
const scenic=new Set(['yubeng-ice-lake','chola-old-pass','yela-pass','mingyong-village',
  'xingyicuo','jianziwan-bends-view','lige-lookout','gemu-peak']);
const places=fs.readFileSync(path.join(__dirname,'../docs/landmark-proposals.tsv'),'utf8')
  .trim().split(/\r?\n/).slice(1).map(line=>line.split('\t')).filter(([,id])=>!excluded.has(id))
  .map(([,id,name,type])=>({id,name,type,kinds:scenic.has(id)?[type,'site']:[type]}));
assert.equal(new Set(places.map(p=>p.id)).size,22);
const labels={town:'聚居地',site:'景点',lake:'湖泊',peak:'山峰',pass:'垭口',ice:'冰川',viewpoint:'观景台',cluster:'群景'};
const walks=[
  {query:'泸沽湖',kind:'lake',start:'lugu',next:'lige-peninsula',topic:'wetlands',article:'lugu-shores',target:'lugu-dacaohai'},
  {query:'邦达',kind:'town',start:'banda-town',next:'yela-pass',topic:'people',article:'banda-road',target:'nujiang-bends',more:['jianziwan-pass']}
];

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?820:870},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  const capture=name=>page.screenshot({path:'dist/test-valleys/'+width+'-'+name+'.png'});
  const press=target=>mobile?target.tap():target.click();
  const open=()=>press(page.locator('.head [data-mode=places]'));
  const back=page.locator('[data-primary-back]:visible');
  const dialog=page.locator('#atlas-explore');
  const input=dialog.locator('input');
  const filter=kind=>dialog.locator('[data-kind="'+kind+'"]');
  const row=id=>dialog.locator('[data-destination="'+id+'"]');
  const reset=()=>press(dialog.locator('[data-reset]'));
  const facts=page.locator('#ha-place-facts');
  const articleView=page.locator('#ha-column-view');
  const pose=()=>page.evaluate(()=>history.state.atlas.camera);
  const panel='#ha-reading-panel';
  const center=async(link,container=panel)=>{
    // With no lead photo, centering an early link may keep the panel at zero.
    await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    if(!await page.locator(container).evaluate(el=>el.scrollTop))
      await link.evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
    const y=await page.locator(container).evaluate(el=>el.scrollTop);
    assert.ok(y>0,'Expected scroll in '+container);
    return y;
  };
  const restored=(y,container=panel)=>page.waitForFunction(({y,container})=>
    Math.abs(document.querySelector(container).scrollTop-y)<2,{y,container});

  async function directory(){
    for(const kind of [...Object.keys(labels),'all']){
      await press(filter(kind));
      assert.equal(await filter(kind).getAttribute('aria-pressed'),'true');
      await input.fill('');
      const ids=await dialog.locator('[data-destination]').evaluateAll(rows=>rows.map(r=>r.dataset.destination));
      for(const {id,type,name,kinds} of places){
        const match=kind==='all'||kinds.includes(kind);
        assert.equal(ids.filter(value=>value===id).length,Number(match),kind+' / '+id);
        if(!match)continue;
        await input.fill(name);
        assert.equal(await row(id).count(),1,'Search '+kind+' / '+id);
        assert.equal(await row(id).locator('strong').textContent(),name);
        assert.equal((await row(id).locator('small').textContent()).split(' · ')[0],labels[kind==='all'?type:kind],id);
      }
    }
    await reset();
    console.log(width+'px: 22 places, 8 secondary categories, filtered searches and unique results passed');
  }

  async function arrived(id){
    const core=id==='lugu-dacaohai'?'lugu-walking-bridge':id;
    await page.waitForFunction(({id,core})=>{
      const view=document.querySelector('#ha-scene>canvas').dataset;
      const {camera,map}=history.state.atlas;
      return location.hash==='#place='+id&&map.place===id&&view.core==='core-'+core&&
        view.cameraZoom===camera.zoom.toFixed(3)&&view.cameraPitch===camera.angle.toFixed(3);
    },{id,core});
    await page.locator(id==='yela-pass'?'.saddle-graphic:not([hidden]) .saddle-marker[data-kind=pass] b':'.closeup-anchor:not([hidden])').waitFor({state:'attached'});
  }
  async function turn(){
    // Returning to a default pose would miss a lost gesture.
    const {yaw}=await pose();
    const box=await page.locator('#ha-scene>canvas').boundingBox();
    const x=box.x+box.width*.25,y=box.y+box.height*.48;
    if(mobile){
      const session=await page.context().newCDPSession(page);
      const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
      await touch('touchStart',[{x,y}]);
      for(let i=1;i<=4;i++)await touch('touchMove',[{x:x+12*i,y}]);
      await touch('touchEnd');
      await session.detach();
    }else{
      await page.mouse.move(x,y);
      await page.mouse.down();
      await page.mouse.move(x+48,y,{steps:4});
      await page.mouse.up();
    }
    await page.waitForFunction(start=>Math.abs(history.state.atlas.camera.yaw-start)>.03,yaw);
  }
  async function read(id){
    if(mobile)await press(page.locator('button[data-mobile-view=reading]'));
    await facts.locator('[data-nearby]').first().waitFor();
    const nearby=await facts.locator('[data-nearby]').evaluateAll(rows=>rows.map(r=>r.dataset.nearby));
    const stops=await facts.locator('[data-trip-target]').evaluateAll(rows=>rows.map(r=>r.dataset.tripTarget));
    assert.equal(nearby.length,4,id);
    const destinations=[id,...nearby,...stops];
    assert.equal(new Set(destinations).size,destinations.length,'Duplicate destinations at '+id);
    const kinds=places.find(p=>p.id===id)?.kinds||['lake','site'];
    assert.equal((await page.locator('#ha-tag').textContent()).split(' / ')[0],
      kinds.map(k=>k==='lake'?'湖泊海子':labels[k]).join(' · '),id);
  }

  async function walk({query,kind,start,next,topic,article,target,more=[]}){
    await press(filter(kind));
    await input.fill(query);
    await press(row(start));
    await arrived(start);
    await turn();
    await read(start);
    const onward=facts.locator('[data-trip-target="'+next+'"]');
    const firstY=await center(onward);
    // The first orbit update may precede the final pointer move. Wait for
    // the subsequent panel scroll to be included in the navigation snapshot.
    await page.waitForFunction(y=>history.state.atlas.scroll.panel===y,firstY);
    const first=await pose();
    await capture(start);
    const fromStart=await pressFrom(onward,mobile,panel);
    assert.equal(fromStart.scroll,firstY);
    await arrived(next);
    assert.equal(await page.evaluate(()=>history.state.atlas.depth),fromStart.depth+1);
    await read(next);
    const link=facts.locator('.trip-article');
    const nextY=await center(link),second=await pose();
    assert.notDeepEqual(first,second);
    await capture(next);
    const fromNext=await pressFrom(link,mobile,panel);
    assert.equal(fromNext.scroll,nextY);
    const articleHash='#topic='+topic+'&article='+article;
    await page.waitForFunction(hash=>location.hash===hash,articleHash);
    if(mobile)await press(page.locator('.journal-tools button:last-child'));
    const observations=articleView.locator('#ha-column-body [data-trip-target]');
    const expected=[next,target,...more];
    assert.deepEqual(await observations.evaluateAll(rows=>rows.map(r=>r.dataset.tripTarget)),expected);
    const example=articleView.locator('#ha-column-map-example');
    if(await example.isVisible())assert.ok(!expected.includes(await example.getAttribute('data-place')));
    const mapLink=articleView.locator('#ha-column-section-2 [data-trip-target="'+target+'"]');
    const photo=articleView.locator('#ha-column-section-2 .field-photo img');
    await photo.scrollIntoViewIfNeeded();
    await checkImageDecode(photo,18000);
    await center(mapLink,'#ha-column-view');
    await capture(article);
    const {scroll:articleY,depth}=await pressFrom(mapLink,mobile,'#ha-column-view');
    assert.equal(depth,fromNext.depth+1);
    assert.ok(articleY>0,'Expected a scrolled article at departure');
    await arrived(target);
    assert.equal(await page.evaluate(()=>history.state.atlas.depth),depth+1);
    await capture(target);
    assert.equal(await back.getAttribute('aria-label'),'回正文');
    await press(back);
    await page.waitForFunction(hash=>location.hash===hash,articleHash);
    await restored(articleY,'#ha-column-view');
    if(mobile)assert.equal(await page.locator('.journal-tools button:last-child').getAttribute('aria-expanded'),'true');
    await press(back);
    await arrived(next);
    await restored(nextY);
    assert.deepEqual(await pose(),second);
    await press(back);
    await arrived(start);
    for(const img of await facts.locator('.landmark-photo img').all())await checkImageDecode(img,18000);
    await restored(firstY);
    assert.deepEqual(await pose(),first);
    await open();
    await dialog.locator('[data-destination="'+start+'"][aria-current=true]').waitFor();
    assert.equal(await input.inputValue(),query);
    assert.equal(await filter(kind).getAttribute('aria-pressed'),'true');
    await capture(start+'-resume');
    await press(dialog.locator('[data-dismiss]'));
    await dialog.waitFor({state:'hidden'});
    await restored(firstY);
    assert.deepEqual(await pose(),first);
    await press(back);
    await dialog.locator('[data-destination="'+start+'"][aria-current=true]').waitFor();
    assert.equal(await input.inputValue(),query);
    assert.equal(await filter(kind).getAttribute('aria-pressed'),'true');
    await reset();
    console.log(width+'px:',start,next,article,target,'round trip passed. Restored scroll',firstY,nextY,articleY);
  }

  try{
    await page.goto(base,{waitUntil:'domcontentloaded'});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]');
    if(mobile)await page.addStyleTag({content:'html{font-size:135%!important}'});
    await open();
    await directory();
    for(const route of walks){
      await walk(route);
      assert.ok(await canvas.evaluate(node=>node===document.querySelector('#ha-scene>canvas')));
    }
    // A station's own closeup and its sightline each select their own layer.
    for(const [id,core] of [['lige-lookout','lige-peninsula'],['jianziwan-bends-view','jianziwan-pass']]){
      await page.evaluate(id=>{location.hash='place='+id},id);
      await page.waitForFunction(({id,core})=>{
        const view=document.querySelector('#ha-scene>canvas').dataset;
        return location.hash==='#place='+id&&view.core==='core-'+core&&Number(view.cameraZoom)>340&&
          document.querySelector('.viewpoint-graphic')?.getClientRects().length;
      },{id,core});
      await capture(id);
    }
    assert.deepEqual(errors,[]);
  }catch(error){
    console.error(width,page.url(),errors,await page.evaluate(()=>({camera:history.state?.atlas?.camera,
      scene:{...document.querySelector('#ha-scene>canvas')?.dataset}})));
    await capture('failure');
    throw error;
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [360,1378])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
