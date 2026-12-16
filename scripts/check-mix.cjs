// Render the real Web Audio graph. Keep stereo music and cues on separate
// channels for measurement, then add them for the local listening samples.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');

async function checkMix(page,dir,reference=false){
  const result=await page.evaluate(async reference=>{
    const rate=24000;
    const score=window.reviewScore||await renderRiver();
    const order=Object.keys(cueMix);
    const defaultGainDb=20*Math.log10(.32);
    let clip;
    const rows=[];
    let peak=0,recovery=0,solo=0;
    const db=(a,b)=>10*Math.log10(a/b);
    function energy(a,b,start,n){
      let p=0;
      for(let i=start;i<start+n;i++)p+=a[i]**2+b[i]**2;
      return p;
    }
    // Use the strongest 50 ms of the cue and the *same* 50 ms of music.
    function difference([l,r,x,y],start){
      let max=0,at=start;
      for(let i=start;i<start+rate*.36;i+=rate*.005){
        const p=energy(x,y,i,rate*.05);
        if(p>max){max=p;at=i}
      }
      return db(max,energy(l,r,at,rate*.05));
    }
    async function render(offset,shift,louder,rapid=false){
      const ctx=new OfflineAudioContext(4,rate*14,rate);
      const merge=ctx.createChannelMerger(4);
      merge.connect(ctx.destination);
      function pair(channel){
        const split=ctx.createChannelSplitter(2);
        split.connect(merge,0,channel);
        split.connect(merge,1,channel+1);
        return split;
      }
      const music=pair(0),effects=pair(2);
      const src=ctx.createBufferSource(),level=ctx.createGain();
      src.buffer=score;
      level.gain.value=riverGain;
      const mix=createAtlasMix(ctx,music,effects);
      // Use the same cues and the same current mixer at both listening levels.
      if(louder)mix.setVolume(.63);
      mix.setCues(true);
      src.connect(level).connect(mix.music);
      src.start(0,offset);
      const events=Array.from({length:rapid?48:order.length},(_,i)=>({
        t:.5+i*(rapid ? .055 : 1.9),kind:order[(i+shift)%order.length]
      }));
      // Suspending in the audio clock lets each gesture see the actual
      // preceding samples through the analyser, independent of CPU speed.
      const stops=events.map(({t})=>ctx.suspend(t));
      const disable=rapid&&ctx.suspend(7);
      const rendered=ctx.startRendering();
      for(const [i,event] of events.entries()){
        await stops[i];
        event.frame=Math.round(ctx.currentTime*rate);
        mix.play(event.kind);
        await ctx.resume();
      }
      if(rapid){
        await disable;
        mix.setCues(false);
        mix.play('near');
        await ctx.resume();
      }
      const b=await rendered;
      const stems=[0,1,2,3].map(i=>b.getChannelData(i));
      const pcm=new Int16Array(2*b.length);
      for(let i=0;i<b.length;i++)for(let c=0;c<2;c++){
        const v=stems[c][i]+stems[c+2][i];
        peak=Math.max(peak,Math.abs(v));
        pcm[2*i+c]=Math.round(v*32767);
      }
      if(rapid){
        function musicLevel(at){
          const reference=energy(score.getChannelData(0),score.getChannelData(1),offset*rate+at,rate);
          return db(energy(stems[0],stems[1],at,rate),reference*riverGain**2);
        }
        recovery=musicLevel(rate*5);
        solo=musicLevel(rate*9);
        if(energy(stems[2],stems[3],rate*7,rate)>0)throw Error('Cue played after mute');
        return;
      }
      if(offset===65&&shift===0&&!louder){
        const bytes=new Uint8Array(pcm.buffer);
        let encoded='';
        for(let i=0;i<bytes.length;i+=24576)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
        clip=encoded;
      }
      return Object.fromEntries(events.map(({kind,frame})=>[kind,difference(stems,frame)]));
    }
    const median=values=>{
      const sorted=values.sort((a,b)=>a-b);
      return +sorted[Math.floor(sorted.length/2)].toFixed(1);
    };
    if(reference){
      await render(65,0,false);
      return {clip};
    }
    for(const start of [0,32,56,65,88,106]){
      const high=[],normal=[];
      for(let i=0;i<order.length;i++){
        high.push(await render(start,i,true));
        normal.push(await render(start,i,false));
      }
      for(const cue of order)rows.push({start,cue,high:median(high.map(r=>r[cue])),normal:median(normal.map(r=>r[cue]))});
    }
    await render(65,0,false,true);
    // A short burst should lighten, never lose feedback, then regain the
    // original weight. Test the cues in isolation so the score cannot mask a miss.
    const ctx=new OfflineAudioContext(2,rate*5,rate),mix=createAtlasMix(ctx);
    mix.setCues(true);
    const times=[.1,.28,.46,.64,.82,1,1.18,1.36,4.5];
    const marks=times.map(t=>ctx.suspend(t)),frames=[];
    const output=ctx.startRendering();
    for(const mark of marks){
      await mark;
      frames.push(Math.round(ctx.currentTime*rate));
      mix.play('tap');
      await ctx.resume();
    }
    const b=await output;
    const powers=frames.map(frame=>energy(b.getChannelData(0),b.getChannelData(1),frame,rate*.12));
    const taps=powers.map(p=>db(p,powers[0]));
    return {clip,rows,peak,recovery,solo,defaultGainDb,taps};
  },reference);
  const name=reference?'before':'after';
  const target=dir+'/'+name+'.wav';
  execFileSync('ffmpeg',['-loglevel','error','-y','-f','s16le','-ar','24000','-ac','2','-i','pipe:0',
    '-af','afade=t=in:d=0.04,afade=t=out:st=13.85:d=0.15','-f','wav',target+'.tmp'],{input:Buffer.from(result.clip,'base64')});
  fs.renameSync(target+'.tmp',target);
  if(reference)return;
  const {rows,peak,recovery,solo,defaultGainDb}=result;
  console.table(rows);
  const {taps}=result;
  console.log({peak,recovery,solo,taps});
  assert.ok(taps.every(v=>Number.isFinite(v)&&v>-10)&&taps.at(-2)<-2&&Math.abs(taps.at(-1))<.25,
    'rapid feedback should soften and recover '+taps);
  assert.ok(Math.abs(solo-defaultGainDb)<.1,'disabling cues should preserve the chosen music level');
  assert.ok(peak<.95&&Math.abs(recovery-defaultGainDb)<.1,'clipping or failure to recover after repeated clicks');
  for(const row of rows){
    assert.ok(row.normal>=row.high-1&&row.normal<6,JSON.stringify(row));
    assert.ok(row.normal>=-3,JSON.stringify(row));
  }
}
module.exports=checkMix;
