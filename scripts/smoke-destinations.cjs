// node scripts/smoke-destinations.cjs [web URL] [--2d] [--shots]
// Frozen v0.34.0-rc5 keys. Reading the replacement table as the test fixture
// would silently drop a hamlet if a future edit removed it from both places.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkViewport,pressFrom,checkImageDecode}=require('./check-interaction.cjs');
const {checkWebArgs,documentHash,watchExternalRequests}=require('./atlas-web.cjs');
const args=process.argv.slice(2);
const base=checkWebArgs(args,['--2d','--shots']);
const flat=args.includes('--2d'),shots=args.includes('--shots');
const output=path.resolve('dist/destinations',flat?'2d':'webgl');
fs.mkdirSync(output,{recursive:true});
const old={
  'lugu-south':'lugu-south-view lugu daluoshui langfang puluo shekua',
  'lugu-grass':'miwa lugu-walking-bridge lugu-dacaohai lugu-town',
  'lugu-houlong':'wuzhiluo luowa lugu-goddess-bay',
  'lugu-north':'dazu luyuan xiaoluoshui nisai gemu-peak',
  'lige-bay':'lige-lookout lige-peninsula lige-village'
};
const targets={'lugu-south-view':'lugu',luyuan:'gemu-peak','lige-lookout':'lige-peninsula'};
const groupFile=fs.readFileSync(path.resolve(__dirname,'../content/travel-groups.js'),'utf8');
const group=JSON.parse(groupFile.slice(groupFile.indexOf('=')+1).trim().replace(/;$/,''))['lugu-lake'];
for(const member of group.members)assert.equal(member.id,member.place);
assert.deepEqual(Object.fromEntries(group.members.filter(m=>m.target).map(m=>[m.id,m.target])),targets);
const cases=[],keys=[],members=[];
for(const [group,ids] of Object.entries(old)){
  const root='#group='+group;
  cases.push({group,hash:root,member:null,detail:false,direction:false});
  keys.push('group:'+group);
  for(const member of ids.split(' ')){
    const hash=root+'&member='+member;
    members.push(member);
    keys.push('member:'+group+'/'+member);
    cases.push({group,hash,member,detail:false,direction:!!targets[member]});
    cases.push({group,hash:hash+'&detail=1',member,detail:true,direction:false});
    if(targets[member])cases.push({group,hash:hash+'&view=terrain',member,detail:false,direction:false});
  }
}
assert.equal(new Set(members).size,21);
assert.deepEqual(group.members.map(m=>m.id),members);
assert.equal(cases.length,50);
assert.equal(new Set(cases.map(c=>c.hash)).size,cases.length);
const destinations=[
  ['丽江','lijiang-basin','close-lijiang',6],
  ['香格里拉','jiantang','close-jian-tang',5],
  ['泸沽湖','lugu-lake','close-lugu',21]
];
const places=[
  ['结斯乡','结斯沟','jiesi'],['小中甸镇','小中甸坝','xiaozhongdian'],['中谷村','中谷村温泉','zhonggu']
];
async function walk(browser,width){
  const mobile=width===390;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,
    reducedMotion:'reduce',colorScheme:mobile?'dark':'light',serviceWorkers:'block'});
  const errors=[],rows=[],saved=[],requests=[];
  let home;
  page.setDefaultTimeout(18000);
  page.on('pageerror',e=>errors.push(e.message));
  watchExternalRequests(page,base,requests);
  await page.addInitScript(({keys,flat})=>{
    if(flat){
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...rest){return type.includes('webgl')?null:get.call(this,type,...rest)};
    }
    if(localStorage.getItem('hengduan.saved-places.v1')===null)
      localStorage.setItem('hengduan.saved-places.v1',JSON.stringify({version:1,keys}));
  },{keys,flat});
  const get=s=>page.locator(s),dialog=get('#atlas-explore'),back=get('[data-primary-back]:visible');
  const press=locator=>mobile?locator.tap():locator.click();
  const search=dialog.locator('input[type=search]'),results=dialog.locator('[data-destination]');
  const explore=()=>press(get('.head [data-mode=places]'));
  const panel='#ha-reading-panel',article='#ha-column-view',list='.explore-scroll';
  const read=async()=>{if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await press(get('button[data-mobile-view=reading]'))};
  const restored=(selector,y)=>page.waitForFunction(({selector,y})=>Math.abs(document.querySelector(selector).scrollTop-y)<2,{selector,y});
  const at=hash=>page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);
  const shot=async key=>{if(shots)await page.screenshot({path:path.join(output,width+'-'+key+'.jpg'),quality:90})};
  // Wait for the actual sheet and framing. History changes before the draw.
  async function map(hash,area,core=''){
    await page.waitForFunction(({hash,area,core,flat})=>{
      const a=history.state?.atlas,c=document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas')?.dataset;
      if(!c||location.hash!==hash||a?.route!==hash||area&&a.map.area!==area)return false;
      if(flat)return c.mode==='relief'&&c.terrain===a.map.area;
      return c.mode==='webgl'&&c.terrain===a.map.area&&c.imagery===a.map.area&&c.core===core&&c.modelBlend==='0.000'&&
        (!core||c.coreWeight==='1.000')&&Math.abs(+c.cameraZoom-a.camera.zoom)<.002&&Math.abs(+c.cameraPitch-a.camera.angle)<.002;
    },{hash,area,core,flat});
    return page.evaluate(()=>history.state.atlas.camera);
  }
  try{
    for(const item of cases){
      const {hash,group,member,detail,direction}=item;
      const dest=hash.replace('#group='+group,'#group=lugu-lake');
      const url=new URL(hash,base);
      url.searchParams.set('legacy',group); // force a fresh document for every former overview
      const response=await page.goto(url.href,{waitUntil:'commit'});
      if(!member){
        const actual=await documentHash(response);
        home??=actual;
        assert.equal(actual,home);
      }
      const marsh=detail&&group==='lugu-grass';
      const owner=marsh?'lugu-walking-bridge':['xiaoluoshui','nisai'].includes(member)?'gemu-peak':
        ['lige-lookout','lige-village'].includes(member)?'lige-peninsula':member;
      await map(dest,marsh?'close-lugu-walking-bridge':'close-lugu',detail?'core-'+owner:'');
      const row=await page.evaluate(()=>{
        const {route,map}=history.state.atlas,canvas=document.querySelector('#ha-scene>canvas').dataset;
        return {route,group:map.group,member:map.groupMember,detail:map.groupDetail,direction:map.groupDirection,
          title:document.querySelector('#ha-title').textContent,markers:[...document.querySelectorAll('[data-group-marker]')].map(el=>el.dataset.groupMarker),
          layer:canvas.imagery,core:canvas.core,zoom:canvas.cameraZoom};
      });
      assert.deepEqual([row.route,row.group,row.member,row.detail,row.direction],[dest,'lugu-lake',member,detail,direction],hash);
      if(!member)assert.deepEqual(row.markers.slice().sort(),members.slice().sort());
      assert.ok(row.title.trim(),dest);
      assert.deepEqual(errors,[]);
      rows.push({input:hash,...row,markers:row.markers.length});
    }
    await explore();
    await press(dialog.locator('[data-saved-open]'));
    await get('#ha-saved-list').waitFor();
    const expected=['group:lugu-lake',...members.map(id=>'place:'+id)];
    saved.push(...await get('#ha-saved-list [data-saved-entry]').evaluateAll(els=>els.map(e=>e.dataset.savedEntry)));
    assert.deepEqual(saved,expected);
    assert.equal(await get('[data-saved-visit]').count(),22);
    const [file]=await Promise.all([page.waitForEvent('download'),press(get('[data-saved-export]'))]);
    assert.deepEqual(JSON.parse(fs.readFileSync(await file.path(),'utf8')),{version:1,keys:expected});
    for(const key of ['group:lugu-lake','place:lige-village']){
      const target='[data-saved-entry="'+key+'"] [data-saved-visit]';
      const departure=await pressFrom(get(target),mobile,'#ha-saved-list');
      await at('#'+key.replace(':','='));
      await press(back);
      await get(target+'[aria-current=true]').waitFor();
      await restored('#ha-saved-list',departure.scroll);
    }
    console.log(width,home,rows.length,'old addresses,',keys.length,'keys,',saved.length,'exported places and both returns');

    await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit'});
    await get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas').waitFor();
    await explore();
    for(const [oldName,name,id] of places){
      await search.fill(oldName);
      assert.equal(await results.first().getAttribute('data-destination'),id,oldName);
      assert.ok((await results.first().innerText()).includes(name));
      await press(results.first());
      await map('#place='+id,null,'core-'+id);
      assert.equal((await get('#ha-title').textContent()).trim(),name);
      const grid=await get('#ha-grid').textContent();
      if(flat)assert.match(grid,/2D 坡影/);
      else assert.ok(grid.startsWith(name+' · '),id+' terrain label '+grid);
      await shot(id);
      await read();
      await shot(id+'-text');
      await press(back);
      await dialog.waitFor();
      assert.equal(await search.inputValue(),oldName);
    }
    let source,groupCamera;
    for(const [name,id,area,count] of destinations){
      await search.fill(name);
      assert.equal(await results.first().getAttribute('data-destination'),id,name);
      assert.ok((await results.first().innerText()).includes(name));
      source=await pressFrom(results.first(),mobile,list);
      groupCamera=await map('#group='+id,area);
      assert.equal(await get('[data-group-marker]').count(),count);
      await shot(id);
      if(id!=='lugu-lake'){
        await press(back);
        await dialog.waitFor();
        assert.equal(await search.inputValue(),name);
      }
    }
    const first=await pressFrom(get('[data-group-marker=lugu]'),mobile,'body');
    const lake=await map('#place=lugu','close-lugu','core-lugu');
    await read();
    const next=await pressFrom(get(panel+' .continue-trip [data-trip-target=lugu-dacaohai]'),mobile,panel);
    const marsh=await map('#place=lugu-dacaohai','close-lugu-walking-bridge','core-lugu-walking-bridge');
    await read();
    const story=await pressFrom(get(panel+' .continue-trip .trip-article'),mobile,panel);
    await get(article).waitFor();
    const storyHash=new URL(page.url()).hash;
    assert.match(storyHash,/article=lugu-shores/);
    if(mobile&&!await get('#hengduan-atlas[data-long-read]').count())await press(get('.journal-tools button:last-child'));
    for(const section of [1,2]){
      const photo=get('#ha-column-section-'+section+' img');
      await photo.scrollIntoViewIfNeeded();
      await checkImageDecode(photo,12000);
    }
    const link=await pressFrom(get('#ha-column-section-3 [data-trip-target=lugu-goddess-bay]'),mobile,article);
    assert.ok(link.scroll>0);
    await map('#place=lugu-goddess-bay','close-lugu','core-lugu-goddess-bay');
    await shot('goddess-bay');
    await press(back);await at(storyHash);await restored(article,link.scroll);
    await press(back);assert.deepEqual(await map('#place=lugu-dacaohai','close-lugu-walking-bridge','core-lugu-walking-bridge'),marsh);await restored(panel,story.scroll);
    await press(back);assert.deepEqual(await map('#place=lugu','close-lugu','core-lugu'),lake);await restored(panel,next.scroll);
    await press(back);assert.deepEqual(await map('#group=lugu-lake','close-lugu'),groupCamera);
    assert.equal((await page.evaluate(()=>history.state.atlas.depth)),first.depth);
    await press(back);
    await dialog.waitFor();
    await restored(list,source.scroll);
    assert.equal(await search.inputValue(),'泸沽湖');
    assert.equal(await results.first().getAttribute('aria-current'),'true');
    await press(dialog.locator('[data-dismiss]'));await at('#story=overview');
    await explore();
    assert.equal(await search.inputValue(),'泸沽湖');
    if(mobile){
      await press(dialog.locator('[data-dismiss]'));
      await page.setViewportSize({width:360,height:740});
      await explore();
      await search.fill('xianggelila');
      await press(dialog.locator('[data-destination=jiantang]'));
      const basin=await map('#group=jiantang','close-jian-tang');
      await press(get('[data-group-marker=botanic]'));
      let garden,departure;
      for(const id of ['botanic','napa']){
        const camera=await map('#place='+id,null,'core-napa');
        if(id==='botanic')garden=camera;
        await read();
        const button=get('#hengduan-atlas[data-sheet=half] #ha-place-facts .landmark-photo button').first();
        await checkImageDecode(button.locator('img'),12000);
        const badge=await button.evaluate(b=>{
          const box=b.getBoundingClientRect(),s=getComputedStyle(b,'::after');
          const top=box.top+b.clientTop+parseFloat(s.top);
          const bottom=top+parseFloat(s.height)+(s.boxSizing==='border-box'?0:parseFloat(s.paddingTop)+parseFloat(s.paddingBottom));
          const point=document.elementFromPoint(box.right-28,(top+bottom)/2);
          return {top,bottom,x:box.right-28,hit:b.contains(point),text:s.content,
            start:document.querySelector('#ha-reading-panel .sheet-handle').getBoundingClientRect().bottom,
            end:document.querySelector('#ha-reading-panel').getBoundingClientRect().bottom};
        });
        assert.match(badge.text,/查看大图/);
        assert.ok(badge.hit&&badge.top>=badge.start&&badge.bottom<=badge.end,id+' '+JSON.stringify(badge));
        await shot(id+'-360');
        const source=await button.locator('img').getAttribute('src');
        await page.touchscreen.tap(badge.x,(badge.top+badge.bottom)/2);
        const viewer=get('#ha-media[open]');
        await checkImageDecode(viewer.locator('img'),12000);
        assert.equal(await viewer.locator('img').getAttribute('src'),source);
        await press(viewer.locator('form button[type=submit]'));
        await viewer.waitFor({state:'hidden'});
        await at('#place='+id);
        if(id==='botanic')departure=await pressFrom(get(panel+' .continue-trip [data-trip-target=napa]'),true,panel);
      }
      await press(back);assert.deepEqual(await map('#place=botanic',null,'core-napa'),garden);await restored(panel,departure.scroll);
      await press(back);assert.deepEqual(await map('#group=jiantang','close-jian-tang'),basin);
      await press(back);await dialog.waitFor();
      assert.equal(await search.inputValue(),'xianggelila');
      console.log('360×740 botanic and Napa half-sheet photo controls and returns passed');
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(requests,[]);
    console.log(width,'names, group, lake, marsh, chapter, bay and five returns to search passed');
  }catch(error){
    console.error(width,cases[rows.length],page.url(),errors,await page.evaluate(()=>[history.state?.atlas?.route,
      document.querySelector('#ha-title')?.textContent,document.querySelector('#ha-grid')?.textContent,
      {...document.querySelector('#ha-scene>canvas')?.dataset}]).catch(()=>null));
    await shot('failure').catch(()=>{});
    throw error;
  }finally{
    fs.writeFileSync(path.join(output,width+'.json'),JSON.stringify({home,rows,saved,errors,requests},null,2));
    await page.close();
  }
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [1378,390])await checkViewport(browser,width,walk)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
