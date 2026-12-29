// node scripts/smoke-mobile-offline.cjs [dist/mobile/index.html] [--all]
// Chromium requests are fulfilled from the exact manifest. There is no server,
// publisher access, Android bridge or fallback to the public network.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');

const options=process.argv.slice(2);
const root=path.dirname(path.resolve(options.find(arg=>!arg.startsWith('--'))||'dist/mobile/index.html'));
const manifest=JSON.parse(fs.readFileSync(root+'-manifest.json','utf8'));
const files=new Map(manifest.files.map(file=>[file.path,file.type]));
const key='hengduan.saved-places.v1';
const photos=require('../data/imagery/landmark-photos.json');
const selectors={
  read:'button[data-mobile-view=reading]', explore:'.head [data-mode=places]',
  photo:'#ha-reading-panel .landmark-photo', close:'#ha-media button[type=submit]',
  toggle:'[data-save-current]', open:'[data-saved-open]', list:'#ha-saved-list'
};
const ready='#hengduan-atlas:not([data-atlas-loading])';
let serial=0;

async function fixture(browser,{mobile=true,flat=false,raw=false,large=false,subpath=false}={}){
  const base=mobile&&!subpath?'https://appassets.androidplatform.net/assets/atlas/':'http://127.0.0.1:51827/sub/atlas/';
  const width=large?320:mobile?390:1366,height=large?633:mobile?844:900;
  const context=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    reducedMotion:'reduce',offline:true,serviceWorkers:'block',acceptDownloads:false});
  const problems=[],requests=[],errors=[];
  let broken=null;
  await context.route('**/*',route=>{
    const url=route.request().url(),asset=url.slice(base.length).split(/[?#]/)[0];
    if(!url.startsWith(base)||!files.has(asset)){
      problems.push(url);
      return route.abort();
    }
    requests.push(asset);
    const file=path.join(root,asset),contentType=files.get(asset);
    if(broken?.test(asset)){
      if(asset.endsWith('.bin')){
        const body=fs.readFileSync(file);
        body[body.length-1]^=1;
        return route.fulfill({body,contentType});
      }
      return route.fulfill({status:404,body:'Missing local asset'});
    }
    return route.fulfill({path:file,contentType});
  });
  const page=await context.newPage();
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  for(const event of ['popup','filechooser','download'])page.on(event,()=>problems.push(event));
  page.on('console',entry=>{if(/content security policy/i.test(entry.text()))problems.push(entry.text())});
  await page.addInitScript(raw=>{
    if(raw)delete window.DecompressionStream;
    window.webglRequests=0;
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type.startsWith('webgl'))window.webglRequests++;
      return original.call(this,type,...args);
    };
  },raw);
  const q=s=>page.locator(s);
  const press=s=>mobile?q(s).tap():q(s).click();
  const read=async()=>{
    if(mobile&&await q(selectors.read).getAttribute('aria-pressed')!=='true')await press(selectors.read);
  };
  const check=async()=>{
    const unsafe=await page.evaluate(()=>Array.from(document.querySelectorAll(
      'a[href]:not([href^="#"]),[target="_blank"],iframe,input[type=file],[download],[data-reader],'+
      '[data-original-photo],[data-saved-import],[data-saved-export],.saved-preview,#ha-source'
    ),el=>el.outerHTML.slice(0,100)));
    assert.deepEqual(unsafe,[]);
    assert.deepEqual(problems,[]);
    assert.deepEqual(errors,[]);
  };
  const enter=async(route,{failure=false}={})=>{
    requests.length=0;
    const url=base+'index.html?test='+(++serial)+(flat?'&flat=1':'')+route;
    await page.goto(url,{waitUntil:'domcontentloaded'});
    if(failure){
      await q('.atlas-loading-retry:visible').waitFor();
      return;
    }
    await q(ready).waitFor();
    if(large)await page.addStyleTag({content:'html{font-size:160%!important}'});
    assert.equal(await q('html').getAttribute('data-atlas-app'),'offline');
    if(flat)assert.equal(await page.evaluate(()=>window.webglRequests),0);
    assert(requests.some(file=>(raw?/overview-raw-/:/overview-[0-9a-f]{12}\.bin/).test(file)),requests.join(','));
    await check();
  };
  const keys=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)).keys,key);
  const save=async()=>{
    await read();
    await press(selectors.toggle);
    await q(selectors.toggle+'[aria-pressed=true]').waitFor();
  };
  return {context,page,q,press,read,enter,check,keys,save,requests,fail:pattern=>{broken=pattern}};
}

