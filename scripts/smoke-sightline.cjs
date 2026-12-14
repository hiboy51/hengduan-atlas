const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
async function check(browser,width){
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?760:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    for(const [hash,selector] of [['#group=gongga&member=yaha','.group-overlay'],['#place=nuorilang-lookout','.viewpoint-graphic']]){
      await page.goto(new URL(hash,base).href);
      await page.waitForFunction(([hash,selector])=>location.hash===hash&&history.state?.atlas?.route===hash&&
        document.querySelector(selector+' .sight-distance')?.getClientRects().length&&
        document.querySelector('#ha-scene canvas').dataset.imagery?.startsWith('close-'),[hash,selector]);
      const canvas=page.locator('#ha-scene > canvas');
      await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
      const r=await canvas.boundingBox();
      const [x,y]=await canvas.evaluate(el=>{
        const b=el.getBoundingClientRect();
        for(const fy of [.43,.56,.36,.62,.3,.7])for(const fx of [.45,.5,.47]){
          const x=b.left+b.width*fx,y=b.top+b.height*fy;
          if(document.elementFromPoint(x,y)===el) return [x,y];
        }
        throw new Error('No unobstructed map gesture area');
      });
      await page.evaluate(selector=>{
        const overlay=document.querySelector(selector),badge=overlay.querySelector('.sight-distance');
        const expected=badge.textContent,line=overlay.querySelector('line');
        window.samples=[];
        const sample=()=>{
          const b=badge.getBoundingClientRect(),o=overlay.getBoundingClientRect();
          const inBounds=b.width>0&&b.left>=o.left-1&&b.right<=o.right+1&&b.top>=o.top-1&&b.bottom<=o.bottom+1;
          window.samples.push({ok:inBounds&&badge.textContent===expected,visible:getComputedStyle(line).visibility==='visible',
            key:badge.classList.contains('sight-key')});
        };
        window.probe=new MutationObserver(sample);
        window.probe.observe(overlay,{attributes:true,subtree:true});
        sample();
      },selector);

      for(const [button,delta] of [['left',.12],['right',.42],['right',-.42]]){
        await page.mouse.move(x,y);
        await page.mouse.down({button});
        await page.mouse.move(x+r.width*delta,y+8,{steps:5});
        await page.mouse.up({button});
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      }
      await page.mouse.move(x,y);
      await page.mouse.wheel(0,-220);
      await page.mouse.wheel(0,220);
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
      const samples=await page.evaluate(()=>{window.probe.disconnect();return window.samples});
      assert.ok(samples.length>3,hash+' did not move');
      assert.ok(samples.every(s=>s.ok&&(s.visible||s.key)),hash+' distance or sightline lost '+JSON.stringify(samples.filter(s=>!s.ok||!s.visible&&!s.key)));
      assert.ok(samples[0].visible);
      console.log(width,hash,samples.length,'overlay samples passed');
      if(process.env.ATLAS_REVIEW_DIR) await page.screenshot({path:process.env.ATLAS_REVIEW_DIR+'/atlas-'+width+'-'+selector.slice(1)+'.png'});
    }
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [360,1378])await check(browser,width)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
