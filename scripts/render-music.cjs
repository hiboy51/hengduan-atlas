// Local listening copies only. Run after scripts/debug.py --build-only.
const {chromium}=require('playwright');
const {execFileSync,spawnSync}=require('node:child_process');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir='dist/debug/listen';
const code=execFileSync('python3',['-c',
  'import sys; sys.path.insert(0,"scripts"); from build import expand,PROJECT; print(expand(PROJECT/"src/sound.js"))'
],{encoding:'utf8'}).split('const atlasSound=')[0];
// Only the local listening room needs the previous score. Read the exact
// RC3 source without checking it out or putting a second score in the atlas.
const baseline='5c985b67fc23cd7a80cbdcb34c51ccfc16ad1323';
const previous=path=>execFileSync('git',['show',baseline+':'+path],{encoding:'utf8'});
const oldCode=previous('src/sound.js').split('const atlasSound=')[0]
  .replace(/\/\* @include (src\/music\/\w+\.js) \*\//g,(_,path)=>previous(path));

async function exportScore(page){
  const id='river';
  const {pcm,shape,...stats}=await page.evaluate(async()=>{
    const title="江源",gain=riverGain;
    const start=performance.now();
    const b=window.reviewScore=await renderRiver();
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
  });
  console.log(id,stats);
  assert.ok(stats.peak<.99&&stats.rms>.005&&stats.join<.02);
  const file='dist/'+id+'.pcm';
  fs.writeFileSync(file,Buffer.from(pcm,'base64'));
  const input=['-y','-nostats','-hide_banner','-f','s16le','-ar','24000','-ac','2','-i',file];
  const mp3=dir+'/'+id+'.mp3';
  execFileSync('ffmpeg',[...input,'-loglevel','error','-b:a','160k','-f','mp3',mp3+'.tmp']);
  fs.renameSync(mp3+'.tmp',mp3);
  const result=spawnSync('ffmpeg',[...input,'-af','ebur128=peak=true','-f','null','-'],{encoding:'utf8'});
  assert.equal(result.status,0);
  const summary=result.stderr.split('Summary:').at(-1).split('[out#')[0];
  console.log(summary);
  const lra=Number(summary.match(/LRA:\s+([\d.]+) LU/)[1]);
  assert.ok(lra>=2&&lra<6,'unexpected sustained dynamics '+lra);
  return {title:stats.title,seconds:stats.seconds,shape};
}
(async()=>{
  fs.mkdirSync(dir,{recursive:true});
  const browser=await chromium.launch();
  try{
    const checkMix=require('./check-mix.cjs');
    const old=await browser.newPage();
    await old.addScriptTag({content:oldCode});
    await checkMix(old,dir,true);
    await old.close();
    const current=await browser.newPage();
    await current.addScriptTag({content:code});
    const track=await exportScore(current);
    await checkMix(current,dir);
    await current.close();
    // file:// blocks cross-file fetch. Only the two comparison excerpts
    // are embedded. The full loop is rendered locally, just like the map.
    const previews={};
    for(const id of ['before','after']){
      previews[id]='data:audio/wav;base64,'+fs.readFileSync(dir+'/'+id+'.wav','base64');
    }
    fs.writeFileSync(dir+'/scores.js',code+'\nconst track='+JSON.stringify(track)+';\nconst previews='+JSON.stringify(previews)+';');
    fs.copyFileSync('design/music-review.html',dir+'/index.html');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
