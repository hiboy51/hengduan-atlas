// node scripts/smoke-journey-guide.cjs [atlas URL] [--2d] [--shots]
const assert=require('node:assert/strict');
const {readFileSync,mkdirSync}=require('node:fs');
const {resolve}=require('node:path');
const {pathToFileURL}=require('node:url');
const {runInNewContext}=require('node:vm');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {pressFrom,checkViewport}=require('./check-interaction.cjs');
const args=process.argv.slice(2),flat=args.includes('--2d'),shots=args.includes('--shots');
const base=args.find(arg=>!arg.startsWith('--'))||pathToFileURL(resolve('dist/index.html')).href;
const out=resolve('dist/guide-checks',base.startsWith('file:')?'offline':'web',flat?'2d':'webgl');
mkdirSync(out,{recursive:true});
const {travelTrails,journeyGuide:guide}=runInNewContext(
  readFileSync(resolve(__dirname,'../content/exploration-trails.js'),'utf8')+'\n;({travelTrails,journeyGuide})');
const title=key=>travelTrails.find(t=>t.key===key).title;
const ids=list=>Array.from(list,id=>id.replace(/^group:/,''));
const main=key=>ids(guide.stops[key].split(' '));
const all=key=>ids(travelTrails.find(t=>t.key===key).stops.keys());
const viewports=[[1378,900,100,'light'],[390,844,100,'dark'],[1080,750,125,'dark'],[320,670,146,'light'],[820,380,120,'light']];

