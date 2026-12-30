// Convert the existing atlas loop for offline playback. Never run a live
// AudioContext or apply the user's volume, the loop fade or the mix twice.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const assert=require('node:assert/strict');

async function render(){
  const browser=await chromium.launch({args:['--mute-audio']});
  try{
    const page=await browser.newPage({offline:true});
    await page.addScriptTag({path:'src/music/river.js'});
    return await page.evaluate(async()=>{
      const b=await renderRiver();
      if(b.numberOfChannels!==2||b.sampleRate!==24000||b.duration!==120)throw Error('Unexpected loop format');
      const bytes=new Uint8Array(b.length*4),pcm=new DataView(bytes.buffer);
      let peak=0,power=0,join=0;
      for(let c=0;c<2;c++){
        const samples=b.getChannelData(c);
        join=Math.max(join,Math.abs(samples[0]-samples.at(-1)));
        for(let i=0;i<b.length;i++){
          const v=samples[i];
          peak=Math.max(peak,Math.abs(v));
          power+=v*v;
          pcm.setInt16(i*4+2*c,Math.round(v*32767),true);
        }
      }
      let data='';
      for(let i=0;i<bytes.length;i+=24576)data+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
      return {data,peak,rms:Math.sqrt(power/(b.length*2)),join};
    });
  }finally{await browser.close()}
}

(async()=>{
  const out=process.argv[2];
  assert(out?.endsWith('.flac')&&!fs.existsSync(out)&&!fs.existsSync(out+'.json'),'Pass a new .flac output path');
  const {data,...levels}=await render();
  const pcm=Buffer.from(data,'base64');
  assert(pcm.length===24000*120*4&&levels.peak<1&&levels.rms>.005&&levels.join<.02,'Invalid loop');
  execFileSync('ffmpeg',['-v','error','-n','-f','s16le','-ar','24000','-ac','2','-i','pipe:0',
    '-map_metadata','-1','-bitexact','-compression_level','8','-f','flac',out],{input:pcm});
  const decoded=execFileSync('ffmpeg',['-v','error','-xerror','-i',out,'-f','s16le','pipe:1'],
    {maxBuffer:pcm.length+1024});
  assert(decoded.equals(pcm),'The packaged loop must decode sample-for-sample');
  const sha=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  // Web Audio renderers can round the last bit differently across runs.
  // Freeze one checked master and its input digest for all release builds.
  fs.writeFileSync(out+'.json',JSON.stringify({
    sourceSha256:sha('src/music/river.js'),flacSha256:sha(out)
  },null,2)+'\n',{flag:'wx'});
  console.log('Verified 120 s stereo, 24 kHz, 16-bit FLAC:',fs.statSync(out).size,'bytes',levels);
})().catch(error=>{console.error(error);process.exitCode=1});
