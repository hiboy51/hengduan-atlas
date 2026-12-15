// Compare the visible map rectangle and the WebGL backing store throughout a selection.
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const base=process.argv[2]||'http://127.0.0.1:8875/web/';
async function check(browser,width,height,large){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(new URL('#group=jiuzhai',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    if(large)await page.addStyleTag({content:'html{font-size:200%!important}'});
    await page.evaluate(()=>{
      const el=s=>document.querySelector(s),canvas=el('#ha-scene > canvas');
      window.measure=()=>{
        const rect=n=>{const {x,y,width,height}=n.getBoundingClientRect();return [x,y,width,height]};
        return [...rect(el('#ha-scene')),...rect(canvas),canvas.width,canvas.height,...rect(el('.mobile-map-tools'))];
      };
      window.frames=[];
      function observe(){
        if(window.collect)frames.push(measure());
        requestAnimationFrame(observe);
      }
      observe();
    });
    const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))));
    for(const [group,ids] of [['jiuzhai',['five-flower','jiuzhai-panda','nuorilang-lookout']],['gongga',['zhongshan','gongga','yaha']]]){
      const hash='#group='+group;
      await page.evaluate(h=>{location.hash=h},hash);
      await page.waitForFunction(h=>history.state?.atlas?.route===h,hash);
      for(const id of ids){
        await settle();
        const start=await page.evaluate(id=>{
          const initial=measure();
          window.frames=[];window.collect=true;
          document.querySelector('[data-group-marker="'+id+'"]').click();
          return initial;
        },id);
        await page.waitForFunction(h=>location.hash!==h,hash);
        await settle();
        const after=await page.evaluate(()=>measure());
        if(process.env.ATLAS_REVIEW_DIR&&['yaha','five-flower','nuorilang-lookout'].includes(id))
          await page.screenshot({path:process.env.ATLAS_REVIEW_DIR+'/canvas-'+width+'-'+id+'.png'});
        const problems=await page.evaluate(()=>{
          const controls=[...document.querySelectorAll('.viewpoint-controls button,.saddle-controls button,.mobile-map-tools button,.mobile-map-tools summary,.mobile-map-switch button')];
          return controls.filter(n=>{
            const r=n.getBoundingClientRect();
            return r.width&&(r.left<-.5||r.right>innerWidth+.5||n.scrollWidth>n.clientWidth+1||
              !n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)));
          }).map(n=>n.className||n.innerText);
        });
        await page.goBack({waitUntil:'commit'});
        await page.waitForFunction(h=>history.state?.atlas?.route===h,hash);
        await settle();
        const changes=await page.evaluate(start=>{
          window.collect=false;
          return frames.filter(f=>f.some((v,i)=>v!==start[i]));
        },start);
        console.log(width,large?'200%':'100%',id,start[3],after[3],changes.length,'shifted frames',problems);
        assert.deepEqual(problems,[],id);
        assert.deepEqual(changes[0],undefined,id+' initial '+start);
      }
    }
    // The story rail, a wrapped introduction and the place rail must all
    // leave the same map rectangle, including on landscape and large text.
    const overview='#story=overview',ridge=overview+'&range=shaluli';
    const ready=async hash=>{
      // A wide landscape viewport can adjust the default angle/zoom on
      // the first render, before the fitted pose reaches browser history.
      await page.waitForFunction(hash=>{
        const snapshot=history.state?.atlas,view=document.querySelector('#ha-scene > canvas').dataset;
        return snapshot?.route===hash&&view.cameraPitch===snapshot.camera.angle.toFixed(3)&&
          view.cameraZoom===snapshot.camera.zoom.toFixed(3);
      },hash);
      await settle();
      return page.evaluate(()=>history.state.atlas.camera);
    };
    await page.evaluate(hash=>{location.hash=hash},overview);
    const homePose=await ready(overview);
    const original=await page.evaluate(()=>{
      window.frames=[];window.collect=true;
      return measure();
    });
    await page.locator('.range-marker[data-mountain=shaluli]').tap();
    const ridgePose=await ready(ridge);
    await page.locator('[data-geography-label=genie-south]').tap();
    await ready('#group=genie-south');
    await page.locator('.mobile-place-rail [data-place-directory]').tap();
    assert.deepEqual(await ready(ridge),ridgePose);
    await page.goBack({waitUntil:'commit'});
    assert.deepEqual(await ready(overview),homePose);
    const shifted=await page.evaluate(before=>{
      window.collect=false;
      return frames.find(values=>values.some((n,i)=>n!==before[i]));
    },original);
    assert.deepEqual(shifted,undefined,width+'px: overview → Shaluli → Genie South → overview, initial '+original);
    console.log(width,'Shaluli, Genie South and both returns kept the canvas fixed.');
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const args of [[390,844,false],[320,700,true],[844,390,true]])await check(browser,...args)}
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