async function check(browser,width){
  const [,height,font,theme]=viewports.find(([w])=>w===width);
  const mobile=width<761||height<500,full=width===390||width===1378;
  const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,
    colorScheme:theme,reducedMotion:'reduce',offline:base.startsWith('file:')});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(23000);
  if(flat)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...a){return type.includes('webgl')?null:original.call(this,type,...a)};
  });
  const dialog=page.locator('#atlas-explore'),q=s=>dialog.locator(s);
  const back=page.locator('[data-primary-back]:visible'),input=q('input[type=search]');
  const link=key=>q('[data-trail="'+title(key)+'"]'),rows=q('[data-destination]');
  const more=q('[data-more-trails]'),toggle=q('[data-stops-toggle]'),reset=q('[data-reset]');
  const order=()=>rows.evaluateAll(els=>els.map(e=>e.dataset.destination));
  const press=l=>mobile?l.tap():l.click();
  const scroll='.explore-scroll',pressAt=l=>pressFrom(l,mobile,scroll);
  const at=hash=>page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);
  const snap=async key=>{if(shots||key==='failure')await page.screenshot({path:resolve(out,width+'-'+key+'.png')})};
  const accessible=async locator=>{
    const ax=await locator.ariaSnapshot();
    assert.ok(ax.includes('button')&&!ax.includes('↗'),ax);
  };
  const fit=async()=>{
    const bad=await dialog.evaluate(d=>[d,d.querySelector('.explore-scroll'),...d.querySelectorAll('button')].filter(n=>
      n.getClientRects().length&&n.scrollWidth>n.clientWidth+2).map(n=>[n.textContent.slice(0,18),n.scrollWidth-n.clientWidth]));
    assert.deepEqual(bad,[],'Text or sheet clipped');
  };
  const restored=async(item,y,current=false)=>{
    await dialog.waitFor();
    await page.waitForFunction(y=>Math.abs(document.querySelector('.explore-scroll').scrollTop-y)<2,y);
    const state=await item.evaluate(el=>{
      const outer=el.closest('.explore-scroll').getBoundingClientRect(),r=el.getBoundingClientRect();
      return [document.activeElement===el,r.bottom>outer.top&&r.top<outer.bottom,el.getAttribute('aria-current')];
    });
    assert.deepEqual(state,[true,true,current?'true':null]);
  };
  const go=async key=>{
    const {scroll:y}=await pressAt(link(key));
    await at('#trail='+key+'&stops=main');
    assert.deepEqual(await order(),main(key));
    assert.ok(!await q('.explore-trails').isVisible());
    if(key==='lixiao')assert.doesNotMatch(await dialog.ariaSnapshot(),/经典目的地|经典游线|庄房村|图片来源与许可/);
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    assert.ok((await toggle.innerText()).includes(String(all(key).length)));
    await fit();
    return y;
  };
  try{
    await page.goto(base,{waitUntil:'domcontentloaded',timeout:75000});
    await page.locator('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(flat?'relief':'webgl')+']').waitFor();
    if(font!==100)await page.addStyleTag({content:'html{font-size:'+font+'%!important}'});
    await press(page.locator('.head [data-mode=places]'));
    await dialog.waitFor();
    await page.evaluate(()=>document.fonts.ready);
    await fit();
    await snap('home');
    assert.deepEqual(await q('[data-featured]').allTextContents(),Array.from(guide.destinations,pair=>pair[1]));
    await accessible(q('[data-featured]').first());
    await accessible(reset);
    assert.doesNotMatch(await dialog.ariaSnapshot(),/怒江峡谷|庄房村|↗/);
    assert.deepEqual(await q('[data-trail]:visible').allTextContents(),Array.from(guide.routes,title));
    const targets=full?guide.destinations:guide.destinations.slice(2,3);
    for(const [id] of targets){
      const shortcut=q('[data-featured="'+id+'"]');
      const {scroll:y}=await pressAt(shortcut);
      await at(id.startsWith('group:')?'#group='+id.slice(6):'#place='+id);
      await press(back);await restored(shortcut,y,true);
    }
    for(const key of (full?guide.routes:['diqing'])){
      const y=await go(key);
      if(key==='diqing'){await snap('main');await accessible(rows.first())}
      await press(toggle);await at('#trail='+key);
      assert.deepEqual(await order(),all(key));
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
      await fit();
      if(key==='lixiao'){
        const village=q('[data-destination=zhuangfang]');
        const from=await pressAt(village);
        await at('#place=zhuangfang');
        await press(back);await at('#trail=lixiao');await restored(village,from.scroll,true);
        assert.deepEqual(await order(),all(key));
      }
      await press(toggle);await at('#trail='+key+'&stops=main');
      assert.deepEqual(await order(),main(key));
      await press(reset);await restored(link(key),y);
    }
    await press(more);
    assert.equal(await more.getAttribute('aria-expanded'),'true');
    const expanded=await q('[data-trail]:visible').allTextContents();
    assert.deepEqual(expanded.sort(),Array.from(travelTrails,t=>t.title).sort());
    await fit();
    const rest=Object.keys(guide.stops).filter(key=>!guide.routes.includes(key));
    for(const key of full?rest:['nujiang']){
      const y=await go(key);
      await press(reset);await restored(link(key),y);
      assert.equal(await more.getAttribute('aria-expanded'),'true');
    }
    await press(more);
    assert.equal(await q('[data-trail]:visible').count(),6);
    await go('lixiao');
    await press(q('[data-kind=town]'));
    assert.ok((await order()).includes('zhuangfang'));
    assert.ok(!await toggle.isVisible());
    await press(reset);
    await input.fill('理小路');
    await at('#trail=lixiao');
    assert.deepEqual(await order(),all('lixiao'));
    await input.fill('理小路 村庄');
    assert.deepEqual(await order(),['sinanda','zhuangfang','xianghua','daba']);
    await page.evaluate(()=>{location.hash='#trail=diqing&stops=main'});
    await at('#trail=diqing&stops=main');assert.deepEqual(await order(),main('diqing'));
    await page.evaluate(()=>{location.hash='#trail=diqing'});
    await at('#trail=diqing');assert.deepEqual(await order(),all('diqing'));
    if(full){
      await press(reset);await more.focus();await page.keyboard.press('Enter');
      assert.ok(await q('#atlas-more-trails button').first().evaluate(el=>document.activeElement===el));
      await page.keyboard.press('Enter');
      assert.ok(await toggle.evaluate(el=>document.activeElement===el));
      await page.keyboard.press('Space');
      assert.equal(await toggle.getAttribute('aria-expanded'),'true');
    }
    assert.deepEqual(errors,[]);
    console.log(width+'×'+height,theme,font+'%',flat?'2D':'WebGL',targets.length,'shortcuts, full list, small stops, shared links, search and return passed');
  }catch(error){
    console.error(width,page.url(),errors,await dialog.evaluate(d=>[d.open,d.querySelector('.explore-scroll').scrollTop,document.activeElement?.outerHTML.slice(0,150)]));
    await snap('failure');throw error;
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const [width] of viewports)await checkViewport(browser,width,check)}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
