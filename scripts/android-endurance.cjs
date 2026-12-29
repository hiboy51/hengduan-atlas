// ANDROID_SERIAL=emulator-5572 node scripts/android-endurance.cjs [minutes]
// Foreground debug WebView only. Uses live handlers, the real renderer and system Back.
const {shell,wait,connect,shot,pkg}=require('./android-webview.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const minutes=Number(process.argv[2]||30);
assert(minutes>0&&minutes<=60);
const dir='dist/android-endurance/'+new Date().toISOString().replace(/:/g,'-');
fs.mkdirSync(dir,{recursive:true});
const destinations=[
  ['五花海','five-flower-lake'],['凉台沟','liangtaigou'],['冷嘎措','lenggacuo'],
  ['G318','road-g318','close-road-g318'],['卡瓦格博','kawagebo'],['庄房村','zhuangfang',null,'bipeng-gate'],
  ['G219','road-g219','close-road-g219'],['小金洞口','lixiao-west']
];
const pct=(numbers,p)=>numbers.slice().sort((a,b)=>a-b)[Math.ceil(numbers.length*p/100)-1];
const timings=values=>({n:values.length,median:pct(values,50),p95:pct(values,95),max:Math.max(...values)});
function memory(pid){
  const text=shell('dumpsys','meminfo',pid);
  const pss=text.match(/TOTAL PSS:\s*(\d+)/)?.[1]||text.match(/^\s*TOTAL\s+(\d+)\s+/m)?.[1];
  assert(pss,'Missing process memory sample: '+pid);
  const graphics=text.match(/Graphics:\s*(\d+)/)?.[1];
  return {pssKiB:Number(pss),graphicsKiB:graphics===undefined?null:Number(graphics)};
}
function sample(){
  const services=shell('dumpsys','activity','services',pkg);
  const child=services.match(/app=ProcessRecord\{\w+ (\d+):[^ ]*sandboxed_process/)?.[1];
  return {app:memory(pkg),child:child?memory(child):null,childPid:child};
}
// Measure from an input event to the frame after the correct results, and from
// selecting a result to stable, fully blended imagery at the intended zoom.
async function select([name,id,area,core]){
  const $=s=>document.querySelector(s),frame=()=>new Promise(requestAnimationFrame);
  const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const dialog=$('#atlas-explore');
  if(!dialog.open)$('.head [data-mode=places]').click();
  await pause(350);
  const query=$('#atlas-explore input');
  const t0=performance.now();
  query.value=name;
  query.dispatchEvent(new Event('input',{bubbles:true}));
  await frame();await frame();
  const button=$('#atlas-explore [data-destination="'+id+'"]');
  if(!button||!button.clientHeight)throw Error('Missing result: '+id);
  const searchMs=performance.now()-t0;
  const t1=performance.now();
  button.click();
  const canvas=$('#ha-scene>canvas'),view=canvas.dataset;
  let count=0;
  while(performance.now()-t1<8000){
    await frame();
    const a=history.state.atlas;
    const correct=area?a.map.group===id&&view.imagery===area:a.map.place===id&&
      view.core==='core-'+(core||id)&&view.coreWeight==='1.000';
    if(!dialog.open&&correct&&view.mode==='webgl'&&view.cameraZoom===a.camera.zoom.toFixed(3)&&
        !document.hidden&&$('#ha-layer-load').hidden)count++;else count=0;
    if(count>=3){
      const stableMs=performance.now()-t1;
      const gl=canvas.getContext('webgl2'),pixel=new Uint8Array(4),colors=new Set();
      for(const x of [.23,.5,.77])for(const y of [.26,.5,.74]){
        gl.readPixels(Math.floor(canvas.width*x),Math.floor(canvas.height*y),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        if(pixel[3])colors.add(pixel.slice(0,3).join(','));
      }
      return {id,searchMs:Math.round(searchMs),stableMs:Math.round(stableMs),hash:location.hash,
        colors:colors.size,zoom:view.cameraZoom,core:view.core,area:view.imagery};
    }
  }
  throw Error('Not ready '+id+' '+location.hash+' '+JSON.stringify({...view}));
}
async function run(){
  const device=await connect();
  const {js,errors,back}=device;
  const results=[],memoryRecords=[];
  const start=Date.now();
  const original=await js('performance.timeOrigin');
  try{
    const info=await js('({content:document.documentElement.dataset.atlasContent,width:innerWidth,height:innerHeight,ua:navigator.userAgent,runtime:document.querySelector("script[defer]").getAttribute("src")})');
    info.serial=process.env.ANDROID_SERIAL;
    info.package=shell('dumpsys','package',pkg).split('\n').map(t=>t.trim()).filter(t=>/^version(Code|Name)=/.test(t));
    console.log(dir,info,shell('wm','size'));
    while(Date.now()-start<minutes*60000||results.length<destinations.length){
      const id=results.length,destination=destinations[id%destinations.length];
      const result=await js('('+select.toString()+')('+JSON.stringify(destination)+')');
      assert(result.colors>1,'blank map: '+JSON.stringify(result));
      assert.equal(await js('performance.timeOrigin'),original,'unexpected WebView reload');
      assert.deepEqual(errors,[]);
      if(id<destinations.length||id%60===0)shot(dir,id+'-'+result.id);
      if(id%8===0){
        const profile=sample();
        profile.visit=id;
        memoryRecords.push(profile);
        fs.appendFileSync(dir+'/memory.ndjson',JSON.stringify(profile)+'\n');
      }
      results.push(result);
      fs.appendFileSync(dir+'/visits.ndjson',JSON.stringify(result)+'\n');
      if(id<8||id%20===0)console.log(id,result.id,result.searchMs,result.stableMs,result.colors);
      await wait(680);
      await back();
      await device.check("document.querySelector('#atlas-explore').open");
      await wait(650);
    }
    const report={...info,durationSecs:Math.round((Date.now()-start)/1000),visits:results.length,
      searchMs:timings(results.map(x=>x.searchMs)),stableMs:timings(results.map(x=>x.stableMs)),
      landmarkMs:timings(results.filter(x=>x.core).map(x=>x.stableMs)),
      distinctColorsMin:Math.min(...results.map(x=>x.colors)),errors,
      appMaxPssKiB:Math.max(...memoryRecords.map(m=>m.app.pssKiB)),
      rendererMaxPssKiB:Math.max(...memoryRecords.map(m=>m.child?.pssKiB||0))||null,
      rendererProcesses:new Set(memoryRecords.map(x=>x.childPid).filter(Boolean)).size};
    fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
    console.log(report);
    assert(report.searchMs.p95<=150&&report.stableMs.p95<=2000,'Missed search or loading budget');
    assert(report.rendererProcesses<=1,'WebView renderer changed');
  }catch(err){shot(dir,'failure');throw err}
  finally{device.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
