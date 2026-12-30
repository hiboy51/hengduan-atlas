// Use only a fresh debug app and a disposable Android 16 emulator.
// Confirm live output via Android, independently of the atlas sound icon.
const {pkg,shell,wait,until,connect}=require('./android-webview.cjs');
const assert=require('node:assert/strict');
const key='hengduan.audio.v1';
const activity=pkg+'/atlas.mobile.AtlasActivity';
// Some emulators accept media_session --set but silently keep the old level.
const volume=async n=>{
  const delta=n-readVolume();
  if(delta)shell('input','keyevent',...Array(Math.abs(delta)).fill(delta<0?'VOLUME_DOWN':'VOLUME_UP'));
  await until(()=>readVolume()===n,2200,'media level '+n);
};
const ring=mode=>shell('cmd','audio','set-ringer-mode',mode);
const dnd=mode=>shell('cmd','notification','set_dnd',mode);
const system=()=>shell('dumpsys','audio');
const readVolume=()=>Number(shell('cmd','media_session','volume','--stream','3','--get').match(/volume is (\d+)/)[1]);
const load=()=>shell('am','start','-W','-n',activity);
const playing='document.querySelector("#ha-sound-toggle").hasAttribute("data-playing")';
const prefs='localStorage.getItem("'+key+'")';
const both='[...document.querySelectorAll("[data-sound]")].map(e=>e.getAttribute("aria-checked"))';
const marks='Object.fromEntries(performance.getEntriesByType("mark").map(event=>[event.name,Math.round(event.startTime)]))';
// A WebView debugging socket may exist before it has even parsed the root.
const loaded='!!document.querySelector("#hengduan-atlas:not([data-atlas-loading]) #ha-sound-toggle")&&performance.getEntriesByName("atlas-map-interactive").length>0';

async function run(){
  assert.equal(shell('getprop','ro.kernel.qemu'),'1');
  assert(Number(shell('getprop','ro.build.version.sdk'))>=36);
  const initial=system(),level=readVolume();
  assert(level>0&&initial.includes('(external) = NORMAL')&&initial.includes('zen mode:ZEN_MODE_OFF'));
  let page=await connect();
  await page.check(loaded);
  assert.equal(await page.js(prefs),null,'Use a fresh debug installation');
  const check=async(name,enabled,condition='',reason='')=>{
    await page.check(playing+'==='+enabled+'&&window.atlasAudioPaused!=='+enabled,5500);
    await page.check('window.atlasAudioReason==='+JSON.stringify(reason),5500);
    const info=await until(()=>{
      const dump=system();
      const live=dump.split('\n').filter(line=>line.includes('AudioPlaybackConfiguration ')&&
        line.includes('/'+page.pid+' ')&&line.includes('state:started')).length;
      const focus=dump.split('\n').filter(line=>line.trimStart().startsWith('source:')&&
        line.includes(' -- pack: '+pkg+' ')&&line.includes('AtlasAudio')).length;
      if(dump.includes(condition)&&live===Number(enabled)&&focus===Number(enabled))return {live,focus};
    },5400,name);
    const message=await page.js('document.querySelector("#ha-sound [aria-live=polite]").textContent');
    assert.equal(Boolean(message),Boolean(reason));
    if(message)assert((await page.js('document.querySelector("#ha-sound-toggle").getAttribute("aria-label")')).includes(message));
    assert.deepEqual(page.errors,[]);
    console.log(name,info,await page.js(both),message);
  };
  const ready=async()=>{
    await page.check('performance.getEntriesByName("atlas-map-interactive").length>0');
    const times=await page.js(marks);
    console.log(times);
    assert(times['atlas-music-ready']<=times['atlas-audio-ready']&&times['atlas-audio-ready']<=times['atlas-map-interactive']);
    assert(!times['atlas-audio-timeout']&&!times['atlas-audio-failed']);
    assert.deepEqual(await page.js(both),['true','true']);
  };
  const relaunch=async()=>{
    shell('input','keyevent','HOME');
    await page.check('window.atlasPaused===true&&window.atlasAudioPaused===true');
    page.close();
    shell('am','force-stop',pkg);
    load();
    page=await connect();
    await page.check(loaded);
  };
  try{
    await ready();
    await check('default without touch',true);
    ring('VIBRATE');
    await check('vibrate with media',true,'(external) = VIBRATE');
    await relaunch();
    await ready();
    await check('cold while vibrating',true,'(external) = VIBRATE');
    ring('SILENT');
    await check('silent',false,'(external) = SILENT','SILENT');
    await relaunch();
    await ready();
    await check('cold while silent',false,'(external) = SILENT','SILENT');
    ring('VIBRATE');
    await check('silent to vibrate',true,'(external) = VIBRATE');
    await volume(0);
    await check('vibrate with zero media',false,'(external) = VIBRATE','VOLUME');
    assert.equal(readVolume(),0);
    await volume(level);
    await check('vibrate with restored media',true,'(external) = VIBRATE');
    ring('NORMAL');
    await check('normal ringer',true,'(external) = NORMAL');
    dnd('priority');
    await check('do not disturb',false,'ZEN_MODE_IMPORTANT_INTERRUPTIONS','DND');
    dnd('none');
    await check('no interruptions',false,'ZEN_MODE_NO_INTERRUPTIONS','DND');
    dnd('off');
    await check('leave do not disturb',true,'zen mode:ZEN_MODE_OFF');
    assert.equal(await page.js(prefs),null);
    shell('input','keyevent','HOME');
    await page.check('window.atlasPaused===true&&window.atlasAudioPaused===true');
    await check('background',false);
    load();
    await check('foreground',true);
    await page.tap('#ha-sound-toggle');
    await page.tap('#ha-mute-all');
    await check('user mute',false);
    await relaunch();
    assert.deepEqual(await page.js(both),['false','false']);
    assert(!('atlas-music-ready' in await page.js(marks)));
    await check('mute after restart',false);
    ring('VIBRATE');await wait(1100);
    await check('manual mute in vibrate',false,'(external) = VIBRATE');
    ring('NORMAL');await wait(1100);
    await check('system change preserves mute',false);
    console.log('PASS focus, live player, mute policy, preloading and saved choice');
  }finally{
    page?.close();
    dnd('off');ring('NORMAL');await volume(level);
  }
}
run().catch(error=>{console.error(error);process.exitCode=1});
