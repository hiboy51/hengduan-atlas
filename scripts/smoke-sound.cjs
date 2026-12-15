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
    window.probe={players:[],tones:0,pending:0};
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
        node.onended=()=>node.ended=true;
        probe.players.push(node);
        return node;
      }
      createOscillator(){probe.tones++;return super.createOscillator()}
    };
  });
  const open=()=>page.locator('#ha-sound-toggle').click();
  const music=()=>page.locator('[data-sound=music]').click();
  const cue=()=>page.locator('[data-sound=cue]').click();
  const close=()=>page.locator('#ha-sound form button').click();
  const select=id=>page.locator('#ha-score').selectOption(id);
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
    assert.equal(await page.locator('#ha-score').inputValue(),'river');
    assert.equal(await page.evaluate(()=>!!probe.ctx),false);
    await cue();
    assert.equal(await page.evaluate(()=>probe.players.length),0);
    await music();
    await page.waitForFunction(()=>probe.players[0]?.loop&&probe.ctx.state==='running');
    const stats=await page.evaluate(()=>{
      const buffer=probe.players[0].buffer;
      const x=buffer.getChannelData(0);
      let peak=0,sum=0;
      for(const v of x){peak=Math.max(peak,Math.abs(v));sum+=v*v}
      const sections=[];
      for(let i=0;i<x.length;i+=12*buffer.sampleRate){
        let power=0;
        for(const v of x.subarray(i,i+12*buffer.sampleRate))power+=v*v;
        sections.push(Math.sqrt(power/(12*buffer.sampleRate)));
      }
      return {sections,seconds:buffer.duration,peak,rms:Math.sqrt(sum/x.length),join:Math.abs(x[0]-x.at(-1))};
    });
    assert.ok(stats.seconds===104&&stats.peak<1&&stats.rms>.005&&stats.join<.02,JSON.stringify(stats));
    assert.ok(stats.sections[6]>stats.sections[3]*1.3&&stats.sections[6]>stats.sections[8]*1.5,JSON.stringify(stats));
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
    const count=()=>page.evaluate(()=>new Promise(resolve=>setTimeout(()=>resolve(probe.tones),30)));
    const checkFeedback=async(action,tones,label)=>{
      const before=await count();
      await action();
      assert.equal((await count())-before,tones,label);
    };
    await checkFeedback(close,2,'close dialog');
    const visit=async(id,name,tones)=>{
      await checkFeedback(()=>page.locator('.head [data-mode=places]').click(),tones?2:0,'explore');
      await page.locator('#atlas-explore input').fill(name);
      await checkFeedback(()=>page.locator('#atlas-explore [data-destination='+id+']').first().click(),tones,id);
      await page.waitForFunction(id=>location.hash.includes('place='+id),id);
    };
    await visit('gongga','贡嘎山',3);
    const start=await count();
    await page.mouse.move(width/2,300);
    await page.mouse.down();
    await page.mouse.move(width/2+35,325,{steps:4});
    assert.equal(await count(),start,'no sound during drag');
    await page.mouse.up();
    await page.waitForTimeout(350);
    assert.equal(await count(),start+2,'one sound on release');
    await page.goBack();
    await page.waitForSelector('#atlas-explore[open]');
    await checkFeedback(()=>page.locator('#atlas-explore [data-dismiss]').click(),2,'dismiss');
    await open();await cue();await close();
    await visit('five-flower-lake','五花海',0);
    assert.equal(await page.evaluate(()=>probe.players.length),1);
    await open();await cue();await close();
    if(mobile)await checkFeedback(()=>page.locator('button[data-mobile-view=reading]').click(),2,'read');
    if(mobile){
      await checkFeedback(()=>page.locator('.sheet-handle').click(),2,'expand sheet once');
      await checkFeedback(()=>page.locator('.sheet-handle').click(),2,'collapse sheet once');
    }
    await checkFeedback(()=>page.locator('#ha-place-facts .trip-article').click(),2,'open article');
    if(mobile)await checkFeedback(()=>page.locator('.journal-tools button:last-child').click(),2,'expand');
    await checkFeedback(()=>page.locator('#ha-column-body [data-trip-target=jiuzhai-panda]').click(),3,'return to terrain');
    await visit('maobiliang','猫鼻梁',4);
    await open();await cue();await close();
    await visibility(true);
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
    await visibility(false);
    await page.waitForFunction(()=>probe.ctx.state==='running');
    const locationBefore=page.url();
    await open();
    // A changed selection while rendering must never start the stale score.
    await select('pass');
    await select('ridges-v3');
    await page.waitForFunction(()=>probe.players.length>=2&&probe.players[0].ended);
    assert.deepEqual(await page.evaluate(()=>probe.players.map(p=>p.buffer.duration)),[104,96]);
    await select('pass');
    await page.waitForFunction(()=>probe.players.length===3);
    assert.ok(await page.evaluate(()=>probe.players[2].loop&&Math.abs(probe.players[2].buffer.duration-101.95)<.001));
    assert.equal(page.url(),locationBefore);
    // Mute during the crossfade. Neither voice can leak on the next resume.
    await page.locator('[data-sound=music]').evaluate(button=>button.click());
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
    assert.ok(await page.evaluate(()=>probe.players.every(p=>p.ended)));
    await select('river');
    await music();await music();
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
    await page.waitForFunction(()=>probe.pending===0&&!document.querySelector('#ha-sound [role=status]').textContent);
    assert.equal(await page.evaluate(()=>probe.players.length),3);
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
