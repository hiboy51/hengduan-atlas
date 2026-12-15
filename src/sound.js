// Only explicit navigation into a single satellite destination can sound.
// Moving the camera, restoring history and reading do not invoke the cue.
function soundDestination(){
  if(state.mode!=='places'||state.placeContext)return null;
  return state.place||groupCloseup()?.id||null;
}

// 岭间 · original 16-bar score, 80 BPM. Render only on the first music gesture.
// The tail beyond bar 16 is folded into bar 1, including the stereo reflections.
async function renderRidges(){
  const rate=24000,seconds=48,frames=seconds*rate;
  const offline=new OfflineAudioContext(2,frames+rate*10,rate);
  const bus=offline.createGain();
  bus.connect(offline.destination);
  for(const [time,level,pan] of [[.38,.19,-.52],[.76,.105,.55],[1.13,.055,-.22]]){
    const delay=offline.createDelay(2),gain=offline.createGain(),side=offline.createStereoPanner();
    delay.delayTime.value=time;
    gain.gain.value=level;
    side.pan.value=pan;
    bus.connect(delay).connect(gain).connect(side).connect(offline.destination);
  }
  function note(midi,start,level,sustain,pan){
    const frequency=440*2**((midi-69)/12);
    const side=offline.createStereoPanner();
    side.pan.value=pan;
    side.connect(bus);
    const partials=sustain?[[1,.64],[1.003,.32],[2,.11]]:[[1,1],[2,.34],[3,.13],[4.008,.06]];
    for(const [ratio,strength] of partials){
      const osc=offline.createOscillator(),env=offline.createGain();
      const attack=sustain?1.45:.012;
      const duration=sustain?7.8:4.3/Math.sqrt(ratio);
      osc.frequency.value=frequency*ratio;
      env.gain.setValueAtTime(0,start);
      env.gain.linearRampToValueAtTime(level*strength,start+attack);
      env.gain.exponentialRampToValueAtTime(.00001,start+duration);
      osc.connect(env).connect(side);
      osc.start(start);
      osc.stop(start+duration);
    }
  }
  // Two answering phrases above a shifting open fifth.
  const phrases=[
    [38,57,null,62,64,null,69,null,66],
    [35,54,null,null,62,59,null,57],
    [31,55,62,null,null,66,64,null,62],
    [33,52,null,57,null,null,64],
    [38,57,null,62,66,69,null,74,null],
    [35,66,null,null,69,66,64,null,62],
    [31,59,null,62,null,64,null,59],
    [33,57,null,52,null,57,null,null,null]
  ];
  phrases.forEach(([bass,...notes],i)=>{
    note(bass,i*6,.105,true,-.16);
    note(bass+7,i*6+.31,.052,true,.24);
    notes.forEach((key,j)=>{
      if(key)note(key,i*6+j*.75+.04,j%2 ? .083 : .115,false,i%2 ? .18 : -.16);
    });
  });
  const raw=await offline.startRendering();
  const loop=offline.createBuffer(2,frames,rate);
  for(let channel=0;channel<2;channel++){
    const samples=raw.getChannelData(channel),out=loop.getChannelData(channel);
    out.set(samples.subarray(0,frames));
    for(let i=frames;i<samples.length;i++)out[i-frames]+=samples[i];
  }
  return loop;
}

const atlasSound=(()=>{
  const toggle=root.querySelector('#ha-sound-toggle');
  const dialog=root.querySelector('#ha-sound');
  const status=dialog.querySelector('[role=status]');
  const switches=dialog.querySelectorAll('[data-sound]');
  const enabled={music:false,cue:false};
  let context,rendering,player,level,idleTimer,revision=0;
  toggle.inert=false;
  toggle.addEventListener('click',()=>dialog.showModal());
  function sync(){
    for(const control of switches)control.setAttribute('aria-checked',String(enabled[control.dataset.sound]));
    toggle.toggleAttribute('data-playing',enabled.music||enabled.cue);
  }
  function stop(){
    if(!player)return;
    const now=context.currentTime;
    const volume=level.gain.value;
    level.gain.cancelScheduledValues(now);
    level.gain.setValueAtTime(volume,now);
    level.gain.setTargetAtTime(0,now,.024);
    player.stop(now+.14);
    player=null;
  }
  function fail(){
    enabled.music=enabled.cue=false;
    revision++;
    stop();
    sync();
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
  for(const control of switches)control.addEventListener('click',async()=>{
    const key=control.dataset.sound;
    enabled[key]=!enabled[key];
    sync();
    try{
      context??=new AudioContext();
      activity();
      if(key!=='music'){
        if(!enabled.music)status.textContent='';
        return;
      }
      const current=++revision;
      status.textContent='';
      if(!enabled.music){stop();return}
      if(!rendering)status.textContent='正在准备《岭间》…';
      rendering??=renderRidges();
      const buffer=await rendering;
      if(current!==revision)return;
      status.textContent='';
      player=context.createBufferSource();
      level=context.createGain();
      level.gain.setValueAtTime(0,context.currentTime);
      level.gain.linearRampToValueAtTime(.74,context.currentTime+.65);
      player.buffer=buffer;
      player.loop=true;
      player.connect(level).connect(context.destination);
      player.start();
    }catch{
      rendering=null;
      fail();
    }
  });
  document.addEventListener('visibilitychange',activity);
  window.addEventListener('pagehide',()=>context?.suspend().catch(()=>{}));
  window.addEventListener('pageshow',activity);
  function enter(){
    if(!enabled.cue||document.hidden||context?.state!=='running')return;
    try{
      // A single soft wooden tap with a lowering pitch, no second alert tone.
      const now=context.currentTime;
      for(const [hz,volume,tail] of [[294,.09,.31],[744,.025,.09]]){
        const osc=context.createOscillator(),env=context.createGain();
        osc.frequency.setValueAtTime(hz,now);
        osc.frequency.exponentialRampToValueAtTime(hz*.88,now+.12);
        env.gain.setValueAtTime(0,now);
        env.gain.linearRampToValueAtTime(volume,now+.009);
        env.gain.exponentialRampToValueAtTime(.00001,now+tail);
        osc.connect(env).connect(context.destination);
        osc.start(now);
        osc.stop(now+tail);
      }
    }catch{fail()}
  }
  return {enter};
})();
