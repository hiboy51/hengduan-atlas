// node scripts/smoke-photo-filters.cjs [web URL] [--2d] [--shots]
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkViewport,pressFrom,checkImageDecode}=require('./check-interaction.cjs');
const assert=require('node:assert/strict');
const {resolve}=require('node:path');
const {mkdirSync}=require('node:fs');
const args=process.argv.slice(2);
const {checkWebArgs}=require('./atlas-web.cjs');
const base=checkWebArgs(args,['--2d','--shots']);
const relief=args.includes('--2d'),shots=args.includes('--shots');
const output=resolve('dist/photo-filters','web',relief?'2d':'webgl');
if(shots)mkdirSync(output,{recursive:true});

async function check(browser,width){
  const mobile=width<760,small=width===320,wide=width===1378;
  const page=await browser.newPage({viewport:{width,height:small?633:mobile?844:900},
    isMobile:mobile,hasTouch:mobile,colorScheme:small||wide?'dark':'light',reducedMotion:'reduce'});
  const errors=[],external=[];
  page.on('request',req=>{if(/^https?:/.test(req.url())&&new URL(req.url()).origin!==new URL(base).origin)external.push(req.url())});
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(24000);
  if(relief)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:get.call(this,type,...args)};
  });
  const get=s=>page.locator(s),press=loc=>mobile?loc.tap():loc.click();
  const dialog=get('#atlas-explore'),inside=selector=>dialog.locator(selector),input=inside('input[type=search]');
  const toggle=inside('[data-photo-toggle]'),clear=inside('[data-photo-clear]'),back=get('[data-primary-back]:visible');
  const rows=inside('[data-destination]'),order=()=>rows.evaluateAll(nodes=>nodes.map(n=>n.dataset.destination));
  const pick=(attr,value)=>press(inside('[data-'+attr+'="'+value+'"]'));
  const list='.explore-scroll',panel='#ha-reading-panel',article='#ha-column-view';
  const read=async()=>{if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await press(get('button[data-mobile-view=reading]'))};
  const ready=()=>get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(relief?'relief':'webgl')+']').waitFor();
  const at=hash=>page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);
  const restored=(selector,y)=>page.waitForFunction(({selector,y})=>Math.abs(document.querySelector(selector).scrollTop-y)<2,{selector,y});
  const open=()=>press(get('.head [data-mode=places]'));
  const shot=async key=>{
    if(!shots)return;
    const filename=resolve(output,width+'-'+key);
    await page.screenshot({path:filename+'.jpg',quality:88});
    if(await dialog.isVisible())await dialog.screenshot({path:filename+'.png'});
  };
  const fits=async()=>{
    assert.deepEqual(await inside('.explore-scroll,.explore-tools button:visible,#explore-photos button:visible,.explore-results button:visible').evaluateAll(nodes=>
      nodes.filter(n=>n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1&&!n.matches('.explore-scroll')).map(n=>[n.className,n.textContent.slice(0,16)])),[]);
  };
  const map=async id=>{
    await at(id==='wunongding'?'#group=meili&member=wunongding':'#place='+id);
    await page.waitForFunction(({id,relief})=>{
      const a=history.state.atlas,c=document.querySelector('#ha-scene>canvas')?.dataset;
      return (a.map.place===id||a.map.groupMember===id)&&(relief||c.imagery?.startsWith('close-')&&Math.abs(+c.cameraZoom-a.camera.zoom)<.002&&
        Math.abs(+c.cameraPitch-a.camera.angle)<.002&&c.imagery===(id==='feilai'?'close-view-feilai':'close-meili')&&(id==='mingyong'?c.core==='core-mingyong':
          id==='wunongding'?a.map.groupDirection&&a.map.group==='meili':!!document.querySelector('.viewpoint-graphic')?.getClientRects().length));
    },{id,relief});
    return page.evaluate(()=>history.state.atlas.camera);
  };
  const trail='#trail=diqing&category=viewpoint',filtered=trail+'&photo=observation&media=inline';
  try{
    await page.goto(base+'#story=overview',{waitUntil:'domcontentloaded',timeout:60000});
    await ready();
    if(small)await page.addStyleTag({content:'html{font-size:160%!important}'});
    await open();await dialog.waitFor();
    await press(inside('[data-trail="丽江至德钦"]'));
    await pick('kind','viewpoint');await at(trail);
    const unfiltered=await order();
    await press(toggle);
    await pick('role','any');
    assert.equal(await clear.isVisible(),false);
    assert.deepEqual(await order(),unfiltered);
    await pick('role','observation');await at(filtered);
    assert.equal(await inside('[data-media=inline]').getAttribute('aria-pressed'),'true');
    assert.deepEqual(await order(),['lijiang-black-dragon','wunongding','feilai']);
    await fits();await shot('diqing');
    await press(toggle);await at(filtered);
    await page.reload({waitUntil:'domcontentloaded',timeout:60000});
    await ready();await at(filtered);
    if(small)await page.addStyleTag({content:'html{font-size:160%!important}'});
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.deepEqual(await order(),['lijiang-black-dragon','wunongding','feilai']);
    await press(toggle);
    const dep=await pressFrom(inside('[data-destination=feilai]'),mobile,list);
    const first=await map('feilai');await read();
    for(const role of ['place','observation'])await checkImageDecode(get(panel+' [data-photo-kind='+role+'] img'),12000);
    await shot('feilai');
    const a=await pressFrom(get(panel+' .continue-trip [data-trip-target=wunongding]'),mobile,panel);
    const second=await map('wunongding');await read();
    const views=get(panel+' [data-reference-role=observation]');
    assert.equal(await views.count(),2);
    assert.match(await views.first().getAttribute('href'),/aumjumma\.com\/.*#4045$/);
    assert.match(await views.last().getAttribute('href'),/autohome\.com\.cn/);
    const b=await pressFrom(get(panel+' .continue-trip .trip-article'),mobile,panel);
    await get(article).waitFor();
    const story=new URL(page.url()).hash;
    assert.match(story,/article=feilai-morning/);
    if(mobile&&!await get('#hengduan-atlas[data-long-read]').count())await press(get('.journal-tools button:last-child'));
    await checkImageDecode(get('#ha-column-cover img'),12000);
    const c=await pressFrom(get('#ha-column-section-2 [data-trip-target=mingyong]'),mobile,article);
    assert.ok(c.scroll>0);
    await map('mingyong');await shot('glacier');
    await press(back);await at(story);await restored(article,c.scroll);
    await press(back);assert.deepEqual(await map('wunongding'),second);await restored(panel,b.scroll);
    await press(back);assert.deepEqual(await map('feilai'),first);await restored(panel,a.scroll);
    await press(back);await at(filtered);await restored(list,dep.scroll);
    assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    assert.equal(await inside('[data-destination=feilai]').getAttribute('aria-current'),'true');
    await press(inside('[data-dismiss]'));await at('#story=overview');
    await open();await at(filtered);
    assert.deepEqual(await order(),['lijiang-black-dragon','wunongding','feilai']);
    await press(clear);await at(trail);assert.deepEqual(await order(),unfiltered);
    await press(inside('[data-reset]'));
    await press(toggle);await pick('media','links');await at('#photo=any&media=links');
    const links=await order();
    assert.ok(links.includes('bing')&&!links.includes('jinsha-bend-view'));
    assert.ok(!links.includes('feilai')&&links.includes('minor-rock'));
    await pick('role','observation');
    for(const place of ['bing','jinsha-bend-view'])assert.equal((await order()).filter(id=>id===place).length,1);
    await input.fill('黑石城');await at('#story=overview');
    assert.deepEqual(await order(),['minor-rock']);
    await pick('destination','minor-rock');await at('#place=minor-rock');await read();
    const references=get(panel+' .external-photo-list a');
    assert.deepEqual(await references.evaluateAll(nodes=>nodes.map(n=>[n.dataset.referenceRole,n.href.split('/').at(-2),n.target])),
      [['place','54346058800','_blank'],['observation','54352558899','_blank']]);
    await shot('minor-rock');
    await press(back);await dialog.waitFor();assert.equal(await input.inputValue(),'黑石城');
    await pick('media','inline');assert.deepEqual(await order(),[]);
    await shot('empty');
    await pick('role','any');await pick('media','none');await input.fill('汤堆');
    assert.deepEqual(await order(),['tangdui','nixi']); // 尼西乡的地理栏有“汤堆西北”。
    await input.fill('汤堆村');
    assert.deepEqual(await order(),['tangdui']);
    await pick('kind','cluster');assert.deepEqual(await order(),[]);
    assert.match(await inside('.explore-results').innerText(),/整组/);
    await press(inside('[data-reset]'));assert.equal(await clear.isVisible(),false);
    await page.keyboard.press('Escape');await at('#story=overview');
    for(const [query,target] of [['#photo=constructor&media=inline','#story=overview'],
      ['#trail=diqing&photo=observation&media=bogus','#trail=diqing'],
      ['#place=feilai&photo=any&media=links','#place=feilai'],['#photo=observation&media=inline','#photo=observation&media=inline']]){
      await page.evaluate(hash=>location.hash=hash,query);await at(target);
    }
    await dialog.waitFor();
    assert.deepEqual((await order()).sort(),[
      'feilai','maobiliang','yuzixi','lijiang-black-dragon','jianziwan-bends-view',
      'lige-lookout','luyuan','lugu-south-view','lengga','wunongding',
      'zimei-pass','yaha-pass','yunrao-yala',
    ].sort());
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log(width,relief?'2D':'WebGL',links.length,'link-only, two roles, shared link, four returns, no external requests');
  }catch(e){
    console.error(width,page.url(),errors,await page.evaluate(()=>[history.state?.atlas?.depth,{...document.querySelector('#ha-scene>canvas')?.dataset},history.state.atlas.map.groupDirection,
      document.querySelector('#atlas-explore [role=status]')?.textContent]));
    await shot('failure');throw e;
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [390,1378,320,1280])await checkViewport(browser,width,check)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
