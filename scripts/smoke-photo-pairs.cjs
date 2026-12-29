// Two equally prominent ways to open a photograph. Publisher documents are
// inert fixtures here. audit-reader-images.cjs checks real landings separately.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkWebArgs}=require('./atlas-web.cjs');
const {checkImageDecode,checkViewport,pressFrom}=require('./check-interaction.cjs');
const base=new URL(checkWebArgs(process.argv.slice(2)));
const directory=process.env.ATLAS_PAIR_OUTPUT||'dist/photo-pairs';
const photos=require('../data/imagery/landmark-photos.json');
const originals=JSON.parse(fs.readFileSync(require.resolve('../content/external-landmark-photos.js'),'utf8')
  .split(/=(.+)/s)[1].trim().replace(/;$/,''));
const examples=[
  ['lenggacuo','#place=lenggacuo'],
  ['luorong','#group=yading&member=luorong&detail=1'],
  ['lengga','#group=gongga&member=lengga'],
  ['zoige-yellow-river-bend','#group=zoige&member=zoige-yellow-river-bend'],
  ['gongga','#place=gongga'],
  ['yading-village','#place=yading-village'],
  ['luorong','#group=yading&member=luorong','luorong-group'],
  ['gongga','#group=gongga&member=gongga','gongga-group'],
  ['zoige-yellow-river-bend','#group=zoige&member=zoige-yellow-river-bend&detail=1','zoige-detail']
];
const sizes=[
  [1378,900,'light',100],[1378,900,'dark',100],[390,844,'light',100],[390,844,'dark',100],
  [320,633,'light',150],[320,633,'dark',200],[568,320,'light',150],[568,320,'dark',200],
  [844,390,'dark',150],[844,390,'light',200]
];

