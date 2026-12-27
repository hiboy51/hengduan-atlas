// node scripts/smoke-river-road.cjs [offline.html | web URL] [output directory]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const input=process.argv[2]||'dist/index.html';
const base=input.includes('://')?input:pathToFileURL(path.resolve(input)).href;
const directory=path.resolve(process.argv[3]||'dist/river-road');
const route='#topic=rivers&article=angqu-detour&section=2';
fs.mkdirSync(directory,{recursive:true});

function measure(svg){
  const box=svg.getBoundingClientRect(),figure=svg.closest('figure');
  const labels=Array.from(svg.querySelectorAll('text'),t=>{
    const {x,y,width,height}=t.getBBox();
    return {name:t.textContent,x,y,right:x+width,bottom:y+height};
  });
  const lines=Array.from(svg.querySelectorAll('polyline'),l=>({
    name:l.getAttribute('class'),count:l.points.numberOfItems,
    color:getComputedStyle(l).stroke,dash:getComputedStyle(l).strokeDasharray
  }));
  const marks=Array.from(svg.querySelectorAll('circle'),m=>[m.cx.baseVal.value,m.cy.baseVal.value]);
  return {width:box.width,overflow:figure.scrollWidth-figure.clientWidth,
    text:svg.getAttribute('aria-label'),labels,lines,marks,
    credit:figure.querySelector('a').href,legend:figure.querySelector('.route-legend').innerText};
}

async function check(browser,w,h,colorScheme){
  const mobile=w<=760,tag=w+'-'+colorScheme;
  const page=await browser.newPage({viewport:{width:w,height:h},colorScheme,hasTouch:mobile,
    isMobile:mobile,reducedMotion:'reduce',offline:base.startsWith('file:')});
  const problems=[],log={base,w,h,colorScheme,problems};
  const get=s=>page.locator(s);
  page.on('pageerror',e=>problems.push(e.message));
  page.on('request',r=>{if(base.startsWith('file:')&&/^https?:/.test(r.url()))problems.push(r.url())});
  const reach=hash=>page.waitForFunction(h=>location.hash===h&&history.state?.atlas?.route===h,hash);
  const touch=locator=>mobile?locator.tap():locator.click();
  const shot=name=>page.screenshot({path:path.join(directory,tag+'-'+name+'.png')});
  page.setDefaultTimeout(25000);
  try{
    await page.goto(base+route,{waitUntil:'domcontentloaded',timeout:90000});
    await reach(route);
    const art=get('#ha-column-view'),fig=get('#ha-column-section-2 figure.field-route');
    await fig.waitFor({state:'visible'});
    if(w===320||w===360)await page.addStyleTag({content:'html{font-size:'+(w===320?150:135)+'%!important}'});
    if(mobile&&!await get('#hengduan-atlas[data-long-read]').count())await touch(get('.journal-tools button:last-child'));
    await page.evaluate(()=>document.fonts.ready);
    await fig.evaluate(n=>n.scrollIntoView({block:'center',behavior:'instant'}));
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
    const data=log.figure=await fig.locator('svg[role=img]').evaluate(measure);
    await shot('article');
    assert.ok(data.width>=240&&data.width<=457&&data.overflow<=1,tag+' fit');
    assert.equal(data.credit,'https://www.openstreetmap.org/copyright');
    assert.match(data.text,/公路.*吉多.*桑多镇.*俄洛/);
    assert.match(data.legend,/国道 214\s*吉曲、昂曲/);
    assert.deepEqual(data.lines.map(l=>[l.name,l.count]),[['river',146],['road',135]]);
    assert.notEqual(data.lines[0].color,data.lines[1].color);
    assert.equal(data.lines[0].dash,'none');
    assert.notEqual(data.lines[1].dash,'none');
    assert.equal(data.marks.length,5);
    assert.deepEqual(data.labels.map(l=>l.name),['北','20 公里','吉曲','昂曲','甲桑卡乡','吉多乡','类乌齐镇','桑多镇','俄洛镇']);
    for(const [i,a] of data.labels.entries()){
      assert.ok(a.x>=0&&a.y>=0&&a.right<=340&&a.bottom<=311,a.name+' outside diagram');
      for(const b of data.labels.slice(i+1)){
        assert.ok(a.x>b.right||b.x>a.right||a.y>b.bottom||b.y>a.bottom,a.name+' overlaps '+b.name);
      }
      for(const [x,y] of data.marks){
        const distance=Math.hypot(Math.max(a.x-x,x-a.right,0),Math.max(a.y-y,y-a.bottom,0));
        assert.ok(distance>=5.2,a.name+' overlaps a station');
      }
    }
    const link=get('#ha-column-section-2 [data-trip-target=eluozhen]');
    await link.evaluate(n=>{
      n.addEventListener('click',()=>{
        window.scrollAtDeparture=document.querySelector('#ha-column-view').scrollTop;
      },{capture:true,once:true});
    });
    await touch(link);
    await reach('#place=eluozhen');
    await get('#ha-scene canvas[data-core=core-eluozhen][data-imagery=close-eluozhen]').waitFor({state:'attached'});
    await shot('bend');
    await touch(get('[data-primary-back]:visible'));
    await reach(route);
    await fig.waitFor({state:'visible'});
    await page.waitForFunction(()=>window.scrollAtDeparture>0&&
      Math.abs(document.querySelector('#ha-column-view').scrollTop-window.scrollAtDeparture)<2);
    log.restored=await art.evaluate(n=>n.scrollTop);
    assert.deepEqual(await fig.locator('svg').evaluate(measure),data);
    assert.deepEqual(problems,[]);
    console.log(tag,'five pins, nine labels, two traces, OSM credit, Eluo detail and return',log.restored);
  }catch(e){
    log.error=e.message;
    await shot('failure').catch(()=>{});
    throw e;
  }finally{
    fs.writeFileSync(path.join(directory,tag+'.json'),JSON.stringify(log,null,2));
    await page.close();
  }
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const [w,h] of [[390,844],[1378,900],[320,706],[360,740]]){
      for(const mode of ['light','dark'])await check(browser,w,h,mode);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
