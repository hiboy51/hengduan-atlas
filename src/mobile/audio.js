// Preferences survive a system mute. Only a positive reply from the active
// host may open the output device, including after a trip to the background.
window.atlasAudioPaused=true;
let mobileGate;
function syncMobileAudio(){
  const wanted=!document.hidden&&(enabled.cue||enabled.music&&volume.valueAsNumber>0);
  toggle.toggleAttribute('data-audio-wanted',wanted);
  toggle.toggleAttribute('data-playing',wanted&&!window.atlasAudioPaused);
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
