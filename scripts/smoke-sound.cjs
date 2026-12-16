const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const base=process.argv[2]||'http://127.0.0.1:8890/';
async function check(browser,width,url){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?780:880},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.probe={players:[],starts:[],pending:0};
    window.OfflineAudioContext=class extends OfflineAudioContext{
      async startRendering(){
        probe.pending++;
        try{return await super.startRendering()}finally{probe.pending--}
      }
    };
    window.AudioContext=class extends AudioContext{
      constructor(...args){super(...args);probe.ctx=this}
      createBufferSource(){
        const node=super.createBufferSource();
        const start=node.start.bind(node);
        node.start=(when,offset,...args)=>{
          node.offset=offset;
          start(when,offset,...args);
        };
        node.onended=()=>node.ended=true;
        probe.players.push(node);
        return node;
      }
      createOscillator(){
        const node=super.createOscillator(),start=node.start.bind(node);
        node.start=when=>{probe.starts.push(when);start(when)};
        return node;
      }
    };
  });
  const open=()=>page.locator('#ha-sound-toggle').click();
  const music=()=>page.locator('[data-sound=music]').click();
  const cue=()=>page.locator('[data-sound=cue]').click();
  const close=()=>page.locator('#ha-sound form button').click();
  const muteAll=page.locator('#ha-mute-all');
  const mute=async()=>{
    const button=page.locator('#ha-sound-toggle');
    assert.equal(await button.getAttribute('aria-label'),'声音设置');
    assert.equal(await button.getAttribute('aria-haspopup'),'dialog');
    const url=page.url();
    // Finish the previous control's queued feedback before opening the panel.
    const tones=await page.evaluate(()=>new Promise(resolve=>setTimeout(()=>resolve(probe.starts.length),30)));
    const on=await page.locator('#ha-sound [aria-checked=true]').count();
    assert.ok(on>0);
    await button.click();
    assert.equal(await page.locator('#ha-sound[open]').count(),1);
    assert.equal(await page.locator('#ha-sound [aria-checked=true]').count(),on);
    assert.ok(await muteAll.isEnabled());
    await muteAll.click();
    assert.equal(await page.locator('#ha-sound[open]').count(),0);
    assert.equal(await page.locator('#ha-sound [aria-checked=false]').count(),2);
    assert.ok(await muteAll.isDisabled());
    assert.equal(await button.getAttribute('aria-label'),'声音设置');
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
    assert.equal(await page.evaluate(()=>probe.starts.length),tones);
    assert.equal(page.url(),url);
  };
  const visibility=hidden=>page.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
    document.dispatchEvent(new Event('visibilitychange'));
  },hidden);
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    assert.ok(await page.locator('#ha-sound-toggle').evaluate(n=>n.getBoundingClientRect().right<=document.querySelector('.modes').getBoundingClientRect().left));
    if(mobile){
      await page.addStyleTag({content:'html{font-size:200%!important}',});
      await open();
      assert.ok(await page.locator('#ha-sound').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
      await close();
      await page.addStyleTag({content:'html{font-size:100%!important}'});
    }
    await open();
    assert.equal(await page.locator('#ha-sound [aria-checked=false]').count(),2);
    assert.ok(await muteAll.isDisabled());
    assert.equal(await page.locator('#ha-sound select').count(),0);
    assert.match(await page.locator('[data-sound=music]').textContent(),/江源/);
    const volume=page.locator('#ha-music-volume');
    assert.equal(await volume.inputValue(),'32');
    await volume.press('ArrowLeft');
    assert.equal(await volume.getAttribute('aria-valuetext'),'31%');
    await volume.press('ArrowRight');
    assert.equal(await page.evaluate(()=>!!probe.ctx),false);
    // Mute during preparation. Completing the async render must not undo it.
    await music();
    await close();
    await mute();
    await page.waitForFunction(()=>probe.pending===0);
    assert.equal(await page.evaluate(()=>probe.players.length),0);
    await open();
    await cue();
    assert.equal(await page.evaluate(()=>probe.players.length),0);
    await music();
    await page.waitForFunction(()=>probe.players[0]?.loop&&probe.ctx.state==='running');
    const stats=await page.evaluate(()=>{
      const buffer=probe.players[0].buffer;
      const rate=buffer.sampleRate;
      let peak=0,join=0;
      const seconds=new Float64Array(buffer.duration);
      for(let channel=0;channel<buffer.numberOfChannels;channel++){
        const x=buffer.getChannelData(channel);
        join=Math.max(join,Math.abs(x[0]-x.at(-1)));
        for(let i=0;i<x.length;i++){
          peak=Math.max(peak,Math.abs(x[i]));
          seconds[Math.floor(i/rate)]+=x[i]*x[i]/(rate*buffer.numberOfChannels);
        }
      }
      // No chapter should be a compulsory climax. Slide the listening
      // window around the whole circle, including across the seam.
      const power=(start,length)=>{
        let total=0;
        for(let i=0;i<length;i++)total+=seconds[(start+i)%seconds.length];
        return total/length;
      };
      const levels=seconds.map((_,i)=>10*Math.log10(power(i,12)));
      const spread=Math.max(...levels)-Math.min(...levels);
      const seamDb=10*Math.log10(power(0,4)/power(seconds.length-4,4));
      return {seconds:buffer.duration,channels:buffer.numberOfChannels,peak,join,
        rms:Math.sqrt(power(0,seconds.length)),spread,seamDb};
    });
    assert.ok(stats.seconds===120&&stats.channels===2&&stats.peak<1&&stats.rms>.005&&stats.join<.02,JSON.stringify(stats));
    assert.ok(stats.spread<5&&stats.spread>1&&Math.abs(stats.seamDb)<2,JSON.stringify(stats));
    await page.screenshot({path:'dist/sound-'+width+'.jpg',quality:80});
    if(process.env.ATLAS_AUDIO_EXPORT&&mobile){
      const pcm=await page.evaluate(()=>{
        const b=probe.players[0].buffer,l=b.getChannelData(0),r=b.getChannelData(1);
        const samples=new Int16Array(b.length*2);
        for(let i=0;i<b.length;i++){samples[i*2]=l[i]*.74*32767;samples[i*2+1]=r[i]*.74*32767}
        const bytes=new Uint8Array(samples.buffer);
        let result='';
        for(let i=0;i<bytes.length;i+=24576)result+=btoa(String.fromCharCode(...bytes.subarray(i,i+24576)));
        return result;
      });
      fs.writeFileSync('dist/river.pcm',Buffer.from(pcm,'base64'));
    }
    const count=()=>page.evaluate(()=>new Promise(resolve=>setTimeout(()=>resolve(probe.starts.length),30)));
    const checkFeedback=async(action,tones,label)=>{
      const before=await count();
      await action();
      assert.equal((await count())-before,tones,label);
    };
    const session=mobile&&await page.context().newCDPSession(page);
    const touch=(type,touchPoints=[])=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
    await checkFeedback(async()=>{
      await volume.press('Home');
      assert.equal(await volume.inputValue(),'0');
      await volume.press('End');
      assert.equal(await volume.inputValue(),'100');
      await volume.fill('32');
      assert.equal(await page.evaluate(()=>probe.players.length),1);
    },0,'music volume');
    await checkFeedback(close,2,'close dialog');
    await checkFeedback(open,0,'reopen sound settings without interrupting playback');
    await checkFeedback(()=>volume.fill('23'),0,'adjust music during playback');
    assert.ok(await page.evaluate(()=>probe.ctx.state==='running'&&probe.players.length===1&&!probe.players[0].ended));
    await close();
    if(!mobile){
      await checkFeedback(()=>page.locator('.section-launch').click(),2,'open section');
      await checkFeedback(async()=>{
        await page.locator('.section-plot').click();
        await page.locator('#ridge-offset').press('ArrowRight');
      },0,'profile position');
      await checkFeedback(()=>page.locator('[data-close-section]').click(),2,'close section');
    }
    const visit=async(id,name,tones)=>{
      await checkFeedback(()=>page.locator('.head [data-mode=places]').click(),tones?2:0,'explore');
      const input=page.locator('#atlas-explore input');
      await checkFeedback(async()=>{
        await input.click();
        await input.fill(name);
        await input.press('ArrowDown');
        assert.ok(await page.locator('#atlas-explore [data-destination]:focus').count());
        await page.keyboard.press('ArrowUp');
        assert.ok(await input.evaluate(n=>n===document.activeElement));
      },0,'focus, type and browse results');
      await checkFeedback(()=>page.locator('#atlas-explore [data-destination='+id+']').first().click(),tones,id);
      await page.waitForFunction(id=>location.hash.includes('place='+id),id);
    };
    await visit('gongga','贡嘎山',3);
    const canvas=page.locator('#ha-scene > canvas');
    const mapPoint=()=>canvas.evaluate(node=>{
      const box=node.getBoundingClientRect();
      const x=box.x+box.width/2;
      for(const ratio of [.4,.6,.3,.7,.5]){
        const y=box.y+box.height*ratio;
        if([-32,0,32].every(dx=>document.elementFromPoint(x+dx,y)===node))return {x,y};
      }
      throw Error('No unobstructed map gesture area');
    });
    // Include the old delayed cue after release, and verify the camera moved.
    const quietCamera=(label,keys,action)=>checkFeedback(async()=>{
      const camera=()=>page.evaluate(()=>history.state.atlas.camera);
      const initial=await camera();
      await action();
      await page.waitForTimeout(350);
      const final=await camera();
      assert.ok(keys.some(key=>Math.abs(initial[key]-final[key])>.000001),label+' changed camera');
    },0,label);
    const drag=async button=>{
      const {x,y}=await mapPoint();
      await page.mouse.move(x,y);
      await page.mouse.down({button});
      await page.mouse.move(x+40,y+16,{steps:4});
      await page.mouse.up({button});
    };
    await quietCamera('rotate',['yaw'],()=>drag('left'));
    await quietCamera('pan',['u','v'],()=>drag('right'));
    await quietCamera('wheel',['zoom'],async()=>{
      const {x,y}=await mapPoint();
      await page.mouse.move(x,y);
      await page.mouse.wheel(0,160);
    });
    if(mobile)await quietCamera('pinch',['zoom'],async()=>{
      const {x,y}=await mapPoint();
      const pair=d=>[{id:1,x:x-d,y},{id:2,x:x+d,y}];
      await touch('touchStart',pair(32));
      for(const d of [42,54,68])await touch('touchMove',pair(d));
      await touch('touchEnd');
    });
    await quietCamera('keyboard pan',['u','v'],()=>canvas.press('ArrowRight'));
    await quietCamera('north',['yaw'],()=>page.locator('.compass').click());
    await page.goBack();
    await page.waitForSelector('#atlas-explore[open]');
    await checkFeedback(()=>page.locator('#atlas-explore [data-dismiss]').click(),2,'dismiss');
    assert.equal(await page.evaluate(()=>probe.players.length),1);
    await mute();
    assert.equal(await page.evaluate(()=>probe.players[0].ended),true);
    assert.equal(await volume.inputValue(),'23');
    await visit('five-flower-lake','五花海',0);
    assert.equal(await page.evaluate(()=>probe.players.length),1);
    await open();await cue();await music();await close();
    if(mobile){
      const switchTo=view=>checkFeedback(()=>page.locator('button[data-mobile-view='+view+']').click(),2,view);
      const swipe=(dy,selector)=>checkFeedback(async()=>{
        const box=await page.locator('.sheet-handle').boundingBox();
        const point=d=>[{id:1,x:box.x+box.width/2,y:box.y+box.height/2+d}];
        await touch('touchStart',point(0));
        await touch('touchMove',point(dy));
        await touch('touchEnd');
        await page.waitForSelector(selector);
      },0,'swipe sheet to '+selector);
      await switchTo('reading');
      await swipe(-72,'#hengduan-atlas[data-sheet=full]');
      await swipe(72,'#hengduan-atlas[data-sheet=half]');
      await swipe(72,'#ha-map-view[data-mobile-view=map]');
      await switchTo('reading');
      await switchTo('map');
      await switchTo('reading');
      await checkFeedback(()=>page.locator('.sheet-handle').click(),2,'expand sheet once');
      await checkFeedback(()=>page.locator('.sheet-handle').click(),2,'collapse sheet once');
    }
    await checkFeedback(()=>page.locator('#ha-place-facts .trip-article').click(),2,'open article');
    if(mobile)await checkFeedback(()=>page.locator('.journal-tools button:last-child').click(),2,'expand');
    await checkFeedback(()=>page.locator('#ha-column-body [data-trip-target=jiuzhai-panda]').click(),3,'return to terrain');
    await visit('maobiliang','猫鼻梁',4);
    await visibility(true);
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
    await visibility(false);
    await page.waitForFunction(()=>probe.ctx.state==='running');
    await mute();
    assert.ok(await page.evaluate(()=>probe.players.length===2&&probe.players.every(p=>p.ended)));
    await open();
    await cue();
    await close();
    await open();
    assert.equal(await page.locator('[data-sound=cue]').getAttribute('aria-checked'),'true');
    await close();
    await mute();
    await open();
    await music();
    await close();
    await page.waitForFunction(()=>probe.players.length===3&&probe.ctx.state==='running');
    assert.ok(await page.evaluate(()=>{
      const [a,b,c]=probe.players;
      return a.offset===0&&b.offset>0&&c.offset!==b.offset&&a.buffer===b.buffer&&b.buffer===c.buffer;
    }),'a muted visit should resume its existing score');
    await mute();
    // Tap the actual map marker. Its navigation sound replaces the button
    // sound, and every component of that one cue must share an onset.
    await open();await cue();await close();
    for(const [group,id,layers] of [['gongga','zimei',4],['jiuzhai','five-flower',3],['jiuzhai','jiuzhai-panda',3]]){
      const hash='#group='+group;
      await page.evaluate(h=>location.hash=h,hash);
      const marker=page.locator('.group-marker[data-group-marker="'+id+'"]');
      await marker.waitFor({state:'visible'});
      const before=await count();
      if(mobile)await marker.tap();else await marker.click();
      await page.waitForFunction(h=>location.hash!==h,hash);
      // Include late starts through the full tail of the old vista sound.
      await page.waitForTimeout(700);
      const starts=await page.evaluate(n=>probe.starts.slice(n),before);
      assert.equal(starts.length,layers,id+' must only play its destination cue');
      assert.equal(new Set(starts).size,1,id+' must have a single onset');
    }
    assert.deepEqual(errors,[]);
    console.log(width,stats);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
    await check(browser,320,base);
    await check(browser,1378,pathToFileURL(require('node:path').resolve('dist/index.html')).href);
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
