function soundDestination(){
  if(!columnView.hidden&&columnArticle)return 'article:'+columnArticle;
  if(state.mode!=='places'||currentPlaceScale()!=='local')return '';
  if(state.placeRelation||state.groupDirection)return 'vista:'+(state.place||state.groupMember);
  const point=state.place||groupCloseup()?.id;
  return point?'near:'+point:'';
}

// Paper brushes the surface a little longer than the first wood resonance.
// The 128th harmonic is the centre of each texture, including during a sweep.
function ridgeTone(ctx,out,start,waves,damping,[type,delay,hz,peak,attack,decay,pan=0,sweep=1]){
  const osc=ctx.createOscillator(),env=ctx.createGain(),side=ctx.createStereoPanner();
  osc.setPeriodicWave(waves[type]);
  side.pan.value=pan;
  const at=start+delay;
  osc.frequency.setValueAtTime(hz/128,at);
  if(sweep!==1)osc.frequency.exponentialRampToValueAtTime(hz*sweep/128,at+attack+decay*.25);
  if(type!=='paper')peak*=damping;
  const gain=env.gain;
  gain.setValueAtTime(0,at);
  gain.linearRampToValueAtTime(peak,at+attack);
  gain.linearRampToValueAtTime(peak*.7,at+attack+decay*(type==='paper' ? .22 : .065));
  gain.exponentialRampToValueAtTime(peak*.001,at+attack+decay);
  gain.linearRampToValueAtTime(0,at+attack+decay+.004);
  osc.connect(env).connect(side).connect(out);
  osc.start(at);
  osc.stop(at+attack+decay+.004);
}

// Colour, offset (s), centre (Hz), amplitude, attack (s), decay to -60 dB (s), pan, final frequency ratio.
const ridgeCues={
  tap:[['paper',0,1170,.024,.014,.190],['wood',0,355,.006,.012,.14]],
  select:[['paper',0,1165,.024,.019,.245,0,1.16],['wood',.012,392,.007,.018,.18]],
  back:[['paper',.002,1090,.021,.014,.20,0,.70],['wood',0,277,.011,.022,.2]],
  // A marker is a single strike. Colour the same onset instead of answering
  // it with a delayed note as the camera begins to move.
  near:[['paper',0,1030,.022,.018,.23,0,.84],['wood',0,247,.014,.018,.24],['air',0,392,.024,.018,.33,.14]],
  vista:[['paper',0,1140,.023,.020,.27,.16,1.18],['wood',0,294,.011,.020,.24],['air',0,330,.022,.020,.38,-.22],['air',0,494,.011,.020,.33,.31]],
  article:[['paper',0,1400,.022,.018,.26,-.19,.69],['paper',.051,915,.023,.028,.24,.19,1.12]],
  map:[['paper',0,935,.022,.021,.227,.1,1.16],['wood',.004,247,.015,.016,.22],['air',.019,330,.026,.033,.41,-.13]]
};

/* @include src/music/mix.js */
/* @include src/music/river.js */
const riverGain=.74;

