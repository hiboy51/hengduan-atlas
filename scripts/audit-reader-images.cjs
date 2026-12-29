// Observe the publisher's landing in the real atlas. Nothing here sends input
// to a publisher, changes its DOM, fetches an image, or authorizes a URL.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pressFrom,checkViewport}=require('./check-interaction.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

// WordPress may select a different size of the same file from srcset.
function photoKey(name){
  return name.replace(/-\d+x\d+(?=\.[^.]+$)/,'');
}
async function observe(dialog,row){
  const iframe=dialog.locator('iframe'),element=await iframe.elementHandle({timeout:8000});
  const frame=await element.contentFrame();
  await frame.waitForURL(u=>u.protocol==='https:',{waitUntil:'domcontentloaded',timeout:30000});
  const anchor=decodeURIComponent(new URL(row.url).hash.slice(1));
  const start=Date.now();
  let previous,stableSince,latest;
  do{
    const frameBox=await iframe.boundingBox();
    const bounds=await iframe.evaluate(el=>{
      const r=el.getBoundingClientRect(),stage=el.parentElement.getBoundingClientRect();
      const visible=r.left>=stage.left-1&&r.right<=stage.right+1&&r.top>=stage.top-1&&r.bottom<=stage.bottom+1&&
        r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=innerHeight+1;
      for(let i=0;i<7;i++)for(let j=0;j<7;j++){
        if(document.elementFromPoint(r.x+r.width*(i+.5)/7,r.y+r.height*(j+.5)/7)!==el)return false;
      }
      return visible;
    });
    const sample=await frame.evaluate(({selector,section,positions,anchor})=>{
      const target=document.getElementById(anchor);
      let items=Array.from(document.querySelectorAll(selector));
      if(section)items=items.filter(img=>target&&(target.compareDocumentPosition(img)&4));
      return {view:[innerWidth,innerHeight],anchorY:target?Math.round(target.getBoundingClientRect().top):null,
        images:positions.map(i=>{
          const img=items[i-1];
          if(!(img instanceof HTMLImageElement))return null;
          const b=img.getBoundingClientRect();
          const w=Math.max(0,Math.min(innerWidth,b.right)-Math.max(0,b.left));
          const h=Math.max(0,Math.min(innerHeight,b.bottom)-Math.max(0,b.top));
          let clear=img.complete&&getComputedStyle(img).visibility==='visible',hits=0;
          for(let p=img;p;p=p.parentElement)clear=clear&&Number(getComputedStyle(p).opacity)>=.99;
          for(let x=0;x<7;x++)for(let y=0;y<7;y++){
            if(document.elementFromPoint(b.x+b.width*(x+.5)/7,b.y+b.height*(y+.5)/7)===img)hits++;
          }
          return {file:img.currentSrc.startsWith('https:')?img.currentSrc.split('?')[0].split('/').pop():'',
            decoded:[img.naturalWidth,img.naturalHeight],box:[b.x,b.y,b.width,b.height].map(Math.round),
            visible:[w,h].map(Math.round),hits,clear};
        })};
    },{selector:row.selector,section:row.section,positions:row.positions,anchor});
    const {view,images}=sample;
    const scale=frameBox?Math.min(frameBox.width/view[0],frameBox.height/view[1]):0;
    const ready=bounds&&images.every((p,i)=>p&&p.clear&&p.hits===49&&p.decoded.every(n=>n>100)&&
      photoKey(p.file)===photoKey(row.files[i])&&p.visible[0]*scale>=140&&p.visible[1]*scale>=80&&
      p.visible.every((n,j)=>n>=p.box[j+2]-1));
    const stamp=ready?JSON.stringify(sample):'';
    if(!ready||stamp!==previous)stableSince=Date.now();
    previous=stamp;
    latest={...sample,scale:+scale.toFixed(3),unobstructed:bounds,ms:Date.now()-start};
    if(ready&&Date.now()-stableSince>=1000&&latest.ms>=1800)return {...latest,passed:true};
    await delay(300);
  }while(Date.now()-start<18000);
  return {...latest,passed:false};
}