async function verify(browser,[width,height,colorScheme,font]){
  const mobile=width<=760||height<=500;
  const page=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,
    colorScheme,reducedMotion:'reduce',serviceWorkers:'block'});
  page.setDefaultTimeout(15000);
  const prefix=directory+'/'+[width,colorScheme,font].join('-');
  const errors=[],requests=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.context().route('**/*',route=>{
    const request=route.request(),url=new URL(request.url());
    if(url.origin===base.origin||!url.protocol.startsWith('http'))return route.continue();
    requests.push([url.href,request.resourceType(),request.headers().referer]);
    return route.fulfill({contentType:'text/html',body:'<!doctype html><title>Local publisher fixture</title>'});
  });
  const panel='#ha-reading-panel',sheet=page.locator(panel),album=sheet.locator('.photo-pair');
  const hero=album.locator('img'),left=album.locator(':scope > button:first-child');
  const right=album.locator('a[data-reader],.second-photo');
  const activate=n=>mobile?n.tap():n.click();
  const focused=n=>n.evaluate(el=>el===document.activeElement);
  const view=()=>sheet.evaluate(el=>({scroll:el.scrollTop,depth:history.state.atlas.depth}));
  let count=0,expected=0;
  try{
    for(const [id,hash,name=id] of examples){
      const second=photos[id+'--second'],other=second||originals[id].find(photo=>photo.pair);
      const first=photos[id]||photos[id+'-view'];
      const path=prefix+'-'+name;
      await page.goto(new URL(hash,base).href,{waitUntil:'domcontentloaded'});
      const root=page.locator('#hengduan-atlas:not([data-atlas-loading])');
      await root.waitFor();
      if(font!==100)await page.addStyleTag({content:'html{font-size:'+font+'%!important}'});
      const reading=page.locator('button[data-mobile-view=reading]');
      if(mobile&&await reading.getAttribute('aria-pressed')!=='true')await activate(reading);
      await checkImageDecode(hero,10000);
      assert.equal(await root.getAttribute('data-theme'),colorScheme);
      assert.equal(await album.count(),1);
      assert.equal(await album.locator('.shot-label').count(),2);
      assert.equal(await hero.getAttribute('alt'),first.alt);
      const location=page.url();
      for(const [index,button] of [left,right].entries()){
        assert.equal(await button.locator('.shot-label strong').textContent(),other.pair[index]);
        assert.equal(await button.locator('.shot-label em').textContent(),index&&!second?'原站照片':'图集大图');
        assert.ok((await button.getAttribute('aria-label')).startsWith('0'+(index+1)+' '+other.pair[index]));
        assert.equal(await button.getAttribute('aria-haspopup'),'dialog');
      }
      async function layout(){
        const metrics=await album.evaluate((album)=>{
          const [a,b]=Array.from(album.querySelectorAll('.shot-label'));
          const panel=album.closest('#ha-reading-panel'),host=panel.getBoundingClientRect();
          const rect=n=>n.getBoundingClientRect();
          const x=rect(a),y=rect(b),z=rect(album.querySelector('img'));
          const css=n=>getComputedStyle(n.querySelector('strong'));
          const hit=n=>{
            const box=rect(n);
            const action=n.closest('a,button');
            return box.top>=host.top-1&&box.bottom<=host.bottom+1&&box.height>=44&&
              action.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2));
          };
          const groupActions=panel.querySelectorAll('[data-group-reset]:not([hidden]),[data-group-direction]:not([hidden])');
          return {equal:Math.abs(x.width-y.width)<1&&Math.abs(x.height-y.height)<1&&
              Math.abs(x.right-y.left)<1&&Math.abs(x.y-y.y)<1&&x.height>=44&&
              css(a).fontSize===css(b).fontSize&&css(a).fontWeight===css(b).fontWeight,
            fits:[panel,a,b,...album.querySelectorAll('.shot-label *')].every(n=>n.scrollWidth<=n.clientWidth+1),
            beforeCredit:y.bottom<=rect(album.querySelector('figcaption')).top+1,
            above:y.bottom<=z.top+1,below:y.top>=z.bottom-1,
            onScreen:[a,b,...groupActions].every(hit)};
        });
        const half=await root.getAttribute('data-sheet')==='half';
        assert.ok(metrics.equal&&metrics.fits&&metrics.beforeCredit,JSON.stringify(metrics));
        assert.ok(half?metrics.above:metrics.below,JSON.stringify(metrics));
        if(half)assert.ok(metrics.onScreen,'Show both choices and any group controls on arrival at '+hash);
      }
      await layout();
      assert.equal(requests.length,expected,'Unexpected publisher prefetch');
      await sheet.screenshot({path:path+'.png'});
      const open=async(index,method)=>{
        const button=index?right:left,photo=index?other:first;
        const publisher=index&&!second;
        const dialog=page.locator(publisher?'#ha-source':'#ha-media');
        const verifyPhoto=async()=>{
          await dialog.waitFor();
          assert.equal(page.url(),location);
          assert.equal(await page.locator('#ha-media[open],#ha-source[open]').count(),1);
          if(publisher){
            const frame=dialog.locator('iframe');
            assert.equal(await frame.getAttribute('src'),new URL(photo.url).href);
            await page.frameLocator('#ha-source iframe').locator('title').waitFor({state:'attached'});
            const copy=await dialog.locator('#ha-source-caption').innerText();
            assert.ok(copy.includes(photo.title)&&copy.includes(photo.source)&&copy.includes(photo.takenOn));
            assert.deepEqual(requests[expected++],[photo.url.split('#')[0],'document',undefined]);
          }else{
            await checkImageDecode(dialog.locator('img'),10000);
            assert.equal(await dialog.locator('img').getAttribute('alt'),photo.alt);
            assert.equal(await dialog.locator('.media-subject').textContent(),photo.caption);
            assert.equal(await dialog.locator('.media-link').getAttribute('href'),photo.url);
            assert.equal(await dialog.locator('.media-license').getAttribute('href'),photo.licenseUrl);
          }
          assert.equal(requests.length,expected,'Unexpected request while opening image');
          count++;
        };
        let before;
        if(method==='keyboard'){
          await left.focus();
          await page.keyboard.press('Tab');
          assert.ok(await focused(right),'Tab must reach the second image before the credit');
          assert.ok(await right.evaluate(el=>el.matches(':focus-visible')));
          before=await view();
          await page.keyboard.press('Enter');
        }else{
          before=await pressFrom(method==='image'?hero:button.locator('.shot-label'),mobile,panel);
        }
        await verifyPhoto();
        if(index&&second&&name==='luorong'&&method==='label'&&!await root.evaluate(el=>el.dataset.sheet==='full')){
          await page.screenshot({path:path+'-second.png'});
        }
        if(method==='keyboard')await page.keyboard.press('Escape');
        else if(method==='image')await page.goBack();
        else await activate(publisher?dialog.locator('button'):dialog.getByRole('button',{name:'关闭大图',exact:true}));
        const restored=async()=>{
          await dialog.waitFor({state:'hidden'});
          await page.waitForFunction(()=>!history.state?.atlas?.media&&!history.state?.atlas?.sourcePage);
          assert.equal(page.url(),location);
          assert.equal(await page.locator('#ha-source iframe').count(),0);
          assert.ok(await focused(button),'Focus on the original photo choice after closing');
          const now=await view();
          assert.equal(now.depth,before.depth);
          assert.ok(Math.abs(now.scroll-before.scroll)<=1,JSON.stringify({before,now}));
        };
        await restored();
        if(method==='image'){
          await page.goForward();
          await verifyPhoto();
          await page.goBack();
          await restored();
        }
      };
      await open(0,'label');
      await open(1,'label');
      if(mobile){
        await activate(sheet.locator('.sheet-handle'));
        await page.locator('#hengduan-atlas[data-sheet=full]').waitFor();
        await layout();
        if(['lenggacuo','luorong'].includes(name))await sheet.screenshot({path:path+'-full.png'});
        await open(1,'label');
      }else await open(1,'keyboard');
      await open(0,'image');
      if(mobile&&hash.startsWith('#group=')&&!hash.includes('&detail')){
        await activate(sheet.locator('.sheet-handle'));
        await page.locator('#hengduan-atlas[data-sheet=half]').waitFor();
        if(id==='lengga'){
          await activate(sheet.locator('[data-group-direction]'));
          await page.waitForFunction(()=>history.state.atlas.map.groupDirection===false);
          if(await reading.getAttribute('aria-pressed')!=='true')await activate(reading);
          await layout();
        }
        await activate(sheet.locator('[data-group-reset]'));
        await page.waitForFunction(group=>history.state.atlas.map.group===group&&!history.state.atlas.map.groupMember,
          new URLSearchParams(hash.slice(1)).get('group'));
      }
      assert.deepEqual(errors,[],id);
    }
    assert.equal(count,examples.length*5);
    console.log('PASS',width,height,colorScheme,font,examples.length,'entrances',count,'opens',expected,'local document requests');
  }catch(error){
    console.error(prefix,page.url(),await view().catch(()=>null));
    await page.screenshot({path:prefix+'-error.png',timeout:5000}).catch(()=>{});
    throw error;
  }finally{await page.close()}
}
(async()=>{
  fs.mkdirSync(directory,{recursive:true});
  const browser=await launchAtlasBrowser();
  try{
    for(const size of sizes)await checkViewport(browser,size[0],()=>verify(browser,size));
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
