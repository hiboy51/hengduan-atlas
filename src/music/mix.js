// Gain limits in dB, then hold time in seconds. The sustained gestures
// need less boost and more space for their second note.
const cueMix={
  tap:[8,.085],select:[7,.11],back:[8,.12],
  near:[2.5,.19],vista:[3,.26],article:[4.5,.21],map:[4,.24]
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
  // A few quiet upper partials keep low cues audible on small speakers.
  const colour=ctx.createPeriodicWave(new Float32Array(5),new Float32Array([0,1,.26,.14,.05]),{disableNormalization:true});
  let voice,enabled=false;
  function fade(now){
    if(voice)voice.gain.setTargetAtTime(0,now,.014);
    voice=null;
  }
  function setCues(on){
    if(enabled===on)return;
    enabled=on;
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
    const target=db(-3*strength);
    gain.linearRampToValueAtTime(target,now+.007);
    gain.setValueAtTime(target,now+duration);
    gain.setTargetAtTime(1,now+duration,.105);
    fade(now);
    voice=ctx.createGain();
    voice.gain.value=db(boost*strength);
    voice.connect(cueOut);
    for(const [offset,hz,volume,attack,tail,pan,bend] of ridgeCues[kind]){
      ridgeTone(ctx,voice,now+offset,hz,volume,attack,.024,tail,pan,bend,colour);
    }
  }
  return {music,meter,setVolume,setCues,play};
}
