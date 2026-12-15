function soundDestination(){
  if(!columnView.hidden&&columnArticle)return 'article:'+columnArticle;
  if(state.mode!=='places'||state.placeContext)return '';
  if(state.placeRelation||state.groupDirection)return 'vista:'+(state.place||state.groupMember);
  const point=state.place||groupCloseup()?.id;
  return point?'near:'+point:'';
}

function ridgeTone(ctx,out,start,hz,peak,attack,hold,tail,pan,bend,wave){
  const osc=ctx.createOscillator(),env=ctx.createGain(),side=ctx.createStereoPanner();
  if(wave)osc.setPeriodicWave(wave);
  side.pan.value=pan;
  osc.frequency.setValueAtTime(hz*2**(bend/1200),start);
  osc.frequency.exponentialRampToValueAtTime(hz,start+Math.min(.32,attack+.08));
  const end=start+attack+hold+tail;
  const gain=env.gain;
  gain.setValueAtTime(0,start);
  gain.linearRampToValueAtTime(peak,start+attack);
  gain.linearRampToValueAtTime(peak*.75,start+attack+hold);
  gain.exponentialRampToValueAtTime(.000001,end);
  osc.connect(env).connect(side).connect(out);
  osc.start(start);
  osc.stop(end);
}

const ridgeCues={
  tap:[[0,392,.043,.004,.128,0,85],[.007,988,.012,.006,.102,.07,12]],
  select:[[0,440,.044,.008,.21,0,0],[.037,659,.023,.013,.26,.1,0]],
  back:[[0,392,.039,.006,.19,.14,0],[.047,262,.034,.013,.29,-.18,0]],
  near:[[0,196,.085,.012,.62,0,160],[.065,587,.044,.034,1.1,.24,-18],[.19,880,.021,.09,1.05,-.3,0]],
  vista:[[0,147,.061,.12,1.3,0,0],[.014,440,.052,.052,1.48,-.35,-75],[.25,660,.034,.17,1.2,.42,0],[.42,1321,.012,.09,1.3,.2,0]],
  article:[[0,392,.045,.018,.46,-.28,22],[.09,294,.054,.047,.81,.24,0]],
  map:[[0,220,.06,.036,1.1,.2,0],[.12,294,.045,.082,.92,-.34,-25],[.27,587,.022,.125,1,.3,0]]
};

/* @include src/music/mix.js */
/* @include src/music/river.js */
const riverGain=.74;

const atlasSound=(()=>{
  const toggle=root.querySelector('#ha-sound-toggle');
  const dialog=root.querySelector('#ha-sound');
  const status=dialog.querySelector('[role=status]');
  const switches=dialog.querySelectorAll('[data-sound]');
  const enabled={music:false,cue:false};
  const volume=dialog.querySelector('#ha-music-volume');
  let context,mix,preparing,player,level,idleTimer,buffer,action;
  function updateVolume(){
    const value=volume.valueAsNumber;
    volume.nextElementSibling.textContent=value+'%';
    volume.setAttribute('aria-valuetext',value+'%');
    mix?.setVolume(value/100);
  }
  volume.addEventListener('input',updateVolume);
  toggle.inert=false;
  toggle.addEventListener('click',()=>{
    if(!enabled.music){dialog.showModal();return}
    silence();
    activity();
  });
  function sync(){
    for(const control of switches)control.setAttribute('aria-checked',String(enabled[control.dataset.sound]));
    toggle.toggleAttribute('data-playing',enabled.music||enabled.cue);
    toggle.title=enabled.music?'静音':'声音设置';
    toggle.setAttribute('aria-label',toggle.title);
    if(enabled.music)toggle.removeAttribute('aria-haspopup');
    else toggle.setAttribute('aria-haspopup','dialog');
  }
  function stop(){
    if(!player)return;
    const now=context.currentTime,gain=level.gain,current=gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current,now);
    gain.linearRampToValueAtTime(0,now+.025);
    player.stop(now+.03);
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
      buffer??=await renderRiver();
      // The header can mute the map while the first render is still running.
      if(!enabled.music)return;
      status.textContent='';
      player=context.createBufferSource();
      level=context.createGain();
      level.gain.setValueAtTime(0,context.currentTime);
      level.gain.linearRampToValueAtTime(riverGain,context.currentTime+.65);
      player.buffer=buffer;
      player.loop=true;
      player.connect(level).connect(mix.music);
      player.start();
    }catch{if(enabled.music)fail()}
    finally{preparing=false}
  }
  for(const control of switches)control.addEventListener('click',()=>{
    const key=control.dataset.sound;
    enabled[key]=!enabled[key];
    sync();
    try{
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
  document.addEventListener('visibilitychange',activity);
  window.addEventListener('pagehide',()=>context?.suspend().catch(()=>{}));
  window.addEventListener('pageshow',activity);
  function play(kind){
    if(!enabled.cue||document.hidden||!context)return;
    try{mix.play(kind)}catch{fail()}
  }
  // A nested .click() (keyboard search or a forwarded button) belongs to
  // the same gesture. A navigation cue replaces its ordinary button sound.
  function queue(kind){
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
    if(!control||control.matches('#ha-sound-toggle,.compass,.sheet-handle,:disabled,[aria-disabled=true]'))return;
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
