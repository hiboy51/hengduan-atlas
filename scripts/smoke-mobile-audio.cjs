// node scripts/smoke-mobile-audio.cjs [dist/mobile/index.html]
// Only the bridge is simulated. Decode the packaged track and exercise the
// live Web Audio graph in Chromium, without playing through the host speakers.
const assert=require('node:assert/strict');
const {fixture}=require('./smoke-mobile-offline.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const home='#story=overview',article='#topic=people&article=lixiao-road';
const toggle='#ha-sound-toggle',close='#ha-sound form button',mute='#ha-mute-all';
const music='[data-sound=music]',cue='[data-sound=cue]',volume='#ha-music-volume';
const track=/\/tiles\/river-[a-f0-9]{12}\.bin$/;
const key='hengduan.audio.v1';

async function scenario(browser,{mobile=true,initial,allow=true}={},run){
  const f=await fixture(browser,{mobile,flat:!mobile});
  const {page,enter,q,check}=f;
  try{
    await page.addInitScript(({initial,allow,key})=>{
      if(initial&&!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify(initial));
      const p=window.probe={starts:[],cues:0,contexts:0,gestures:0,states:[],renders:[]};
      for(const type of ['pointerdown','keydown'])addEventListener(type,()=>p.gestures++,true);
      window.AudioContext=class extends AudioContext{
        constructor(...args){
          super(...args);
          p.contexts++;p.ctx=this;
          this.meter=this.createAnalyser();
        }
        createGain(){
          const node=super.createGain(),connect=node.connect.bind(node);
          node.connect=(dest,...args)=>{
            if(dest===this.destination)connect(this.meter);
            return connect(dest,...args);
          };
          return node;
        }
        createBufferSource(){
          const node=super.createBufferSource(),start=node.start.bind(node);
          node.start=(...args)=>{
            const {sampleRate,numberOfChannels,duration}=node.buffer;
            p.starts.push({sampleRate,numberOfChannels,duration,loop:node.loop,gestures:p.gestures,
              loading:!!document.querySelector('[data-atlas-loading]'),paused:window.atlasAudioPaused});
            start(...args);
            p.scheduled=performance.now();
            const samples=new Float32Array(this.meter.fftSize);
            const measure=()=>{
              this.meter.getFloatTimeDomainData(samples);
              if(samples.some(v=>Math.abs(v)>.00001))p.signal=performance.now();
              else if(performance.now()-p.scheduled<3000)requestAnimationFrame(measure);
            };
            requestAnimationFrame(measure);
          };
          return node;
        }
        createOscillator(){p.cues++;return super.createOscillator()}
      };
      window.receive=message=>AtlasBridge.onmessage({data:JSON.stringify({v:1,...message})});
      window.AtlasBridge={postMessage:data=>{
        const message=JSON.parse(data);
        if(message.type==='state'){
          p.states.push(message.audio);
          if(p.states.length===1&&message.audio&&allow)queueMicrotask(()=>receive({type:'audio',muted:false}));
        }
        if(message.type==='rendered')p.renders.push({mode:message.mode,at:performance.now()});
      }};
    },{initial,allow,key});
    const send=msg=>page.evaluate(msg=>receive(msg),msg);
    const focus=granted=>send({type:'audio',muted:!granted});
    const wait=state=>page.waitForFunction(state=>probe.ctx?.state===state,state);
    const open=async(hash=home)=>{
      await enter(hash);
      await page.waitForFunction(()=>probe.renders.length);
    };
    const snapshot=()=>page.evaluate(key=>{
      const {ctx,...rest}=probe;
      const marks=Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,m.startTime]));
      return {...rest,marks,saved:JSON.parse(localStorage.getItem(key)),state:ctx?.state,
        playing:document.querySelector('#ha-sound-toggle').hasAttribute('data-playing')};
    },key);
    const switches=async(onMusic,onCue)=>{
      assert.equal(await q(music).getAttribute('aria-checked'),String(onMusic));
      assert.equal(await q(cue).getAttribute('aria-checked'),String(onCue));
    };
    await run({...f,send,focus,wait,open,snapshot,switches});
    await check();
  }finally{await f.context.close()}
}

