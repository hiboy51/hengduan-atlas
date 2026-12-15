// 岭间 · 32 bars at 80 BPM. All voices and reflections are original synthesis.
function soundDestination(){
  if(!columnView.hidden&&columnArticle)return 'article:'+columnArticle;
  if(state.mode!=='places'||state.placeContext)return '';
  if(state.placeRelation||state.groupDirection)return 'vista:'+(state.place||state.groupMember);
  const point=state.place||groupCloseup()?.id;
  return point?'near:'+point:'';
}

function ridgeTone(ctx,out,start,hz,peak,attack,hold,tail,pan,bend=0,vibrato=false){
  const osc=ctx.createOscillator(),env=ctx.createGain(),side=ctx.createStereoPanner();
  side.pan.value=pan;
  osc.frequency.setValueAtTime(hz*2**(bend/1200),start);
  osc.frequency.exponentialRampToValueAtTime(hz,start+Math.min(.32,attack+.08));
  const end=start+attack+hold+tail;
  if(vibrato){
    const breath=ctx.createOscillator(),depth=ctx.createGain();
    breath.frequency.value=4.7;
    depth.gain.setValueAtTime(0,start);
    depth.gain.linearRampToValueAtTime(9,start+.55);
    breath.connect(depth).connect(osc.detune);
    breath.start(start);
    breath.stop(end);
  }
  const gain=env.gain;
  gain.setValueAtTime(0,start);
  gain.linearRampToValueAtTime(peak,start+attack);
  gain.linearRampToValueAtTime(peak*.75,start+attack+hold);
  gain.exponentialRampToValueAtTime(.000001,end);
  osc.connect(env).connect(side).connect(out);
  osc.start(start);
  osc.stop(end);
}