async function check(browser,base,row,use,width,height,font=100){
  let result;
  await checkViewport(browser,width,async()=>{
    result=await visit(browser,base,row,use,width,height,font);
  },150000);
  return result;
}
async function visit(browser,base,row,use,width,height,font){
  const mobile=width<=760||height<500,context=await browser.newContext({viewport:{width,height},hasTouch:mobile,
    isMobile:mobile,locale:'zh-CN',reducedMotion:'reduce',serviceWorkers:'block'});
  context.setDefaultTimeout(25000);
  const page=await context.newPage(),dialog=page.locator('#ha-source');
  const panel=use.entry.startsWith('#topic=')?'#ha-column-view':'#ha-reading-panel';
  const results=[];
  try{
    await page.goto(new URL(use.entry,base).href,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    // Emulate a larger atlas type setting without touching the original.
    if(font!==100)await page.addStyleTag({content:'html{font-size:'+font+'%!important}'});
    if(mobile&&panel==='#ha-reading-panel'&&!await page.locator('#ha-map-view[data-mobile-view=reading]').count()){
      await page.locator('button[data-mobile-view=reading]').tap();
    }
    const section=use.use.match(/^use\/(?:article|illustration)\/[^/]+\/(\d+)/)?.[1];
    const container=section?'#ha-column-section-'+section:panel;
    const link=page.locator(container+' a[data-reader][href="'+row.url+'"]');
    await link.first().waitFor({state:'attached'});
    assert.equal(await link.count(),1,'Missing or ambiguous photograph');
    if(!section)assert.equal(await link.getAttribute('data-reference-role'),use.use.split('/')[3].split('@')[0]);
    // One historical group URL has a place-only view parameter. The group
    // opens its directional view and emits its canonical member URL.
    const legacy=use.entry==='#group=gongga&member=yaha&view=photo';
    const target=legacy?'#group=gongga&member=yaha':use.entry;
    assert.equal(new URL(page.url()).hash,target,'Wrong atlas route');
    if(legacy)assert.deepEqual(await page.evaluate(()=>{
      const {group,groupMember,groupDetail,groupDirection}=history.state.atlas.map;
      return [group,groupMember,groupDetail,groupDirection];
    }),['gongga','yaha',false,true]);
    for(const open of ['first','reopen']){
      const before=await pressFrom(link,mobile,panel);
      await dialog.waitFor();
      const frame=dialog.locator('iframe');
      assert.equal(await frame.getAttribute('src'),new URL(row.url).href);
      assert.equal(await frame.getAttribute('sandbox'),row.mode==='gallery'?'allow-scripts':'');
      assert.equal(await frame.getAttribute('referrerpolicy'),'no-referrer');
      assert.equal(await frame.getAttribute('credentialless'),'');
      const result=await observe(dialog,row);
      results.push({open,gestures:0,...result});
      const close=dialog.locator('button');
      if(mobile)await close.tap();else await close.click();
      await dialog.waitFor({state:'hidden'});
      await page.waitForFunction(()=>!history.state?.atlas?.sourcePage);
      assert.equal(await frame.count(),0);
      assert.equal(await link.evaluate(n=>n===document.activeElement),true,'Photo focus after close');
      const restored=await page.locator(panel).evaluate(n=>[n.scrollTop,history.state.atlas.depth]);
      assert.equal(restored[1],before.depth);
      assert.ok(Math.abs(restored[0]-before.scroll)<=1,'Photo reading position after close');
    }
    return results;
  }finally{await context.close()}
}

async function main(){
  const [flag,url,base,...extra]=process.argv.slice(2);
  const directory=path.resolve(__dirname,'../docs/material-review');
  if(flag!=='--live'||!Object.hasOwn(require('../content/source-reader.json'),url)||!base||
    !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(base)||extra.length){
    throw Error('Usage: node scripts/audit-reader-images.cjs --live "exact approved URL" "http://127.0.0.1:PORT/path/"');
  }
  let row;
  for(const name of fs.readdirSync(directory).filter(n=>/^reader-live-\d{8}[a-z]?\.json$/.test(n)).sort().reverse()){
    const {rows,additions=[]}=JSON.parse(fs.readFileSync(path.join(directory,name),'utf8'));
    row=[...rows,...additions].find(item=>item.url===url);
    if(row)break;
  }
  assert(row?.routes?.length,'No direct photo audit for this URL');
  const browser=await launchAtlasBrowser();
  try{
    for(const {entry,use} of row.routes)for(const [width,height] of [[1378,900],[390,844]]){
      const readings=await check(browser,base,row,{entry,use},width,height);
      console.log(JSON.stringify({url,entry,use,width,readings}));
      if(readings.some(r=>!r.passed))process.exitCode=1;
    }
  }finally{await browser.close()}
}
module.exports={observe,check,photoKey};
if(require.main===module)main().catch(e=>{console.error(e);process.exitCode=1});
