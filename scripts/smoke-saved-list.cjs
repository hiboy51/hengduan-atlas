// node scripts/smoke-saved-list.cjs [URL or HTML] [--2d] [--shots] [--sizes=390,1378,320,1280]
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pressFrom,checkImageDecode}=require('./check-interaction.cjs');
const fs=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const args=process.argv.slice(2);
const target=args.find(a=>!a.startsWith('--'))||'dist/index.html';
const base=/^https?:/.test(target)?target:pathToFileURL(resolve(target)).href;
const web=base.startsWith('http'),flat=args.includes('--2d'),pack=args.includes('--pack');
const sizes=(args.find(a=>a.startsWith('--sizes='))?.split('=')[1]||'390,1378,320,1280').split(',').map(Number);
const output=resolve('dist/saved-list',web?'web':pack?'pack':'offline',flat?'2d':'webgl');
fs.mkdirSync(output,{recursive:true});
const dbKey='hengduan.saved-places.v1',json=keys=>JSON.stringify({version:1,keys});
const partial=['place:zhuangfang','place:lixiao-east','place:lixiao-west','place:xianghua'];
const readKeys=page=>page.evaluate(k=>JSON.parse(localStorage.getItem(k))?.keys||[],dbKey);
const layout=async(browser,width)=>{
  const mobile=width<768,large=width===320||width===667,theme=[390,1280].includes(width)?'light':'dark';
  const height=width===667?320:large?633:mobile?844:900;
  const context=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    colorScheme:theme,reducedMotion:'reduce',offline:!web,acceptDownloads:true});
  if(flat)await context.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...a){return type.includes('webgl')?null:get.call(this,type,...a)};
  });
  const errors=[],external=[];
  const init=async(hash,storage)=>{
    const page=await context.newPage();
    if(storage)await page.addInitScript(({dbKey,storage})=>{
      if(storage==='blocked')Object.defineProperty(window,'localStorage',{get(){throw new Error('read refused')}});
      else if(storage==='quota')Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')};
      else localStorage.setItem(dbKey,storage);
    },{dbKey,storage});
    page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack)});
    page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)external.push(r.url())});
    page.setDefaultTimeout(30000);
    await page.goto(base+hash,{timeout:60000,waitUntil:'domcontentloaded'});
    await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(flat?'relief':'webgl')+']').waitFor();
    if(large)await page.addStyleTag({content:'html{font-size:160%!important}'});
    return page;
  };
  const panel='#ha-reading-panel',paper='#ha-column-view',sheet='#ha-saved-list',dialog='#atlas-explore';
  const press=loc=>mobile?loc.tap():loc.click();
  const waitList=(page,count)=>page.waitForFunction(n=>document.querySelectorAll('#ha-saved-list ol>li').length===n,count);
  const read=async page=>{
    if(mobile&&!await page.locator('#ha-map-view[data-mobile-view=reading]').count())await press(page.locator('button[data-mobile-view=reading]'));
  };
  const page=await init('#story=overview');
  const q=s=>page.locator(s),click=s=>press(q(s));
  const at=h=>page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,h);
  const scroll=(s,y)=>page.waitForFunction(({s,y})=>Math.abs(document.querySelector(s).scrollTop-y)<3,{s,y});
  const shot=async key=>{
    if(args.includes('--shots')||key==='failure')await page.screenshot({path:resolve(output,width+'-'+key+'.jpg'),quality:90});
  };
  const fits=async()=>{
    const bad=await q(sheet+', '+sheet+' button:visible, '+dialog+' header, '+dialog+' [data-saved-open]:visible').evaluateAll(nodes=>
      nodes.filter(n=>n.scrollWidth>n.clientWidth+1||n.matches('button')&&n.scrollHeight>n.clientHeight+1).map(n=>[n.className,n.textContent.slice(0,20),n.clientWidth,n.scrollWidth]));
    assert.deepEqual(bad,[]);
  };
  const openList=async()=>{await click('[data-saved-open]');await q(sheet).waitFor();await fits()};
  const goBack=async hash=>{await click('[data-primary-back]:visible');await at(hash)};
  const save=async id=>{
    await at('#place='+id);
    await read(page);
    await click('[data-save-current]');
    await q('[data-save-current][aria-pressed=true]').waitFor();
  };
  const loadFile=async data=>{
    const [chooser]=await Promise.all([page.waitForEvent('filechooser'),click('[data-saved-import]')]);
    await chooser.setFiles({name:'同行.json',mimeType:'application/json',buffer:Buffer.from(data)});
    await q('.saved-preview').waitFor();
  };
  const download=async p=>{
    const [file]=await Promise.all([p.waitForEvent('download'),press(p.locator('[data-saved-export]'))]);
    assert.equal(file.suggestedFilename(),'穿行横断-我的清单.json');
    return fs.readFileSync(await file.path(),'utf8');
  };
  const start='.head [data-mode=places]';
  try{
    await click(start);
    await click('[data-trail="理小路"]');
    const trail='#trail=lixiao';
    if(!pack){
      await at(trail+'&stops=main');
      assert.equal(await q('[data-destination="zhuangfang"]').count(),0);
      await click('[data-stops-toggle]');
    }
    await at(trail);
    assert.equal(await q('#atlas-explore [data-destination]').count(),18);
    assert.equal(await q('[data-destination="zhuangfang"]').count(),1);
    await openList();
    await q('.saved-empty').waitFor();
    await shot('empty');
    await click('[data-saved-back]');
    await pressFrom(q('[data-destination="zhuangfang"]'),mobile,'.explore-scroll');
    await save('zhuangfang');
    await shot('saved');
    assert.deepEqual(await readKeys(page),[partial[0]]);
    await goBack(trail);
    await openList();
    for(const [data,error] of [['{"version":2,"keys":[]}',/版本/],[json(['place:bad>']),/没能读入/],[' '.repeat(131073),/128 KiB/]]){
      await loadFile(data);
      assert.match(await q('.saved-preview p').innerText(),error);
      assert.equal(await q('[data-saved-merge]').isVisible(),false);
      await click('[data-saved-cancel]');
    }
    const payload=json(['member:lixiao/zhuangfang',...partial]);
    await loadFile(payload);
    assert.match(await q('.saved-preview p').innerText(),/新增 3 处.*跳过 2 处/);
    assert.deepEqual(await readKeys(page),[partial[0]]);
    await fits();await shot('preview');
    await click('[data-saved-cancel]');
    await loadFile(payload);
    await click('[data-saved-merge]');
    await waitList(page,4);
    assert.deepEqual(await readKeys(page),partial);
    await click('[data-saved-edit]');
    await fits();await shot('edit');
    await press(q('[data-saved-up]').first());
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).keys[0]==='place:lixiao-east',dbKey);
    await press(q('[data-saved-down]').first());
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).keys[0]==='place:zhuangfang',dbKey);
    await press(q('[data-saved-remove]').nth(1));
    await waitList(page,3);
    await click('[data-saved-undo]');await waitList(page,4);
    await click('[data-saved-edit]');
    assert.equal(await download(page),json(partial));
    assert.equal(await page.evaluate(()=>JSON.stringify(history.state).includes('place:xianghua')),false);
    await at(trail);
    assert.equal(await page.evaluate(()=>location.hash),'#trail=lixiao');
    await q(sheet).evaluate(n=>n.scrollTop=0);
    const leave=await pressFrom(q('[data-saved-visit]').first(),mobile,sheet);
    await at('#place=zhuangfang');
    await read(page);
    assert.match(await q('[data-primary-back]:visible').innerText(),/清单/);
    const hop=await pressFrom(q(panel+' .continue-trip [data-trip-target=liangtaigou]'),mobile,panel);
    await at('#place=liangtaigou');
    const pose=await page.evaluate(()=>history.state.atlas.camera);
    await read(page);
    const enter=await pressFrom(q(panel+' .continue-trip .trip-article'),mobile,panel);
    const article='#topic=people&article=lixiao-road';
    await at(article);
    for(const img of await q('#ha-column-body img').all()){
      // Phones with large type can put the third section beyond the lazy-load margin.
      await img.scrollIntoViewIfNeeded();
      await checkImageDecode(img,12000);
    }
    const mapLink=q('#ha-column-body [data-trip-target=lixiao-west]');
    await mapLink.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    const link=await pressFrom(mapLink,mobile,paper);
    await at('#place=lixiao-west');
    await read(page);
    await q('[data-save-current][aria-pressed=true]').waitFor();
    await goBack(article);await scroll(paper,link.scroll);
    await goBack('#place=liangtaigou');await scroll(panel,enter.scroll);
    assert.deepEqual(await page.evaluate(()=>history.state.atlas.camera),pose);
    await goBack('#place=zhuangfang');await scroll(panel,hop.scroll);
    await goBack(trail);await q(sheet).waitFor();await scroll(sheet,leave.scroll);
    await q('[data-saved-visit][aria-current=true]').waitFor();
    await shot('restored');await fits();
    await click('[data-saved-back]');
    assert.equal(await q(dialog+' input[type=search]').inputValue(),'理小路');
    await click('[data-dismiss]');await at('#story=overview');
    await click(start);await at(trail);await openList();
    await page.reload({waitUntil:'domcontentloaded',timeout:60000});
    await q(sheet).waitFor();
    assert.equal(await download(page),json(partial));
    await loadFile(json(['group:lixiao','member:zoige/zoige-yellow-river-bend','place:unknown-key']));
    assert.match(await q('.saved-preview p').innerText(),/未收录/);
    await click('[data-saved-merge]');
    await waitList(page,7);
    await fits();
    assert.equal(await download(page),json([...partial,'group:lixiao','member:zoige/zoige-yellow-river-bend','place:unknown-key']));
    assert.equal(await q(sheet+' ol .saved-title:not(button)').count(),pack?2:1);
    await shot('mixed');
    await press(q('[data-saved-visit]').nth(4));
    await at('#group=lixiao');await read(page);
    await q('[data-save-current][aria-pressed=true]').waitFor();
    await press(q('#ha-reading-panel [data-group-select=zhuangfang]'));
    await read(page);
    await q('[data-save-current][aria-pressed=true]').waitFor();
    assert.equal((await readKeys(page)).length,7);
    if(web&&width===1378){
      const peer=await init('#place=liangtaigou');
      await press(peer.locator('[data-save-current]'));
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).keys.length===8,dbKey);
      await click(start);
      if(!await q(sheet).isVisible())await openList();
      await waitList(page,8);
      await Promise.all([press(peer.locator('[data-save-current]')),click('[data-saved-edit]')]);
      await waitList(page,7);
      await peer.close();
    }
    if(width===390){
      const other=await init('#place=zhuangfang',json([partial[0]]));
      await read(other);
      await other.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('quota','QuotaExceededError')}});
      await press(other.locator('[data-save-current]'));
      await other.locator('.save-notice:visible').waitFor();
      assert.match(await other.locator('.save-notice').innerText(),/移除只在本页生效/);
      await press(other.locator(start));
      await press(other.locator('[data-saved-open]'));
      await other.locator('.saved-empty').waitFor();
      assert.match(await other.locator('.saved-storage').innerText(),/可能仍有旧清单/);
      assert.equal(await other.locator('[data-saved-export]').isVisible(),false);
      assert.deepEqual(await readKeys(other),[partial[0]]);
      await other.close();
    }
    if(width===390)for(const failure of ['blocked','quota','bad-json']){
      const other=await init('#place=liangtaigou',failure);
      await read(other);
      await press(other.locator('[data-save-current]'));
      await other.locator('.save-notice:visible').waitFor();
      await press(other.locator(start));
      await press(other.locator('[data-saved-open]'));
      assert.ok(JSON.parse(await download(other)).keys.includes('place:liangtaigou'));
      if(failure==='bad-json')assert.equal(await other.evaluate(k=>localStorage.getItem(k),dbKey),failure);
      await other.close();
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
    console.log('PASS',width,height,theme,flat?'2D':'3D','merge, undo, export, saved trip, group, return and reload');
  }catch(error){
    console.error('At',page.url(),await q(dialog).evaluate(n=>n.innerText.slice(0,270)).catch(()=>''),errors);
    await shot('failure').catch(()=>{});
    throw error;
  }finally{await context.close()}
};
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const w of sizes)await layout(browser,w)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
