// 越过山口 · 24 measures of six beats. The horn's fourth and minor third
// return in the upper strings when the valley opens into E major.
async function renderPass(){
  const rate=24000;
  // Bar lengths in seconds. Give the longer cadences room to breathe.
  const bars=[4.8,4.4,4.2,4.7, 4.2,4.1,4,4.5, 3.9,3.8,3.75,4.35,
              4.2,4,4,4.25, 3.85,3.9,3.95,4.3, 4.5,4.6,4.7,5];
  const at=[0];
  for(const length of bars)at.push(at.at(-1)+length);
  const frames=Math.round(rate*at.at(-1));
  const ctx=new OfflineAudioContext(2,frames+rate*9,rate);
  let seed=8123;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const hz=key=>440*2**((key-69)/12);
  const time=(bar,beat=0)=>at[bar]+beat*bars[bar]/6;
  const stage=ctx.createGain();
  stage.connect(ctx.destination);

  // De-correlated stereo reflections, with a darker and denser late field.
  const impulse=ctx.createBuffer(2,4*rate,rate);
  for(let c=0;c<2;c++){
    const x=impulse.getChannelData(c);
    let last=0;
    for(let n=0;n<x.length;n++){
      const t=n/rate;
      last=.71*last+.29*(2*rand()-1);
      x[n]=last*Math.min(1,Math.max(0,(t-.048)/.13))*Math.exp(-t/.71);
    }
  }
  const hall=ctx.createConvolver(),wet=ctx.createGain();
  hall.buffer=impulse;
  wet.gain.value=.58;
  stage.connect(hall).connect(wet).connect(ctx.destination);
  for(const [position,delay] of [[-.73,.212],[.8,.364]]){
    const wall=ctx.createDelay(),side=ctx.createStereoPanner(),gain=ctx.createGain();
    wall.delayTime.value=delay;
    side.pan.value=position;
    gain.gain.value=.105;
    stage.connect(wall).connect(gain).connect(ctx.destination);
  }

  // Each register has a different spectral envelope. The choir's vowels
  // stay in place as the fundamental moves. No recordings or sample banks.
  const waves=new Map();
  function timbre(section,key){
    const id=section+key;
    if(waves.has(id))return waves.get(id);
    const f=hz(key),harmonics=Math.min(36,Math.floor(8800/f));
    const re=new Float32Array(harmonics+1),im=new Float32Array(harmonics+1);
    for(let n=1;n<=harmonics;n++){
      const peak=(center,width)=>Math.exp(-(((n*f-center)/width)**2));
      const phase=rand()*Math.PI*2;
      let a;
      if(section==='choir')a=(.16+1.2*peak(510,135)+.54*peak(920,180)+.12*peak(2600,380))/n;
      else if(section==='horn')a=(1+.87*peak(570,260))/(n**.83*(1+(n*f/1310)**3));
      else a=(.72+.78*peak(485,180)+.56*peak(2300,520))/(n**1.02*(1+(n*f/3750)**2));
      re[n]=Math.cos(phase)*a;
      im[n]=Math.sin(phase)*a;
    }
    const wave=ctx.createPeriodicWave(re,im);
    waves.set(id,wave);
    return wave;
  }
  function line(section,t,key,len,level,pan){
    const solo=section==='horn',voices=solo?2:4;
    const group=ctx.createGain(),filter=ctx.createBiquadFilter();
    const attack=Math.min(len*.31,solo ? .28 : section==='choir' ? 1.7 : .86);
    const end=t+len,release=solo ? .62 : 1.8;
    group.gain.setValueAtTime(0,t);
    group.gain.linearRampToValueAtTime(level,t+attack);
    group.gain.linearRampToValueAtTime(level*(.68+rand()*.25),t+len*.66);
    group.gain.linearRampToValueAtTime(.55*level,end);
    group.gain.exponentialRampToValueAtTime(.00001,end+release);
    const cutoff=solo?1350:section==='choir'?2100:3400;
    filter.Q.value=.34;
    filter.frequency.setValueAtTime(cutoff*.36,t);
    filter.frequency.exponentialRampToValueAtTime(cutoff,t+attack*1.55);
    filter.frequency.exponentialRampToValueAtTime(cutoff*.48,end+.22);
    group.connect(filter).connect(stage);
    for(let i=0;i<voices;i++){
      const osc=ctx.createOscillator(),side=ctx.createStereoPanner();
      const start=t+rand()*(solo ? .026 : .105),offset=(i/(voices-1)-.5);
      side.pan.value=pan+offset*(solo ? .18 : .64);
      osc.setPeriodicWave(timbre(section,key));
      osc.frequency.value=hz(key);
      const cents=offset*(solo?4:16);
      osc.detune.setValueAtTime(cents-(solo?19:4),start);
      osc.detune.linearRampToValueAtTime(cents,start+.12);
      // Independent bow drift and vibrato, strongest in the middle of a note.
      const speed=4.4+rand()*.92,amount=solo?4:7;
      for(let dt=.16;dt<len+.2;dt+=.042){
        const motion=Math.sin(dt*speed*2*Math.PI)*amount*Math.min(1,dt*.94);
        osc.detune.linearRampToValueAtTime(cents+motion+(rand()-.5)*3,start+dt);
      }
      osc.connect(side).connect(group);
      osc.start(start);osc.stop(end+release);
    }
  }
  // A loosely struck skin and a few very quiet wire harmonics.
  function strike(t,f,volume,pan,skin){
    const modes=skin?[[1,1],[1.51,.55],[2.11,.22],[3.13,.15]]:[[1,1],[2.003,.39],[3.016,.18],[5.04,.045]];
    for(const [r,g] of modes){
      const osc=ctx.createOscillator(),env=ctx.createGain(),side=ctx.createStereoPanner();
      const tail=(skin?2.9:4.2)/Math.sqrt(r);
      osc.frequency.setValueAtTime(f*r*(skin?1.44:1.006),t);
      osc.frequency.exponentialRampToValueAtTime(f*r,t+.145);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(volume*g,t+(skin ? .023 : .013));
      env.gain.exponentialRampToValueAtTime(.00001,t+tail);
      side.pan.value=pan;
      osc.connect(env).connect(side).connect(stage);
      osc.start(t);osc.stop(t+tail);
    }
  }
  // Bass and two freely moving inner parts. The initial C-sharp pedal
  // survives a change of harmony before giving way to the climbing bass.
  const chords=[
    [37,44,51],[37,47,52],[33,49,56],[32,47,51],
    [33,52,59],[35,47,56],[30,49,57],[32,51,56],
    [33,49,56],[32,47,52],[30,45,52],[35,42,54],
    [28,47,56],[39,47,54],[37,44,52],[33,52,61],
    [35,47,56],[34,49,54],[33,49,56],[35,47,54],
    [28,47,56],[33,49,52],[32,47,54],[37,44,51]
  ];
  const dynamics=[.45,.5,.47,.36,.51,.53,.56,.42,.61,.66,.73,.67,
                  .86,.75,.82,.77,.8,.87,.93,1,.98,.65,.43,.29];
  chords.forEach(([bass,mid,top],i)=>{
    const t=at[i],v=dynamics[i],d=bars[i];
    line('bow',t,bass,i===20 ? d*.44 : d,.097*v,-.06);
    line('bow',t+.09,mid,i===20 ? d*.61 : d-.12,.063*v,.33);
    line('bow',t+.28,top,d-.32,.054*v,-.44);
    if(i>=4&&i<=21)line('choir',t+.22,top+12,d-.35,.048*v,.22);
    if(i>=8&&i<20){
      line('bow',t,bass+12,d*.41,.084*v,-.28);
      line('bow',time(i,3.45),mid,d*.29,.057*v,-.15);
      if(i>=12)line('bow',t+.1,mid+12,d-.11,.072*v,.4);
      if(i!==11&&i!==15)strike(t,hz(bass+12)/2,.26*v,.04,true);
    }
  });
  // Six-beat phrases with breathing space left between the two slopes.
  // Each event is onset in beats, MIDI pitch, duration in beats.
  const melody=[
    [[.18,56,1.1],[1.45,61,1.35],[3,64,2.55]],
    [[.12,63,1.6],[2,59,3]],
    [[.33,57,2],[2.5,61,1],[3.54,59,2]],
    [[0,56,3.1]],
    [[.7,64,1.2],[2,68,1.95],[4.1,66,1.13],[5.4,64,.58]],
    [[0,59,3],[3.15,56,1.5]],
    [[.5,57,1],[1.65,61,1.12],[3,64,2.65]],
    [[.1,63,3.3]],
    [[.23,52,1],[1.5,57,1.4],[3,61,2.8]],
    [[0,59,1.7],[2,56,.8],[3,52,2.5]],
    [[0,54,1.4],[1.5,57,1.3],[3,61,2.75]],
    [[.15,59,2],[2.4,54,1],[4.4,59,1.4]],
    [[0,64,2.6],[2.78,68,1.7],[4.65,66,1.2]],
    [[0,63,2.7],[3,59,2.5]],
    [[0,56,1.34],[1.5,61,1.36],[3,64,2.8]],
    [[0,68,3.48],[3.7,66,1.15],[5,64,.9]],
    [[0,59,2.6],[2.9,64,1.84],[5,68,.84]],
    [[0,70,2.7],[3,66,1.35],[4.55,61,1.3]],
    [[0,64,1.4],[1.5,68,1.4],[3,73,2.85]],
    [[0,71,2.6],[2.8,66,1.1],[4,63,1.7]],
    [[0,64,4.7]],[[.3,61,1.6],[2.09,59,2.3]],
    [[0,56,3.15]],[]
  ];
  melody.forEach((notes,i)=>{
    const high=i>=12&&i<=20;
    for(const [beat,key,duration] of notes){
      const t=time(i,beat),d=duration*bars[i]/6;
      if(i<4||(i>=8&&i<12)||i===18||i===19){
        line('horn',t,high?key-12:key,d,high ? .19 : .139,.14);
      }
      if(i>=4&&i<8||high||i>20){
        line('bow',t+.028,key,d,high ? .122 : .073,-.28);
      }
    }
  });
  // Long horn answers leave the quicker turns to the strings. Save the
  // doubled octave for two measures, then let the low voices fall away.
  for(const [i,b,key,d] of [[12,.05,52,4.45],[13,.72,54,1.8],[13,2.85,51,2.2],
      [15,.83,52,2.7],[15,3.78,56,2],[16,.25,54,2.25],[16,3.1,59,2.6],
      [17,.12,61,3.5],[17,4.13,54,1.32],[20,0,52,2.2]]){
    line('horn',time(i,b),key,d*bars[i]/6,.167,.14);
  }
  // The higher countermelody arrives late and carries over the cadence.
  for(const [i,key] of [[12,71],[13,66],[14,68],[15,73],[16,71],[17,73],[18,76],[19,75],[20,76]]){
    line('choir',time(i,.6),key,bars[i]*.81,.09,.38);
  }
  for(const [i,b,key] of [[0,.1,73],[1,4,68],[3,4.1,71],[3,4.72,75],[5,4,71],
      [6,1.05,73],[7,3.2,68],[8,2.45,64],[11,4.9,66],[15,3.12,76],
      [20,4,71],[21,4.32,68],[22,3.7,63],[23,1.35,68],[23,2.2,63]]){
    strike(time(i,b),hz(key),.049,i%2 ? .52 : -.48,false);
  }
  for(const [i,b,v] of [[7,5.31,.12],[10,4.63,.14],[11,4.7,.13],[11,5.42,.18],
      [13,3,.12],[15,4.85,.13],[16,3.3,.17],[17,3,.14],[17,5.34,.12],
      [18,3,.2],[18,4.54,.14],[19,2.6,.19],[19,4.58,.15],[19,5.25,.18]]){
    strike(time(i,b),69,v,-.22,true);
  }

  const raw=await ctx.startRendering();
  const result=ctx.createBuffer(2,frames,rate);
  // Fold the reverberant field into the opening before matching audition levels.
  let power=0,peak=0;
  for(let c=0;c<2;c++){
    const src=raw.getChannelData(c),out=result.getChannelData(c);
    out.set(src.subarray(0,frames));
    for(let i=frames;i<src.length;i++)out[i-frames]+=src[i];
    for(const x of out){power+=x*x;peak=Math.max(peak,Math.abs(x));}
  }
  const gain=Math.min(.86/peak,.072/Math.sqrt(power/(frames*2)));
  for(let c=0;c<2;c++){
    const out=result.getChannelData(c);
    for(let n=0;n<frames;n++)out[n]*=gain;
  }
  return result;
}
