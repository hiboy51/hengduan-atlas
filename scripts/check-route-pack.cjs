// Run against immutable HTML + JSON pairs. No HTTP server or full atlas required.
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pressFrom,checkImageDecode}=require('./check-interaction.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createHash}=require('node:crypto');
const {parseArgs}=require('node:util');
const vm=require('node:vm');
const {values:options,positionals:keys,tokens}=parseArgs({allowPositionals:true,tokens:true,options:{
  '2d':{type:'boolean'},shots:{type:'boolean'},quick:{type:'boolean'},all:{type:'boolean'},
  'keep-going':{type:'boolean'},dir:{type:'string'},out:{type:'string'}
}});
const flags=tokens.filter(t=>t.kind==='option').map(t=>t.name);
assert.equal(new Set(flags).size,flags.length,'Duplicate option');
const flat=options['2d'],shots=options.shots,quick=options.quick;
const folder=path.resolve(options.dir??'dist/routes');
const output=path.resolve(options.out??'dist/route-check');
const journeys={
  lixiao:['zhuangfang','liangtaigou','lixiao-road','lixiao-west'],
  palung:['midui-gate','midui-houses','midui-depths','midui-lake'],
  'lugu-ring':['lugu','lige-peninsula','lugu-shores','lugu-dacaohai'],
  'diexi-songping':['diexi-upper','diexi-town','diexi-terraces','tuanjie-diexi'],
  'nangqen-qamdo':['jiasangka','jiduo','angqu-detour','eluozhen']
};
// Read the complete catalogue before any UI filtering. Directory contents
// alone cannot tell us whether a pair was omitted from a build.
const source=fs.readFileSync(path.join(__dirname,'../content/exploration-trails.js'),'utf8');
const trails=vm.runInNewContext(source+'\n;travelTrails');
const catalogue=new Map(trails.map(t=>[t.key,t]));
assert.ok(catalogue.size&&catalogue.size===trails.length,'Empty or duplicate route catalogue');
if(options.all){
  assert.equal(keys.length,0,'Specify --all or route keys');
  keys.push(...catalogue.keys());
  const pairs=fs.readdirSync(folder).filter(n=>/\.(html|json)$/i.test(n));
  assert.deepEqual(pairs.sort(),keys.flatMap(k=>[k+'.html',k+'.json']).sort(),'Missing or extra route files');
}else if(!keys.length)keys.push('lixiao','palung','lugu-ring');
assert.equal(new Set(keys).size,keys.length,'Duplicate route key');
let edition;
for(const key of keys){
  assert.ok(catalogue.has(key),'Unknown route '+key);
  const meta=JSON.parse(fs.readFileSync(path.join(folder,key+'.json')));
  assert.equal(meta.key,key);
  assert.equal(meta.title,catalogue.get(key).title);
  assert.deepEqual(meta.stops,[...catalogue.get(key).stops.keys()],key+' ordered stops');
  assert.equal(typeof meta.withLinks,'boolean');
  assert.match(meta.inputSha256,/^[a-f0-9]{64}$/);
  edition??=[meta.withLinks,meta.inputSha256];
  assert.deepEqual([meta.withLinks,meta.inputSha256],edition,'Mixed route editions');
}

function file(key){
  assert.match(key,/^[a-z0-9-]+$/);
  const name=path.join(folder,key+'.html');
  const metadata=JSON.parse(fs.readFileSync(path.join(folder,key+'.json')));
  assert.equal(metadata.key,key);
  const hash=createHash('sha256').update(fs.readFileSync(name)).digest('hex');
  assert.equal(metadata.sha256,hash,key+' content hash');
  return {url:pathToFileURL(name).href,metadata};
}

async function verify(browser,key,width){
  const {url,metadata:spec}=file(key);
  const mobile=width<700,mode=flat?'relief':'webgl',height=mobile?844:900;
  const theme=mobile?'dark':'light',stamp=[key,width,mode].join('-');
  const context=await browser.newContext({offline:true,viewport:{width,height},reducedMotion:'reduce',
    isMobile:mobile,hasTouch:mobile,colorScheme:theme});
  const page=await context.newPage();
  page.setDefaultTimeout(25000);
  const result={key,sha256:spec.sha256,width,height,mode,theme,browser:browser.version(),
    errors:[],requests:[],scenes:{},groups:{},groupVisits:{},groupFrames:{},articles:{},files:[]};
  if(flat)await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...rest){
      return type.includes('webgl')?null:get.call(this,type,...rest);
    };
  });
  page.on('pageerror',error=>{result.errors.push(error.stack);console.error(error.stack);});
  page.on('console',msg=>{if(msg.type()==='error')result.errors.push(msg.text().slice(0,300));});
  page.on('request',request=>{
    const address=request.url();
    if(!/^(data:|blob:)/.test(address)&&address.split('#')[0]!==url)result.requests.push(address.slice(0,300));
  });
  const get=s=>page.locator(s);
  const press=node=>mobile?node.tap():node.click();
  const shot=async label=>{
    if(!shots&&label!=='failure')return;
    const name=stamp+'-'+label+'.jpg';
    await page.screenshot({path:path.join(output,name),quality:86});
    result.files.push(name);
  };
  const wait=(fn,arg)=>page.waitForFunction(fn,arg,{timeout:25000});
  const at=hash=>wait(h=>location.hash===h&&history.state?.atlas?.route===h,hash);
  const go=async (hash,expected=hash)=>{
    await page.evaluate(hash=>location.hash=hash,hash);
    await at(expected);
  };
  const scroll=(selector,y)=>wait(({selector,y})=>Math.abs(document.querySelector(selector).scrollTop-y)<3,{selector,y});
  const read=async()=>{
    if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await press(get('button[data-mobile-view=reading]'));
  };
  const dialog=get('#atlas-explore'),back=get('[data-primary-back]:visible');
  const list='.explore-scroll',panel='#ha-reading-panel',essay='#ha-column-view';
  const trail='#trail='+key,order=spec.stops.map(id=>id.replace(/^group:/,''));
  async function catalogue(){
    await at(trail);
    await dialog.waitFor();
    assert.deepEqual(await dialog.locator('[data-destination]').evaluateAll(nodes=>nodes.map(n=>n.dataset.destination)),order);
    assert.equal(await dialog.locator('[data-destination]:visible').count(),order.length);
    assert.equal(await dialog.locator('[data-trail]').count(),1);
    assert.equal(await dialog.locator('input[type=search]').inputValue(),spec.title);
    assert.equal(await page.title(),spec.title+' · 穿行横断离线图集');
  }
  async function scene(label,expected,requirePin=false){
    await wait(({e,flat,pin,rim})=>{
      const q=s=>document.querySelector(s),canvas=q('#ha-scene>canvas'),d=canvas.dataset;
      if(flat)return d.mode==='relief'&&d.terrain===e.area&&!d.core&&!d.imagery;
      if(d.imagery!==e.area||d.terrain!==e.area||d.core!==(e.core||'')||Number(d.modelBlend)!==0)return false;
      if(d.rimImagery!==rim||e.station&&d.stationImagery!==e.station)return false;
      if(e.date&&!e.date.includes('/')&&(q('#ha-core-date').textContent!==e.date||
        q('#ha-core-sentinel-link').getAttribute('href')!==e.source||q('#ha-core-scene-credit').hidden))return false;
      if(pin){
        const saddle=q('.saddle-controls:not([hidden]) [data-pass-view=saddle][aria-pressed=true]');
        // A co-located pass uses its saddle diamond in place of a duplicate pin.
        const marker=saddle?q('.saddle-graphic:not([hidden]) .saddle-marker[data-kind=pass]'):q('.closeup-anchor');
        if(!marker||marker.hidden)return false;
        const m=marker.getBoundingClientRect(),bounds=canvas.getBoundingClientRect();
        if(m.x<bounds.left||m.x>bounds.right||m.y<bounds.top||m.y>bounds.bottom)return false;
      }
      return true;
    },{e:expected,flat,pin:requirePin,rim:spec.rimImages.includes(expected.area)?expected.area:''});
    const data=await page.evaluate(()=>{
      const q=s=>document.querySelector(s),d=q('#ha-scene>canvas').dataset;
      return {title:q('#ha-title').innerText,terrain:d.terrain,area:d.imagery,core:d.core,rim:d.rimImagery,
        grid:q('#ha-grid').textContent,scale:q('#ha-image-scale').textContent,pose:history.state.atlas.camera,
        links:[...document.querySelectorAll('#ha-place-facts [data-trip-target]')].map(node=>node.dataset.tripTarget)};
    });
    result.scenes[label]=data;
    return data;
  }
  async function place(id,photo=false){
    const t=spec.targets[id],target=photo?t:t.view||t;
    const hash='#place='+id+(photo?'&view=photo':'');
    await at(hash);
    const record=await scene(hash,target,!t.view||photo);
    assert.deepEqual(record.links,(spec.links[id]||[]).map(link=>link[0]));
    return record.pose;
  }
  async function trip([first,second,article,destination]){
    const story='#topic='+spec.articles[article]+'&article='+article;
    const start=await pressFrom(dialog.locator('[data-destination="'+first+'"]'),mobile,list);
    const firstPose=await place(first);
    await read();
    const hop=await pressFrom(get(panel+' .continue-trip [data-trip-target="'+second+'"]'),mobile,panel);
    const secondPose=await place(second);
    await read();
    const enter=await pressFrom(get(panel+' .continue-trip .trip-article'),mobile,panel);
    await at(story);
    await get(essay).waitFor();
    for(const img of await get('#ha-column-body img').all())await checkImageDecode(img,12000);
    const mapLink=get('#ha-column-body [data-trip-target="'+destination+'"]');
    await mapLink.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await shot('article');
    const leave=await pressFrom(mapLink,mobile,essay);
    assert.ok(leave.scroll>0);
    await place(destination);
    await shot('map');
    await press(back);await at(story);await scroll(essay,leave.scroll);
    await press(back);assert.deepEqual(await place(second),secondPose);await scroll(panel,enter.scroll);
    await press(back);assert.deepEqual(await place(first),firstPose);await scroll(panel,hop.scroll);
    await press(back);await catalogue();
    await scroll(list,start.scroll);
    await dialog.locator('[aria-current=true][data-destination="'+first+'"]').waitFor();
    await press(dialog.locator('[data-dismiss]'));await at('#story=overview');
    await press(get('.head [data-mode=places]'));await catalogue();
    result.trip={first,second,article,destination,start,hop,enter,leave};
  }
  async function checkContents(){
    for(const [id,target] of Object.entries(spec.targets)){
      const hash='#place='+id;
      if(!result.scenes[hash]){
        await go(hash);
        await place(id);
      }
      if(target.view){
        await go(hash+'&view=photo');
        await place(id,true);
        if(id==='luyuan'||id==='lugu-south-view')await shot(id);
      }
    }
    for(const [id,group] of Object.entries(spec.groups)){
      const hash='#group='+id;
      await go(hash);const overview=await scene(hash,group);
      result.groupFrames[id]={entry:overview.pose};
      const links=get(panel+' [data-group-select]');
      const members=await links.evaluateAll(nodes=>nodes.map(node=>node.dataset.groupSelect));
      assert.deepEqual(members,Object.keys(group.members));
      assert.deepEqual(await links.evaluateAll(nodes=>nodes.map(n=>n.getAttribute('href'))),members.map(mid=>{
        const item=group.members[mid];
        return item.place?'#place='+item.place:hash+'&member='+mid+(item.target?'':'&detail=1');
      }));
      result.groups[id]=members;
      // A group list opens standalone members through their own place route.
      // Exercise one such round trip per group, preferring a shared core.
      const shared=members.filter(mid=>group.members[mid].place);
      if(shared.length){
        const mid=shared.find(m=>spec.targets[group.members[m].place].core!=='core-'+group.members[m].place)||shared[0];
        await read();
        const leave=await pressFrom(links.nth(members.indexOf(mid)),mobile,panel);
        await place(group.members[mid].place);
        await press(back);await at(hash);await scroll(panel,leave.scroll);
        assert.equal(await get(panel+' [data-group-select][data-last-visited]').getAttribute('data-group-select'),mid);
        if(mobile)await press(get('button[data-mobile-view=map]'));
        result.groupFrames[id].back=(await scene(hash,group)).pose;
        assert.deepEqual(result.groupFrames[id].back,overview.pose);
        result.groupVisits[id]=mid;
      }
      for(const [mid,item] of Object.entries(group.members)){
        if(item.place)continue;
        // A pre-group, bare place URL for a member must still find its map.
        const view=hash+'&member='+mid+(item.target?'':'&detail=1');
        await go('#place='+mid,view);
        await scene(view,item.target?group:item,!item.target);
        if(mid==='zhaling')await shot('zhaling');
      }
    }
    for(const [slug,topic] of Object.entries(spec.articles)){
      const link='#topic='+topic+'&article='+slug;
      await go(link);
      await get(essay).waitFor();
      if(slug==='mountain-stations'){
        assert.deepEqual(await get(essay+' .sight-comparison strong').allTextContents(),
          ['子梅垭口 → 龙山','雅哈垭口 → 龙山']);
      }
      const links=await get('#ha-column-body [data-trip-target]').evaluateAll(nodes=>nodes.map(n=>n.dataset.tripTarget));
      assert.deepEqual(links,Object.values(spec.observations[slug]||{}).map(link=>link[0]));
      const images=await get('#ha-column-body img,#ha-column-cover img').all();
      for(const image of images)await checkImageDecode(image,12000);
      result.articles[slug]={links,images:images.length};
    }
    for(const [alias,placeId] of Object.entries(spec.aliases)){
      const [group,member]=alias.split('/');
      await go('#group='+group+'&member='+member,'#place='+placeId);
      await place(placeId);
      if(spec.targets[placeId].view)for(const suffix of ['&detail=1','&view=terrain']){
        await go('#group='+group+'&member='+member+suffix,'#place='+placeId+'&view=photo');
        await place(placeId,true);
      }
    }
    for(const hash of ['#story=relief','#story=rivers','#story=overview&range=daxue','#story=overview'])await go(hash);
  }
  try{
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000});
    await get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+mode+']').waitFor({state:'attached'});
    assert.equal(await page.evaluate(()=>navigator.onLine),false);
    await catalogue();await shot('list');
    if(journeys[key])await trip(journeys[key]);
    await press(dialog.locator('[data-dismiss]'));await at('#story=overview');
    if(!Object.keys(spec.articles).length)assert.equal(await get('[data-mode=columns]:visible').count(),0);
    if(!quick)await checkContents();
    for(const hash of ['#place=outside-pack','#topic=people&article=missing','#group=outside-pack']){
      await go(hash,trail);await catalogue();
      assert.match(await dialog.locator('[role=status]').innerText(),/没有这一项/);
    }
    if(key==='heqing'){
      await go('#category=peak&photo=any&media=none',trail);await catalogue();
      assert.match(await dialog.locator('[role=status]').innerText(),/没有这一项/);
      await go('#view=places&category=peak',trail);await catalogue();
      assert.match(await dialog.locator('[role=status]').innerText(),/没有这一项/);
      await press(dialog.locator('[data-dismiss]'));
      await go('#view=places');
      assert.equal(await get('#ha-place-query').getAttribute('placeholder'),'地名、拼音或首字母');
      assert.ok(await get('.stop-list > *').count());
    }
    assert.deepEqual(result.requests,[]);assert.deepEqual(result.errors,[]);
    assert.equal(file(key).metadata.sha256,spec.sha256);
    result.status='pass';
    console.log(stamp,'PASS',Object.keys(result.scenes).length,'scenes',spec.sha256.slice(0,16));
  }catch(error){
    result.status='fail';
    result.error=error.stack;
    result.last=await page.evaluate(()=>({hash:location.hash,route:history.state?.atlas?.route,
      title:document.querySelector('#ha-title')?.innerText,canvas:{...document.querySelector('#ha-scene>canvas')?.dataset}})).catch(()=>null);
    await shot('failure').catch(()=>null);
    console.error(stamp,result.last,result.errors);
    throw error;
  }finally{
    fs.writeFileSync(path.join(output,stamp+'.json'),JSON.stringify(result,null,2)+'\n');
    await context.close();
  }
}
(async()=>{
  fs.mkdirSync(output,{recursive:true});
  const browser=await launchAtlasBrowser();
  try{
    for(const key of keys)for(const width of [1365,390]){
      try{await verify(browser,key,width)}
      catch(error){
        if(!options['keep-going'])throw error;
        console.error(key,width,error);
        process.exitCode=1;
      }
    }
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
