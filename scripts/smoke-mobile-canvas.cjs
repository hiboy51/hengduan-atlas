// Compare the visible map rectangle and the WebGL backing store throughout a selection.
const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkWebArgs}=require('./atlas-web.cjs');
const {pressFrom,checkViewport}=require('./check-interaction.cjs');
const base=checkWebArgs(process.argv.length===2?['http://127.0.0.1:8875/web/']:process.argv.slice(2));
async function check(browser,width,height,fontPercent){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
    await page.goto(new URL('#group=jiuzhai',base).href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    if(fontPercent!==100)await page.addStyleTag({content:'html{font-size:'+fontPercent+'%!important}'});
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
          await page.screenshot({path:process.env.ATLAS_REVIEW_DIR+'/canvas-'+width+(fontPercent===150?'-150':'')+'-'+id+'.png'});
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
        console.log(width,fontPercent+'%',id,start[3],after[3],changes.length,'shifted frames',problems);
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
    if(width>height){
      // A wrapped reading switch can leave both modes equally small and
      // hide the mountain used to enter the group on a short phone.
      const buttons=await page.locator('.mobile-map-switch button').evaluateAll(nodes=>nodes.map(node=>{
        const label=[...node.childNodes].find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
        const range=document.createRange();
        range.selectNodeContents(label);
        const box=node.getBoundingClientRect();
        return [range.getClientRects().length,box.width>=44&&box.height>=44,
          node.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))];
      }));
      assert.deepEqual(buttons,[[1,true,true],[1,true,true]],width+'px '+fontPercent+'% landscape map/reading switch');
    }
    const original=await page.evaluate(()=>{
      window.frames=[];window.collect=true;
      return measure();
    });
    await pressFrom(page.locator('.range-marker[data-mountain=shaluli]'),true,'#ha-map-view');
    const ridgePose=await ready(ridge);
    await pressFrom(page.locator('[data-geography-label=genie-south]'),true,'#ha-map-view');
    await ready('#group=genie-south');
    await pressFrom(page.locator('.mobile-place-rail [data-place-directory]'),true,'#ha-map-view');
    assert.deepEqual(await ready(ridge),ridgePose);
    await page.goBack({waitUntil:'commit'});
    assert.deepEqual(await ready(overview),homePose);
    const shifted=await page.evaluate(before=>{
      window.collect=false;
      return frames.find(values=>values.some((n,i)=>n!==before[i]));
    },original);
    assert.deepEqual(shifted,undefined,width+'px: overview → Shaluli → Genie South → overview, initial '+original);
    console.log(width,fontPercent+'%','Shaluli, Genie South and both returns kept the canvas fixed.');
    assert.deepEqual(errors,[]);
  }finally{await page.close()}
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const args of [[390,844,100],[320,700,200],[568,320,150],[568,320,200],[844,390,200]])
      await checkViewport(browser,args[0],()=>check(browser,...args));
  }
  finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