async function renderRidges(){
  const rate=24000,frames=96*rate;
  const ctx=new OfflineAudioContext(2,frames+rate*12,rate);
  const hall=ctx.createGain();
  // Recede before the brass arrives, then open out across the final ridge.
  hall.gain.setValueAtTime(1,0);
  hall.gain.setValueAtTime(.94,56);
  hall.gain.linearRampToValueAtTime(.58,59.2);
  hall.gain.linearRampToValueAtTime(1.18,60);
  hall.gain.linearRampToValueAtTime(1.32,78);
  hall.gain.linearRampToValueAtTime(1,84);
  hall.connect(ctx.destination);
  let seed=1702;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Diffuse stereo tail and two early reflections from opposite valley walls.
  const impulse=ctx.createBuffer(2,rate*4,rate);
  for(let ch=0;ch<2;ch++){
    const x=impulse.getChannelData(ch);
    let air=0;
    for(let i=0;i<x.length;i++){
      air=.66*air+.34*(2*random()-1);
      x[i]=air*Math.min(i/1100,1)*Math.exp(-i/(rate*.65));
    }
  }
  const room=ctx.createConvolver(),wet=ctx.createGain();
  room.buffer=impulse;
  wet.gain.value=.48;
  hall.connect(room).connect(wet).connect(ctx.destination);
  for(const [time,level,pan] of [[.38,.14,-.65],[.77,.09,.67]]){
    const delay=ctx.createDelay(1),gain=ctx.createGain(),side=ctx.createStereoPanner();
    delay.delayTime.value=time;
    gain.gain.value=level;
    side.pan.value=pan;
    hall.connect(delay).connect(gain).connect(side).connect(ctx.destination);
  }
  const pitch=m=>440*2**((m-69)/12);
  function strings(t,m,v,pan,length){
    for(const [ratio,amp] of [[1,.65],[1.002,.43],[2,.34],[2.995,.15],[4.01,.07],[5,.026]]){
      ridgeTone(ctx,hall,t,pitch(m)*ratio,v*amp,1.15+random()*.65,length-2,3.4,pan,random()*9-4);
    }
  }
  function pluck(t,m,v,pan){
    const onset=t+random()*.034;
    for(const [r,a] of [[1,1],[2.001,.42],[3.006,.21],[4.02,.085],[5.05,.035]]){
      ridgeTone(ctx,hall,onset,pitch(m)*r,v*a,.008,.028,4.7/r,pan,12);
    }
  }
  function flute(t,m,v,duration){
    for(const [r,a] of [[1,1],[2,.14],[3,.08],[4,.023]]){
      ridgeTone(ctx,hall,t,pitch(m)*r,v*a,.18,duration-.26,1.25,-.23,-46,true);
    }
  }
  function drum(t,v){
    for(const [f,a] of [[56,1],[92,.38],[156,.14],[247,.07]]){
      ridgeTone(ctx,hall,t,f,v*a,.016,.05,1.8,0,590);
    }
  }
  // D minor pentatonic, a rising sixth at the crest, then the open fifth again.
  const changes=[
    [38,45,57],[34,41,53],[31,38,50],[33,40,55],
    [38,45,53],[29,36,57],[34,41,60],[36,43,52],
    [31,38,58],[34,41,65],[36,43,64],[33,40,55],
    [26,38,57],[34,41,62],[29,36,57],[36,43,55],
    [31,38,58],[34,41,60],[36,43,64],[38,45,65],
    [34,41,53],[36,43,55],[38,45,57],[29,36,57],
    [31,38,58],[34,41,65],[36,43,64],[26,38,57],
    [34,41,62],[31,38,57],[33,40,55],[38,45,57]
  ];
  const arc=[.47,.42,.46,.31,.56,.51,.63,.51,.68,.77,.81,.52,1,.88,.85,.78,.94,.92,1,.74,.89,.95,1,.84,.98,1,1,.91,.63,.45,.33,.24];
  changes.forEach(([root,fifth,high],i)=>{
    const t=i*3,v=arc[i];
    strings(t,root,.113*v,-.1,3.35);
    strings(t+.12,fifth,.068*v,.26,3.2);
    if(i>2&&i<30)strings(t+.25,high,.046*v,-.41,3);
    if(i>=8&&i<20){
      pluck(t+.06,root+12,.101*v,-.35);
      pluck(t+.81,fifth+12,.069*v,.32);
      pluck(t+1.54,root+24,.059*v,.49);
      if(i%2)pluck(t+2.64,fifth+12,.049*v,.13);
    }
    if([8,10,12,13,14,16,17,18,19].includes(i))drum(t,.14*v);
    if([11,15,17].includes(i))drum(t+2.63,.068);
  });
  for(const [start,notes] of [
    [0,[57,null,62,null,null,65,64,62]],
    [6,[55,null,57,60,57]],
    [12,[62,65,69,null,72,null,69,65]],
    [18,[65,null,62,null,60,55,57]],
    [24,[55,62,65,67,null,69,72]],
    [30,[67,64,62,60,57]],
    [36,[69,null,74,77,null,74,72,69]],
    [42,[65,69,null,72,67,null,64,62]],
    [48,[67,null,70,74,77,74,72]],
    [54,[76,72,67,null,69,65,62]],
    [84,[65,null,62,null,null,57,55]],
    [90,[52,null,57,null,50]]
  ]){
    notes.forEach((key,j)=>{
      if(key)pluck(start+j*.75+.1,key,(j%2 ? .082 : .111)*(.57+.56*arc[start/3]),.21+random()*.27);
    });
  }
  for(const [t,m,d] of [
    [9.2,64,1.5],[10.85,62,.9],[15.1,69,1.8],[17.2,65,.64],[18,62,2.1],
    [21.2,60,1.2],[22.6,57,.82],[26.3,70,1.45],[27.85,69,.7],[28.6,65,1.18],
    [31,64,1.55],[33,57,1.65],[35.58,60,.36],[36,62,2.34],[38.4,65,.48],
    [39,69,1.4],[40.54,70,1.22],[42,72,2.1],[44.28,69,.58],[45,67,1.9],
    [47.2,65,.58],[48,62,1.38],[49.55,67,1.2],[51,70,1.31],[52.55,72,1.17],
    [54,76,1.46],[55.52,72,.61],[56.27,69,.52],[57,74,2.68],[85,69,1.5],[87,65,2],[90.1,64,1.3],[91.6,62,1.6]
  ])flute(t,m,t>=36&&t<60 ? .076 : .048,d);
  for(const [t,m] of [[2.38,81],[11.45,76],[20.6,81],[35.5,88],[50.3,86],[58.65,81],[83.1,81],[89.4,74]]){
    ridgeTone(ctx,hall,t,pitch(m),.024,.041,.08,5.3,-.56,4);
    ridgeTone(ctx,hall,t+.04,pitch(m)*2.71,.006,.012,.02,2.2,.61);
  }
  // Two distant horns introduce the theme. In the last eight bars the strings
  // carry it an octave higher, over a moving cello line and answering brass.
  const wave=partials=>ctx.createPeriodicWave(new Float32Array(partials.length+1),Float32Array.of(0,...partials));
  const horn=wave([1,.86,.59,.46,.28,.21,.12,.08,.04]);
  const bow=wave([1,.56,.32,.2,.16,.13,.09,.075,.04,.03,.018]);
  function ensemble(t,key,length,v,pan,voice){
    for(const polarity of [-1,1]){
      const osc=ctx.createOscillator(),filter=ctx.createBiquadFilter();
      const amp=ctx.createGain(),side=ctx.createStereoPanner();
      const start=t+random()*.029,attack=Math.min(length*.33,voice===horn ? .21 : .43);
      const end=start+length;
      osc.setPeriodicWave(voice);
      osc.frequency.value=pitch(key);
      osc.detune.setValueAtTime(polarity*6-11,start);
      osc.detune.linearRampToValueAtTime(polarity*4,start+attack);
      osc.detune.linearRampToValueAtTime(polarity*7,end);
      side.pan.value=pan+polarity*.17;
      filter.Q.value=.48;
      filter.frequency.setValueAtTime(410,start);
      filter.frequency.exponentialRampToValueAtTime(voice===horn?1650:2700,start+attack);
      filter.frequency.exponentialRampToValueAtTime(680,end+.1);
      amp.gain.setValueAtTime(0,start);
      amp.gain.linearRampToValueAtTime(v*.55,start+attack);
      amp.gain.linearRampToValueAtTime(v*.39,end-.045);
      amp.gain.exponentialRampToValueAtTime(.00001,end+.66);
      osc.connect(filter).connect(amp).connect(side).connect(hall);
      osc.start(start);
      osc.stop(end+.67);
    }
  }
  // Soft cymbal swells across the two large downbeats.
  function swell(t,volume){
    const air=ctx.createBuffer(1,rate*5,rate),x=air.getChannelData(0);
    for(let i=0;i<x.length;i++)x[i]=random()*2-1;
    const source=ctx.createBufferSource(),band=ctx.createBiquadFilter(),amp=ctx.createGain();
    source.buffer=air;
    band.type='bandpass';
    band.frequency.setValueAtTime(820,t-2);
    band.frequency.exponentialRampToValueAtTime(4700,t);
    amp.gain.setValueAtTime(.00001,t-2);
    amp.gain.exponentialRampToValueAtTime(volume,t);
    amp.gain.exponentialRampToValueAtTime(.00001,t+3);
    source.connect(band).connect(amp).connect(hall);
    source.start(t-2);
  }
  swell(36,.034);swell(60,.061);swell(78,.046);
  for(const [t,key,d] of [[24,43,1.9],[26.25,50,2.8],[30,48,2.2],[33,45,1.7],
      [36,50,2],[38.25,53,.65],[39,58,2.5],[42,57,2.1],[45,55,2.7],
      [48,50,1.3],[49.5,55,1.4],[51,58,2.3],[54,60,2.5],[57,57,1.6]]){
    ensemble(t,key,d,t<36 ? .052 : .105,.28,horn);
  }
  const summit=[
    // bass, inner harmony, horn melody and beat lengths
    [34,53,[[50,2],[53,1],[58,1]]],
    [36,55,[[60,3],[55,1]]],
    [38,57,[[62,3],[60,1]]],
    [29,53,[[57,2],[53,2]]],
    [31,58,[[55,1.5],[58,.5],[62,2]]],
    [34,53,[[65,3],[62,1]]],
    [36,55,[[64,2],[60,1],[55,1]]],
    [26,57,[[62,4]]]
  ];
  summit.forEach(([bass,inner,line],i)=>{
    const t=60+3*i;
    const power=[.86,.91,1,.77,.94,1,.96,.88][i];
    ensemble(t,inner,2.94,.087*power,-.53,bow);
    ensemble(t,bass+12,2.93,.107*power,.07,horn);
    let cursor=t;
    for(const [key,beats] of line){
      ensemble(cursor,key,beats*.75,.163*power,.3,horn);
      ensemble(cursor+.045,key+12,beats*.75,.084*power,-.32,bow);
      cursor+=beats*.75;
    }
    drum(t,.185*power);
    if(i===7)return;
    for(const beat of [0,1,1.5,2.5,3,3.5]){
      ensemble(t+beat*.75,bass+(beat%1?19:12),.24,.082*power,-.21,bow);
    }
    drum(t+1.88,.093*power);
    if(i%2)drum(t+2.63,.118*power);
  });
  for(const t of [35.25,59.25,59.62,77.62])drum(t,.093);
  const raw=await ctx.startRendering();
  const loop=ctx.createBuffer(2,frames,rate);
  for(let channel=0;channel<2;channel++){
    const samples=raw.getChannelData(channel),out=loop.getChannelData(channel);
    out.set(samples.subarray(0,frames));
    for(let i=frames;i<samples.length;i++)out[i-frames]+=samples[i];
  }
  return loop;
}

