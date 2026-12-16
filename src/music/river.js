// 江源 · an open circle of E, G, A, B and D. Voices cross the loop boundary
// independently, with no downbeat, percussion build or final cadence.
async function renderRiver(){
  const rate=24000,frames=120*rate;
  // Allow the last sustained note and its longest reflection to ring out.
  const ctx=new OfflineAudioContext(2,frames+18*rate,rate);
  let seed=4387;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pitch=m=>440*2**((m-69)/12);
  const mix=ctx.createGain(),far=ctx.createGain();
  const cut=ctx.createBiquadFilter();
  cut.type='highpass';
  cut.frequency.value=44;
  cut.Q.value=.55;
  mix.connect(cut).connect(ctx.destination);
  far.connect(mix);
  function pan(bus,value){
    const node=ctx.createStereoPanner();
    node.pan.value=value;
    node.connect(bus);
    return node;
  }

  // A soft diffuse valley, with a little more distance on the answering bank.
  const ir=ctx.createBuffer(2,rate*3.4,rate);
  for(let ch=0;ch<2;ch++){
    const x=ir.getChannelData(ch);
    let a=0,b=0;
    for(let i=0;i<x.length;i++){
      a+=.34*(rand()*2-1-a);
      b+=.048*(a-b);
      x[i]=(a-b)*Math.min(i/1700,1,(x.length-i)/9200)*Math.exp(-i/(rate*.87));
    }
  }
  const room=ctx.createConvolver(),send=ctx.createGain();
  room.buffer=ir;
  send.gain.value=.78;
  mix.connect(send).connect(room).connect(cut);
  for(const [seconds,amount,side] of [[.37,.19,.68],[.82,.105,-.64],[1.42,.061,.27]]){
    const delay=ctx.createDelay(2),wall=ctx.createBiquadFilter(),g=ctx.createGain();
    wall.frequency.value=1620;
    delay.delayTime.value=seconds;
    g.gain.value=amount;
    far.connect(delay).connect(wall).connect(g).connect(pan(mix,side));
  }
  const noise=ctx.createBuffer(1,rate*20,rate);
  const air=noise.getChannelData(0);
  for(let i=0;i<air.length;i++)air[i]=2*rand()-1;
  function breath(t,d,center,amount,attack,side){
    const n=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
    n.buffer=noise;
    filter.type='bandpass';
    filter.Q.value=1.12;
    filter.frequency.setValueAtTime(center*.67,t);
    filter.frequency.exponentialRampToValueAtTime(center,t+attack);
    filter.frequency.exponentialRampToValueAtTime(center*.60,t+d);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(amount,t+attack);
    g.gain.linearRampToValueAtTime(0,t+d);
    n.connect(filter).connect(g).connect(pan(mix,side));
    n.start(t,rand()*(20-d),d);
  }

  // Different spectra, attack lengths and pitch drift for each bow and breath.
  const waves=[
    [0,1,.61,.33,.16,.14,.08,.07,.047,.039,.02,.015,.01],
    [0,1,.47,.24,.11,.13,.054,.029,.025,.01],
    [0,1,.31,.077,.048,.056,.028,.012]
  ].map(a=>ctx.createPeriodicWave(new Float32Array(a.length),new Float32Array(a)));
  function swell(t,d,key,level,side,voice,cents,attack){
    const source=ctx.createOscillator(),g=ctx.createGain(),tone=ctx.createBiquadFilter();
    source.setPeriodicWave(waves[voice]);
    source.frequency.value=pitch(key);
    const hz=[820,1470,1940][voice]*(.9+.22*rand());
    tone.frequency.setValueAtTime(hz*.5,t);
    tone.frequency.exponentialRampToValueAtTime(hz,t+d*.45);
    tone.frequency.exponentialRampToValueAtTime(hz*.6,t+d);
    source.detune.setValueAtTime(cents-3,t);
    for(let i=1;i<=6;i++)source.detune.linearRampToValueAtTime(cents+rand()*5-2.5,t+i*d/6);
    const release=Math.min(.43*d,4.6);
    g.gain.setValueAtTime(0,t);
    g.gain.linearRampToValueAtTime(level*.32,t+attack*.44);
    g.gain.linearRampToValueAtTime(level,t+attack);
    g.gain.linearRampToValueAtTime(level*.84,t+d-release);
    g.gain.linearRampToValueAtTime(level*.28,t+d-release*.4);
    g.gain.linearRampToValueAtTime(0,t+d);
    source.connect(tone).connect(g).connect(pan(voice===2?far:mix,side));
    source.start(t);source.stop(t+d);
  }

  // Staggered bass and inner voices. The next foothold is already audible
  // when the preceding note recedes, including across 120 → 0.
  const bass=[
    [2.8,40],[14.7,38],[24.2,43],[34.9,33],[45.6,40],[55.8,35],
    [65.3,38],[75.1,33],[86.6,40],[97.1,43],[108.6,38],[116.7,35]
  ];
  for(const [i,[t,key]] of bass.entries()){
    const next=bass[i+1]?.[0]??120+bass[0][0],d=next-t+5.5;
    // Let the air show between bows, away from a common bar line.
    const space=i===2||i===5||i===8;
    swell(t,d-(space?2.2:0),key,space ? .064 : .099,-.06,0,0,space?5.6:4.2);
    if(!space)swell(t+1.2,d-.4,key+12,.037,.32,1,3,3.6);
  }
  const chords=[
    [0,47,55,64],[11,52,59,69],[21.5,50,57,64],[32,50,59,67],
    [41.2,52,57,62],[50.9,47,55,64],[61.3,50,57,64],[70.8,50,59,69],
    [81.4,52,57,64],[91.2,47,55,62],[101.7,50,59,64],[111.9,52,57,62]
  ];
  for(const [t,low,mid,high] of chords){
    const open=t===21.5||t===50.9||t===81.4;
    swell(t,open?10.5:15.8,low,open ? .044 : .055,-.41,1,-4,4.8);
    if(!open)swell(t+1.05,15.6,low,.035,.46,1,4,5.4);
    swell(t+3.5,open?11.3:14.1,mid,.041,.26,1,-2,4.2);
    swell(t+5.2,12.6,high,open ? .016 : .024,-.27,2,3,4.6);
    breath(t,15,470,.056,6+rand()*4,-.61);
    breath(t+3,13,1650,.011,6.6,.63);
  }
  // Short phrases on opposite slopes. Air starts a little before the note.
  for(const [t,key,d,side] of [
    [4.1,64,4.8,-.31],[7.4,71,4.6,-.24],[13.8,69,4.9,.43],[17.5,62,4.4,.37],
    [25.1,67,5.8,.25],[29.6,64,4.5,.21],[36.6,59,4.9,-.47],[39.7,62,5.3,-.42],
    [47.6,69,5.9,-.15],[51.5,67,4.7,-.3],[57.9,64,5.6,.43],[62.4,59,4.2,.3],
    [69.3,62,4.5,.21],[72.4,69,5.8,.28],[80,64,5.9,-.3],[84.7,67,4.4,-.38],
    [92.1,59,4.9,.49],[95.4,64,6.1,.31],[103.3,71,4.7,-.29],[107.1,69,4.3,-.33],
    [113.2,62,5.3,.21],[117.1,59,5.8,.31]
  ]){
    const level=key>67 ? .045 : .059;
    breath(t-.23,d*.8,2100,.012,.82,side);
    swell(t,d,key,level,side,2,-3,1.17);
    swell(t+.21,d-.12,key,level*.39,-side,1,5,1.49);
  }

  // Damped silk strings and their sympathetic harmonics. The gaps in one
  // strand make room for a response elsewhere, without a repeating pulse.
  function silk(t,key,side,weight){
    const bus=pan(far,side);
    for(const [ratio,level,d] of [[1,1,5.4],[2.002,.47,3.5],[3.009,.21,2.8],[5.014,.082,1.7]]){
      const osc=ctx.createOscillator(),env=ctx.createGain();
      const hz=pitch(key)*ratio,peak=.061*level*weight;
      osc.frequency.setValueAtTime(hz*1.005,t);
      osc.frequency.exponentialRampToValueAtTime(hz,t+.15);
      env.gain.setValueAtTime(0,t);
      env.gain.linearRampToValueAtTime(peak,t+.029);
      env.gain.exponentialRampToValueAtTime(peak*.31,t+d*.17);
      env.gain.exponentialRampToValueAtTime(.000001,t+d);
      osc.connect(env).connect(bus);
      osc.start(t);osc.stop(t+d);
    }
    breath(t,.19,1480,.021*weight,.04,side);
  }
  for(const [t,side,notes] of [
    [1.2,.36,[52,59,64]],[10.7,-.47,[71,67]],[16.25,.21,[50,57,62,69]],
    [22.4,-.28,[55,64,71]],[27.85,.44,[71,62,59]],[33.7,-.34,[52,57]],
    [40.5,.29,[57,64,69]],[46.3,-.38,[52,59,67]],[54.4,.36,[74,71,62]],
    [60.6,-.32,[47,59,64]],[67.5,.43,[50,57,62]],[74.6,-.43,[69,64]],
    [79.15,.17,[57,64,71]],[86.4,-.25,[52,59]],[90.9,.42,[67,71,62]],
    [97,-.49,[55,62,64]],[104.3,.31,[59,62]],[110.7,-.3,[50,57,64]],[117,.35,[59,52]]
  ]){
    let at=t;
    for(const key of notes){
      silk(at,key,side,(key>62 ? .78 : 1)*(.82+rand()*.31));
      at+=.65+rand()*1.63;
    }
  }
  // A few thin upper partials pass overhead while the bass rests.
  for(const [t,key,side] of [[18.8,76,-.49],[27.2,74,.56],[48.1,71,.38],
    [58.6,76,-.41],[83.8,74,-.43],[88.9,71,.45],[101.3,79,.24]]){
    swell(t,6.7,key,.013,side,2,-2,2.4);
    swell(t+.34,5.3,key,.008,-side,2,6,1.72);
  }
  // Light, irregular replies to the lower plucks. No common accent with the bows.
  for(const [at,key,side] of [[8.85,76,.57],[30.21,79,-.39],[42.87,76,-.41],
    [59.7,71,.38],[70.88,74,-.43],[89.46,76,.56],[108.41,79,-.36]]){
    silk(at,key,side,.32);
    silk(at+.38,key===71?64:key-5,-side,.18);
  }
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
