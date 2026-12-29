// ANDROID_SERIAL=emulator-5574 node scripts/android-gestures.cjs
// Start on the stable local view of 五花海 in the isolated debug APK.
// Use CDP touch input and measure only frames between pointer down and up.
const {connect,wait,shot}=require('./android-webview.cjs');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const dir='dist/android-gestures/'+new Date().toISOString().replace(/:/g,'-');
const delay=1000/60;
const series=[
  ['rotate',t=>[[.28+t*.38,.57-.06*t]]],
  ['pinch',t=>[[.28+.113*t,.45],[.72-.113*t,.45]]],
  ['pan',t=>[[.23+.24*t,.57],[.48+.24*t,.57]]],
  ['spread',t=>[[.37-.176*t,.57],[.63+.176*t,.57]]]
];
function summarize(values){
  const sorted=values.slice().sort((a,b)=>a-b);
  const p95=sorted[Math.ceil(sorted.length*.95)-1];
  return {n:values.length,p95,within33ms:Math.round(10000*values.filter(t=>t<=33.3).length/values.length)/100,
    max:sorted.at(-1)};
}
async function run(){
  const d=await connect();
  const {js,command,snapshot,errors}=d;
  fs.mkdirSync(dir,{recursive:true});
  const trace=[];
  try{
    const initial=await snapshot();
    assert.equal(initial.hash,'#place=five-flower-lake');
    assert.equal(initial.mode,'webgl');
    await d.check('document.querySelector("#ha-scene>canvas").dataset.coreWeight==="1.000"');
    const info=await js(`(()=>{
      const canvas=document.querySelector('#ha-scene>canvas'),r=canvas.getBoundingClientRect();
      return {x:r.x,y:r.y,w:r.width,h:r.height,buffer:[canvas.width,canvas.height],
              ua:navigator.userAgent,scale:devicePixelRatio,content:document.documentElement.dataset.atlasContent};
    })()`);
    console.log(dir,info);
    for(const [name,path] of series){
      const points=t=>path(t).map(([x,y],id)=>({x:info.x+x*info.w,y:info.y+y*info.h,id:id+1}));
      const send=(type,t)=>command('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:points(t)});
      const before=await snapshot();
      const probe=await js(`(()=>{
        const canvas=document.querySelector('#ha-scene>canvas');
        if(!${JSON.stringify(points(0))}.every(p=>document.elementFromPoint(p.x,p.y)===canvas))return false;
        const control=new AbortController(),signal=control.signal;
        const r=window.atlasGesture={frames:[],moves:0,down:0};
        canvas.addEventListener('pointermove',()=>{r.moves++},{signal});
        const frame=t=>{if(r.down){r.frames.push(t);requestAnimationFrame(frame)}};
        canvas.addEventListener('pointerdown',()=>{if(!r.down++)requestAnimationFrame(frame)},{signal});
        const stop=()=>{if(!--r.down)control.abort()};
        document.addEventListener('pointerup',stop,{signal});
        document.addEventListener('pointercancel',stop,{signal});
        return true;
      })()`);
      assert(probe,name+' touch would hit an overlay');
      await send('touchStart',0);
      const start=performance.now();
      const pending=[];
      for(let i=1;i<=108;i++){
        await wait(Math.max(0,start+i*delay-performance.now()));
        pending.push(send('touchMove',i/108));
      }
      await Promise.all(pending);
      await send('touchEnd');
      await wait(1050);
      const stats=await js('window.atlasGesture'),after=await snapshot();
      const values=stats.frames.slice(1).map((t,i)=>+(t-stats.frames[i]).toFixed(3));
      const record={name,intervals:values,moves:stats.moves,before:before.camera,after:after.camera,summary:summarize(values)};
      trace.push(record);
      console.log(name,stats.moves,record.summary);
      fs.writeFileSync(dir+'/trace.json',JSON.stringify(trace,null,2)+'\n');
      shot(dir,name);
      assert.equal(after.hash,initial.hash);
      assert.equal(stats.down,0);
      assert(stats.moves>=20&&values.length>30);
      assert.deepEqual(errors,[]);
      const a=before.camera,b=after.camera;
      if(name==='rotate')assert(Math.abs(a.yaw-b.yaw)>.05);
      if(name==='pinch')assert(b.zoom<a.zoom*.95);
      if(name==='spread')assert(b.zoom>a.zoom*1.05);
      if(name==='pan')assert(Math.hypot(a.u-b.u,a.v-b.v)>1e-6);
    }
    const report={info,all:summarize(trace.flatMap(x=>x.intervals)),
      steps:trace.map(({name,moves,summary})=>({name,moves,...summary}))};
    console.log('ALL',report.all);
    fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
    assert(report.all.within33ms>=95,'Missed frame budget');
  }finally{d.close()}
}
run().catch(error=>{console.error(error);process.exitCode=1});