// The same D/A colours as the score. Each gesture has a different contour.
const ridgeCues={
  tap:[[0,392,.043,.004,.128,0,85],[.007,988,.012,.006,.102,.07,12]],
  select:[[0,440,.044,.008,.21,0,0],[.037,659,.023,.013,.26,.1,0]],
  back:[[0,392,.039,.006,.19,.14,0],[.047,262,.034,.013,.29,-.18,0]],
  settle:[[0,196,.034,.034,.32,0,-20],[.042,392,.014,.04,.28,.12,0]],
  near:[[0,196,.085,.012,.62,0,160],[.065,587,.044,.034,1.1,.24,-18],[.19,880,.021,.09,1.05,-.3,0]],
  vista:[[0,147,.061,.12,1.3,0,0],[.04,440,.052,.24,1.48,-.35,-75],[.25,660,.034,.17,1.2,.42,0],[.42,1321,.012,.09,1.3,.2,0]],
  article:[[0,392,.045,.018,.46,-.28,22],[.09,294,.054,.047,.81,.24,0]],
  map:[[0,220,.06,.036,1.1,.2,0],[.12,294,.045,.082,.92,-.34,-25],[.27,587,.022,.125,1,.3,0]]
};
function playRidgeCue(ctx,out,kind,time){
  for(const [offset,hz,volume,attack,tail,pan,bend] of ridgeCues[kind]){
    ridgeTone(ctx,out,time+offset,hz,volume,attack,.024,tail,pan,bend);
  }
}

