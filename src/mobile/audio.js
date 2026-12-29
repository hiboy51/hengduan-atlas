// Keep preferences on device. A cold launch stays quiet until a trusted
// interaction, even if sounds were enabled when the OS reclaimed the process.
window.addEventListener('atlas:audio',activity);
(()=>{
  const key='hengduan.audio.v1';
  function save(){
    try{localStorage.setItem(key,JSON.stringify({...enabled,volume:volume.valueAsNumber}))}catch{}
  }
  for(const control of [...switches,muteAll])control.addEventListener('click',save);
  volume.addEventListener('input',save);
  let saved;
  try{saved=JSON.parse(localStorage.getItem(key))}catch{}
  if(!saved)return;
  if(Number.isInteger(saved.volume)&&saved.volume>=0&&saved.volume<=100){
    volume.valueAsNumber=saved.volume;
    updateVolume();
  }
  enabled.music=saved.music===true;
  enabled.cue=saved.cue===true;
  sync();
  if(!enabled.music&&!enabled.cue)return;
  function begin(event){
    if(!event.isTrusted||document.hidden||window.atlasPaused)return;
    if(event.target.closest?.('#ha-sound-toggle,#ha-sound'))return;
    root.removeEventListener('click',begin,true);
    if(context||!enabled.music&&!enabled.cue)return;
    try{
      context=new AudioContext();
      mix=createAtlasMix(context);
      updateVolume();
      mix.setCues(enabled.cue);
      toggle.setAttribute('data-audio-started','');
      activity();
      prepare();
    }catch{fail()}
  }
  root.addEventListener('click',begin,true);
})();
