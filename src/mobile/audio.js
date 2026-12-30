// Preferences survive a system mute. Only a positive reply from the active
// host may open the output device, including after a trip to the background.
window.atlasAudioPaused=true;
window.atlasAudioReason='';
const restrictions=new Map([
  ['SILENT','手机已静音。可切换到振动或响铃模式。'],
  ['VOLUME','媒体已静音。请调高手机的媒体音量。'],
  ['DND','勿扰模式已开启，图集已暂停播放。'],
  ['CALL','来电或通话期间，图集暂停播放。'],
  ['MEDIA','已有媒体在播放，图集已暂停。'],
  ['WAITING','正在等待系统恢复播放。'],
  ['DENIED','暂时无法播放。切到后台再回到图集可重试。'],
  ['UNKNOWN','暂时无法读取系统声音设置。']
]);
// A system pause leaves both user switches untouched. Explain it above
// the switches, even if the restriction changes while sound stays paused.
const reasonLine=document.createElement('p');
reasonLine.setAttribute('aria-live','polite');
dialog.querySelector('h2').after(reasonLine);
const settingsLabel=toggle.getAttribute('aria-label');
let mobileGate;
function syncMobileAudio(){
  const wanted=!document.hidden&&(enabled.cue||enabled.music&&volume.valueAsNumber>0);
  toggle.toggleAttribute('data-audio-wanted',wanted);
  toggle.toggleAttribute('data-playing',wanted&&!window.atlasAudioPaused);
  const message=(wanted&&window.atlasAudioPaused&&restrictions.get(window.atlasAudioReason))||
    (enabled.music&&!volume.valueAsNumber?'背景音乐音量为零。':'');
  if(reasonLine.textContent!==message){
    reasonLine.textContent=message;
    status.hidden=Boolean(message);
    toggle.setAttribute('aria-label',message?settingsLabel+'，'+message:settingsLabel);
  }
  return wanted;
}
function mobileOutput(){
  if(!syncMobileAudio()||window.atlasAudioPaused){
    action=null;
    // suspend() is asynchronous. Close both outputs at the same instant,
    // including when a preceding resume() is still in flight.
    if(mobileGate)mobileGate.gain.value=0;
    mix?.setCues(false);
    context?.suspend().catch(()=>{});
    return false;
  }
  try{
    if(!mix){
      context??=new AudioContext();
      mobileGate=context.createGain();
      mobileGate.connect(context.destination);
      mix=createAtlasMix(context,mobileGate,mobileGate);
      mix.music.gain.value=volume.valueAsNumber/100;
      updateVolume();
    }
    if(!volume.valueAsNumber)mix.music.gain.setValueAtTime(0,context.currentTime);
    mobileGate.gain.value=1;
    mix.setCues(enabled.cue);
    if(enabled.music&&!player&&!preparing)prepare();
    return true;
  }catch{fail();return false}
}
window.addEventListener('atlas:audio',activity);
(()=>{
  function save(){
    const choice={...enabled,volume:volume.valueAsNumber};
    mobileHost.saveSound(choice);
    try{localStorage.setItem(mobileAudioKey,JSON.stringify(choice))}catch{}
  }
  for(const control of [...switches,muteAll])control.addEventListener('click',save);
  volume.addEventListener('input',()=>{save();activity()});
  const saved=mobileAudioSettings;
  if(Number.isInteger(saved?.volume)&&saved.volume>=0&&saved.volume<=100){
    volume.valueAsNumber=saved.volume;
    updateVolume();
  }
  if(!window.AtlasBridge)return;
  enabled.music=saved?.music!==false;
  enabled.cue=saved?.cue!==false;
  sync();
  if(!mobileAudioPending)return;
  // A failed or stalled decoder must not trap a reader under the cover.
  // A restored article may have no map frame scheduled at all.
  function release(result){
    if(!mobileAudioPending)return;
    mobileAudioPending=false;
    performance.mark('atlas-audio-'+result);
    if(mapView.hidden){finishAtlasStartup();mobileHost.rendered()}
    else queueRender();
  }
  const limit=setTimeout(()=>release('timeout'),4000);
  prepare().finally(()=>{clearTimeout(limit);release(buffer?'ready':'failed')});
})();