/* @include src/music/pass.js */
/* @include src/music/river.js */
/* @include src/music/scores.js */

const atlasSound=(()=>{
  const toggle=root.querySelector('#ha-sound-toggle');
  const dialog=root.querySelector('#ha-sound');
  const status=dialog.querySelector('[role=status]');
  const switches=dialog.querySelectorAll('[data-sound]');
  const enabled={music:false,cue:false};
  const score=dialog.querySelector('#ha-score');
  const requested=new URLSearchParams(location.search).get('score');
  if(Object.hasOwn(atlasScores,requested))score.value=requested;
  const voices=new Map();
  let context,preparing,player,idleTimer,cached;
  toggle.inert=false;
  toggle.addEventListener('click',()=>dialog.showModal());
  function sync(){
    for(const control of switches)control.setAttribute('aria-checked',String(enabled[control.dataset.sound]));
    toggle.toggleAttribute('data-playing',enabled.music||enabled.cue);
  }
  function stop(fade=.14){
    // Include the outgoing voice if mute interrupts a crossfade.
    for(const [voice,gain] of voices){
      const now=context.currentTime;
      const volume=gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(volume,now);
      gain.linearRampToValueAtTime(0,now+fade);
      voice.stop(now+fade);
    }
    player=null;
  }
  function fail(){
    enabled.music=enabled.cue=false;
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
  // Render one score at a time. Re-read the selection after every await so
  // a slow render cannot start music after mute or replace a later choice.
  async function prepare(){
    status.textContent='';
    if(!enabled.music){stop();return}
    if(player&&cached.id===score.value)return;
    status.textContent='正在准备《'+atlasScores[score.value].title+'》…';
    if(preparing)return;
    preparing=true;
    try{
      while(enabled.music&&(!player||cached.id!==score.value)){
        const id=score.value;
        const track=atlasScores[id];
        let buffer;
        try{
          buffer=cached?.id===id?cached.buffer:await track.render();
        }catch(error){
          if(!enabled.music||score.value!==id)continue;
          throw error;
        }
        if(!enabled.music||score.value!==id)continue;
        const fade=player ? .45 : .65;
        stop(fade);
        cached={id,buffer};
        player=context.createBufferSource();
        const level=context.createGain();
        voices.set(player,level.gain);
        player.addEventListener('ended',event=>voices.delete(event.target));
        level.gain.setValueAtTime(0,context.currentTime);
        level.gain.linearRampToValueAtTime(track.gain,context.currentTime+fade);
        player.buffer=buffer;
        player.loop=true;
        player.connect(level).connect(context.destination);
        player.start();
      }
      status.textContent='';
    }catch{fail()}
    finally{preparing=false}
  }
  score.addEventListener('change',prepare);
  for(const control of switches)control.addEventListener('click',()=>{
    const key=control.dataset.sound;
    enabled[key]=!enabled[key];
    sync();
    try{
      context??=new AudioContext();
      activity();
      if(key!=='music'){
        if(!enabled.cue){
          clearTimeout(settleTimer);
          fadeCue();
        }
        if(!enabled.music)status.textContent='';
        return;
      }
      prepare();
    }catch{fail()}
  });
  document.addEventListener('visibilitychange',activity);
  window.addEventListener('pagehide',()=>context?.suspend().catch(()=>{}));
  window.addEventListener('pageshow',activity);
  let cueBus,action,settleTimer;
  function fadeCue(){
    if(!cueBus)return;
    cueBus.gain.setTargetAtTime(0,context.currentTime,.014);
    cueBus=null;
  }
  function play(kind){
    if(!enabled.cue||document.hidden||!context)return;
    try{
      fadeCue();
      cueBus=context.createGain();
      cueBus.connect(context.destination);
      playRidgeCue(context,cueBus,kind,context.currentTime);
    }catch{fail()}
  }
  // A nested .click() (keyboard search or a forwarded button) belongs to
  // the same gesture. A navigation cue replaces its ordinary button sound.
  function queue(kind){
    clearTimeout(settleTimer);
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
    if(button.matches('.section-plot,summary,[role=switch],[aria-pressed],[data-kind],[data-mobile-view],[aria-expanded]'))return 'select';
    return 'tap';
  }
  root.addEventListener('click',event=>{
    if(event.target.matches('#atlas-explore')){
      const box=event.target.getBoundingClientRect();
      if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)queue('back');
      return;
    }
    const control=event.target.closest('.section-plot,button,a[href],summary,[role=button],[role=tab],[role=switch],input[type=search]');
    if(!control||control.matches('.sheet-handle,:disabled,[aria-disabled=true]'))return;
    if(event.isTrusted&&action){
      play(action.kind);
      action=null;
    }
    queue(controlKind(control));
  },true);
  root.addEventListener('change',event=>{
    if(event.target.matches('input[type=range],input[type=checkbox],input[type=radio],select'))queue('select');
  },true);
  root.addEventListener('atlas-sheet-change',()=>queue('select'));
  root.addEventListener('cancel',()=>queue('back'),true);
  root.addEventListener('keydown',event=>{
    if(event.target.closest('#atlas-explore')&&['ArrowDown','ArrowUp'].includes(event.key)&&!event.repeat)queue('select');
  },true);
  // Continuous camera input produces just one soft landing at rest.
  function settle(){
    if(!enabled.cue)return;
    clearTimeout(settleTimer);
    settleTimer=setTimeout(()=>play('settle'),210);
  }
  return {enter,settle};
})();
