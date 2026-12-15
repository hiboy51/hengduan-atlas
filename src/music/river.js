// 江源 · original wordless antiphon in E, thirteen eight-second phrases.
// Each phrase has its own breath. The far bank answers across the rests.
async function renderRiver(){
  const rate=24000,frames=104*rate;
  const ctx=new OfflineAudioContext(2,frames+10*rate,rate);
  let seed=4387;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pitch=m=>440*2**((m-69)/12);
  const mix=ctx.createGain();
  const cut=ctx.createBiquadFilter();
  cut.type='highpass';
  cut.frequency.value=32;
  cut.Q.value=.52;
  mix.connect(cut).connect(ctx.destination);
  function pan(bus,value){
    const node=ctx.createStereoPanner();
    node.pan.value=value;
    node.connect(bus);
    return node;
  }
  // The gorge has a broad, dark decay, with separate early reflections.
  const ir=ctx.createBuffer(2,rate*5,rate);
  for(let ch=0;ch<2;ch++){
    const x=ir.getChannelData(ch);
    let a=0,b=0;
    for(let i=0;i<x.length;i++){
      a+=.43*(rand()*2-1-a);
      b+=.04*(a-b);
      x[i]=(a-b)*Math.min(i/1600,1)*Math.exp(-i/(rate*.85));
    }
  }
  const room=ctx.createConvolver(),send=ctx.createGain();
  room.buffer=ir;
  send.gain.value=.65;
  send.connect(room).connect(cut);
  mix.connect(send);
  const canyon=ctx.createGain();
  canyon.connect(mix);
  for(const [seconds,amount,side] of [[.405,.21,.67],[.723,.115,-.73],[1.27,.056,.39]]){
    const delay=ctx.createDelay(2),wall=ctx.createBiquadFilter(),g=ctx.createGain();
    wall.frequency.value=1650;
    delay.delayTime.value=seconds;
    g.gain.value=amount;
    canyon.connect(delay).connect(wall).connect(g).connect(pan(mix,side));
  }

  const noise=ctx.createBuffer(1,rate*12,rate);
  const air=noise.getChannelData(0);
  for(let i=0;i<air.length;i++)air[i]=2*rand()-1;
  function rush(t,d,center,amount,attack,side){
    const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
    n.buffer=noise;
    filter.type='bandpass';
    filter.Q.value=1.4;
    filter.frequency.setValueAtTime(center*.65,t);
    filter.frequency.exponentialRampToValueAtTime(center,t+attack);
    filter.frequency.exponentialRampToValueAtTime(center*.56,t+d);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(amount,t+attack);
    g.gain.linearRampToValueAtTime(0,t+d);
    n.connect(filter).connect(g).connect(pan(mix,side));
    n.start(t,rand()*(12-d),d);
  }

  // A sustained pedal can bake its vowel into the harmonics. The moving
  // voice instead uses a glottal source and fixed resonances below.
  function wave(hz,centres){
    const harmonics=Math.min(44,Math.floor(10000/hz));
    const real=new Float32Array(harmonics+1),imag=new Float32Array(harmonics+1);
    for(let i=1;i<=harmonics;i++){
      const h=i*hz;
      let value=centres.length ? .085 : .85/i**.25;
      for(const [f,w,v] of centres)value+=v*Math.exp(-.5*((h-f)/w)**2);
      imag[i]=value/i;
    }
    imag[1]+=.31;
    return ctx.createPeriodicWave(real,imag);
  }
  const vowels=[
    [[415,105,1.2],[910,125,.9],[2280,210,.74]],
    [[705,145,1.25],[1110,161,1],[2630,300,.84]],
    [[325,120,1.3],[805,164,.55],[1780,210,.35]]
  ];
  function call(t,notes,gain,side,vowel=1,offset=0,drift=0){
    const d=notes.at(-1)[0];
    const start=t+rand()*.044;
    const hz=pitch(notes[0][1]+offset);
    const voice=ctx.createOscillator(),mouth=ctx.createBiquadFilter(),g=ctx.createGain();
    const pedal=notes.length===2;
    if(!pedal)gain*=.83;
    voice.setPeriodicWave(wave(hz,pedal ? vowels[vowel] : []));
    mouth.frequency.setValueAtTime(590,start);
    mouth.frequency.exponentialRampToValueAtTime(vowel===1?3420:2120,start+.46);
    mouth.frequency.exponentialRampToValueAtTime(930,start+d+.08);
    const wobble=ctx.createOscillator(),width=ctx.createGain();
    wobble.frequency.value=pedal ? .18+.13*rand() : 4.2+.83*rand();
    width.gain.setValueAtTime(0,start);
    width.gain.linearRampToValueAtTime(pedal ? 1+rand()*2 : 6+rand()*6,start+.82);
    wobble.connect(width).connect(voice.detune);
    voice.detune.value=drift;
    voice.frequency.setValueAtTime(hz*(pedal ? 1 : .962),start);
    g.gain.setValueAtTime(0,start);
    for(let i=0;i<notes.length-1;i++){
      const [at,key,stress=1]=notes[i],time=start+at;
      const f=pitch(key+offset);
      if(i){
        voice.frequency.exponentialRampToValueAtTime(f,time+.046);
      }else voice.frequency.exponentialRampToValueAtTime(f,time+.16);
      const end=start+notes[i+1][0];
      voice.frequency.linearRampToValueAtTime(f*(.996+.008*rand()),end-.046);
      g.gain.linearRampToValueAtTime(gain*stress,time+(pedal ? 1.17 : i ? .09 : .32));
      g.gain.linearRampToValueAtTime(gain*stress*(i===notes.length-2 ? .43 : .71),end-(pedal ? .68 : .08));
    }
    g.gain.linearRampToValueAtTime(0,start+d+.23);
    let source=voice;
    if(!pedal){
      for(const [f,w,weight] of vowels[vowel]){
        const resonance=ctx.createBiquadFilter();
        resonance.type='peaking';
        resonance.frequency.value=f;
        resonance.Q.value=f/(2*w);
        resonance.gain.value=weight*6.2;
        source=source.connect(resonance);
      }
    }
    source.connect(mouth).connect(g).connect(pan(canyon,side));
    wobble.start(start);voice.start(start);
    wobble.stop(start+d+.24);voice.stop(start+d+.24);
    if(!offset&&!pedal)rush(start,.68,1850,gain*.16,.16,side);
  }
  // Stopped silk strings, and a skin struck well below the melody.
  function strike(t,key,gain,side,drum=false){
    const bus=pan(drum ? mix : canyon,side);
    const modes=drum ? [[1,1,2.9],[1.56,.47,1.6],[2.12,.31,1.25]]
      : [[1,1,3.6],[2.004,.57,2.5],[3.015,.19,1.3],[5.04,.15,.7]];
    for(const [ratio,weight,duration] of modes){
      const osc=ctx.createOscillator(),g=ctx.createGain();
      const hz=pitch(key)*ratio;
      osc.frequency.setValueAtTime(hz*(drum ? 1.41 : 1.013),t);
      osc.frequency.exponentialRampToValueAtTime(hz,t+.098);
      g.gain.setValueAtTime(0,t);
      g.gain.linearRampToValueAtTime(gain*weight,t+(drum ? .042 : .015));
      g.gain.exponentialRampToValueAtTime(.00002,t+duration);
      osc.connect(g).connect(bus);
      osc.start(t);osc.stop(t+duration);
    }
    rush(t,drum ? .62 : .11,drum ? 240 : 1770,gain*.58,.022,side);
  }
  // The riverbed moves in long, overlapping spans, rarely on the call's beat.
  for(const [t,d,root,level] of [
    [0,10.4,28,.17],[9.2,6.8,38,.106],[15.1,8.3,33,.135],[22,10,28,.18],
    [31.4,8.8,31,.13],[39,9,38,.11],[47.3,8.8,33,.14],[55,9.2,28,.18],
    [63,7.7,36,.158],[69.9,6.2,31,.183],[75.1,5.6,38,.167],
    [79.7,9.6,33,.16],[88.1,9.8,28,.155],[96.9,9.1,35,.103]
  ]){
    call(t,[[0,root],[d]],level,0,2);
    call(t+.48,[[0,root+19],[d-.28]],level*.41,-.36,2,0,-4);
    call(t+.75,[[0,root+12],[d-.1]],level*.52,.31,0,0,5);
    rush(t,d,390,level*.42,d*.56,-.74);
    rush(t+.46,d,1150,level*.14,d*.71,.72);
  }
  // First ridge, a solo call and a far response.
  const ridge=[[0,64],[1.08,71,1.1],[2.86,69,.83],[3.45,67,.67],[4.8,64,.78],[6.4]];
  call(.34,ridge,.109,-.24);
  call(7.63,[[0,55],[1.43,59],[2.1,62,.81],[3.7,59,.69],[5.9]],.084,.54,0);
  call(15.7,[[0,57],[.87,64],[3.1,62,.82],[4.32,59,.7],[6.61]],.104,-.27);
  call(23.46,[[0,59],[.62,62],[2.6,57],[3.53,52,.8],[6.7]],.093,.45,2);
  // A close view of the water. Sparse ripples gather into a moving pulse.
  const stream=[
    [0,47],[3.3,59],[4,64],[6.49,71],[7.35,67],[11.9,50],[13.54,57],[14.13,62],[15,64],
    [21,45],[21.63,52],[23.1,59],[27.54,55],[28.41,52],[30,47],
    [32,43],[33.42,50],[34,59],[35.62,67],[36,64],[37.5,62],[38.33,59],
    [40,50],[40.73,57],[41.44,62],[43,69],[43.63,64],[45,57],[46.1,62],
    [47,45],[47.74,52],[48.5,59],[49.25,64],[50,69],[51.53,64],[52,59],[53.33,57],[54,52],
    [56,47],[56.72,52],[57.51,59],[58.36,64],[59,67],[60,71],[61.4,64],[62.43,59],
    [63.55,48],[64.28,55],[65,59],[66.43,64],[67.2,67],[68.53,64],[69.17,59],
    [71,50],[72.45,55],[73.9,62],[75.55,57],[76.24,62],[76.95,69],[78.2,64],[79,62],
    [81.2,52],[82.62,59],[84.12,64],[86.5,69],[88,64],[89.5,59],
    [92.5,47],[94,52],[94.95,59],[96.63,64],[99,59],[100.45,52]
  ];
  for(const [t,key] of stream)strike(t+.043*rand(),key,(key>60 ? .04 : .064)*(.82+rand()*.35),.94*rand()-.47);
  call(35,[[0,52],[2.3,55],[3.1,59],[6.47]],.055,.39,2);
  call(46.2,[[0,57],[2.3,59],[4.25,64],[7.1]],.068,-.25,0);
  for(const t of [21.3,30.8,46.8,52.45,55,58.13,60,62.47,63,66,68,69.55,71,74,75.13,78,79.74,83,87.9]){
    strike(t,30,t<50 ? .074 : t%1===0 ? .117 : .154,0,true);
  }
  // Over the pass. The same call returns in contrary motion over a low choir.
  function choir(t,notes){
    call(t,notes,.103,-.1);
    call(t+.11,notes,.037,.54,0,0,-7);
    call(t+.18,notes,.073,-.52,2,-12,6);
  }
  choir(55.83,ridge);
  call(60.27,[[0,52],[1.4,55],[2.61,59],[4.41,60],[7.8]],.08,.37,0);
  choir(64.21,[[0,67],[1.21,71],[2.24,74],[4.77,71,.87],[6.1]]);
  call(68.28,[[0,55],[2.04,62],[4.3,59],[7.1]],.076,.43,2);
  choir(71.32,[[0,71],[.95,74],[2.78,76,.72],[5.26,74,.88],[6.95,69,.79],[8.1]]);
  call(77.42,[[0,57],[1.38,62],[3,64],[6.45]],.085,.4,1);
  choir(80.38,[[0,69],[1.75,67],[3.32,64,.82],[6.9]]);
  call(89.55,[[0,59],[1.3,57,.89],[2.31,52,.71],[6.2]],.072,.21,2);

  // Fold the gorge's decay into the next downbeat before matching levels.
  const raw=await ctx.startRendering(),loop=ctx.createBuffer(2,frames,rate);
  let energy=0;
  for(let ch=0;ch<2;ch++){
    const x=loop.getChannelData(ch),y=raw.getChannelData(ch);
    x.set(y.subarray(0,frames));
    for(let i=frames;i<y.length;i++)x[i-frames]+=y[i];
    for(const sample of x)energy+=sample*sample;
  }
  const scale=.072/Math.sqrt(energy/(frames*2));
  for(let ch=0;ch<2;ch++){
    const x=loop.getChannelData(ch);
    for(let i=0;i<frames;i++)x[i]=.86*Math.tanh(x[i]*scale/.86);
  }
  return loop;
}
