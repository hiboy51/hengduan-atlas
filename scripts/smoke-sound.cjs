const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs');
const base=process.argv[2]||'http://127.0.0.1:8890/';
async function check(browser,width,url){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?780:880},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(18000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    window.probe={players:[],tones:0};
    window.AudioContext=class extends AudioContext{
      constructor(...args){super(...args);probe.ctx=this}
      createBufferSource(){const node=super.createBufferSource();probe.players.push(node);return node}
      createOscillator(){probe.tones++;return super.createOscillator()}
    };
  });
  const open=()=>page.locator('#ha-sound-toggle').click();
  const music=()=>page.locator('[data-sound=music]').click();
  const cue=()=>page.locator('[data-sound=cue]').click();
  const close=()=>page.locator('#ha-sound form button').click();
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
    assert.ok(stats.seconds===72&&stats.peak<1&&stats.rms>.005&&stats.join<.02,JSON.stringify(stats));
    assert.ok(stats.sections[3]>stats.sections[0]*1.3&&stats.sections[4]>stats.sections[5]*1.3);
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
      fs.writeFileSync('dist/ridges-v2.pcm',Buffer.from(pcm,'base64'));
    }
    await close();
    const visit=async(id,name)=>{
      await page.locator('.head [data-mode=places]').click();
      await page.locator('#atlas-explore input').fill(name);
      await page.locator('#atlas-explore [data-destination='+id+']').first().click();
      await page.waitForFunction(id=>location.hash.includes('place='+id),id);
    };
    await visit('gongga','贡嘎山');
    assert.equal(await page.evaluate(()=>probe.tones),3);
    await page.mouse.move(width/2,300);
    await page.mouse.down();
    await page.mouse.move(width/2+35,325,{steps:4});
    await page.mouse.up();
    await page.mouse.wheel(0,100);
    await page.goBack();
    await page.waitForSelector('#atlas-explore[open]');
    await page.locator('#atlas-explore [data-dismiss]').click();
    assert.equal(await page.evaluate(()=>probe.tones),3);
    await open();await cue();await close();
    await visit('five-flower-lake','五花海');
    assert.deepEqual(await page.evaluate(()=>[probe.tones,probe.players.length]),[3,1]);
    await open();await cue();await close();
    if(mobile)await page.locator('button[data-mobile-view=reading]').click();
    await page.locator('#ha-place-facts .trip-article').click();
    assert.equal(await page.evaluate(()=>probe.tones),5,'open article');
    if(mobile)await page.locator('.journal-tools button:last-child').click();
    // Space deliberate gestures beyond the anti-repeat window.
    await page.waitForTimeout(750);
    await page.locator('#ha-column-body [data-trip-target=jiuzhai-panda]').click();
    assert.equal(await page.evaluate(()=>probe.tones),8,'return to terrain');
    await page.waitForTimeout(750);
    await visit('maobiliang','猫鼻梁');
    assert.equal(await page.evaluate(()=>probe.tones),12,'viewpoint');
    await open();await cue();await close();
    await visibility(true);
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
    await visibility(false);
    await page.waitForFunction(()=>probe.ctx.state==='running');
    await open();await music();
    await page.waitForFunction(()=>probe.ctx.state==='suspended');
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