async function photosAndList(browser,mobile){
  const f=await fixture(browser,{mobile,flat:!mobile,raw:!mobile,large:mobile});
  const {page,q,enter,press,read,check,keys,save}=f;
  try{
    await enter('#place=lenggacuo');
    await read();
    assert.equal(await q(selectors.photo+' > button').count(),1);
    await press(selectors.photo+' > button');
    const full=q('#ha-media[open] img');
    await full.evaluate(image=>image.decode());
    assert.match(await full.getAttribute('src'),/^tiles\/photo-lenggacuo-/);
    await press('#ha-media [data-media-scale]');
    await q('#ha-media [data-media-scale][aria-pressed=true]').waitFor();
    await press('#ha-media .media-license');
    assert.equal(await q('#ha-media .offline-address').textContent(),photos.lenggacuo.licenseUrl);
    await press(selectors.close);
    await q('#ha-media[open]').waitFor({state:'detached'});
    await save();
    const first=await keys();
    assert.deepEqual(first,['place:lenggacuo']);
    await enter('#group=yading&member=luorong&detail=1');
    await read();
    const [left,right]=await q(selectors.photo+' .shot-label').evaluateAll(nodes=>nodes.map(node=>{
      const {width,height,top}=node.getBoundingClientRect();
      return {width,height,top};
    }));
    assert(left.width>0&&right.width>0&&left.height>=44&&right.height>=44);
    assert(Math.abs(left.width-right.width)<2&&Math.abs(left.top-right.top)<2,JSON.stringify([left,right]));
    for(const [index,id] of ['luorong','luorong--second'].entries()){
      const button=q(selectors.photo+' .shot-label').nth(index);
      if(mobile)await button.tap();else await button.click();
      await full.evaluate(image=>image.decode());
      assert.equal(await full.getAttribute('alt'),photos[id].alt);
      assert.match(await q('#ha-media .media-byline').textContent(),new RegExp(photos[id].takenOn));
      assert.equal(await q('#ha-media .media-link').getAttribute('data-credit'),photos[id].url);
      await press(selectors.close);
      await q('#ha-media[open]').waitFor({state:'detached'});
    }
    await save();
    const both=await keys();
    assert.deepEqual(both,['place:lenggacuo','member:yading/luorong']);
    await press(selectors.explore);
    await press(selectors.open);
    assert.match(await q('.saved-storage').textContent(),/本机/);
    await press('[data-saved-edit]');
    await press('[data-saved-up]');
    await page.waitForFunction(()=>document.querySelector('[data-saved-entry]').dataset.savedEntry==='member:yading/luorong');
    await press('[data-saved-entry="place:lenggacuo"] [data-saved-remove]');
    await press('[data-saved-undo]');
    await q('[data-saved-entry="place:lenggacuo"]').waitFor();
    await page.reload();
    await q(ready).waitFor();
    assert.deepEqual(await keys(),both.reverse());
    await check();
    await enter('#place=botanic');
    await read();
    assert.equal(await q('[data-original-photo]').count(),0);
    await page.evaluate(alt=>{
      const state=history.state;
      state.atlas.media={index:0,online:true,alt};
      state.atlas.sourcePage={url:'https://example.invalid/photo'};
      history.replaceState(state,'');
    },photos.botanic.alt);
    await page.reload();
    await q(ready).waitFor();
    assert.equal(await q('#ha-media[open],#ha-source[open]').count(),0);
    await check();
    await enter('#photo=any&media=has');
    assert.equal(await q('#atlas-explore [data-media]').count(),2);
    const results=await q('[data-destination]').evaluateAll(nodes=>nodes.map(n=>n.dataset.destination));
    assert(results.includes('lenggacuo')&&results.includes('luorong')&&results.includes('botanic'));
    assert(!results.includes('ge-di-la-mu'));
    await enter('#topic=rivers&article=angqu-detour');
    await q('#ha-column-body [data-credit]').first().waitFor({state:'attached'});
    await check();
    console.log('PASS',mobile?'320×633 touch / 160% / WebGL':'1366×900 / raw / 2D',results.length,'local photo destinations, two local viewers, list edit, undo and reopen');
  }finally{await f.context.close()}
}

async function failures(browser){
  const f=await fixture(browser,{flat:true,raw:true});
  const {page,enter,press,q,save,check}=f;
  try{
    f.fail(/overview-raw-/);
    await enter('#place=lenggacuo',{failure:true});
    f.fail(null);
    await press('.atlas-loading-retry');
    await q(ready).waitFor();
    await page.evaluate(key=>localStorage.setItem(key,'{corrupt'),key);
    await enter('#place=lenggacuo');
    await save();
    assert.match(await q('.save-notice').textContent(),/未保存/);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),'{corrupt');
    await page.evaluate(key=>localStorage.removeItem(key),key);
    await page.addInitScript(key=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key)throw new DOMException('full','QuotaExceededError');
        write.call(this,k,v);
      };
    },key);
    await enter('#place=botanic');
    await save();
    assert.match(await q('.save-notice').textContent(),/未保存/);
    await press(selectors.explore);
    await press(selectors.open);
    assert.equal(await q('[data-saved-entry]').count(),1);
    assert.equal(await page.evaluate(key=>localStorage.getItem(key),key),null);
    await check();
    console.log('PASS corrupt raw overview, retry, unreadable and unwritable lists');
  }finally{await f.context.close()}
}

