// node scripts/smoke-scenic-roads.cjs [web URL] [--2d] [--shots]
const assert=require('node:assert/strict');
const {mkdirSync,readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {webURL,documentHash}=require('./atlas-web.cjs');
const {pressFrom,checkViewport}=require('./check-interaction.cjs');
const {observeTiles,roadLayers,placeLayers,stopsByRoad}=require('./smoke-road-imagery.cjs');
const args=process.argv.slice(2),flat=args.includes('--2d');
const urls=args.filter(a=>!a.startsWith('--'));
assert.ok(urls.length<=1&&new Set(args).size===args.length,'Duplicate road navigation argument');
for(const arg of args.filter(a=>a.startsWith('--')))assert.ok(['--2d','--shots'].includes(arg),'Unknown option '+arg);
const base=webURL(urls[0]);
const out=resolve('dist/scenic-qa',flat?'relief':'webgl');
mkdirSync(out,{recursive:true});
const roads=require('../docs/audit-west/routes.json').filter(r=>r.categories.includes('scenic-roads'));
const ids=roads.map(r=>r.id.slice(6));
function content(name){
  const source=readFileSync(resolve(__dirname,'../content/'+name+'.js'),'utf8');
  return JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/,''));
}
const views=content('viewpoint-relations'),saddles=content('saddle-data');

