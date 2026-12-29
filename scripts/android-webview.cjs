// Exercise only the isolated debug APK in a specified local emulator. No device discovery.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const pkg='com.hengduan.atlas.debug';
const serial=process.env.ANDROID_SERIAL;
assert.match(serial||'',/^emulator-[0-9]+$/,'Set ANDROID_SERIAL to the test emulator, e.g. emulator-5572');
const run=(...args)=>execFileSync('adb',['-s',serial,...args.map(String)],{timeout:20000,maxBuffer:24*1024*1024});
const adb=(...args)=>run(...args).toString().trim();
const shell=(...args)=>adb('shell',...args);
const shot=(dir,id)=>fs.writeFileSync(path.join(dir,id+'.png'),run('exec-out','screencap','-p'));
async function until(test,timeout=10000,label='condition'){
  const end=Date.now()+timeout;
  let last;
  while(Date.now()<end) {
    try{const result=await test();if(result)return result}catch(error){last=error}
    await wait(80);
  }
  throw new Error('Timed out: '+label+(last?' '+last.message:''));
}
async function connect(){
  const pid=await until(()=>shell('pidof',pkg),8000,'debug process');
  assert.match(pid,/^\d+$/);
  const port=adb('forward','tcp:0','localabstract:webview_devtools_remote_'+pid);
  const remove=()=>{try{adb('forward','--remove','tcp:'+port)}catch{}};
  let socket;
  try{
    const target=await until(async()=>{
      const response=await fetch('http://127.0.0.1:'+port+'/json/list',{signal:AbortSignal.timeout(1100)});
      return (await response.json()).find(x=>x.url.startsWith('https://appassets.androidplatform.net/assets/atlas/index.html'));
    },10000,'local WebView');
    const address=new URL(target.webSocketDebuggerUrl);
    address.host='127.0.0.1:'+port;
    socket=new WebSocket(address);
    await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{socket.close();reject(new Error('No WebView connection'))},8000);
      socket.onopen=()=>{clearTimeout(timer);resolve()};
      socket.onerror=()=>{clearTimeout(timer);reject(new Error('Cannot attach to WebView'))};
    });
  }catch(error){remove();throw error}
  const callbacks=new Map(),errors=[];
  let seq=0;
  socket.onmessage=({data})=>{
    const {id,error,result,method,params}=JSON.parse(data);
    if(method==='Runtime.exceptionThrown')errors.push(params.exceptionDetails.exception?.description||params.exceptionDetails.text);
    if(callbacks.has(id)){
      callbacks.get(id)(error,result);
      callbacks.delete(id);
    }
  };
  function command(method,params={}){
    return new Promise((resolve,reject)=>{
      const id=++seq;
      const timer=setTimeout(()=>{callbacks.delete(id);reject(new Error('No reply from '+method))},12000);
      callbacks.set(id,(error,result)=>{
        clearTimeout(timer);
        if(error)reject(new Error(error.message));else resolve(result);
      });
      socket.send(JSON.stringify({id,method,params}));
    });
  }
  const js=async expression=>{
    const r=await command('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);
    return r.result.value;
  };
  const check=(expr,ms)=>until(()=>js(expr),ms,expr);
  const at=async hash=>{
    await check('location.hash==='+JSON.stringify(hash)+'&&history.state?.atlas?.route===location.hash');
    await wait(280);
  };
  const box=async(selector,scroll=false)=>{
    const where=JSON.stringify(selector);
    await check('Array.from(document.querySelectorAll('+where+')).some(x=>x.getClientRects().length&&x.offsetWidth>0)');
    const find='Array.from(document.querySelectorAll('+where+')).find(x=>x.getClientRects().length&&x.offsetWidth>0)';
    if(scroll){
      await js(find+'.scrollIntoView({block:"center",behavior:"instant"})');
      await wait(220);
    }
    const b=await js(`(()=>{
      const el=${find},r=el.getBoundingClientRect();
      const x=Math.min(innerWidth-1,r.left+r.width/2),y=Math.min(innerHeight-1,r.top+r.height/2);
      const hit=document.elementFromPoint(x,y);
      return {x,y,hit:el.contains(hit),over:hit?.outerHTML.slice(0,120),width:innerWidth,height:innerHeight};
    })()`);
    assert(b.hit,selector+' covered: '+JSON.stringify(b));
    const targets=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    const d=JSON.parse(targets.find(x=>x.url.startsWith('https://appassets.androidplatform.net/')).description);
    return {x:Math.round(d.screenX+b.x*d.width/b.width),y:Math.round(d.screenY+b.y*d.height/b.height)};
  };
  const tap=async(sel,hash,scroll=false)=>{
    const {x,y}=await box(sel,scroll);
    shell('input','tap',x,y);
    if(hash)await at(hash);else await wait(300);
  };
  const back=async hash=>{
    shell('input','keyevent','BACK');
    if(hash)await at(hash);else await wait(350);
  };
  const snapshot=()=>js(`(()=>{
    const $=s=>document.querySelector(s);
    const h=history.state?.atlas;
    return {hash:location.hash,depth:h?.depth,camera:h?.camera,mode:$('#ha-scene>canvas')?.dataset.mode,core:$('#ha-scene>canvas')?.dataset.core,
      theme:$('#hengduan-atlas')?.dataset.theme,dialog:$('dialog[open]')?.id,view:[$('#ha-scene>canvas')?.clientWidth,$('#ha-scene>canvas')?.clientHeight],
      article:$('#ha-column-view')?.scrollTop,panel:$('#ha-reading-panel')?.scrollTop,list:$('.explore-scroll')?.scrollTop,
      query:$('#atlas-explore input')?.value,route:h?.route,history:history.length};
  })()`);
  await command('Runtime.enable');
  return {pid,js,command,tap,check,at,box,back,snapshot,errors,close(){socket.close();remove()}};
}
module.exports={pkg,adb,shell,shot,wait,until,connect};