async function imagery(browser){
  const f=await fixture(browser);
  const {page,enter,press,q,check}=f;
  const tile=id=>page.waitForFunction(id=>document.querySelector('canvas').dataset.core===id,id);
  try{
    f.fail(/overview-[0-9a-f]{12}\.bin/);
    await enter('#place=lenggacuo',{failure:true});
    f.fail(/close-gongga-group-/);
    await press('.atlas-loading-retry');
    await q(ready).waitFor();
    const retry='#ha-layer-load button:visible';
    await q(retry).waitFor();
    f.fail(null);
    await press(retry);
    await tile('core-lenggacuo');
    await q('#ha-layer-load').waitFor({state:'hidden'});
    for(const id of ['road-g318','road-g219']){
      await enter('#group='+id);
      assert.equal(await page.evaluate(()=>history.state.atlas.map.group),id);
      await check();
    }
    await page.clock.setFixedTime(new Date('2027-07-08T23:59:00+08:00'));
    await enter('#place=xuebaoding');
    await tile('core-xuebaoding');
    const previous=await q('#ha-core-date').textContent();
    assert.equal(previous,'2022-07-08');
    await page.clock.setFixedTime(new Date('2027-07-09T00:01:00+08:00'));
    await enter('#place=xuebaoding');
    await page.waitForFunction(()=>document.querySelector('canvas').dataset.imagery?.startsWith('close-'));
    assert.equal(await q('canvas').first().getAttribute('data-core'),'');
    assert.notEqual(await q('#ha-core-date').textContent(),previous);
    await check();
    console.log('PASS corrupt gzip, missing layer and retry, G318/G219, WebGL satellite expiry and attribution');
  }finally{await f.context.close()}
}

async function expiry(browser){
  const f=await fixture(browser,{flat:true});
  const {page,q,enter,check}=f;
  const date=day=>page.clock.setFixedTime(new Date(day+'T00:01:00+08:00'));
  try{
    await date('2027-02-04');
    await enter('#place=shuangqiao');
    assert.equal(await q(selectors.photo).count(),1);
    await date('2027-02-05');
    await Promise.all([page.waitForEvent('load'),page.evaluate(()=>dispatchEvent(new Event('atlas:resume')))]);
    await q(ready).waitFor();
    assert.equal(await q(selectors.photo).count(),0);
    await enter('#photo=any&media=inline');
    assert.equal(await q('[data-destination=shuangqiao]').count(),0);
    await date('2027-03-01');
    await enter('#trail=lugu-ring');
    assert.equal(await q('[data-destination]').count(),22);
    await date('2027-03-02');
    await enter('#trail=lugu-ring');
    assert.equal(await q('[data-destination]').count(),18);
    assert.equal(await q('[data-destination=miwa]').count(),0);
    const article='#topic=rivers&article=mountain-flood-chain';
    const relation='#topic=wetlands&article=cuopu-sisters';
    const link='#ha-column-related-articles [href*="mountain-flood-chain"]';
    await date('2027-03-28');
    await enter('#place=meilong-mouth');
    assert.equal(await q('.trip-article').count(),1);
    await enter(relation);
    assert.equal(await q(link).count(),1);
    await enter(article);
    assert.equal(await q('#ha-column-body .column-section').count()>0,true);
    await date('2027-03-29');
    await Promise.all([page.waitForEvent('load'),page.evaluate(()=>dispatchEvent(new Event('atlas:resume')))]);
    await q(ready).waitFor();
    assert.equal(await q('#ha-column-body .column-section').count(),0);
    await enter('#place=meilong-mouth');
    assert.equal(await q('.trip-article').count(),0);
    await enter(relation);
    assert.equal(await q(link).count(),0);
    await enter(article);
    assert.equal(await q('#ha-column-body .column-section').count(),0);
    assert.equal(await q('#ha-column-articles [href*="mountain-flood-chain"]').count(),0);
    await check();
    console.log('PASS Beijing expiry boundaries for a photograph, its filter, a route, a feature article and both incoming links');
  }finally{await f.context.close()}
}