async function check(browser,width){
  const mobile=width<761;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},hasTouch:mobile,isMobile:mobile,
    colorScheme:mobile?'dark':'light',reducedMotion:'reduce'});
  page.setDefaultTimeout(16000);
  const errors=[],tiles=observeTiles(page,base);
  page.on('pageerror',e=>errors.push(e.message));
  if(flat)await page.addInitScript(()=>{
    const orig=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(t,...a){return t.includes('webgl')?null:orig.call(this,t,...a)};
  });
  const get=s=>page.locator(s),press=l=>mobile?l.tap():l.click();
  const dialog=get('#atlas-explore'),q=s=>dialog.locator(s),back=get('[data-primary-back]:visible');
  const panel='#ha-reading-panel',article='#ha-column-view',list='.explore-scroll';
  const open=()=>press(get('.head [data-mode=places]'));
  const read=async()=>{if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await press(get('button[data-mobile-view=reading]'))};
  const pose=()=>page.evaluate(()=>history.state.atlas.camera);
  const at=hash=>page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);
  const restored=(selector,y)=>page.waitForFunction(({selector,y})=>Math.abs(document.querySelector(selector).scrollTop-y)<2,{selector,y});
  const marker=id=>get('.group-overlay [data-group-marker="'+id+'"]');
  const goBack=async hash=>{await press(back);await at(hash)};
  const enter=async id=>{
    await press(marker(id));
    // Entering a pass from the map preserves its satellite view.
    await at('#place='+id+(saddles[id]?'&view=photo':''));
  };
  const order=()=>q('[data-destination]').evaluateAll(rows=>rows.map(r=>r.dataset.destination));
  const snap=async name=>{if(args.includes('--shots')||name==='failure')await page.screenshot({path:resolve(out,width+'-'+name+'.jpg'),quality:90})};
  const trail='#trail=scenic-roads&category=cluster';
  try{
    const hash=await documentHash(await page.goto(base,{waitUntil:'domcontentloaded'}));
    await get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(flat?'relief':'webgl')+']').waitFor();
    await open();
    await press(q('[data-more-trails]'));
    await press(q('[data-trail="景观公路"]'));
    await at('#trail=scenic-roads');
    await press(q('[data-kind=cluster]'));
    await at(trail);
    assert.deepEqual(await order(),ids);
    await snap('roads');
    const departure=await pressFrom(q('[data-destination=road-g318]'),mobile,list);
    const route='#group=road-g318';
    await at(route);
    await marker('xinduqiao').waitFor();
    const start=await pose();
    await enter('xinduqiao');
    const town=await pose();
    await read();
    const alternatives=()=>get(panel+' [data-related-group]').evaluateAll(nodes=>nodes.map(n=>n.dataset.relatedGroup));
    assert.deepEqual(await alternatives(),['xindu','road-g248']);
    assert.match(await get(panel+' [data-related-group=xindu]').textContent(),/新都桥群景/);
    const other=get(panel+' [data-related-group=road-g248]');
    await other.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await snap('town');
    const scroll=await get(panel).evaluate(n=>n.scrollTop);
    if(mobile)await press(other);
    else await other.press('Enter');
    await at('#group=road-g248');
    await enter('xinduqiao');
    await read();
    assert.deepEqual(await alternatives(),['xindu','road-g318']);
    await goBack('#group=road-g248');
    await goBack('#place=xinduqiao');
    await restored(panel,scroll);
    assert.deepEqual(await pose(),town);
    if(!mobile)await get('[data-related-group=road-g248]:focus').waitFor();
    await press(get(panel+' [data-related-group=xindu]'));
    await at('#group=xindu');
    await enter('xinduqiao');
    await read();
    assert.deepEqual(await alternatives(),['road-g318','road-g248']);
    await goBack('#group=xindu');
    await goBack('#place=xinduqiao');
    assert.deepEqual(await pose(),town);
    await goBack(route);
    assert.deepEqual(await pose(),start);
    await marker('xinduqiao').and(get('[data-last-visited]')).waitFor();
    await enter('yajiang');
    const river=await pose();
    await read();
    const first=await pressFrom(get(panel+' [data-trip-target=jianziwan-pass]'),mobile,panel);
    await at('#place=jianziwan-pass');
    const saddle=await pose();
    await read();
    const second=await pressFrom(get(panel+' .continue-trip .trip-article'),mobile,panel);
    const story='#topic=people&article=banda-road';
    await at(story);
    const bend=get('#ha-column-section-2 [data-trip-target=nujiang-bends]');
    await bend.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await snap('article');
    const third=await pressFrom(bend,mobile,article);
    assert.ok(third.scroll>0);
    await at('#place=nujiang-bends');
    await goBack(story);await restored(article,third.scroll);
    await goBack('#place=jianziwan-pass');await restored(panel,second.scroll);
    assert.deepEqual(await pose(),saddle);
    await goBack('#place=yajiang');await restored(panel,first.scroll);
    assert.deepEqual(await pose(),river);
    await goBack(route);
    assert.deepEqual(await pose(),start);
    await goBack(trail);await restored(list,departure.scroll);
    await q('[data-destination=road-g318][aria-current=true]').waitFor();
    await press(q('[data-dismiss]'));await at('#story=overview');
    await open();await at(trail);
    assert.equal(await q('[data-kind=cluster]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await order(),ids);
    console.log(width,hash,'shared place, article and map returns',scroll,first.scroll,second.scroll,third.scroll);
    for(const [id,members] of stopsByRoad){
      await press(q('[data-destination="'+id+'"]'));
      await at('#group='+id);
      for(const member of members)await marker(member).waitFor();
      if(!flat)await roadLayers(page,tiles,id);
      await snap(id);
      for(const member of members){
        await enter(member);
        const state=await page.evaluate(()=>history.state.atlas.map);
        assert.equal(state.groupReturn.id,id);
        const view=views[member];
        if(view)assert.ok(state.placeRelation,member+' should open the viewpoint');
        if(!flat)await placeLayers(page,tiles,member,new URL(page.url()).hash);
        await goBack('#group='+id);
        await marker(member).and(get('[data-last-visited]')).waitFor();
      }
      await read();
      assert.deepEqual(await get(panel+' [data-group-select]').evaluateAll(links=>links.map(l=>l.dataset.groupSelect)),members);
      await snap(id+'-reading');
      await goBack(trail);
      console.log(width,id,members.length,'markers and reading order passed');
    }
    // An established alias must still yield the original journey when shared.
    await press(q('[data-kind=all]'));
    for(const [number,key] of [['317','north'],['318','changdu'],['214','nangqen-qamdo'],['219','nujiang']]){
      await q('input[type=search]').fill('G'+number);
      const address='#trail='+key+'&road=g'+number;
      await at(address);
      const selected=await order();
      assert.equal(selected[0],'road-g'+number);
      assert.ok(selected.length>1);
      await page.reload({waitUntil:'domcontentloaded'});
      await dialog.waitFor();await at(address);
      assert.deepEqual(await order(),selected);
    }
    assert.deepEqual(errors,[]);
  }catch(e){
    console.error(width,page.url(),errors);
    await snap('failure');
    throw e;
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [1378,390])await checkViewport(browser,width,check,360000)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
