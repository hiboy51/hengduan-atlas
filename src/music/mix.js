// Three tonal textures, built once per context. Spread each resonance
// over neighbouring partials so repeated actions do not ring at a single pitch.
function cueWaves(ctx){
  function resonance(bands){
    // Up to 3.5 times the centre frequency, with deterministic phases.
    const real=new Float32Array(449),imag=new Float32Array(449);
    let energy=0,seed=191;
    for(let i=1;i<real.length;i++){
      let v=0;
      for(const [center,width,level] of bands)v+=level*Math.exp(-.5*((i/128-center)/width)**2);
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      const phase=seed/4294967296*2*Math.PI;
      real[i]=v*Math.cos(phase);
      imag[i]=v*Math.sin(phase);
      energy+=v*v;
    }
    const norm=1/Math.sqrt(energy);
    for(let i=1;i<real.length;i++){real[i]*=norm;imag[i]*=norm}
    return ctx.createPeriodicWave(real,imag,{disableNormalization:true});
  }
  return {
    wood:resonance([[1,.195,1],[1.7,.255,.34],[2.47,.23,.095]]),
    paper:resonance([[1.04,.415,1],[1.88,.49,.39]]),
    air:resonance([[1,.005,1],[2.01,.065,.06]])
  };
}

// Maximum music-dependent gain (dB) and brief hold time (s).
const cueMix={
  tap:[7,.055],select:[6.5,.06],back:[7,.06],
  near:[5,.115],vista:[5,.135],article:[6,.09],map:[5,.10]
};
function createAtlasMix(ctx,musicOut=ctx.destination,cueOut=ctx.destination){
  const db=value=>10**(value/20);
  const music=ctx.createGain(),meter=ctx.createAnalyser(),dip=ctx.createGain();
  music.gain.value=.32;
  meter.fftSize=ctx.sampleRate>32000?4096:2048;
  const samples=new Float32Array(meter.fftSize);
  music.connect(meter).connect(dip).connect(musicOut);
  function setVolume(value){
    music.gain.setTargetAtTime(value,ctx.currentTime,.025);
  }
  let waves,voice,enabled=false,pressure=0,last=-Infinity;
  function fade(now){
    if(voice)voice.gain.setTargetAtTime(0,now,.009);
    voice=null;
  }
  function setCues(on){
    if(enabled===on)return;
    enabled=on;
    if(on)waves??=cueWaves(ctx);
    pressure=0;
    last=-Infinity;
    const now=ctx.currentTime;
    if(!on){
      fade(now);
      hold(dip.gain,now);
      dip.gain.setTargetAtTime(1,now,.055);
    }
  }
  function hold(gain,now){
    const current=gain.value;
    gain.cancelScheduledValues(now);
    gain.setValueAtTime(current,now);
  }
  function play(kind){
    if(!enabled)return;
    // Measure the listener's chosen level, before any momentary dip.
    // Quiet passages need no extra gain or attenuation.
    meter.getFloatTimeDomainData(samples);
    let power=0;
    for(const v of samples)power+=v*v;
    const rmsDb=10*Math.log10(power/samples.length);
    const strength=Math.max(0,Math.min(1,(rmsDb+43)/16));
    const [boost,duration]=cueMix[kind];
    const now=ctx.currentTime;
    const gain=dip.gain;
    hold(gain,now);
    // Let bursts lose a little weight without dropping even a very fast tap.
    pressure=(1+pressure)*Math.exp((last-now)/.39);
    last=now;
    const burst=pressure/(1+pressure);
    const target=db(-1.5*strength);
    gain.linearRampToValueAtTime(target,now+.014);
    gain.setValueAtTime(target,now+duration);
    gain.setTargetAtTime(1,now+duration,.085);
    fade(now);
    voice=ctx.createGain();
    voice.gain.value=db(boost*strength-6*burst);
    voice.connect(cueOut);
    for(const tone of ridgeCues[kind])ridgeTone(ctx,voice,now,waves,1-.58*burst,tone);
  }
  return {music,meter,setVolume,setCues,play};
}
