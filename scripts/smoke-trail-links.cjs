// node scripts/smoke-trail-links.cjs [web URL] [--shots] [--2d]
const assert=require('node:assert/strict');
const {readFileSync,mkdirSync}=require('node:fs');
const {resolve}=require('node:path');
const {runInNewContext}=require('node:vm');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkViewport,checkImageDecode,pressFrom}=require('./check-interaction.cjs');
const args=process.argv.slice(2);
const {checkWebArgs}=require('./atlas-web.cjs');
const base=checkWebArgs(args,['--2d','--shots']);
const relief=args.includes('--2d'),shots=args.includes('--shots');
const routes=runInNewContext(readFileSync(resolve(__dirname,'../content/exploration-trails.js'),'utf8')+
  '\n;[...travelTrails,...regionalTrails]');
const output=resolve('dist/trail-links','web',relief?'2d':'webgl');
if(shots)mkdirSync(output,{recursive:true});

async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?710:900},hasTouch:mobile,isMobile:mobile,
    colorScheme:mobile?'dark':'light',reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(22000);
  if(relief)await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args)};
  });
  const get=s=>page.locator(s),press=l=>mobile?l.tap():l.click(),dialog=get('#atlas-explore');
  const rows=dialog.locator('[data-destination]'),input=dialog.locator('input'),back=get('[data-primary-back]:visible');
  const shot=async key=>{if(shots)await page.screenshot({path:resolve(output,width+'-'+key+'.jpg'),quality:87})};
  const order=()=>rows.evaluateAll(nodes=>nodes.map(row=>row.dataset.destination));
  const at=async(hash,depth)=>page.waitForFunction(({hash,depth})=>location.hash===hash&&history.state?.atlas?.route===hash&&
    history.state.atlas.depth===depth,{hash,depth});
  const open=()=>press(get('.head [data-mode=places]'));
  const read=async()=>{if(mobile&&!await get('#ha-map-view[data-mobile-view=reading]').count())await press(get('button[data-mobile-view=reading]'))};
  const navigate=hash=>page.evaluate(hash=>{location.hash=hash},hash);
  const ready=()=>get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(relief?'relief':'webgl')+']').waitFor();
  async function place(id,depth,core=id){
    await at('#place='+id,depth);
    if(!relief)await get('#ha-scene>canvas[data-core=core-'+core+']').waitFor({state:'attached'});
    return page.evaluate(()=>history.state.atlas.camera);
  }
  const restored=(selector,y)=>page.waitForFunction(({selector,y})=>Math.abs(document.querySelector(selector).scrollTop-y)<2,{selector,y});
  const journey='#trail=lixiao&filter=village',regional='#trail=dianxibei&category=cluster';
  try{
    await page.goto(base+journey,{waitUntil:'domcontentloaded',timeout:60000});
    await ready();
    await at(journey,0);
    await dialog.waitFor();
    if(mobile)await page.addStyleTag({content:'html{font-size:150%!important}'});
    const villages=['sinanda','zhuangfang','xianghua','daba'];
    assert.deepEqual(await order(),villages);
    assert.equal(await input.inputValue(),'理小路 村庄');
    const list='.explore-scroll',panel='#ha-reading-panel',article='#ha-column-view';
    await shot('villages');
    const departure=await pressFrom(dialog.locator('[data-destination=zhuangfang]'),mobile,list);
    const villagePose=await place('zhuangfang',1,'bipeng-gate');
    await read();
    await shot('village');
    const first=await pressFrom(get(panel+' .continue-trip [data-trip-target=liangtaigou]'),mobile,panel);
    const turn=await place('liangtaigou',2);
    await read();
    const second=await pressFrom(get(panel+' .continue-trip .trip-article'),mobile,panel);
    const story='#topic=people&article=lixiao-road';
    await at(story,3);
    const section=get('#ha-column-section-2');
    await checkImageDecode(section.locator('.field-photo img'),14000);
    if(mobile&&!relief){
      const label=get('#ha-image-scale');
      await label.waitFor();
      assert.ok(await label.evaluate(node=>{
        const rail=document.querySelector('.scene > .camera-actions').getBoundingClientRect();
        const box=node.getBoundingClientRect();
        return box.right<=rail.left&&node.scrollWidth<=node.clientWidth+1&&/影像约.*米/.test(node.textContent);
      }),'The acquisition date and resolution must fit beside the compass');
    }
    const observe=section.locator('[data-trip-target=lixiao-west]');
    await observe.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
    await shot('story');
    const third=await pressFrom(observe,mobile,article);
    assert.ok(third.scroll>0);
    await place('lixiao-west',4);await shot('west');
    await press(back);await at(story,3);await restored(article,third.scroll);
    await press(back);assert.deepEqual(await place('liangtaigou',2),turn);
    await restored(panel,second.scroll);
    await press(back);assert.deepEqual(await place('zhuangfang',1,'bipeng-gate'),villagePose);
    await restored(panel,first.scroll);
    await press(back);await at(journey,0);
    await dialog.locator('[aria-current=true][data-destination=zhuangfang]').waitFor();
    await restored(list,departure.scroll);
    await press(dialog.locator('[data-dismiss]'));
    await at('#story=overview',0);
    assert.ok(!await dialog.isVisible());
    await open();await at(journey,1);
    assert.deepEqual(await order(),villages);
    await input.fill('滇西北');
    await press(dialog.locator('[data-kind=cluster]'));
    await at(regional,1);
    await page.reload({waitUntil:'domcontentloaded',timeout:60000});
    await ready();await at(regional,1);
    assert.deepEqual(await order(),[
      'lijiang-basin','jiantang','nixi-valley','benzilan-valley','baima-roads','deqin-valley','cizhong-valley','hutiao-villages','sanba',
      'chenggan','pihe-valley','fugong-valley','shiyueliang-valley','bing-villages',
      'jianchuan','shaxi','xizhou-shore','heqing-basin','dulong-tunnel','dulong-valley',
      'lugu-lake','yezhi-valley'
    ]);
    assert.equal(await dialog.locator('[data-kind=cluster]').getAttribute('aria-pressed'),'true');
    await shot('region');
    await press(dialog.locator('[data-destination=pihe-valley]'));await at('#group=pihe-valley',2);
    await press(back);await at(regional,1);
    await dialog.locator('[aria-current=true][data-destination=pihe-valley]').waitFor();
    await page.keyboard.press('Escape');await at('#story=overview',0);
    // Test direct links without a saved search. A bad key never inherits the last list.
    for(const {key,title,stops} of routes){
      const hash='#trail='+key;
      await navigate(hash);await at(hash,0);await dialog.waitFor();
      assert.equal(await input.inputValue(),title);
      assert.deepEqual(await order(),Array.from(stops.keys(),id=>id.replace(/^group:/,'')),title);
    }
    for(const [key,oldPart,part,ids] of [
      ['lugu-ring','回桥头向北进镇','回到桥头，往西北进镇',['lugu-town']],
      ['palung','从镇子往湖的下游','从然乌镇向西找出水口',['ranwu','rawok-outlet']],
      ['nangqen-qamdo','从香达到甲桑卡','从香达经甲桑卡到吉多',['nangqen','jiaduo','jiasangka','jiduo']],
      ['diqing','澜沧江下游支线','顺澜沧江南下到茨中',['cizhong-valley','cizhong-bridge','cizhong','cizhong-church']]
    ]){
      const prefix='#trail='+key+'&part=';
      await navigate(prefix+encodeURIComponent(oldPart));
      await at(prefix+encodeURIComponent(part),0);
      assert.deepEqual(await order(),ids);
      assert.ok((await input.inputValue()).endsWith(part));
    }
    await navigate('#trail=unknown');
    await at('#story=overview',0);assert.equal(await dialog.isVisible(),false);
    await navigate('#place=sinanda');const before=await place('sinanda',0);
    await read();
    await open();await input.fill('理小路 小金段 村庄');
    const sectionURL='#trail=lixiao&part='+encodeURIComponent('小金段')+'&filter=village';
    await at(sectionURL,1);
    assert.deepEqual(await order(),['xianghua','daba']);
    await press(dialog.locator('[data-destination=daba]'));await place('daba',2);
    await press(back);await at(sectionURL,1);await dialog.waitFor();
    assert.equal(await page.evaluate(()=>history.state.atlas.background),'#place=sinanda');
    await press(dialog.locator('[data-dismiss]'));assert.deepEqual(await place('sinanda',0),before);
    if(mobile)await get('#ha-map-view[data-mobile-view=reading] .sheet-handle').waitFor();
    assert.deepEqual(errors,[]);
    console.log(width,relief?'2D':'WebGL',routes.length,'routes, region, refresh, trail → village → turn → story → tunnel and four returns passed');
  }catch(e){
    console.error(width,page.url(),await page.evaluate(()=>[history.state?.atlas?.depth,document.querySelector('dialog[open] input')?.value,
      document.querySelector('#ha-scene>canvas')?.dataset.core]),errors);
    await shot('failure');throw e;
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [360,1378])await checkViewport(browser,width,check)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
