// Local listening copies only. Run after scripts/debug.py --build-only.
const {chromium}=require('playwright');
const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir='dist/debug/listen';
const code=execFileSync('python3',['-c',
  'from scripts.build import expand,PROJECT; print(expand(PROJECT/"src/sound.js"))'
],{encoding:'utf8'}).split('const atlasSound=')[0];
const ids=['pass','river','ridges-v3'];
const tracks={};
async function exportScore(browser,id){
  const page=await browser.newPage();
  await page.addScriptTag({content:code});
  const {pcm,shape,...stats}=await page.evaluate(async id=>{
    const {gain,render,title}=atlasScores[id];
    const start=performance.now();
    const b=await render();
    const renderMs=Math.round(performance.now()-start);
    if(b.numberOfChannels!==2||b.sampleRate!==24000)throw Error('Expected 24 kHz stereo');
    const out=new Int16Array(b.length*2);
    let peak=0,power=0,join=0;
    for(let c=0;c<2;c++){
      const samples=b.getChannelData(c);
      join=Math.max(join,Math.abs(samples[0]-samples.at(-1)));
      for(let i=0;i<b.length;i++){
        const sample=samples[i]*gain;
        peak=Math.max(peak,Math.abs(sample));
        power+=sample*sample;
        out[i*2+c]=Math.round(sample*32767);
      }
    }
    const shape=Array.from({length:160},(_,i)=>{
      const step=Math.floor(out.length/160);
      let sum=0;
      for(const v of out.subarray(i*step,(i+1)*step))sum+=v*v;
      return Math.max(1,Math.round(Math.sqrt(sum/step)/105));
    });
    const bytes=new Uint8Array(out.buffer);
    let pcm='';
    for(let i=0;i<bytes.length;i+=24576)pcm+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
    return {pcm,shape,title,renderMs,seconds:b.duration,peak,rms:Math.sqrt(power/out.length),join};
  },id);
  await page.close();
  console.log(id,stats);
  tracks[id]={title:stats.title,seconds:stats.seconds,shape};
  assert.ok(stats.peak<.99&&stats.rms>.005&&stats.join<.02);
  const file='dist/'+id+'.pcm';
  fs.writeFileSync(file,Buffer.from(pcm,'base64'));
  const input=['-y','-nostats','-hide_banner','-f','s16le','-ar','24000','-ac','2','-i',file];
  const mp3=dir+'/'+id+'.mp3';
  execFileSync('ffmpeg',[...input,'-loglevel','error','-b:a','160k','-f','mp3',mp3+'.tmp']);
  fs.renameSync(mp3+'.tmp',mp3);
  const result=spawnSync('ffmpeg',[...input,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'});
  assert.equal(result.status,0);
  console.log(result.stderr.split('Summary:').at(-1).split('[out#')[0]);
}
(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch();
  try{
    const mixPage=await browser.newPage();
    await mixPage.addScriptTag({content:code});
    await require('./check-mix.cjs')(mixPage,dir);
    await mixPage.close();
    for(const id of ids)await exportScore(browser,id);
    // Use the same cue synthesizer and pitches as the map.
    fs.writeFileSync(dir+'/scores.js',code+'\nconst tracks='+JSON.stringify(tracks)+';');
    const archive=fs.existsSync(dir+'/previous.html');
    fs.writeFileSync(dir+'/index.html',fs.readFileSync('design/music-review.html','utf8')
      .replace('<!-- archive -->',archive?'<a href="previous.html">往期试听 ↗</a>':''));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