async function fresh(browser){
  await scenario(browser,{},async({page,press,q,send,focus,wait,open,snapshot,switches,requests})=>{
    await open();
    await wait('running');
    await page.waitForFunction(()=>probe.signal>0);
    const cold=await snapshot();
    assert.deepEqual(cold.starts,[{sampleRate:24000,numberOfChannels:2,duration:120,
      loop:true,gestures:0,loading:true,paused:false}]);
    assert.equal(cold.contexts,1);
    assert.equal(cold.cues,0);
    assert.equal(cold.playing,true);
    assert.equal(cold.saved,null);
    assert(cold.marks['atlas-music-ready']<=cold.marks['atlas-audio-ready']);
    assert(cold.marks['atlas-audio-ready']<=cold.renders[0].at);
    assert.equal(requests.filter(path=>track.test('/'+path)).length,1);
    await switches(true,true);
    await page.setViewportSize({width:844,height:390});
    await page.setViewportSize({width:390,height:844});
    await press(toggle);
    await q(volume).press('ArrowLeft');
    await press(close);
    await page.waitForFunction(()=>probe.cues>0);
    await focus(false);
    await wait('suspended');
    const silent=await snapshot();
    assert.equal(silent.playing,false);
    assert.deepEqual(silent.saved,{music:true,cue:true,volume:31});
    await press(toggle);await press(close);
    await send({type:'visible',value:false});
    await focus(true); // Late grant for the previous foreground session.
    await send({type:'visible',value:true});
    assert.equal((await snapshot()).state,'suspended');
    await focus(true);await wait('running');
    const restored=await snapshot();
    assert.equal(restored.cues,silent.cues);
    assert.equal(restored.starts.length,1);
    assert.equal(restored.contexts,1);
    await press(toggle);await press(mute);
    await wait('suspended');
    await open();
    await switches(false,false);
    const muted=await snapshot();
    assert.equal(muted.contexts,0);
    assert.equal(muted.states.includes(true),false);
    assert.equal(requests.some(path=>track.test('/'+path)),false);
    assert.equal(await q(volume).inputValue(),'31');
    await press(toggle);await press(cue);
    await focus(true);await wait('running');
    await press(close);
    await page.waitForFunction(()=>probe.cues>0);
    assert.equal((await snapshot()).starts.length,0);
    console.log('PASS fresh touch WebGL, rotation, focus and background, mute/reopen, cues only',
      {decoded:cold.marks['atlas-music-ready'],ready:cold.marks['atlas-audio-ready'],
        scheduled:cold.scheduled,signal:cold.signal,rendered:cold.renders[0].at});
  });
}

