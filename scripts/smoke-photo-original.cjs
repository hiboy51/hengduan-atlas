// Local regression by default. Add --live to verify the licensed original on Commons.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {checkWebArgs}=require('./atlas-web.cjs');
const {checkImageDecode,pressFrom,checkViewport}=require('./check-interaction.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const base=checkWebArgs(process.argv.slice(2),['--live']);
const live=process.argv.includes('--live');
const photos=require('../data/imagery/landmark-photos.json');
const photo=photos.yulong;
assert.equal(photo.context,true,'The Yulong photograph belongs after the landmark description');
const folder='dist/photo-original';
fs.mkdirSync(folder,{recursive:true});

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:width===320?660:mobile?844:900},
    hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
  const external=[],errors=[];
  const q=s=>page.locator(s);
  const press=node=>mobile?node.tap():node.click();
  const read=async()=>{
    if(mobile&&!await q('#ha-map-view[data-mobile-view=reading]').count())await press(q('button[data-mobile-view=reading]'));
    await q('#ha-reading-panel').waitFor();
  };
  const image=q('#ha-media img'),dialog=q('#ha-media'),full=q('#ha-place-facts [data-original-photo]');
  const close=dialog.getByRole('button',{name:'关闭大图'});
  const panel=q('#ha-reading-panel');
  const snapshot=()=>page.evaluate(()=>[location.hash,history.state.atlas.map.place,history.state.atlas.map.groupMember,
    document.querySelector('#ha-reading-panel').scrollTop,document.querySelector('#ha-scene>canvas').dataset.core]);
  page.setDefaultTimeout(23000);
  page.on('pageerror',e=>errors.push(e.message));
  let mode='reject',requests=0,finish,breakThumb=false;
  await page.route('**/*',async route=>{
    const request=route.request(),url=request.url();
    if(breakThumb&&url.startsWith(base+'tiles/photo-yulong-'))return route.abort();
    if(!/^https?:/.test(url)||new URL(url).origin===new URL(base).origin)return route.continue();
    external.push(url);
    if(url!==photo.original.url)return route.abort();
    requests++;
    assert.ok(!request.headers().referer&&!request.headers().cookie);
    if(mode==='live')return route.continue();
    if(mode==='pending')await new Promise(resolve=>finish=resolve);
    if(mode==='wrong')return route.fulfill({headers:{'access-control-allow-origin':'*'},contentType:'image/webp',
      body:fs.readFileSync('data/imagery/landmark-photos/feilai.webp')});
    return route.abort();
  });
  const returned=async before=>{
    await dialog.waitFor({state:'hidden'});
    assert.deepEqual(await snapshot(),before);
    assert.ok(await full.evaluate(el=>document.activeElement===el));
    assert.equal(await image.getAttribute('src'),null);
  };
  const ready=async()=>{
    await page.waitForFunction(broken=>{
      const photo=document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-place-facts .context-photo img');
      return photo?.complete&&(photo.naturalWidth===0)===broken;
    },breakThumb);
    await read();
    await full.evaluate(n=>n.scrollIntoView({block:'center'}));
    await page.waitForTimeout(350);
  };
  try{
    await page.goto(base+'#place=yulong',{waitUntil:'domcontentloaded'});
    if(width===320)await page.addStyleTag({content:'html{font-size:150%!important}'});
    await ready();
    const local=q('#ha-place-facts figure.context-photo > button');
    const thumb=await local.locator('img').getAttribute('src');
    await press(local);await dialog.waitFor();
    assert.equal(await image.getAttribute('src'),thumb);
    await press(close);await dialog.waitFor({state:'hidden'});
    assert.deepEqual(external,[],'A local enlargement must not request the original');
    for(const test of [...(live?['live']:[]),'wrong','pending']){
      mode=test;
      await full.evaluate(n=>n.scrollIntoView({block:'center'}));
      if(test==='wrong')await page.emulateMedia({colorScheme:'dark'});
      await page.waitForTimeout(250);
      const before=await snapshot(),prior=requests;
      await panel.screenshot({path:folder+'/'+width+'-'+test+'-panel.jpg'});
      const intercepted=page.waitForRequest(photo.original.url);
      await press(full);await dialog.waitFor();await intercepted;
      assert.equal(await dialog.locator('.media-link').getAttribute('href'),photo.url);
      assert.equal(await dialog.locator('.media-link').textContent(),'转载自维基共享资源');
      assert.equal(await dialog.locator('.media-link').getAttribute('title'),photo.title);
      assert.equal(await dialog.locator('.media-license').textContent(),photo.license);
      assert.equal(await dialog.locator('.media-license').getAttribute('href'),photo.licenseUrl);
      assert.ok((await dialog.locator('.media-byline').innerText()).includes(photo.author+' · 拍摄于 '+photo.takenOn));
      if(test==='pending'){
        await q('.media-original-status').filter({hasText:'正在加载'}).waitFor();
        assert.ok(finish);
        await page.goBack();await returned(before);
        finish();
        await press(local);await dialog.waitFor();
        assert.equal(await image.getAttribute('src'),thumb);
        assert.equal(await q('.media-original-status').isVisible(),false);
        await press(close);await dialog.waitFor({state:'hidden'});
      }else{
        await page.waitForFunction(()=>!document.querySelector('.media-original-status').innerText.includes('正在加载')||
          document.querySelector('.media-original-status').hidden);
        await checkImageDecode(image,30000);
        await page.screenshot({path:folder+'/'+width+'-'+test+'.jpg'});
        if(test==='live'){
          assert.match(await image.getAttribute('src'),/^blob:/,await q('.media-original-status').innerText());
          assert.deepEqual(await image.evaluate(n=>[n.naturalWidth,n.naturalHeight]),[4096,3072]);
          assert.match(await dialog.locator('.media-byline').innerText(),/原片$/);
          await press(q('[data-media-scale]'));
          assert.equal(await q('[data-media-scale]').getAttribute('aria-pressed'),'true');
        }else{
          assert.equal(await image.getAttribute('src'),thumb);
          assert.match(await q('.media-original-status').innerText(),/图集缩图/);
        }
        if(mobile)await press(close);else await page.keyboard.press('Escape');
        await returned(before);
      }
      assert.equal(requests,prior+1);
    }
    await page.goto(base+'#group=yulong&member=yulong',{waitUntil:'commit'});
    await page.waitForFunction(()=>history.state.atlas.map.groupMember==='yulong');
    await ready();
    assert.equal(await full.count(),1);
    assert.equal(await q('#ha-place-facts img').first().getAttribute('src'),thumb);
    // The image on the page and the modal preview can fail together.
    breakThumb=true;
    mode='reject';
    await page.reload({waitUntil:'domcontentloaded'});
    await ready();
    await press(full);await dialog.waitFor();
    await dialog.locator('.media-error').waitFor();
    assert.equal(await image.evaluate(n=>n.naturalWidth),0);
    assert.equal(await q('.media-original-status').isVisible(),false);
    assert.ok(await q('[data-media-scale]').isDisabled());
    await press(close);await dialog.waitFor({state:'hidden'});
    if(live){
      mode='live';
      await press(full);await dialog.waitFor();
      await page.waitForFunction(()=>document.querySelector('#ha-media img').naturalWidth===4096);
      assert.ok(await dialog.locator('.media-error').isHidden());
      assert.ok(await q('.media-original-status').isHidden());
      assert.ok(await q('[data-media-scale]').isEnabled());
      await press(close);await dialog.waitFor({state:'hidden'});
    }
    // The old article remains in the bibliography. Only the separately
    // licensed local image appears in the reading panel and the dialog.
    const group='#group=lixiao&member=daerpu';
    const cited=q('#ha-knowledge .article-references [data-reference-role=place]');
    for(const [route,name,number] of [['#place=seda-town','刘国兴、胥翠、袁军',8],
      ['#place=leishenwang'],['#group=lixiao&member=leishenwang'],
      ['#place=daerpu','廖辉、江澜',8],[group,'廖辉、江澜',8]]){
      await page.goto(base+route,{waitUntil:'commit'});
      await page.waitForFunction(route=>history.state?.atlas?.route===route,route);
      await read();
      assert.equal(await q('#ha-place-facts :is([data-reference-role],[data-original-photo])').count(),0);
      const figure=q('#ha-place-facts .landmark-photo');
      const embedded=route.endsWith('=daerpu');
      assert.equal(await figure.count(),embedded?1:0);
      if(embedded){
        const credit=await figure.locator('.photo-credit').innerText();
        for(const part of ['Edge Tung','转载自 Unsplash','2026-02-20','Unsplash License','缩图'])
          assert.ok(credit.includes(part),credit);
        const img=figure.locator('img');
        await img.scrollIntoViewIfNeeded();
        await checkImageDecode(img,30000);
        await panel.screenshot({path:folder+'/'+width+'-daerpu'+(route===group?'-group':'')+'.jpg'});
        await press(figure.locator(':scope > button'));
        await dialog.waitFor();
        await checkImageDecode(image,30000);
        assert.equal(await image.getAttribute('src'),await img.getAttribute('src'));
        assert.equal(await dialog.locator('.media-link').getAttribute('href'),photos.daerpu.url);
        assert.equal(await dialog.locator('.media-license').getAttribute('href'),'https://unsplash.com/license');
        assert.ok((await dialog.locator('.media-byline').innerText()).includes('Edge Tung'));
        await page.screenshot({path:folder+'/'+width+'-daerpu-dialog.jpg'});
        await press(close);
        await dialog.waitFor({state:'hidden'});
      }
      if(route.endsWith('=leishenwang')){
        assert.equal(await panel.locator('.external-photo-list,a[href*="8264.com"]').count(),0,route);
        continue;
      }
      if(route.startsWith('#group=')){
        assert.ok(await cited.isHidden());
        await press(q('.group-references summary'));
      }
      await cited.scrollIntoViewIfNeeded();
      assert.ok((await cited.innerText()).includes(name));
      assert.ok((await cited.innerText()).includes('正文第 '+number+' 图'));
      assert.equal(await cited.getAttribute('target'),'_blank');
    }
    await cited.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    const {scroll}=await pressFrom(q('#ha-action'),mobile,'#ha-reading-panel');
    assert.ok(scroll>0);
    await page.waitForFunction(()=>history.state?.atlas?.route==='#place=daerpu');
    assert.equal(await q('details.group-references[open]').count(),0);
    await page.goBack();
    await page.waitForFunction(({group,scroll})=>history.state?.atlas?.route===group&&
      document.querySelector('details.group-references[open]')&&
      Math.abs(document.querySelector('#ha-reading-panel').scrollTop-scroll)<2,{group,scroll});
    assert.ok(await cited.isVisible());
    await panel.screenshot({path:folder+'/'+width+'-returned.jpg'});
    const covers=await q('#atlas-explore details div').evaluateAll(items=>
      items.map(n=>[n.querySelector('a')?.getAttribute('href'),n.textContent]));
    const credited=covers.filter(([url])=>url?.startsWith('https://commons.wikimedia.org/'));
    assert.equal(credited.length,7);
    for(const [url,text] of credited){
      const cover=Object.values(photos).find(p=>p.url===url);
      for(const part of [cover.author,'转载自维基共享资源',cover.takenOn,'缩图',cover.license])assert.ok(text.includes(part),text);
    }
    for(const [river,from,id] of [['309','danba-mouth','luding-bridge'],['15','sequ-mouth','benzilan']]){
      await page.goto(base+'#story=overview&river='+river+'&reach='+from,{waitUntil:'commit'});
      await page.waitForFunction(from=>history.state?.atlas?.map?.reach===from,from);
      const credit=await q('.reading-header .plate figcaption').textContent();
      for(const part of [photos[id].author,'转载自维基共享资源',photos[id].takenOn,'缩图',photos[id].license])assert.ok(credit.includes(part),credit);
    }
    assert.deepEqual(external,Array(requests).fill(photo.original.url));
    assert.deepEqual(errors,[]);
    console.log(width,live?'4096×3072 original':'local', 'integrity, interrupted load, map return, focus and group passed');
  }finally{finish?.();await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [1365,390,320])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
