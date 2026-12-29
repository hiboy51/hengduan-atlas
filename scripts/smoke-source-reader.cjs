// Use inert local documents for every routine test. No publisher requests.
const assert=require('node:assert/strict');
const {EventEmitter,once}=require('node:events');
const fs=require('node:fs');
const {checkWebArgs}=require('./atlas-web.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pressFrom,checkViewport}=require('./check-interaction.cjs');
const base=checkWebArgs(process.argv.slice(2),['--2d']);
const origin=new URL(base).origin;
const flat=process.argv.includes('--2d');
const dir=process.env.ATLAS_READER_OUTPUT||'dist/source-reader/'+(flat?'2d':'webgl');
const pages=require('../content/source-reader.json');
fs.mkdirSync(dir,{recursive:true});
const scenarios=[
  [390,844,'light'],[1378,900,'dark'],[320,633,'dark'],[1280,900,'light'],[667,320,'light']
];
const expectedViews=['390x844-light','1378x900-dark','320x633-dark','1280x900-light','667x320-light'];
const viewName=([w,h,theme])=>w+'x'+h+'-'+theme;
const extraRoutes=['#group=xindu&member=ge-di-la-mu','#topic=crafts&article=xiaojin-stitches',
  '#topic=ranges&article=mountain-stations','#place=yubeng-ice-lake','#place=bomi',
  '#place=jinsha-bend','#place=pearl','#place=letong','#place=yading-village',
  '#place=honghaizi','#group=road-s434&member=honghaizi',
  '#place=yulongcuo','#group=road-g317&member=yulongcuo'];
assert.deepEqual(scenarios.map(viewName),expectedViews);
async function test(browser,[width,height,theme]){
  const mobile=width<760;
  const extended=width===390||width===1378;
  const large=width===320||width===667;
  const expectedExtra=['390x844-light','1378x900-dark'].includes(viewName([width,height,theme]));
  assert.equal(extended,expectedExtra,width+' extended route coverage');
  const visited=[],clicked=[];
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',
    colorScheme:theme,reducedMotion:'reduce'});
  ctx.setDefaultTimeout(23000);
  const page=await ctx.newPage();
  if(flat)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args)};
  });
  const get=q=>page.locator(q),pressFrame=loc=>mobile?loc.tap():loc.click();
  const press=loc=>pressFrom(loc,mobile,'#ha-reading-panel');
  const dialog=get('#ha-source'),frame=dialog.locator('iframe'),close=dialog.locator('button');
  const original=dialog.locator('a'),caption=get('#ha-source-caption');
  const requests=[],errors=[],events=new EventEmitter();
  let pending,mode='document';
  page.on('pageerror',e=>errors.push(e.message));
  await ctx.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(url.origin===origin||!/^https?:$/.test(url.protocol))return route.continue();
    requests.push([url.href,req.headers().referer,req.headers().cookie,req.resourceType()]);
    if(mode==='pending'){
      await new Promise(resolve=>{
        const timer=setTimeout(()=>{errors.push('Pending document not released within 30s');resolve()},30000);
        pending=()=>{clearTimeout(timer);resolve()};
        events.emit('pending');
      });
      return route.abort();
    }
    if(mode==='fail')return route.abort();
    const headers=mode==='denied'?{'X-Frame-Options':'DENY'}:{};
    return route.fulfill({headers,contentType:'text/html;charset=UTF-8',body:
      '<!DOCTYPE html><html lang="zh-CN"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<title>测试用原文</title><style>body{font:16px system-ui;margin:20px;color:#29332e;background:#fff}'+
      'article{height:130vh}header{border-bottom:1px solid #bdc7c4;padding-bottom:12px}</style>'+
      '<article><header>本地测试页</header><h1>原文</h1><p>在这里滚动阅读。</p>'+
      '<a href="/following">下一页</a></article><h2 id="post-11476">正文</h2>'+
      '<h2 id="toc6">章节</h2><footer id="attachment_24586">'+
      (url.pathname==='/following'?'子页已打开':'文末')+'</footer>'+
      '<script>document.body.dataset.script="executed"</script></html>'});
  });
  const enter=async(hash,terrain,core='',station='')=>{
    await page.goto(base+hash,{waitUntil:'domcontentloaded',timeout:50000});
    await get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(flat?'relief':'webgl')+']').waitFor({timeout:60000});
    if(large)await page.addStyleTag({content:'html{font-size:150%!important}'});
    // The reading pane may appear before the HD tile. Check the rendered
    // destination, including empty layers where the viewpoint has no core.
    assert.ok(terrain,hash);
    const layers={terrain,imagery:flat?'':terrain,core:flat?'':core,stationImagery:flat?'':station};
    if(!flat)layers.modelBlend='0.000';
    await page.waitForFunction(({hash,layers})=>{
      const map=document.querySelector('#ha-scene>canvas')?.dataset;
      return location.hash===hash&&history.state?.atlas?.route===hash&&
        Object.entries(layers).every(([key,value])=>map?.[key]===value);
    },{hash,layers},{timeout:30000}).catch(async error=>{
      console.error('Layer timeout',hash,layers,await get('#ha-scene>canvas').evaluate(c=>({...c.dataset})));
      throw error;
    });
    console.log(width,hash,JSON.stringify(layers));
    if(hash.startsWith('#topic='))await get('#ha-column-view').waitFor();
    else{
      if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await press(get('button[data-mobile-view=reading]'));
      await get('#ha-reading-panel').waitFor();
      if(hash.startsWith('#group='))assert.equal(await get('details.group-references').evaluate(el=>el.open),false);
    }
    assert.equal(await get('iframe').count(),0);
    assert.equal(await dialog.isVisible(),false);
    visited.push(new URL(page.url()).hash);
  };
  // Keep the withdrawn routes pinned even when the new catalogue no longer
  // reports any pictures there. An ordinary link is also a regression.
  const withdrawn=async(host,empty=false)=>{
    const panel=get(visited.at(-1).startsWith('#topic=')?'#ha-column-view':'#ha-reading-panel');
    assert.equal(await panel.locator('a[href*="'+host+'"]').count(),0,host);
    assert.equal(await panel.locator('.external-photo-list:not(:has(a))').count(),0,host);
    if(empty)assert.equal(await panel.locator('.external-photo-list,a[data-reader]').count(),0,host);
  };
  const snapshot=()=>page.evaluate(()=>{
    const state=history.state.atlas,scene=document.querySelector('#ha-scene>canvas');
    const {core,terrain,imagery,stationImagery}=scene.dataset;
    const {place,group,groupMember}=state.map;
    return {hash:location.hash,depth:state.depth,place,group,groupMember,core,terrain,imagery,stationImagery,
      reading:document.querySelector('#ha-reading-panel').scrollTop,
      article:document.querySelector('#ha-column-view').scrollTop,
      groupOpen:!!document.querySelector('details.group-references[open]')};
  });
  const depart=async link=>{
    const state=await snapshot(),article=state.hash.startsWith('#topic=');
    const {scroll,depth}=await pressFrom(link,mobile,article?'#ha-column-view':'#ha-reading-panel');
    assert.equal(depth,state.depth);
    clicked.push(new URL(await link.getAttribute('href')).hostname);
    state[article?'article':'reading']=scroll;
    return state;
  };
  const outside=async link=>{
    const href=new URL(await link.getAttribute('href')).href,count=requests.length;
    const [tab,from]=await Promise.all([ctx.waitForEvent('page'),depart(link)]);
    await tab.waitForLoadState('domcontentloaded');
    assert.equal(tab.url(),href);
    assert.equal(await tab.evaluate(()=>window.opener===null),true);
    await tab.close();
    assert.deepEqual(requests.slice(count),[[href.split('#')[0],undefined,undefined,'document']]);
    assert.equal(await dialog.isVisible(),false);
    assert.equal(await frame.count(),0);
    assert.equal(await page.evaluate(()=>history.state.atlas.sourcePage),undefined);
    assert.deepEqual(await snapshot(),from);
  };
  let before,url,el,copy,sequence=0;
  const start=async(host,expect='document',section=0)=>{
    const scope=section?'#ha-column-section-'+section+' ':'';
    el=get(scope+'.external-photo-list a[href*="'+host+'"]:visible');
    await el.waitFor();
    await el.evaluate(link=>link.scrollIntoView({block:'center',behavior:'instant'}));
    assert.equal(await el.getAttribute('aria-haspopup'),'dialog');
    const raw=await el.getAttribute('href'),documentInfo=pages[raw];
    assert.ok(documentInfo);
    // Only the document request loses the fragment. History, iframe and
    // original-link targets must retain the selected photograph.
    url=new URL(raw).href;
    const kind='原文照片';
    assert.ok(await el.evaluate(n=>n.closest('.reader-photos')&&!n.closest('details,#ha-column-source')&&
      !!n.closest('#ha-place-facts,.column-section')));
    assert.ok((await el.getAttribute('aria-label')).endsWith('（弹窗看原文照片）'));
    const title=await el.evaluate(n=>n.firstElementChild.textContent);
    copy=title+await el.locator('small').textContent();
    if(section)assert.equal(await el.locator('small').getAttribute('data-section'),String(section));
    const count=requests.length;
    mode=expect;
    if(expect==='pending'){
      [,before]=await Promise.all([once(events,'pending',{signal:AbortSignal.timeout(23000)}),depart(el)]);
    }else before=await depart(el);
    await dialog.waitFor();
    assert.equal(await dialog.getAttribute('aria-label'),'阅读'+kind);
    assert.ok((await dialog.locator('p').textContent()).includes(kind));
    assert.equal(await page.evaluate(()=>history.state.atlas.sourcePage?.url),url);
    assert.equal(await caption.textContent(),copy);
    assert.equal(await original.getAttribute('href'),url);
    assert.equal(await original.getAttribute('target'),'_blank');
    assert.equal(await original.getAttribute('rel'),'noopener noreferrer');
    assert.deepEqual(await dialog.locator('header span').textContent(),new URL(url).hostname);
    if(expect==='offline'){
      assert.equal(await frame.count(),0);
      assert.match(await dialog.locator('p').innerText(),/离线/);
      assert.equal(requests.length,count);return;
    }
    assert.equal(await frame.getAttribute('src'),url);
    assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer');
    assert.equal(await frame.getAttribute('sandbox'),documentInfo.mode==='gallery'?'allow-scripts':'');
    assert.equal(await frame.getAttribute('credentialless'),'');
    assert.equal(await frame.getAttribute('title'),kind+' · '+title);
    if(expect==='pending'){
      assert.equal(typeof pending,'function');
      assert.equal(await dialog.locator('p').isVisible(),true);
      assert.deepEqual(requests.slice(count),[[url.split('#')[0],undefined,undefined,'document']]);
      return;
    }
    await dialog.locator('p').waitFor({state:'hidden'});
    assert.deepEqual(requests.slice(count),[[url.split('#')[0],undefined,undefined,'document']]);
    if(expect==='document'){
      const article=page.frameLocator('#ha-source iframe');
      await article.getByText('在这里滚动阅读。').waitFor();
      assert.equal(await article.locator('body').getAttribute('data-script'),documentInfo.mode==='gallery'?'executed':null);
      const boxes=await dialog.evaluate(d=>[d,d.querySelector('header'),d.querySelector('a'),d.querySelector('button'),
        d.querySelector('.source-stage > iframe'),d.querySelector('#ha-source-caption'),d.querySelector('.source-stage')].map(n=>{
          const r=n.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom,r.width,r.height,n.scrollWidth-n.clientWidth];
        }));
      // The stage clips the pre-transform iframe layout box. Validate the
      // painted document against its container, including on short screens.
      const [left,top,right,bottom]=boxes[4],[x0,y0,x1,y1]=boxes[6];
      assert.ok(left>=x0-1&&right<=x1+1&&Math.abs(top-y0)<=1&&Math.abs(bottom-y1)<=1,JSON.stringify(boxes));
      for(const [x,y,r,b,w,h,over] of boxes.slice(0,6)){
        assert.ok(x>=-1&&y>=-1&&r<=width+1&&b<=height+1&&w>0&&h>0&&over<=1,JSON.stringify(boxes));
      }
      assert.ok(boxes[2][5]>=44&&boxes[3][5]>=44&&boxes[3][4]>=44&&boxes[4][5]>=height*.43,JSON.stringify(boxes));
      assert.equal(await close.evaluate(n=>n===document.activeElement),true);
      await page.screenshot({path:dir+'/'+width+'-'+theme+'-'+(++sequence)+'-'+host+'.jpg'});
    }
  };
  const restored=async()=>{
    await dialog.waitFor({state:'hidden'});
    assert.equal(await frame.count(),0);
    assert.equal(await page.evaluate(()=>history.state.atlas.sourcePage),undefined);
    assert.deepEqual(await snapshot(),before);
    assert.equal(await el.evaluate(a=>a===document.activeElement),true);
  };
  const checkCredit=async()=>{
    const credit=caption.locator('small');
    assert.match(await credit.innerText(),/冯赣勇 · 中華時報 China Times/);
    const clipped=await credit.evaluate(n=>{
      const box=n.parentElement;
      return n.getBoundingClientRect().bottom>box.getBoundingClientRect().top+box.clientHeight+1;
    });
    if(clipped){
      const box=await caption.boundingBox(),cdp=await ctx.newCDPSession(page);
      const x=box.x+box.width/2;
      try{
        for(let i=0;i<=8;i++){
          const y=box.y+box.height-6-i*(box.height-12)/8;
          await cdp.send('Input.dispatchTouchEvent',{type:i?'touchMove':'touchStart',touchPoints:[{x,y}]});
        }
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      }finally{await cdp.detach()}
    }
    await page.waitForFunction(clipped=>{
      const box=document.querySelector('#ha-source-caption'),credit=box.querySelector('small');
      const top=box.getBoundingClientRect().top,r=credit.getBoundingClientRect();
      return (!clipped||box.scrollTop>0)&&r.height>0&&r.top>=top-1&&r.bottom<=top+box.clientHeight+1&&
        credit.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    },clipped,{timeout:5000});
    assert.ok(await close.evaluate(button=>{
      const r=button.getBoundingClientRect();
      return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&
        button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }),'Close cannot be reached after reading the credit');
    console.log(width,'150% caption scroll',await caption.evaluate(n=>n.scrollTop));
    await page.screenshot({path:dir+'/'+width+'-'+theme+'-credit.jpg'});
  };
  try{
    await enter('#place=ge-di-la-mu','close-yala','','close-xindu');
    assert.equal(requests.length,0);
    assert.equal(await get('a[href*="scph.cn/media/"]').count(),0);
    await start('nightchina.net');
    assert.ok(url.startsWith('https://nightchina.net/2026/06/20/'));
    assert.equal(new URL(url).hash,'#post-15575');
    assert.equal(pages[url].mode,'page');
    assert.equal(await el.getAttribute('data-reader'),'page');
    assert.match(await el.evaluate(n=>getComputedStyle(n,'::before').content),/看原文照片/);
    assert.match(copy,/格底拉姆草地上的灯塔与帐篷.*地点照 · 锦鲤 · 夜空中国 · 2023-06-20/);
    assert.match(await original.textContent(),/在原站打开/);
    assert.equal(await dialog.locator('img').count(),0);
    await press(close);await restored();
    await start('nightchina.net');
    await page.keyboard.press('Escape');await restored();
    await page.goForward();await dialog.waitFor();
    assert.equal(await frame.getAttribute('src'),url);
    // The publisher owns keystrokes inside its document. Verify browser Back
    // with the focus there and Escape with focus in the atlas controls.
    await pressFrame(page.frameLocator('#ha-source iframe').getByText('在这里滚动阅读。'));
    assert.ok(await frame.evaluate(f=>f===document.activeElement));
    await page.goBack();await restored();
    await start('nightchina.net','pending');
    await press(close);await restored();pending();pending=undefined;
    await start('nightchina.net','denied');await press(close);await restored();
    await start('nightchina.net','fail');await press(close);await restored();
    await ctx.setOffline(true);
    await start('nightchina.net','offline');await press(close);await restored();
    await ctx.setOffline(false);
    await start('nightchina.net');
    const [publisher]=await Promise.all([ctx.waitForEvent('page'),press(original)]);
    await publisher.waitForLoadState('domcontentloaded');
    assert.equal(publisher.url(),url);
    assert.equal(await publisher.evaluate(()=>window.opener===null),true);
    await publisher.close();await press(close);await restored();
    await start('nightchina.net');
    await pressFrame(page.frameLocator('#ha-source iframe').getByText('下一页'));
    await page.frameLocator('#ha-source iframe').getByText('子页已打开').waitFor();
    await page.waitForFunction(()=>document.activeElement?.tagName==='IFRAME');
    await press(close);await restored();
    if(extended){
      await enter('#group=xindu&member=ge-di-la-mu','close-xindu-group');
      await start('nightchina.net');assert.equal(before.groupOpen,false);
      await page.goBack();await restored();
      await press(get('details.group-references summary'));
      await start('nightchina.net');assert.equal(before.groupOpen,true);
      await press(close);await restored();
      await enter('#topic=crafts&article=xiaojin-stitches','close-xiaojin','core-xiaojin');
      await withdrawn('scjyxw.com');
      assert.equal(await get('#ha-column-view .reader-photos').count(),0);
      assert.equal(await get('#ha-column-source a[href*="mkszyxy.lsnu.edu.cn"] small[data-section="2"]').count(),1);
      await enter('#topic=ranges&article=mountain-stations','close-gongga-group');
      for(const [section,id,credit] of [[1,13104,/雅哈垭口.*观景照.*子夜/],[3,13497,/云绕雅拉.*观景照.*钟锐恒/]]){
        await start('nightchina.net','document',section);
        assert.equal(new URL(url).hash,'#post-'+id);
        assert.match(copy,credit);
        await press(close);await restored();
      }
      await enter('#place=yubeng-ice-lake','close-meili','core-yubeng-ice-lake');
      await withdrawn('sourcexu.com',true);
      await enter('#place=bomi','close-bomi','core-bomi');
      await start('www.cthks.com');assert.match(copy,/正文第 1 图.*冯赣勇/);
      const gallery=page.frameLocator('#ha-source iframe');
      await pressFrame(gallery.getByText('下一页'));
      await gallery.getByText('子页已打开').waitFor();
      assert.equal(await gallery.locator('body').getAttribute('data-script'),'executed');
      assert.equal(await frame.getAttribute('sandbox'),'allow-scripts');
      assert.equal(await original.getAttribute('href'),url);
      assert.deepEqual(requests.at(-1),[new URL('/following',url).href,undefined,undefined,'document']);
      await press(close);await restored();
      await enter('#place=jinsha-bend','close-benzilan','core-jinsha-bend');
      const firstBend=get('.external-photo-list a:visible').first();
      assert.equal(new URL(await firstBend.getAttribute('href')).hash,'#attachment_37550');
      assert.equal(await firstBend.getAttribute('aria-haspopup'),'dialog');
      assert.match(await firstBend.textContent(),/正文第 1 图.*CY 游记/);
      await withdrawn('cthks.com');
      await start('chekyang.com');assert.match(copy,/正文第 1 图.*CY 游记/);
      const end=page.frameLocator('#ha-source iframe').getByText('文末');
      await end.scrollIntoViewIfNeeded();
      assert.ok(await end.evaluate(n=>scrollY>0&&n.getBoundingClientRect().bottom<=innerHeight+1));
      await press(close);await restored();
      await enter('#place=pearl','close-yading','core-pearl');
      await withdrawn('saihate-travel.com');
      await start('jaiktravelblog.com');assert.match(copy,/第 41 图.*jaikyong/i);
      assert.equal(new URL(url).hash,'#attachment_24586');
      await page.frameLocator('#ha-source iframe').locator('#attachment_24586:target').waitFor();
      assert.ok(await end.evaluate(n=>scrollY>0&&n.getBoundingClientRect().bottom<=innerHeight+1));
      await press(close);await restored();
      await enter('#place=letong','close-litang','core-letong');
      await start('saihate-travel.com');assert.match(copy,/「仁康古街」第 1 图.*最果て放浪記/);
      assert.equal(new URL(url).hash,'#toc6');
      await page.frameLocator('#ha-source iframe').locator('#toc6:target').waitFor();
      assert.ok(await end.evaluate(n=>scrollY>0&&n.getBoundingClientRect().bottom<=innerHeight+1));
      await press(close);await restored();
      await enter('#place=yading-village','close-yading','core-yading-village');
      const mixed=get('#ha-reading-panel figure .reader-photos a[data-reader]');
      assert.ok(await mixed.locator('.shot-label').isVisible());
      await start('nightchina.net');
      assert.equal(new URL(url).hash,'#post-11891');
      assert.match(copy,/亚丁村.*地点照.*子夜/);
      await press(close);await restored();
      await enter('#place=honghaizi','close-muge','core-honghaizi');
      await withdrawn('decision01.com',true);
      await enter('#group=road-s434&member=honghaizi',flat?'regional':'close-road-s434');
      await withdrawn('decision01.com',true);
      for(const group of [false,true]){
        if(group)await enter('#group=road-g317&member=yulongcuo',flat?'regional':'close-road-g317');
        else await enter('#place=yulongcuo','close-chola','core-yulongcuo');
        const links=get('#ha-reading-panel .external-photo-list a');
        assert.equal(await links.count(),1);
        assert.equal(await links.first().getAttribute('data-reader'),'page');
        assert.match(await links.first().evaluate(n=>getComputedStyle(n,'::before').content),/看原文照片/);
        await start('nightchina.net');
        assert.match(copy,/新路海.*气辉与银河.*Lafa拉法.*2023-05-24/);
        assert.equal(new URL(url).hash,'#post-11476');
        await page.frameLocator('#ha-source iframe').locator('h2:target').waitFor();
        if(group)assert.equal(before.groupOpen,false);
        await press(close);await restored();
      }
    }
    await enter('#place=erdaoqiao','close-lixiao','core-erdaoqiao');
    assert.equal(await get('#ha-reading-panel .external-photo-list').count(),0);
    await enter('#place=honghaizi','close-muge','core-honghaizi');
    await withdrawn('decision01.com',true);
    await enter('#place=bomi','close-bomi','core-bomi');
    await start('www.cthks.com');assert.match(copy,/波密县城.*正文第 1 图.*冯赣勇.*2023-09-20/);
    assert.equal(await el.getAttribute('data-reader'),'gallery');
    assert.equal(new URL(url).hash,'#post-161330');
    assert.match(await original.textContent(),/在原站打开/);
    if(large)await checkCredit();
    await press(close);await restored();
    if(!mobile){
      await page.keyboard.down('ControlOrMeta');
      try{await outside(el)}finally{await page.keyboard.up('ControlOrMeta')}
    }
    const previous=requests.length;
    await enter('#place=daerpu','close-lixiao','core-daerpu');
    assert.equal(requests.length,previous,'Unexpected publisher request before click');
    const restricted=get('.external-photo-list a[href="https://cbgc.scol.com.cn/news/8255481"]:visible');
    assert.equal(await restricted.getAttribute('aria-haspopup'),null);
    assert.equal(await restricted.getAttribute('data-reader'),null);
    assert.match(await restricted.getAttribute('aria-label'),/新标签页打开/);
    assert.match(await restricted.textContent(),/大二普.*正文第 8 图.*廖辉、江澜 · C视觉 · 2026-12-21/);
    await outside(restricted);
    assert.deepEqual(visited,['#place=ge-di-la-mu',...(expectedExtra?extraRoutes:[]),
      '#place=erdaoqiao','#place=honghaizi','#place=bomi','#place=daerpu']);
    const more=['nightchina.net','nightchina.net','nightchina.net','nightchina.net','www.cthks.com',
      'www.chekyang.com','www.jaiktravelblog.com','saihate-travel.com','nightchina.net','nightchina.net','nightchina.net'];
    assert.deepEqual(clicked,[...Array(8).fill('nightchina.net'),...(expectedExtra?more:[]),
      'www.cthks.com',...(mobile?[]:['www.cthks.com']),'cbgc.scol.com.cn']);
    assert.equal(requests.length,12+(expectedExtra?12:0)+(mobile?0:1),'Missing or repeated fixture navigation');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,theme,requests.length,'fixture requests',visited.length,'routes',clicked.length,'source link clicks');
  }catch(e){
    console.error('Failure at',width,page.url(),mode,await snapshot().catch(()=>null),errors,requests.slice(-2));
    await page.screenshot({path:dir+'/failed-'+width+'.jpg',timeout:5000}).catch(()=>{});
    throw e;
  }finally{pending?.();await ctx.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  const completed=[];
  try{
    for(const s of scenarios){
      await checkViewport(browser,s[0],()=>test(browser,s),180000);
      completed.push(viewName(s));
    }
    assert.deepEqual(completed,expectedViews);
  }
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