async function blocked(browser){
  await scenario(browser,{allow:false},async({page,open,send,press,q,focus,wait,snapshot,switches})=>{
    await open();
    await press(toggle);
    const line=q('#ha-sound [aria-live=polite]');
    for(const [reason,word] of [['SILENT','静音'],['VOLUME','媒体音量'],['DND','勿扰'],
        ['MEDIA','已有媒体'],['CALL','通话'],['WAITING','等待'],['DENIED','重试'],['UNKNOWN','系统声音']]){
      await send({type:'audio',muted:true,reason});
      await switches(true,true);
      assert.equal((await snapshot()).playing,false);
      assert.equal((await snapshot()).contexts,0);
      assert((await line.innerText()).includes(word));
      assert((await q(toggle).getAttribute('aria-label')).includes(word));
      assert(await line.isVisible());
    }
    for(const colorScheme of ['dark','light']){
      await page.emulateMedia({colorScheme});
      await page.waitForSelector('#hengduan-atlas[data-theme='+colorScheme+']');
      const ratio=await line.evaluate(el=>{
        const luminance=rgb=>{
          const [r,g,b]=rgb.match(/\d+/g).map(v=>v/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
          return .2126*r+.7152*g+.0722*b;
        };
        const a=luminance(getComputedStyle(el).color),b=luminance(getComputedStyle(el.closest('dialog')).backgroundColor);
        return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
      });
      assert(ratio>=4.5,colorScheme+' pause message contrast '+ratio);
      console.log('PASS pause message contrast',colorScheme,ratio.toFixed(2));
    }
    await focus(true);await wait('running');
    assert.equal(await line.innerText(),'');
    assert.equal(await q(toggle).getAttribute('aria-label'),'声音设置');
    assert.equal((await snapshot()).playing,true);
    assert.equal((await snapshot()).saved,null);
    await send({type:'audio',muted:true,reason:'SILENT'});
    await press(mute);
    await switches(false,false);
    assert.equal(await line.innerText(),'');
    await focus(true);
    assert.equal((await snapshot()).playing,false);
    console.log('PASS switch preferences, changing pause reasons, resume, mute and stale grant');
  });
  const initial={music:true,cue:false,volume:17};
  await scenario(browser,{mobile:false,initial,allow:false},async({open,send,press,focus,wait,snapshot,switches,page,q})=>{
    await open(article);
    await switches(true,false);
    await send({type:'audio',muted:'false'});
    await press(toggle);await press(close);
    const quiet=await snapshot();
    assert.equal(quiet.contexts,0);
    assert.equal(quiet.playing,false);
    assert.equal(new URL(page.url()).hash,article);
    assert(await q('#ha-column-view').isVisible());
    assert(quiet.marks['atlas-audio-ready']<=quiet.renders[0].at);
    await focus(true);await wait('running');
    const granted=await snapshot();
    assert.equal(granted.cues,0);
    assert.equal(granted.starts.length,1);
    assert.deepEqual(granted.saved,initial);
    console.log('PASS desktop reading, silent preloading, malformed reply, grant and saved settings');
  });
  await scenario(browser,{initial:{music:true,cue:false,volume:0}},async({open,snapshot,switches,press,q,focus,wait})=>{
    await open();
    await switches(true,false);
    const zero=await snapshot();
    assert.equal(zero.states.includes(true),false);
    assert.equal(zero.contexts,0);
    await press(toggle);
    await q(volume).press('ArrowRight');
    assert.equal((await snapshot()).states.at(-1),true);
    await focus(true);await wait('running');
    await q(volume).press('ArrowLeft');await wait('suspended');
    const back=await snapshot();
    assert.equal(back.states.at(-1),false);
    assert.equal(back.saved.volume,0);
    assert.equal(back.starts.length,1);
    console.log('PASS music-only volume 0 to 1 and back, focus matches audible preference');
  });
  await scenario(browser,{mobile:false},async({page,open,snapshot,focus,wait})=>{
    await page.route(track,async route=>{
      await page.waitForFunction(()=>probe.contexts===1);
      await focus(false);await wait('suspended');
      await route.fallback();
    });
    await open();
    const held=await snapshot();
    assert(held.marks['atlas-audio-ready']<=held.renders[0].at);
    assert.equal(held.starts.length,0);
    await focus(true);await wait('running');
    const resumed=await snapshot();
    assert.equal(resumed.contexts,1);
    assert.equal(resumed.starts.length,1);
    assert.equal(resumed.cues,0);
    console.log('PASS lost focus before track arrival, one loop on grant');
  });
}

async function faults(browser){
  await scenario(browser,{},async({page,open,snapshot,press})=>{
    await page.route(track,r=>r.fulfill({status:404,body:'Missing'}));
    await open();
    const failed=await snapshot();
    assert(failed.marks['atlas-audio-failed']<=failed.renders[0].at);
    assert.equal(failed.starts.length,0);
    assert.equal(failed.states.at(-1),false);
    assert.equal(failed.saved,null);
    await press(toggle);await press(close);
    console.log('PASS missing track leaves map usable without changing saved preferences');
  });
  await scenario(browser,{mobile:false},async({page,open,press,snapshot,wait})=>{
    let release;
    await page.route(track,route=>{release=()=>route.fallback()});
    await open(article);
    const stalled=await snapshot();
    assert(stalled.marks['atlas-audio-timeout']<=stalled.renders[0].at);
    assert.equal(stalled.starts.length,0);
    await press(toggle);await press(mute);await wait('suspended');
    await release();
    await page.waitForFunction(()=>performance.getEntriesByName('atlas-music-ready').length);
    const late=await snapshot();
    assert.equal(late.starts.length,0);
    assert.equal(late.renders.length,1);
    assert.equal(late.playing,false);
    console.log('PASS stalled track releases article, late decode cannot override mute',
      Math.round(stalled.renders[0].at),'ms');
  });
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{await fresh(browser);await blocked(browser);await faults(browser)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
