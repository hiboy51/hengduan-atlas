// node scripts/smoke-mobile-host.cjs [dist/mobile/index.html]
// Run on both the app origin and a nested route with no OS, network or installer.
const assert=require('node:assert/strict');
const {fixture,manifest}=require('./smoke-mobile-offline.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const home='#story=overview',trip='#trail=lixiao&filter=village',place='#place=zhuangfang';
const explore='.head [data-mode=places]',field='#atlas-explore input';
const storageKey='hengduan.session.v1';
async function test(browser,subpath){
  const f=await fixture(browser,{subpath,flat:subpath});
  const {page,press,q,check,enter,read}=f;
  await page.addInitScript(legacy=>{
    // Exercise the history shim as well as the Navigation API.
    if(legacy)Object.defineProperty(window,'navigation',{value:undefined});
    window.events=[];
    window.AtlasBridge={postMessage:data=>window.events.push(JSON.parse(data))};
    window.receive=msg=>window.AtlasBridge.onmessage({data:JSON.stringify({v:1,...msg})});
  },subpath);
  const states=()=>page.evaluate(()=>window.events.filter(m=>m.type==='state'));
  const send=msg=>page.evaluate(m=>window.receive(m),msg);
  const back=id=>send({type:'back',id});
  const at=async hash=>{
    await page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  };
  const snap=()=>page.evaluate(()=>history.state.atlas);
  const close=()=>q('#atlas-explore').waitFor({state:'hidden'});
  const waitRendered=()=>page.waitForFunction(()=>window.events.some(m=>m.type==='rendered'));
  try{
    await enter(home);
    await waitRendered();
    const initial=await page.evaluate(()=>window.events);
    assert.equal(initial[0].content,manifest.contentId);
    assert.equal(initial[0].resumed,false);
    assert.equal(initial.find(m=>m.type==='rendered').mode,subpath?'relief':'webgl');
    assert.equal((await states()).at(-1).back,false);
    const about=q('[data-app-about]');
    assert(await about.isDisabled());
    await send({v:0,type:'capabilities',about:true});
    assert(await about.isDisabled());
    await send({type:'capabilities',about:true});
    await about.tap();
    assert.equal(await page.evaluate(()=>window.events.filter(m=>m.type==='about').length),1);
    await read();
    assert((await states()).at(-1).back);
    await press('#ha-reading-panel button[aria-label^="查看卫星图"]');
    await q('#ha-media[open]').waitFor();
    await back(1);
    await q('#ha-media').waitFor({state:'hidden'});
    await back(1); // replay of one committed gesture
    assert.equal(await q('#ha-map-view').getAttribute('data-mobile-view'),'reading');
    await back(2);
    assert.equal(await q('#ha-map-view').getAttribute('data-mobile-view'),'map');
    assert.equal((await states()).at(-1).back,false);
    await press(explore);
    await page.evaluate(()=>{for(let id=3;id<=6;id++)window.receive({type:'back',id})});
    await close();
    await at(home);
    await press(explore);
    await q(field).fill('理小路 村庄');
    await at(trip);
    await press('[data-destination=zhuangfang]');
    await at(place);
    await back(7);
    await at(trip);
    await page.waitForTimeout(300);
    assert.equal((await snap()).depth,1,'surplus Back after returning to root');
    await press('[data-destination=zhuangfang]');
    await at(place);
    await send({type:'visible',value:false});
    assert.deepEqual(await page.evaluate(()=>[window.atlasPaused,window.atlasAudioPaused]),[true,true]);
    await send({type:'visible',value:true});
    await send({type:'audio',muted:true});
    assert.deepEqual(await page.evaluate(()=>[window.atlasPaused,window.atlasAudioPaused]),[false,true]);
    await send({type:'audio',muted:false});
    await send({type:'save'});
    const saved=await page.evaluate(k=>JSON.parse(localStorage[k]),storageKey);
    assert.equal(saved.content,manifest.contentId);
    assert.deepEqual(saved.entries.map(s=>s.route),[home,trip,place]);
    await enter('');
    await at(place);
    assert.equal(await page.evaluate(()=>window.events[0].resumed),true);
    assert.equal((await snap()).depth,2);
    await back(1);await at(trip);
    assert.equal(await q(field).inputValue(),'理小路 村庄');
    // A plain search shares its hash with the map underneath. Retain both
    // distinct entries even when no shareable trail URL was generated.
    await q(field).fill('zhuangfang');
    await at(home);
    await send({type:'save'});
    const entries=()=>page.evaluate(k=>JSON.parse(localStorage[k]).entries,storageKey);
    const plain=await entries();
    assert.deepEqual(plain.map(s=>s.route),[home,home]);
    assert.equal(plain.at(-1).explore.query,'zhuangfang');
    await enter('');
    await q('#atlas-explore[open]').waitFor();
    assert.equal(await q(field).inputValue(),'zhuangfang');
    await press('[data-destination=zhuangfang]');
    await at(place);
    await send({type:'save'});
    assert.deepEqual((await entries()).map(s=>s.route),[home,home,place]);
    await enter('');
    await at(place);
    assert.equal((await snap()).depth,2);
    await back(1);
    await q('#atlas-explore[open] [data-destination=zhuangfang][aria-current=true]').waitFor();
    assert.equal(await q(field).inputValue(),'zhuangfang');
    await back(2);await close();
    assert.equal((await snap()).depth,0);
    await press(explore);
    await q('#atlas-explore[open] [data-destination=zhuangfang][aria-current=true]').waitFor();
    assert.equal(await q(field).inputValue(),'zhuangfang');
    await back(3);await close();
    // Retired articles must not invalidate valid later maps. A missing middle
    // screen cannot retain its depth or supply a misleading Back label.
    const [root,,map]=saved.entries;
    const old='retired-article';
    const text={...root,depth:1,route:'#topic=people&article='+old,article:old};
    const records=[root,text,{...map,article:old,backTarget:{name:'正文',article:old}}];
    const restore=async entries=>{
      await page.addInitScript(({key,entries})=>{
        localStorage[key]=JSON.stringify({version:1,content:'previous',entries});
      },{key:storageKey,entries});
      await enter('');
    };
    await restore(records);
    await at(place);
    const restored=await snap();
    assert.equal(restored.depth,1);
    assert.equal(restored.backTarget,null);
    assert.equal(restored.article,null);
    await back(1);await at(home);
    if(!subpath){
      await page.evaluate(()=>{
        const gl=document.querySelector('#ha-scene>canvas').getContext('webgl2');
        gl.drawArrays=gl.drawElements=()=>{throw new Error('Simulated WebGL draw failure')};
        document.querySelector('#hengduan-atlas').dispatchEvent(new Event('atlas-themechange'));
      });
      await page.waitForFunction(()=>window.events.some(m=>m.type==='graphicsLost'));
      assert.equal(await page.evaluate(()=>window.events.filter(m=>m.type==='graphicsLost').length),1);
    }
    await check();
    console.log('PASS',subpath?'nested 2D, history fallback':'app origin WebGL2, render failure',
      'capabilities, duplicate and queued Back, lifecycle, cold and retired snapshots');
  }finally{await f.context.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const subpath of [false,true])await test(browser,subpath)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
