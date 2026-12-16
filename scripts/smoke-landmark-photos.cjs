const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const base=new URL(process.argv[2]||'http://127.0.0.1:8765/web/');
const photos=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/imagery/landmark-photos.json'),'utf8'));
const referenceData=JSON.parse(fs.readFileSync(path.join(__dirname,'../content/external-landmark-photos.js'),'utf8').split('const landmarkExternalPhotos=',2)[1].trim().replace(/;$/,''));
const timeout=25000;
const figures='#ha-place-facts .landmark-photo';
async function reading(page){
  const button=page.locator('button[data-mobile-view=reading]').filter({visible:true});
  if(await button.count()&&await button.getAttribute('aria-pressed')!=='true') await button.click({timeout});
}
async function checkPhoto(page,id,offline=false){
  const figure=page.locator(figures);
  await figure.waitFor({timeout});
  const img=figure.locator('img');
  await img.scrollIntoViewIfNeeded({timeout});
  await page.waitForFunction(selector=>{
    const image=document.querySelector(selector+' img');
    return image?.complete&&image.naturalWidth>=100;
  },figures,{timeout});
  assert.equal(await figure.count(),1);
  assert.equal(await img.getAttribute('alt'),photos[id].alt);
  assert.equal((await figure.locator('figcaption').textContent()).includes('裁切缩图'),Boolean(photos[id].crop));
  const urls=await figure.locator('figcaption a').evaluateAll(links=>links.map(link=>link.getAttribute('href')));
  assert.deepEqual(urls,[photos[id].url,photos[id].licenseUrl]);
  const file=await img.getAttribute('src');
  assert.ok(offline?file.startsWith('data:image/webp;base64,'):/^tiles\/photo-.*\.webp$/.test(file),file.slice(0,80));
  const hash=new URL(page.url()).hash;
  await figure.locator('button').click({timeout});
  const dialog=page.locator('#ha-media[open]');
  await dialog.waitFor({timeout});
  assert.equal(await dialog.locator('.media-license').textContent(),photos[id].license);
  assert.equal((await dialog.locator('.media-caption').textContent()).includes('裁切缩图'),Boolean(photos[id].crop));
  assert.equal(new URL(page.url()).hash,hash,'Opening a photograph must not move the map');
  await dialog.getByRole('button',{name:'关闭大图',exact:true}).click({timeout});
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    for(const [width,height] of [[320,700],[1378,950]]){
      const mobile=width===320;
      const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
      const fetched=[],external=[];
      page.on('request',r=>{
        if(r.url().includes('/photo-')) fetched.push(r.url());
        if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==base.origin) external.push(r.url());
      });
      await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit',timeout});
      await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
      if(mobile){
        assert.equal(fetched.length,0,'Hidden overview must not request photos');
        await page.locator('button[data-mobile-view=reading]').click();
      }
      const panorama=page.locator('.reading-header .plate img');
      await panorama.evaluate(img=>img.decode());
      assert.equal(fetched.length,1,'Only the selected overview photograph loads');
      assert.equal(await panorama.getAttribute('alt'),photos['yangtze-first-bend'].alt);
      assert.ok(await panorama.evaluate(img=>Math.abs(img.clientHeight-img.clientWidth*img.naturalHeight/img.naturalWidth)<1));
      await page.locator('.plate [data-place=yangtze-first-bend]').click();
      await page.waitForFunction(()=>location.hash==='#place=yangtze-first-bend',null,{timeout});
      await page.goBack({waitUntil:'commit'});
      await panorama.waitFor({state:'attached',timeout});
      for(const [id,route] of [
        ['gongga','#place=gongga'],['jiuzhai-five-color','#group=jiuzhai&member=jiuzhai-five-color&detail=1'],
        ['zhongshan','#group=gongga&member=zhongshan'],['zoige-flower-lake','#group=zoige&member=zoige-flower-lake'],
        ['seda','#place=seda'],['pearl','#place=pearl'],['jiuzhai-pearl-shoal','#group=jiuzhai&member=jiuzhai-pearl-shoal'],
      ]){
        await page.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
        await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
        await reading(page);
        await checkPhoto(page,id);
      }
      for(const [id,route] of [['lijiang-black-dragon','#place=lijiang-black-dragon'],['feilai','#group=meili&member=feilai']]){
        await page.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
        await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
        await reading(page);
        const pair=page.locator(figures);
        assert.deepEqual(await pair.evaluateAll(items=>items.map(el=>el.dataset.photoKind)),['place','observation']);
        for(const [kind,asset] of [['place',id],['observation',id+'-view']]){
          const photo=page.locator(figures+'[data-photo-kind='+kind+']');
          await photo.scrollIntoViewIfNeeded({timeout});
          await page.waitForFunction(kind=>document.querySelector('.landmark-photo[data-photo-kind='+kind+'] img')?.naturalWidth>0,kind,{timeout});
          assert.equal(await photo.locator('figcaption a').first().getAttribute('href'),photos[asset].url);
        }
      }
      for(const route of ['#place=yaha-pass&view=photo','#group=gongga&member=yaha&view=photo']){
        await page.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
        await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
        await reading(page);
        await checkPhoto(page,'yaha-pass-view');
        const actual=page.locator(figures+'[data-photo-kind=observation]');
        assert.equal(await actual.count(),1);
        assert.match(await actual.textContent(),/雅哈垭口附近.*约 60 米.*Weiguang Teng.*CC BY 3\.0/);
      }
      const missingSourceRoutes=[
        ['yunrao-yala','#place=yunrao-yala'],['balang-shengdu','#place=balang-shengdu'],
        ['zesangla','#group=gongga&member=zesangla'],['lengga','#group=gongga&member=lengga'],
        ['genie-eye','#group=genie-south&member=genie-eye'],['lenggu-new','#group=genie-south&member=lenggu-new'],
        ['yala','#place=yala'],['chola','#place=chola'],['gongga','#place=gongga'],['dangling','#place=dangling'],
        ...Object.entries({
          xindu:['waze','jiagenba','juli-platform'],
          zoige:['zoige-county','zoige-yellow-river-bend','zoige-observation','zoige-dazha-monastery'],
          sanjiangyuan:['sanjiang-maduo','zhaling','eling','tongtian-bridge','zhimenda','sanjiang-zaduo','sanjiang-angsai'],
        }).flatMap(([group,ids])=>ids.map(id=>[id,'#group='+group+'&member='+id])),
        ['juli-platform','#place=juli-platform'],
      ];
      const dualRoutes=['bing','zheduo-lookout','zimei-pass','maobiliang','yuzixi','ge-di-la-mu',
        'minor-rock','yangtze-first-bend','nuorilang-lookout'].map(id=>[id,'#place='+id]);
      for(const [id,route] of [...dualRoutes,...missingSourceRoutes]){
        await page.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
        await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
        await reading(page);
        const location=photos[id], observation=photos[id+'-view'];
        const expected=location&&(location.alsoObservation||location.url===observation?.url)
          ?['both']:[location&&'place',observation&&'observation'].filter(Boolean);
        assert.deepEqual(await page.locator(figures).evaluateAll(nodes=>nodes.map(node=>node.dataset.photoKind)),expected,id);
        const wanted=expected.includes('both')?[]:(referenceData[id]||[]).filter(ref=>ref.supplement||!expected.includes(ref.role));
        if(['bing','yangtze-first-bend','zheduo-lookout','zimei-pass','minor-rock'].includes(id)){
          const roles=expected.includes('both')?['observation','place']:[...expected,...wanted.map(ref=>ref.role)].sort();
          assert.deepEqual(roles,['observation','place'],id+' needs both the site and the view');
          assert.ok(!(await page.locator(figures).allTextContents()).join('').includes('。。'),id+' caption punctuation');
        }
        const refBox=page.locator('.external-photo-references');
        assert.deepEqual(await refBox.locator('a').evaluateAll(links=>links.map(a=>[
          a.getAttribute('href'),a.target,a.rel,a.dataset.referenceRole
        ])),wanted.map(ref=>[ref.url,'_blank','noopener noreferrer',ref.role]),id);
        assert.equal(await refBox.locator('img, iframe').count(),0,'Source links must not embed any third-party media');
        if(['#place=dangling','#place=juli-platform'].includes(route)||/group=(xindu|zoige|sanjiangyuan)&member=/.test(route)){
          assert.ok(expected.length+wanted.length>0,id+' is missing both a photo and a verified source');
        }
        if(wanted.length) assert.ok(await refBox.evaluate(el=>el.scrollWidth<=el.clientWidth+1),id+' external link overflows');
      }
      assert.deepEqual(external,[],'The Atlas must not fetch third-party photos');
      if(width===1378){
        const original=new URL(referenceData['yunrao-yala'][0].url);
        const requestURL=new URL(original);
        requestURL.hash='';
        let visits=0;
        await page.context().route(requestURL.href,async route=>{
          visits++;await route.fulfill({contentType:'text/html',body:'<title>External original</title>'});
        });
        await page.goto(new URL('#place=yunrao-yala',base).href,{waitUntil:'commit',timeout});
        await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
        const link=page.locator('.external-photo-references a').first();
        await link.waitFor({timeout});
        assert.equal(visits,0,'Original should not fetch before clicking');
        const [tab]=await Promise.all([page.context().waitForEvent('page',{timeout}),link.click({timeout})]);
        await tab.waitForURL(u=>u.origin===original.origin&&u.pathname===original.pathname,{timeout});
        assert.equal(await tab.evaluate(()=>window.opener),null);
        assert.equal(new URL(page.url()).hash,'#place=yunrao-yala');
        assert.equal(visits,1);
        await tab.close();
      }
      await page.close();
      console.log('Verified inline photo, photo dialog, attribution and startup at '+width+'px.');
    }
    const offline=await browser.newPage({viewport:{width:1280,height:860},reducedMotion:'reduce'});
    const local=pathToFileURL(path.join(__dirname,'../dist/index.html'));
    local.hash='place=gongga';
    await offline.goto(local.href,{waitUntil:'commit',timeout});
    await checkPhoto(offline,'gongga',true);
    local.hash='place=yunrao-yala';
    await offline.goto(local.href,{waitUntil:'commit',timeout});
    await offline.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
    const offlineLink=offline.locator('.external-photo-references a');
    assert.equal(await offlineLink.first().getAttribute('href'),referenceData['yunrao-yala'][0].url);
    assert.equal(await offlineLink.first().getAttribute('target'),'_blank');
    assert.equal(await offline.locator('.external-photo-references img, .external-photo-references iframe').count(),0);
    await offline.close();
    console.log('Verified embedded photo in the offline file.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
