// Render the real Web Audio graph. Keep stereo music and cues on separate
// channels for measurement, then add them for the local listening samples.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {execFileSync}=require('node:child_process');

async function checkMix(page,dir){
  const {clips,rows,peak,recovery,solo}=await page.evaluate(async()=>{
    const rate=24000;
    const score=await atlasScores.river.render();
    const order=['tap','select','back','settle','near','vista','article','map'];
    // The two envelopes changed since 331348a. Older cues were pure sines.
    const original={...ridgeCues,
      settle:[[0,196,.034,.034,.32,0,-20],[.042,392,.014,.04,.28,.12,0]],
      vista:[[0,147,.061,.12,1.3,0,0],[.04,440,.052,.24,1.48,-.35,-75],[.25,660,.034,.17,1.2,.42,0],[.42,1321,.012,.09,1.3,.2,0]]
    };
    const clips={},rows=[];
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
    async function render(offset,shift,legacy,rapid=false){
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
      level.gain.value=atlasScores.river.gain;
      const mix=createAtlasMix(ctx,music,effects);
      mix.setCues(!legacy);
      src.connect(level).connect(mix.music);
      src.start(0,offset);
      const events=Array.from({length:rapid?48:8},(_,i)=>({
        t:.5+i*(rapid ? .055 : 1.65),kind:order[(i+shift)%8]
      }));
      // Suspending in the audio clock lets each gesture see the actual
      // preceding samples through the analyser, independent of CPU speed.
      const stops=events.map(({t})=>ctx.suspend(t));
      const disable=rapid&&ctx.suspend(7);
      const rendered=ctx.startRendering();
      for(const [i,event] of events.entries()){
        await stops[i];
        event.frame=Math.round(ctx.currentTime*rate);
        if(legacy){
          for(const [delay,hz,vol,attack,tail,pan,bend] of original[event.kind]){
            ridgeTone(ctx,effects,ctx.currentTime+delay,hz,vol,attack,.024,tail,pan,bend);
          }
        }else mix.play(event.kind);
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
          return db(energy(stems[0],stems[1],at,rate),reference*atlasScores.river.gain**2);
        }
        recovery=musicLevel(rate*5);
        solo=musicLevel(rate*9);
        if(energy(stems[2],stems[3],rate*7,rate)>0)throw Error('Cue played after mute');
        return;
      }
      if(offset===65&&shift===0){
        const bytes=new Uint8Array(pcm.buffer);
        let encoded='';
        for(let i=0;i<bytes.length;i+=24576)encoded+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
        clips[legacy?'before':'after']=encoded;
      }
      return Object.fromEntries(events.map(({kind,frame})=>[kind,difference(stems,frame)]));
    }
    const median=values=>{
      const sorted=values.sort((a,b)=>a-b);
      return +((sorted[3]+sorted[4])/2).toFixed(1);
    };
    for(const start of [0,32,65]){
      const before=[],after=[];
      for(let i=0;i<8;i++){
        before.push(await render(start,i,true));
        after.push(await render(start,i,false));
      }
      for(const cue of order)rows.push({start,cue,before:median(before.map(r=>r[cue])),after:median(after.map(r=>r[cue]))});
    }
    await render(65,0,false,true);
    return {clips,rows,peak,recovery,solo};
  });
  console.table(rows);
  console.log({peak,recovery,solo});
  assert.ok(Math.abs(solo)<.1,'music should return to its original level when cues are off');
  assert.ok(peak<.95&&Math.abs(recovery+4)<.1,'clipping or failure to recover after repeated clicks');
  for(const row of rows){
    assert.ok(row.after>row.before+4&&row.after<13,JSON.stringify(row));
    if(row.start===65)assert.ok(row.after>=-3,JSON.stringify(row));
  }
  for(const [name,clip] of Object.entries(clips)){
    execFileSync('ffmpeg',['-loglevel','error','-y','-f','s16le','-ar','24000','-ac','2','-i','pipe:0',
      '-af','afade=t=in:d=0.04,afade=t=out:st=13.85:d=0.15','-f','wav',dir+'/'+name+'.tmp'],{input:Buffer.from(clip,'base64')});
    fs.renameSync(dir+'/'+name+'.tmp',dir+'/'+name+'.wav');
  }
}
module.exports=checkMix;
