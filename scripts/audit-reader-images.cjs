// Reproduce one publisher check. This is a diagnostic, never a source of
// production permissions or a replacement for looking at the actual picture.
const fs=require('node:fs'),path=require('node:path');
const directory=path.resolve(__dirname,'../docs/material-review');
const {createServer}=require('node:http');
const {once}=require('node:events');
const [flag,requested,option,...extra]=process.argv.slice(2);
let row;
for(const name of fs.readdirSync(directory).filter(n=>/^reader-live-\d{8}\.json$/.test(n)).sort().reverse()){
  const {rows,additions=[]}=JSON.parse(fs.readFileSync(path.join(directory,name),'utf8'));
  row=[...rows,...additions].find(item=>item.url===requested);
  if(row)break;
}
const trial=option==='--trial-gallery'&&['caption','text'].includes(row?.mode);
const mobileVersion=option==='--blogger-mobile'&&requested==='https://lionhill2000.blogspot.com/2026/05/70p.html';
if(flag!=='--live'||!row||!requested.startsWith('https://')||extra.length||
    (option!==undefined&&!trial&&!mobileVersion)){
  console.error('Usage: node scripts/audit-reader-images.cjs --live "<one exact reviewed URL>" [--trial-gallery | --blogger-mobile]');
  process.exit(2);
}
const url=mobileVersion?requested+'?m=1':requested;
const mode=trial?'gallery':row.mode;
const server=createServer((request,response)=>{
  response.setHeader('Content-Type','text/html; charset=utf-8');
  response.end('<!doctype html><meta name="viewport" content="width=device-width">'+
    '<style>body{margin:0}iframe{border:0;width:100vw;height:100vh}</style><button>Open</button>');
});

// Use Node timers. Page timers cannot be relied on in a non-scripted frame.
async function until(test,ms){
  const end=Date.now()+ms;
  do{
    if(await test())return true;
    await new Promise(resolve=>setTimeout(resolve,250));
  }while(Date.now()<end);
  return false;
}
async function measure(page,width){
  await page.evaluate(({url,mode})=>{
    const button=document.querySelector('button');
    button.onclick=()=>{
      const frame=document.createElement('iframe');
      frame.setAttribute('sandbox',mode==='gallery'?'allow-scripts':'');
      frame.referrerPolicy='no-referrer';
      frame.setAttribute('credentialless','');
      frame.allow="autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'; fullscreen 'none'";
      frame.src=url;
      button.hidden=true;
      document.body.append(frame);
    };
  },{url,mode});
  await page.locator('button').click();
  const frame=page.frames()[1];
  await frame.waitForURL(u=>u.protocol==='https:',{waitUntil:'domcontentloaded',timeout:30000});
  await frame.waitForSelector('body',{timeout:10000});
  const anchor=decodeURIComponent(new URL(url).hash.slice(1));
  const anchorY=()=>frame.evaluate(id=>{
    const box=document.getElementById(id)?.getBoundingClientRect();
    return box&&box.bottom>0&&box.top<innerHeight?Math.round(box.top):null;
  },anchor);
  if(anchor&&!anchor.startsWith(':~:'))await until(async()=>await anchorY()!==null,12000);
  if(new URL(url).hostname==='sourcexu.com'){
    await frame.waitForSelector('img[alt="下雨崩人像"]',{timeout:15000});
    await page.mouse.move(width/2,330);
    for(let n=0;n<12&&!await frame.locator('img[alt="雨崩冰湖全景"]').count();n++){
      await page.mouse.wheel(0,445);
      await page.waitForTimeout(450);
    }
  }
  await frame.waitForSelector(row.selector,{state:'attached',timeout:18000});
  await page.waitForTimeout(800);
  const initialY=anchor?await anchorY():null;
  const images=[];
  for(const position of row.positions){
    const image=(await frame.evaluateHandle(({selector,section,anchor,position})=>{
      const title=document.getElementById(anchor);
      const list=Array.from(document.querySelectorAll(selector));
      const candidates=section?list.filter(x=>title&&(title.compareDocumentPosition(x)&4)):list;
      return candidates[position-1]||null;
    },{...row,anchor,position})).asElement();
    if(!image)throw new Error('Missing image position '+position);
    const center=()=>image.evaluate(x=>x.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
    await center();
    await until(()=>image.evaluate(x=>x.complete&&x.naturalWidth>150&&!x.currentSrc.startsWith('data:')&&
      !x.currentSrc.includes('/loadding.jpg')),7500);
    await page.waitForTimeout(mode==='gallery'?1800:350);
    await center();
    await page.waitForTimeout(400);
    const sample=await image.evaluate(x=>{
      const rect=x.getBoundingClientRect(),left=Math.max(0,rect.left),top=Math.max(0,rect.top);
      const w=Math.max(0,Math.min(innerWidth,rect.right)-left),h=Math.max(0,Math.min(innerHeight,rect.bottom)-top);
      const hit=document.elementFromPoint(left+w/2,top+h/2);
      const file=x.currentSrc.startsWith('data:')?'data:':x.currentSrc.split('?')[0].split('/').pop().slice(-95);
      return {file,width:x.naturalWidth,height:x.naturalHeight,visible:[Math.round(w),Math.round(h)],
        centerHit:w>0&&h>0&&(hit===x||hit?.parentElement===x.parentElement),alt:x.alt.slice(0,40)};
    });
    images.push({position,...sample});
  }
  return {anchorY:initialY,images};
}

async function audit(browser,width){
  const mobile=width===360;
  const page=await browser.newPage({viewport:{width,height:mobile?670:740},isMobile:mobile,hasTouch:mobile});
  try{
    await page.goto('http://127.0.0.1:'+server.address().port+'/');
    const issues=new Set();
    page.on('console',msg=>{if(msg.text().includes('blocked by CORS'))issues.add(msg.text().includes('Access to script')?'script CORS':'other CORS')});
    page.on('pageerror',e=>{if(/cookie|localStorage/.test(e.message))issues.add('storage')});
    page.on('requestfailed',r=>{if(r.resourceType()==='image')issues.add(r.failure()?.errorText)});
    page.on('response',r=>{if(r.request().resourceType()==='document')issues.add('HTTP '+r.status())});
    for(const pass of ['first','repeat']){
      issues.clear();
      const result={url,mode,width,pass};
      try{
        Object.assign(result,await measure(page,width));
        const mismatch=result.images.some((img,i)=>!img.centerHit||Math.min(...img.visible)<=0||
          img.width<=150||!img.file||['data:','loadding.jpg'].includes(img.file)||
          (width===1040&&row.files&&img.file!==row.files[i]));
        if(mismatch||(new URL(url).hash&&!new URL(url).hash.startsWith('#:~:')&&result.anchorY===null)){
          result.review='Check target or anchor';
          process.exitCode=1;
        }
      }catch(error){
        result.error=error.message.split('\n')[0];
        process.exitCode=1;
      }
      console.log(JSON.stringify({...result,issues:[...issues]}));
      await page.evaluate(()=>{
        document.querySelector('iframe')?.remove();
        document.querySelector('button').hidden=false;
      });
    }
  }finally{await page.context().close()}
}
(async()=>{
  let browser;
  try{
    server.listen(0,'127.0.0.1');
    await once(server,'listening');
    browser=await require('playwright').chromium.launch({args:['--disable-webgl']});
    for(const width of [1040,360])await audit(browser,width);
  }finally{
    server.close();
    await browser?.close();
  }
})().catch(error=>{console.error(error.message);process.exitCode=1});
