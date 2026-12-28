// node scripts/smoke-keyboard.cjs [web URL] [--fast] [--2d]
const fs=require('node:fs'),path=require('node:path');
const assert=require('node:assert/strict');
const {webURL,watchExternalRequests,documentHash}=require('./atlas-web.cjs');
const {launchAtlasBrowser}=require(path.resolve('scripts/atlas-browser.cjs'));
const {checkImageDecode}=require(path.resolve('scripts/check-interaction.cjs'));
const args=process.argv.slice(2),base=webURL(args.find(a=>!a.startsWith('--')));
const root=path.resolve('dist/field-access');
fs.mkdirSync(root,{recursive:true});
const cases=[[1280,800,false,true,100,'light'],[667,320,true,true,160,'dark'],[320,568,true,true,160,'light'],
  [844,390,true,true,160,'dark'],[1250,810,false,false,100,'dark'],[375,720,true,false,160,'light']];
const selectors={dialog:'#atlas-explore',trigger:'.head [data-mode=places]',read:'button[data-mobile-view=reading]',article:'#ha-place-facts .trip-article',bend:'#ha-place-facts [data-trip-target=liangtaigou]',link:'#ha-column-section-2 [data-trip-target=lixiao-west]',input:'#atlas-explore input',current:'#atlas-explore [data-destination=zhuangfang]'};
async function inspect(browser,[width,height,mobile,flat,scale,colorScheme]){
 flat=flat||args.includes('--2d');
 let out=root;
 const tag=[width,height,scale,flat?'2d':'3d',colorScheme].join('-');
 const p=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',isMobile:mobile,hasTouch:mobile,colorScheme});
 p.setDefaultTimeout(18000);
 const results={tag,base,browser:browser.version(),errors:[],requests:[],log:[],start:new Date().toISOString(),issues:[]};
 const l=s=>p.locator(s),save=()=>fs.writeFileSync(path.join(out,tag+'.json'),JSON.stringify(results,null,2));
 const check=(ok,msg)=>{if(!ok){console.error(tag,msg);results.issues.push(msg)}};
 const shot=key=>p.screenshot({path:path.join(out,tag+'-'+key+'.png')});
 const key=async k=>{await p.keyboard.press(k);await p.waitForTimeout(45)};
 const at=async hash=>{await p.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,hash);await p.waitForTimeout(180)};
 const route=async hash=>{await p.evaluate(hash=>location.hash=hash,hash);await at(hash)};
 const active=s=>l(s).evaluateAll(nodes=>nodes.includes(document.activeElement));
 const ax=async name=>{
   const cd=await p.context().newCDPSession(p);const {nodes}=await cd.send('Accessibility.getFullAXTree');await cd.detach();
   const tree=nodes.filter(n=>!n.ignored&&!['generic','InlineTextBox'].includes(n.role?.value)).map(n=>({role:n.role?.value,name:n.name?.value,
     props:Object.fromEntries(n.properties.filter(v=>['focused','modal','live','pressed','expanded'].includes(v.name)).map(v=>[v.name,v.value.value]))}));
   fs.writeFileSync(path.join(out,tag+'-'+name+'-ax.json'),JSON.stringify(tree,null,2));return tree;
 };
 async function log(stage,capture=false){
   const state=await p.evaluate(()=>{
      const q=s=>document.querySelector(s),e=document.activeElement,r=e.getBoundingClientRect(),s=history.state.atlas;
      const center=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2),cv=q('#ha-scene>canvas');
      return {hash:location.hash,depth:s.depth,tag:e.id||e.tagName,attrs:{...e.dataset},text:e.getAttribute('aria-label')||e.innerText?.slice(0,48),
        onScreen:!!center&&e.contains(center),coveredBy:center&&!e.contains(center)?center.id||center.className:undefined,
        rect:[r.x,r.y,r.width,r.height].map(Math.round),rootPx:getComputedStyle(document.documentElement).fontSize,
        panel:q('#ha-reading-panel').scrollTop,article:q('#ha-column-view').scrollTop,list:q('.explore-scroll').scrollTop,sheet:q('#hengduan-atlas').dataset.sheet,
        result:q('#atlas-explore [aria-current=true]')?.dataset.destination,query:q('#atlas-explore input').value,mode:cv.dataset.mode,
        description:cv.getAttribute('aria-label'),scale:q('#ha-scene').dataset.scaleView,core:cv.dataset.core,camera:s.camera,
        topic:q('#ha-column-title').innerText,viewport:[innerWidth,innerHeight,document.documentElement.scrollWidth,document.documentElement.scrollHeight]};
   });results.log.push({stage,...state});if(capture)await shot(stage);return state;
 }
 async function tab(s,limit=64){
   let steps=0;while(!(await active(s))&&steps<limit){await key('Tab');steps++}
   assert(await active(s),'Tab could not reach '+s);results.log.push({tab:s,steps});
 }
 async function enter(s,expect){
   await tab(s);await p.evaluate(()=>document.addEventListener('click',event=>{window.departure={trusted:event.isTrusted,
      list:document.querySelector('.explore-scroll').scrollTop,panel:document.querySelector('#ha-reading-panel').scrollTop,
      article:document.querySelector('#ha-column-view').scrollTop,depth:history.state.atlas.depth,
      target:event.target.closest('button,a')?.innerText?.slice(0,42)}},{once:true,capture:true}));
   await key('Enter');const point=await p.evaluate(()=>window.departure);
   check(point?.trusted,s+' must have one trusted activation');if(expect){await at(expect);check(await p.evaluate(d=>history.state.atlas.depth===d+1,point.depth),s+' history increment')}
   results.log.push({enter:s,...point});return point;
 }
 async function focusIs(stage,s,capture=true){
   const record=await log(stage,capture);check(await active(s),stage+' wrong focus, expected '+s);
   check(record.onScreen,stage+' focus not visible');return record;
 }
 const read=async stage=>{if(!mobile)return;await enter(selectors.read);await p.waitForTimeout(150);await focusIs(stage,'#ha-title')};
 const atPlace=async (stage,core)=>{
  if(!flat)await l('#ha-scene>canvas[data-core=core-'+core+']').waitFor({state:'attached'});
  return focusIs(stage,mobile?'#ha-mobile-place-type':'#ha-title');
 };
 const back=async(hash,stage,expected,field,origin)=>{
   await p.goBack();await at(hash);const r=await focusIs(stage,expected);
   check(Math.abs(r[field]-origin[field])<2,stage+' expected scroll '+origin[field]+', saw '+r[field]);return r;
 };
 p.on('pageerror',e=>results.errors.push(e.message));
 watchExternalRequests(p,base,results.requests);
 await p.addInitScript(flat=>{
    if(flat){const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t.includes('webgl')?null:orig.call(this,t,...args)}}
    for(const k of ['localStorage','sessionStorage']) Object.defineProperty(window,k,{get(){throw new DOMException('Denied','SecurityError')}});
 },flat);
 try{
   const response=await p.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
   results.sha=await documentHash(response);
   out=path.join(root,results.sha.slice(0,16));fs.mkdirSync(out,{recursive:true});
   await l('#hengduan-atlas:not([data-atlas-loading]) #ha-scene > canvas[data-mode]').waitFor({state:'attached'});
   if(scale!==100)await p.addStyleTag({content:'html{font-size:'+scale+'% !important}'});
   await at('#story=overview');const home=await log('start',true);
   check(home.mode===(flat?'relief':'webgl'),'wrong renderer');
   const startAX=await ax('start');check(startAX.some(n=>n.role==='image'&&n.name===home.description),'canvas missing from AX tree');
   const help=await l('.map-help p').textContent();
   check(flat?/二维/.test(home.description)&&!/三维|旋转|平移|方向键/.test(help+home.description):/方向键平移/.test(home.description)&&/旋转/.test(help),'map instructions mismatch');
   if(mobile&&width>height){
     results.switch=await l(selectors.read).evaluate(button=>{
       const t=Array.from(button.childNodes).find(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());const r=document.createRange();r.selectNodeContents(t);
       return {lines:r.getClientRects().length,size:[button.clientWidth,button.clientHeight],overflow:button.scrollWidth-button.clientWidth};
     });
     check(results.switch.lines===1&&results.switch.overflow<=1,'了解更多 wraps or overflows');
   }
   if(flat){
     await l('#ha-scene>canvas').focus();await key('-');
     await l('#ha-scene[data-scale-view=national]').waitFor({state:'attached'});const far=await log('national',true);check(far.description.startsWith('全国地势'),'country label');
     await key('=');await l('#ha-scene[data-scale-view=regional]').waitFor({state:'attached'});
     check((await log('regional')).description===home.description,'2D name after national view');
     for(let n=0;n<12&&!await active(selectors.trigger);n++)await key('Shift+Tab');
   }
   const {trigger,dialog,input,current,bend,article,link}=selectors;
   const journey='#trail=lixiao&filter=village',story='#topic=people&article=lixiao-road';
   await enter(trigger);await l(dialog+'[open]').waitFor();const dialogAX=await ax('explore');
   check(dialogAX.some(n=>n.role==='dialog'&&n.props.modal===true)&&!dialogAX.some(n=>n.role==='main'),'modal AX isolation');
   await tab(input);await p.keyboard.insertText('理小路 村庄');await at(journey);
   results.villages=await l('#atlas-explore [data-destination]').evaluateAll(rows=>rows.map(e=>e.dataset.destination));
   assert.deepEqual(results.villages,['sinanda','zhuangfang','xianghua','daba']);
   await key('ArrowDown');await key('End');await focusIs('last','#atlas-explore [data-destination=daba]');
   await key('Home');await focusIs('first','#atlas-explore [data-destination=sinanda]',false);await key('ArrowDown');
   await focusIs('selected',current);
   const first=await enter(current,'#place=zhuangfang');const village=await atPlace('village','bipeng-gate');await read('village-read');
   const second=await enter(bend,'#place=liangtaigou');const turn=await atPlace('bend','liangtaigou');await read('bend-read');
   const third=await enter(article,story);await focusIs('story','#ha-column-title');
   await checkImageDecode(l('#ha-column-section-2 .field-photo img'),13000);
   const fourth=await enter(link,'#place=lixiao-west');check(fourth.article>0,'article scroll not exercised');
   await atPlace('tunnel','lixiao-west');
   await back(story,'story-back',link,'article',fourth);await ax('story-back');
   await key('Tab');await focusIs('next-tab','#ha-column-section-3 button');
   await key('Shift+Tab');await focusIs('prev-tab',link,false);
   const bendBack=await back('#place=liangtaigou','bend-back',article,'panel',third);
   const villageBack=await back('#place=zhuangfang','village-back',bend,'panel',second);
   assert.deepEqual(turn.camera,bendBack.camera);assert.deepEqual(village.camera,villageBack.camera);
   await back(journey,'list-back',current,'list',first);
   await key('Escape');await at('#story=overview');await focusIs('escape',trigger,false);
   await enter(trigger);await at(journey);const reopened=await focusIs('reopen',current);
   check(reopened.query==='理小路 村庄'&&reopened.result==='zhuangfang','lost previous search');
   check(await l(current).evaluate(el=>{
     const list=el.closest('.explore-scroll').getBoundingClientRect(),label=el.querySelector('strong').getBoundingClientRect();
     return label.top>=list.top-1&&label.bottom<=list.bottom+1&&el.scrollWidth<=el.clientWidth+1;
   }),'selected place label is clipped');
   await key('Escape');await at('#story=overview');
   await route('#view=places');await l('#ha-place-query').fill('丹巴至小金 村庄');await p.waitForTimeout(240);
   await key('ArrowDown');await key('End');await focusIs('old-last','.stop-list [data-place=jikayi]');
   await enter('.stop-list [data-place=jikayi]','#place=jikayi');await focusIs('old-selection',mobile?'#ha-mobile-place-type':'#ha-title');
   await p.goBack();await l('#ha-place-query:focus').waitFor();await p.waitForTimeout(180);
   await enter(trigger);await l(input).fill('丹巴至小金 村庄');await p.waitForTimeout(250);await key('ArrowDown');await key('End');
   await focusIs('new-last','#atlas-explore [data-destination=jikayi]');
   await l(input).fill('丽江至德钦 群景');await p.waitForTimeout(240);await key('ArrowDown');
   await enter('#atlas-explore [data-destination=lijiang-basin]','#group=lijiang-basin');
   await focusIs('group',mobile?'#ha-mobile-place-type':'#ha-title');await read('group-read');
   const groupOrigin=await enter('[data-group-select=lijiang-black-dragon]','#place=lijiang-black-dragon');
   await focusIs('point',mobile?'#ha-mobile-place-type':'#ha-title');
   await back('#group=lijiang-basin','group-back','[data-group-select=lijiang-black-dragon]','panel',groupOrigin);
   check(!results.errors.length&&!results.requests.length,'errors or external requests');
   results.completed=true;
 }catch(e){results.failure=e.stack;console.error(tag,e.message.slice(0,220));await log('failed',true).catch(()=>{})}
 finally{save();await p.close()}
 console.log(tag,results.completed?'complete':'incomplete',results.issues.length,'issues',results.errors);
 return !!results.completed&&!results.issues.length;
}
(async()=>{
 const b=await launchAtlasBrowser();let ok=true;
 try{for(const setup of cases.filter(c=>!process.argv.includes('--fast')||[1280,667].includes(c[0]))){if(!await inspect(b,setup))ok=false}}
 finally{await b.close()}
 console.log(root);if(!ok)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
