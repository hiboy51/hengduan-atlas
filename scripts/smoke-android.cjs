// ANDROID_SERIAL=emulator-5574 node scripts/smoke-android.cjs
// Dedicated emulator only. Start the debug APK at its root without an update
// offer. Uses the real keyboard, Android Back, rotation, background + cold launch.
const {shell,wait,connect,shot,pkg}=require('./android-webview.cjs');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const home='#story=overview',trip='#trail=lixiao&filter=village',place='#place=zhuangfang';
const bend='#place=liangtaigou',topic='#topic=people&article=lixiao-road',tunnel='#place=lixiao-west';
const read='button[data-mobile-view=reading]',field='#atlas-explore input',explore='.head [data-mode=places]';
const query='理小路 村庄',link='#ha-column-section-2 [data-trip-target=lixiao-west]';
const dir='dist/android-journey/'+new Date().toISOString().replace(/:/g,'-');
const records=[];
const activity=pkg+'/atlas.mobile.AtlasActivity';
async function run(){
  const rotation=shell('settings','get','system','user_rotation');
  const auto=shell('settings','get','system','accelerometer_rotation');
  const set=(name,value)=>value==='null'?shell('settings','delete','system',name):shell('settings','put','system',name,value);
  const turn=async n=>{
    set('user_rotation',n);
    await d.check(n?'innerWidth>innerHeight':'innerHeight>innerWidth');
    await wait(1000);
  };
  const mark=async(name,depth)=>{
    const s=await d.snapshot();
    records.push({name,...s});
    fs.writeFileSync(dir+'/report.json',JSON.stringify(records,null,2)+'\n');
    shot(dir,name);
    assert.equal(s.depth,depth,name);
    assert.deepEqual(d.errors,[]);
    console.log(name,s.hash,s.mode,s.view,s.article);
    return s;
  };
  const core=async id=>{
    const mode=await d.js('document.querySelector("#ha-scene>canvas").dataset.mode');
    if(mode==='webgl')await d.check(`document.querySelector('#ha-scene>canvas[data-core=core-${id}]')?.dataset.coreWeight==='1.000'`);
    else assert.equal(mode,'relief');
    await wait(1200);
  };
  const stable=async()=>{await d.check('!document.querySelector("[data-atlas-loading]")&&!!document.querySelector("#ha-scene>canvas")?.dataset.mode');await wait(600)};
  const restart=async hash=>{
    shell('input','keyevent','HOME');
    await d.check('window.atlasPaused===true&&window.atlasAudioPaused===true');
    d.close();
    shell('am','force-stop',pkg);
    shell('am','start','-W','-n',activity);
    d=await connect();
    await stable();
    await d.at(hash);
  };
  let d=await connect();
  fs.mkdirSync(dir,{recursive:true});
  console.log(dir);
  try{
    set('accelerometer_rotation',0);
    await turn(0);
    await stable();
    await d.at(home);
    await mark('overview',0);
    await d.tap(read);
    await d.tap('#ha-reading-panel button[aria-label^="查看卫星图"]',null,true);
    await d.check('document.querySelector("#ha-media").open');
    await d.back();
    await d.check('!document.querySelector("#ha-media").open&&document.querySelector("#ha-map-view").dataset.mobileView==="reading"');
    await d.back();
    await d.check('document.querySelector("#ha-map-view").dataset.mobileView==="map"');
    await d.tap(explore);
    await d.tap(field);
    await d.js('document.querySelector("#atlas-explore input").select()');
    await d.command('Input.insertText',{text:query});
    await d.at(trip);
    await wait(400);
    if(shell('dumpsys','input_method').includes('mInputShown=true')){
      await d.back();
      await d.at(trip);
      assert.equal((await d.snapshot()).dialog,'atlas-explore');
    }
    await d.tap('#atlas-explore [data-destination=zhuangfang]',place,true);
    await core('bipeng-gate');
    await mark('village',2);
    await d.tap(read);
    if(!await d.js('document.querySelector("[data-save-current]").getAttribute("aria-pressed")==="true"')){
      await d.tap('[data-save-current]',null,true);
    }
    await d.check('localStorage["hengduan.saved-places.v1"]?.includes("place:zhuangfang")');
    await d.tap('#ha-place-facts [data-trip-target=liangtaigou]',bend,true);
    await core('liangtaigou');
    const before=await mark('bend',3);
    await turn(1);
    const wide=await mark('landscape',3);
    assert.deepEqual(wide.camera,before.camera);
    await d.tap(read);
    const split=await mark('split',3);
    assert(split.view[0]<wide.view[0]&&split.view[1]===wide.view[1]);
    await d.tap('#ha-place-facts .trip-article',topic,true);
    await turn(0);
    await d.tap('.journal-tools button[aria-expanded=false]');
    await d.check('document.querySelector("#hengduan-atlas").hasAttribute("data-long-read")');
    await wait(500);
    await d.box(link,true);
    await wait(600);
    const here=await mark('article',4);
    assert(here.article>0);
    await restart(topic);
    const cold=await mark('cold',4);
    assert(Math.abs(cold.article-here.article)<4);
    assert.deepEqual(cold.camera,here.camera);
    assert(await d.js('localStorage["hengduan.saved-places.v1"]?.includes("place:zhuangfang")'));
    await d.tap(link,tunnel);
    await core('lixiao-west');
    await mark('tunnel',5);
    await d.back(topic);
    await wait(350);
    assert(Math.abs((await mark('back-article',4)).article-here.article)<4);
    await d.back(bend);
    await d.back(place);
    await d.back(trip);
    assert.equal((await mark('filtered',1)).query,query);
    await d.back(home);
    await d.tap(explore,trip);
    await d.check('!!document.querySelector("[data-destination=zhuangfang][aria-current=true]")');
    // Reopening retains the selected row. On short screens the saved-list
    // button may have scrolled above the visible area, under the sticky title.
    await d.tap('[data-saved-open]',null,true);
    await d.tap('[data-saved-edit]');
    await d.check('!!document.querySelector("[data-saved-edit][aria-pressed=true]")');
    await d.back();
    await d.check('!!document.querySelector("[data-saved-edit][aria-pressed=false]")');
    await d.back();
    assert.equal((await d.snapshot()).query,query);
    await d.back(home);
    await mark('back-home',0);
    // Plain searches have the same URL as the underlying map. A cold
    // restart must still retain the search and saved-list history entry.
    await d.tap(explore,trip);
    await d.tap(field);
    await d.js('document.querySelector("#atlas-explore input").select()');
    await d.command('Input.insertText',{text:'zhuangfang'});
    await d.at(home);
    await wait(400);
    if(shell('dumpsys','input_method').includes('mInputShown=true'))await d.back();
    await d.tap('#atlas-explore [data-destination=zhuangfang]',place,true);
    await core('bipeng-gate');
    await restart(place);
    await mark('plain-cold',2);
    await d.back(home);
    await d.check('!!document.querySelector("#atlas-explore[open] [data-destination=zhuangfang][aria-current=true]")');
    assert.equal((await mark('plain-results',1)).query,'zhuangfang');
    await d.tap('[data-saved-open]',null,true);
    await d.tap('[data-saved-entry="place:zhuangfang"] [data-saved-visit]',place,true);
    await core('bipeng-gate');
    await restart(place);
    await d.back(home);
    await d.check('!!document.querySelector(\'#atlas-explore[open] [data-saved-entry="place:zhuangfang"] [data-saved-visit][aria-current=true]\')');
    await mark('list-results',1);
    await d.back();
    assert.equal((await d.snapshot()).query,'zhuangfang');
    await d.back(home);
    await mark('plain-home',0);
    console.log('PASS native Back, orientation, offline navigation, saved list and cold recovery');
  }catch(error){shot(dir,'failure');throw error}
  finally{
    d.close();
    set('user_rotation',rotation);
    set('accelerometer_rotation',auto);
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