const atlasSound=(()=>{
  const toggle=root.querySelector('#ha-sound-toggle');
  const dialog=root.querySelector('#ha-sound');
  const status=dialog.querySelector('[role=status]');
  const switches=dialog.querySelectorAll('[data-sound]');
  const muteAll=dialog.querySelector('#ha-mute-all');
  const enabled={music:false,cue:false};
  const volume=dialog.querySelector('#ha-music-volume');
  let context,mix,preparing,player,level,idleTimer,buffer,action;
  let startedAt=0,resumeAt=0;
  function updateVolume(){
    const value=volume.valueAsNumber;
    volume.nextElementSibling.textContent=value+'%';
    volume.setAttribute('aria-valuetext',value+'%');
    mix?.setVolume(value/100);
  }
  volume.addEventListener('input',updateVolume);
  toggle.inert=false;
  toggle.addEventListener('click',()=>dialog.showModal());
  muteAll.addEventListener('click',()=>{
    silence();
    activity();
    dialog.close();
  });
  function sync(){
    for(const control of switches)control.setAttribute('aria-checked',String(enabled[control.dataset.sound]));
    toggle.toggleAttribute('data-playing',enabled.music||enabled.cue);
    muteAll.disabled=!enabled.music&&!enabled.cue;
    /* @mobile syncMobileAudio(); */
  }
  function stop(){
    if(!player)return;
    const now=context.currentTime,gain=level.gain,current=gain.value;
    // Keep the same position when music is re-enabled in this visit.
    resumeAt=(resumeAt+now-startedAt)%buffer.duration;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current,now);
    gain.linearRampToValueAtTime(0,now+.025);
    player.stop(now+.03);
    /* @mobile if(window.atlasAudioPaused||!enabled.cue)player.disconnect(); */
    player=null;
  }
  function silence(){
    action=null;
    enabled.music=enabled.cue=false;
    mix?.setCues(false);
    stop();
    sync();
    status.textContent='';
  }
  function fail(){
    silence();
    status.textContent='声音暂时无法播放，请稍后重试。';
    context?.suspend().catch(()=>{});
  }
  function activity(){
    /* @mobile if(!mobileOutput())return; */
    if(!context)return;
    clearTimeout(idleTimer);
    if(document.hidden)context.suspend().catch(()=>{});
    // Let a muted loop finish its release before freezing the audio clock.
    else if(!enabled.music&&!enabled.cue)idleTimer=setTimeout(()=>context.suspend().catch(()=>{}),180);
    else context.resume().catch(fail);
  }
  async function prepare(){
    status.textContent='';
    if(!enabled.music){stop();return}
    if(!buffer)status.textContent='正在准备《江源》…';
    if(preparing||player)return;
    preparing=true;
    try{
      /* @mobile if(mobileTrack){const track=mobileTrack;mobileTrack=null;buffer=await track} */
      buffer??=await renderRiver();
      // The first render can finish after the reader has muted the map.
      if(!enabled.music)return;
      status.textContent='';
      /* @mobile if(!context||window.atlasAudioPaused||document.hidden)return; */
      player=context.createBufferSource();
      level=context.createGain();
      level.gain.setValueAtTime(0,context.currentTime);
      level.gain.linearRampToValueAtTime(riverGain,context.currentTime+.65);
      player.buffer=buffer;
      player.loop=true;
      player.connect(level).connect(mix.music);
      startedAt=context.currentTime;
      player.start(startedAt,resumeAt);
    }catch{if(enabled.music)fail()}
    finally{preparing=false}
  }
  for(const control of switches)control.addEventListener('click',()=>{
    const key=control.dataset.sound;
    enabled[key]=!enabled[key];
    sync();
    try{
      /* @mobile if(!mix||window.atlasAudioPaused||document.hidden){activity();prepare();return} */
      context??=new AudioContext();
      if(!mix){
        mix=createAtlasMix(context);
        updateVolume();
      }
      activity();
      if(key!=='music'){
        mix.setCues(enabled.cue);
        if(!enabled.music)status.textContent='';
        return;
      }
      prepare();
    }catch{fail()}
  });
  /* @mobile include audio.js */
  document.addEventListener('visibilitychange',activity);
  window.addEventListener('pagehide',()=>context?.suspend().catch(()=>{}));
  window.addEventListener('pageshow',activity);
  function play(kind){
    if(!enabled.cue||document.hidden||!context)return;
    /* @mobile if(window.atlasAudioPaused||root.hasAttribute('data-atlas-loading')||context.state!=='running')return; */
    try{mix.play(kind)}catch{fail()}
  }
  // A nested .click() (keyboard search or a forwarded button) belongs to
  // the same gesture. A navigation cue replaces its ordinary button sound.
  function queue(kind){
    /* @mobile if(window.atlasAudioPaused||root.hasAttribute('data-atlas-loading'))return; */
    if(action){
      if(action.kind==='tap')action.kind=kind;
      return;
    }
    const current=action={kind};
    setTimeout(()=>{
      if(action!==current)return;
      action=null;
      play(current.kind);
    },0);
  }
  function enter(before,after){
    if(before===after||!after)return;
    const kind=before.startsWith('article:')&&!after.startsWith('article:')?'map':after.split(':')[0];
    if(action)action.kind=kind;
    else play(kind);
  }
  function controlKind(button){
    if(button.matches('.atlas-back,.group-return,.group-reading-return,[data-place-directory],[data-dismiss],[data-close-section],form[method=dialog] button')||
       /^(‹|返回|关闭|收起)/.test(button.textContent.trim()))return 'back';
    if(button.matches('summary,[role=switch],[aria-pressed],[data-kind],[data-mobile-view],[aria-expanded]'))return 'select';
    return 'tap';
  }
  root.addEventListener('click',event=>{
    if(event.target.matches('#atlas-explore')){
      const box=event.target.getBoundingClientRect();
      if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)queue('back');
      return;
    }
    const control=event.target.closest('button,a[href],summary,[role=button],[role=tab],[role=switch]');
    if(!control||control.matches('#ha-sound-toggle,#ha-mute-all,.compass,.sheet-handle,:disabled,[aria-disabled=true]'))return;
    // A selected view is a no-op. True toggles still need feedback in both directions.
    if(control.matches(':is(.viewpoint-controls button,[data-pass-view],[data-section-scale],.mobile-map-switch button)[aria-pressed=true]'))return;
    if(event.isTrusted&&action){
      play(action.kind);
      action=null;
    }
    queue(controlKind(control));
  },true);
  root.addEventListener('change',event=>{
    if(event.target.matches('input[type=checkbox],input[type=radio],select'))queue('select');
  },true);
  root.addEventListener('atlas-sheet-change',event=>{
    if(event.detail?.byButton)queue('select');
  });
  root.addEventListener('cancel',()=>queue('back'),true);
  return {enter};
})();
