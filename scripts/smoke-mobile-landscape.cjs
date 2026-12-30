// node scripts/smoke-mobile-landscape.cjs http://127.0.0.1:8947/ [--2d]
// Uses the actual offline build and a mock native message port. No Android device required.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const photos=require('../data/imagery/landmark-photos.json');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkWebArgs,documentHash,watchExternalRequests}=require('./atlas-web.cjs');
const args=process.argv.slice(2);
const base=checkWebArgs(args,['--2d']);
const flat=args.includes('--2d');
const map='#ha-scene>canvas',read='button[data-mobile-view=reading]',close='button[data-mobile-view=map]';
const explore='.head [data-mode=places]',list='#atlas-explore';
const home='#story=overview',ridge=home+'&range=shaluli',trip='#trail=lixiao&filter=village';
const topic='#topic=people&article=lixiao-road';
const out=path.resolve('dist/landscape-test-shots',flat?'relief':'webgl');
fs.mkdirSync(out,{recursive:true});

async function check(browser,width,height,font,theme,journey){
  const viewport={width,height},portrait={width:height,height:width};
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
  const id=[width,height,font,theme].join('-'),errors=[],external=[];
  page.setDefaultTimeout(12000);
  page.on('pageerror',error=>errors.push(error.message));
  watchExternalRequests(page,base,external);
  await page.addInitScript(disableGL=>{
    window.AtlasBridge={postMessage(data){
      const msg=JSON.parse(data);
      if(msg.type==='ready')queueMicrotask(()=>window.AtlasBridge.onmessage({
        data:JSON.stringify({v:1,type:'capabilities',about:true})
      }));
      if(msg.type==='about')window.receivedAbout=true;
    }};
    if(disableGL){
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        return type.includes('webgl')?null:get.call(this,type,...args);
      };
    }
  },flat);
  const shot=name=>page.screenshot({path:path.join(out,id+'-'+name+'.png')});
  const settle=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
  const at=async hash=>{
    await page.waitForFunction(hash=>location.hash===hash&&history.state.atlas?.route===hash,hash);
    await settle();
  };
  const tap=async (selector,hash)=>{
    await page.locator(selector).tap();
    if(hash)await at(hash);
    else await settle();
  };
  const direct=async hash=>{
    await page.evaluate(hash=>location.hash=hash,hash);
    await at(hash);
  };
  const cameraHole=async side=>{
    await page.evaluate(side=>{
      const w=innerWidth,h=innerHeight/2;
      const x=side==='right'?w-40:0;
      const cutout=side?[[x,h-9.5,x+40,h+9.5].map(p=>p*devicePixelRatio)]:[];
      window.AtlasBridge.onmessage({data:JSON.stringify({v:1,type:'viewport',cutout})});
    },side);
    await settle();
  };
  const pose=()=>page.evaluate(()=>({
    route:location.hash,depth:history.state.atlas.depth,length:history.length,
    camera:history.state.atlas.camera,canvas:document.querySelector('#ha-scene>canvas')===window.firstMap
  }));
  const turn=async size=>{
    const before=await pose();
    await page.setViewportSize(size);
    await page.waitForFunction(({width,height})=>{
      const c=document.querySelector('#ha-scene>canvas');
      return innerWidth===width&&innerHeight===height&&c.clientHeight>0&&
        Math.abs(c.width/c.clientWidth-c.height/c.clientHeight)<.02;
    },size);
    await settle();
    const after=await pose();
    assert.deepEqual(after,before,'rotation changed map, history or camera');
  };
  const touchCamera=async ()=>{
    const cdp=await page.context().newCDPSession(page);
    const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    for(const pinch of [false,true]){
      const {x,y}=await page.locator(map).evaluate(canvas=>{
        const box=canvas.getBoundingClientRect(),x=box.width/2;
        for(const k of [.6,.4,.7,.3]){
          const y=box.height*k;
          if([-72,-36,0,36,72].every(dx=>document.elementFromPoint(x+dx,y)===canvas))return {x,y};
        }
        throw Error('no free strip for touch');
      });
      const before=(await pose()).camera;
      const points=d=>pinch?[{id:1,x:x-d,y},{id:2,x:x+d,y}]:[{id:1,x:x+d,y}];
      await touch('touchStart',points(pinch?72:0));
      for(const d of pinch?[60,48,36]:[12,24,36])await touch('touchMove',points(d));
      await touch('touchEnd');
      await settle();
      await page.waitForFunction(({pinch,before})=>{
        const camera=history.state.atlas.camera;
        const yaw=parseFloat(document.querySelector('.compass i').style.transform.slice(7));
        const delta=yaw*Math.PI/180-camera.yaw;
        return Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))<.00002&&
          document.querySelector('#ha-scene>canvas').dataset.cameraZoom===camera.zoom.toFixed(3)&&
          (pinch?camera.zoom<before.zoom*.9:Math.abs(camera.yaw-before.yaw)>.05);
      },{pinch,before});
    }
    await cdp.detach();
    const drawn=()=>page.evaluate(()=>{
      const {cameraPitch,cameraZoom}=document.querySelector('#ha-scene>canvas').dataset;
      return [cameraPitch,cameraZoom,document.querySelector('.compass i').style.transform];
    });
    const initial=await drawn();
    await turn(portrait);
    assert.deepEqual(await drawn(),initial,'changed portrait bearing, pitch or zoom');
    await turn(viewport);
    assert.deepEqual(await drawn(),initial,'changed landscape bearing, pitch or zoom');
  };
  const geometry=async (split=false,side=null)=>{
    const report=await page.evaluate(()=>{
      const $=s=>document.querySelector(s),scene=$('#ha-scene'),c=scene.querySelector('canvas');
      const panel=$('#ha-column-view').hidden?$('#ha-reading-panel'):$('#ha-column-view');
      const rect=n=>n.getBoundingClientRect();
      const visible=n=>n&&rect(n).width&&getComputedStyle(n).visibility==='visible';
      const bad=[];
      const title=$('#ha-mobile-place-type');
      if(visible(title)){
        const r=rect(title),bar=rect($('.head'));
        if(r.y<bar.y-.5||r.bottom>bar.bottom+.5||title.scrollWidth>title.clientWidth+1)
          bad.push(['clipped title',title.textContent,r.x,r.y,r.width,r.height]);
      }
      for(const el of document.querySelectorAll('.head button,.mobile-map-switch button,.mobile-camera-tools button,.camera-actions :is(button,summary),'+
        '.journal-tools button,.sheet-handle,.scene .header-attribution,.viewpoint-controls button,.saddle-controls button,.chapter-jump')){
        if(!visible(el))continue;
        const r=rect(el),center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if(r.width<43.5||r.height<43.5||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||
           r.bottom>innerHeight+.5||el.scrollWidth>el.clientWidth+1||!el.contains(center)){
          bad.push([el.getAttribute('aria-label')||el.innerText,r.x,r.y,r.width,r.height,center?.className]);
        }
      }
      for(const el of document.querySelectorAll('.head,.mobile-context-tools,.mobile-map-switch,#ha-reading-panel,#ha-column-view,.journal-tools')){
        if(visible(el)&&el.scrollWidth>el.clientWidth+1)bad.push([el.className,'overflow',el.scrollWidth-el.clientWidth]);
      }
      const compass=$('.compass'),credit=$('#ha-image-scale');
      if(visible(compass)&&visible(credit)){
        const a=rect(credit),b=rect(compass);
        if(a.right>b.x&&b.right>a.x&&a.bottom>b.y&&b.bottom>a.y)bad.push(['credit under compass']);
      }
      const button=$('.scene .header-attribution');
      if(visible(button)){
        const icon=getComputedStyle(button,':before');
        const right=rect(button).left+parseFloat(getComputedStyle(button).paddingLeft)+parseFloat(icon.width)+2;
        for(const el of [$('#ha-map-kind'),credit]){
          if(!visible(el))continue;
          const text=document.createRange();text.selectNodeContents(el);
          if(text.getBoundingClientRect().left<right+2)bad.push(['attribution icon overlaps layer or date']);
        }
      }
      const label=$('.mobile-map-switch button[aria-pressed=false]');
      if(visible(label)&&label.dataset.mobileView==='reading'){
        const text=document.createRange();text.selectNodeContents(label.lastChild);
        if(text.getClientRects().length!==1)bad.push(['wrapped reading label']);
      }
      const style=getComputedStyle($('#hengduan-atlas'));
      const hole=['left','right'].map(edge=>parseFloat(style.getPropertyValue('--cut-'+edge))||0);
      if(visible(panel)&&rect(panel).right>innerWidth-hole[1]+.5)bad.push(['reader in cutout']);
      return {bad,hole,map:[c.clientWidth,c.clientHeight],panel:panel.clientWidth,blocked:scene.inert};
    });
    assert.deepEqual(report.bad,[],id+' '+page.url()+' '+JSON.stringify(report.bad));
    assert.equal(report.blocked,false);
    assert.equal(report.map[1],height);
    assert.deepEqual(report.hole,[side==='left'?40:0,side==='right'?40:0]);
    assert.equal(report.map[0]+report.panel+(split?report.hole[1]:0),width);
    assert.equal(report.panel>0,split);
    assert.ok(report.map[0]>=width*.5);
  };
  try{
    const url=new URL(home,base);
    const response=await page.goto(url.href);
    await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
    assert.equal(await page.locator('html').getAttribute('data-atlas-app'),'offline');
    await page.waitForSelector('.head [data-app-about]:enabled');
    await page.waitForSelector(map+'[data-mode='+(flat?'relief':'webgl')+']');
    await page.evaluate(font=>{
      window.firstMap=document.querySelector('#ha-scene>canvas');
      document.documentElement.style.fontSize=font+'%';
    },font);
    await settle();
    console.log(id,(await documentHash(response)).slice(0,16));
    await geometry();
    await tap('.head [data-app-about]');
    assert.equal(await page.evaluate(()=>window.receivedAbout),true);
    await tap('.range-marker[data-mountain=shaluli]',ridge);
    await shot('shaluli');
    await tap('[data-geography-label=genie-south]','#group=genie-south');
    await geometry();
    await tap('.mobile-place-rail [data-primary-back]',ridge);
    await tap('.map-intro [data-primary-back]',home);
    if(font>=150){
      for(const side of ['left','right']){
        await cameraHole(side);
        await geometry(false,side);
        for(const route of ['#group=gangtuo-valley&member=gangtuo','#place=nuorilang-lookout','#place=kawagebo']){
          await direct(route);
          await tap(read);
          await geometry(true,side);
          if(route.includes('gangtuo'))await shot(side+'-cutout');
          await tap(close);
        }
        await direct(home);
      }
      await cameraHole(null);
    }
    for(const chapter of ['relief','rivers','overview']){
      await tap('.rail [data-story='+chapter+']','#story='+chapter);
      await geometry();
      if(journey){
        await tap(read);
        await geometry(true);
        await tap(close);
      }
    }
    for(const [route,name] of [['#group=gongga','gongga'],['#group=meili&member=kawagebo','meili']]){
      await direct(route);
      await geometry();
      if(name==='gongga')await shot(name);
      await tap(read);
      await geometry(true);
      if(name==='meili'){
        await shot(name);
        await turn(portrait);
        await page.waitForSelector('[data-sheet=half] .sheet-handle');
        await shot('portrait');
        await turn(viewport);
        await geometry(true);
      }
      await tap(close);
      await geometry();
    }
    if(journey){
      await direct('#place=nuorilang-lookout');
      await geometry();
      await page.waitForFunction(()=>[...document.querySelectorAll('.viewpoint-marker b')].filter(b=>{
        const r=b.getBoundingClientRect();
        return r.width&&r.x>=0&&r.right<=innerWidth&&r.y>=0&&r.bottom<=innerHeight;
      }).length===2);
      await shot('lookout');
      for(const route of ['#group=gongga&member=lengga','#group=zoige&member=zoige-yellow-river-bend']){
        await direct(route);
        await tap(read);
        await geometry(true);
        if(route.includes('lengga')){
          await tap('[data-group-direction]');
          await page.waitForFunction(()=>!history.state.atlas.map.groupDirection);
          if(await page.locator(read).getAttribute('aria-pressed')!=='true')await tap(read);
        }
        await tap('[data-group-reset]',route.split('&')[0]);
      }
      await direct('#group=yading&member=luorong&detail=1');
      await tap(read);
      await geometry(true);
      const labels=page.locator('#ha-place-facts .photo-pair .shot-label');
      const boxes=await labels.evaluateAll(labels=>labels.map(el=>{
        const {x,y,width,height}=el.getBoundingClientRect();
        const hit=el.closest('button').contains(document.elementFromPoint(x+width/2,y+height/2));
        return {y,width,height,hit};
      }));
      assert.equal(boxes.length,2);
      assert.ok(boxes.every(b=>b.hit&&b.height>=44&&b.y===boxes[0].y&&Math.abs(b.width-boxes[0].width)<1),JSON.stringify(boxes));
      await shot('pair');
      for(const [i,key] of ['luorong','luorong--second'].entries()){
        await labels.nth(i).tap();
        const photo=page.locator('#ha-media[open] img');
        await photo.evaluate(img=>img.decode());
        assert.equal(await photo.getAttribute('alt'),photos[key].alt);
        await tap('#ha-media button[type=submit]');
        await page.waitForSelector('#ha-media[open]',{state:'detached'});
      }
      await tap('.sheet-handle');
      await page.waitForSelector('[data-sheet=full] .sheet-handle');
      assert.ok(await page.locator('#ha-scene').evaluate(node=>node.inert));
      await tap(close);
      for(const place of ['wori-tower','kawagebo']){
        await direct('#place='+place);
        await geometry();
        await tap(read);
        await geometry(true);
        await tap('[data-save-current]');
        await page.waitForSelector('[data-save-current][aria-pressed=true]');
        await tap(close);
      }
      if(!flat){
        await page.waitForSelector(map+'[data-core=core-kawagebo]');
        await touchCamera();
      }
      await direct(home);
      await tap(explore);
      await page.locator(list+' input').fill('理小路 村庄');
      await at(trip);
      await turn({width,height:165});
      assert.equal(await page.locator(list+' input').inputValue(),'理小路 村庄');
      await turn(viewport);
      const heading=(await pose()).camera.yaw;
      await tap('[data-destination=zhuangfang]','#place=zhuangfang');
      const radians=(await pose()).camera.yaw-heading;
      assert.ok(Math.abs(Math.atan2(Math.sin(radians),Math.cos(radians)))<.001,'ordinary landmark reset heading');
      await tap(read);
      await tap('#ha-place-facts [data-trip-target=liangtaigou]','#place=liangtaigou');
      if(!flat)await page.waitForSelector(map+'[data-core=core-liangtaigou]');
      await geometry();
      await shot('liangtaigou');
      await tap('.scene .header-attribution');
      await tap('#ha-attribution[open] button[type=submit]');
      await turn(portrait);
      await tap(read);
      await turn(viewport);
      await geometry(true);
      await tap('#ha-place-facts .trip-article',topic);
      await geometry(true);
      const paragraph=page.locator('#ha-column-section-2 > p').first();
      await paragraph.evaluate(p=>{
        const col=document.querySelector('#ha-column-view');
        col.scrollTop+=p.getBoundingClientRect().top-col.getBoundingClientRect().top-48;
      });
      await page.waitForFunction(()=>history.state.atlas.readingAnchor?.key==='article');
      const top=()=>paragraph.evaluate(p=>p.getBoundingClientRect().top-document.querySelector('.journal-tools').getBoundingClientRect().bottom);
      const y=await top();
      await shot('article');
      await turn(portrait);
      assert.ok(Math.abs(await top()-y)<30,'wrong portrait paragraph');
      await turn(viewport);
      assert.ok(Math.abs(await top()-y)<30,'wrong landscape paragraph');
      await tap('#ha-column-section-2 [data-trip-target=lixiao-west]','#place=lixiao-west');
      await turn(portrait);
      let serial=0;
      for(const hash of [topic,'#place=liangtaigou','#place=zhuangfang',trip]){
        await page.evaluate(id=>window.AtlasBridge.onmessage({data:JSON.stringify({v:1,type:'back',id})}),++serial);
        await at(hash);
        if(hash===topic){
          await page.waitForSelector('#ha-column-section-2');
          const inline=page.locator('#ha-column-section-2 [data-trip-target=lixiao-west]');
          assert.ok(await inline.evaluate(el=>el.getBoundingClientRect().top<innerHeight),'wrong paragraph after Back');
          await turn(viewport);
        }
      }
      await tap('#atlas-explore [data-dismiss]',home);
      await tap(explore,trip);
      assert.equal(await page.locator(list+' input').inputValue(),'理小路 村庄');
      await page.waitForSelector('[data-destination=zhuangfang][aria-current=true]');
      await tap('[data-saved-open]');
      assert.equal(await page.locator('#ha-saved-list ol li').count(),2);
      await tap('[data-saved-edit]');
      await turn(portrait);
      await turn(viewport);
      assert.equal(await page.locator('[data-saved-edit]').getAttribute('aria-pressed'),'true');
      await shot('saved');
      await tap('[data-saved-edit]');
      await tap('[data-saved-back]');
      await tap(list+' [data-dismiss]',home);
      await tap('#ha-appearance-toggle');
      await tap('[data-appearance='+(theme==='dark'?'light':'dark')+']');
      await geometry();
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(external,[]);
  }catch(e){
    console.error(id,page.url(),errors);
    await shot('error');
    throw e;
  }finally{await page.close()}
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const test of [[568,320,200,'dark',true],[844,390,100,'light',true],
      [568,320,150,'light'],[844,390,150,'dark'],[844,390,200,'light'],
      [792,360,200,'dark'],[480,320,200,'light']]){
      await check(browser,...test);
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