async function catalogue(browser){
  const source=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
  const literal=name=>JSON.parse(source(name).split(/=(.*)/s)[1].trim().replace(/;$/,''));
  const groups={...literal('content/travel-groups.js'),...literal('content/other-peak-groups.js'),
    gongga:literal('content/gongga-group.js'),yala:{members:[]}};
  const expected=new Set([
    ...Object.keys(literal('data/terrain/closeup-index.js')).map(id=>'place:'+id),
    ...Object.keys(groups).map(id=>'group:'+id),
    ...Object.entries(groups).flatMap(([id,g])=>g.members.filter(m=>!m.place).map(m=>'member:'+id+'/'+m.id))
  ]);
  const library=require('node:vm').runInNewContext(source('content/column-library.js')+'\ncolumnLibrary');
  const articles=Object.entries(library).flatMap(([topic,group])=>group.articles.map(({id})=>'#topic='+topic+'&article='+id));
  const f=await fixture(browser,{flat:true});
  const {page,press,q,enter,check}=f;
  const output=path.resolve('dist/offline-tests/catalogue.json');
  fs.mkdirSync(path.dirname(output),{recursive:true});
  const evidence={contentId:manifest.contentId,entry:manifest.files.find(f=>f.path==='index.html').sha256,
    entries:[],articles:[],passed:false};
  // This sweep verifies catalogue wiring and actual images. Touch hit testing,
  // simultaneous loading and WebGL are covered by the representative paths.
  async function inspect(panel){
    await check();
    return page.locator(panel).evaluate(async host=>{
      const images=[...host.querySelectorAll('img')];
      for(const img of images){
        img.loading='eager';
        if(!img.getAttribute('src')?.startsWith('tiles/'))throw Error('Invalid local image: '+img.outerHTML);
        await img.decode();
        if(!img.naturalWidth||!img.naturalHeight)throw Error('Empty image: '+img.src);
      }
      const credits=[...host.querySelectorAll('a[data-credit]')];
      for(const node of credits){
        if(!/^https?:\/\//.test(node.dataset.credit))throw Error('Missing source: '+node.outerHTML);
      }
      if(host.querySelector('.external-photo-list,.reader-photos'))throw Error('Unexpected publisher controls');
      return {route:location.hash,credits:credits.length,images:images.map(img=>img.getAttribute('src'))};
    });
  }
  try{
    await enter('#story=overview');
    await press(selectors.explore);
    await press('#atlas-explore [data-reset]');
    const results=q('#atlas-explore [data-destination]');
    assert.equal(await results.count(),expected.size);
    for(let index=0;index<expected.size;index++){
      const selection=await results.nth(index).evaluate(button=>{
        const id=button.dataset.destination;
        button.click();
        const {lastExplore,map}=history.state.atlas;
        const selected=map.place?'place:'+map.place:map.groupMember?
          'member:'+map.group+'/'+map.groupMember:'group:'+map.group;
        if(lastExplore?.selected!==selected||id!==(map.place||map.groupMember||map.group))
          throw Error('Wrong destination '+id+' → '+selected);
        return selected;
      });
      const row=await inspect('#ha-reading-panel');
      evidence.entries.push({...row,selection});
      await page.goBack({waitUntil:'commit'});
      await q('#atlas-explore[open]').waitFor();
      if((index+1)%100===0)console.log('Checked',index+1,'offline destinations');
    }
    assert.deepEqual(new Set(evidence.entries.map(e=>e.selection)),expected);
    for(const route of articles){
      const topic=route.split('&')[0];
      if(new URL(page.url()).hash!==topic)await enter(topic);
      await q('#ha-column-articles a[href="'+route+'"]').evaluate(link=>link.click());
      const row=await inspect('#ha-column-view');
      assert.equal(row.route,route);
      assert(await q('#ha-column-body .column-section').count()>0);
      evidence.articles.push(row);
      await page.goBack({waitUntil:'commit'});
      await q('.column-library:visible').waitFor();
    }
    assert.deepEqual(evidence.articles.map(row=>row.route),articles);
    // A subset of the WebP files only appears in the viewer, in geography
    // chapters or in map backgrounds. Decode those files independently.
    const decoded=new Set([...evidence.entries,...evidence.articles].flatMap(row=>row.images));
    const webp=manifest.files.filter(f=>f.type==='image/webp').map(f=>f.path);
    evidence.extraImages=webp.filter(file=>!decoded.has(file));
    await page.evaluate(async files=>{
      for(const path of files){
        const image=new Image();
        image.src=path;
        await image.decode();
        if(!image.naturalWidth||!image.naturalHeight)throw Error('Empty asset '+path);
      }
    },evidence.extraImages);
    await check();
    evidence.passed=true;
    console.log('PASS',evidence.entries.length,'distinct offline results,',articles.length,'articles and',webp.length,'WebP files decoded,',output);
  }finally{
    fs.writeFileSync(output,JSON.stringify(evidence,null,2)+'\n');
    await f.context.close();
  }
}

module.exports={fixture,manifest};
if(require.main===module)(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const mobile of [true,false])await photosAndList(browser,mobile);
    await failures(browser);
    await imagery(browser);
    await expiry(browser);
    if(options.includes('--all'))await catalogue(browser);
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
