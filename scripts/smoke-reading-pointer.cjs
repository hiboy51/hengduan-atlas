// node scripts/smoke-reading-pointer.cjs [web URL] [--2d]
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {webURL,watchExternalRequests,documentHash}=require('./atlas-web.cjs');
const {launchAtlasBrowser}=require(path.resolve('scripts/atlas-browser.cjs'));
const {checkImageDecode}=require(path.resolve('scripts/check-interaction.cjs'));
const args=process.argv.slice(2),base=webURL(args.find(a=>!a.startsWith('--')));
const root=path.resolve('dist/field-access');
fs.mkdirSync(root,{recursive:true});
async function run(browser,width,height,mobile,flat,colorScheme){
 flat=flat||args.includes('--2d');
 let output=root;
 const tag='pointer-'+width+'-'+height+'-'+(flat?'2d':'3d')+'-'+colorScheme;
 const p=await browser.newPage({viewport:{width,height},isMobile:mobile,hasTouch:mobile,colorScheme,reducedMotion:'reduce'});
 p.setDefaultTimeout(24000);
 const report={tag,base,browser:browser.version(),events:[],errors:[],requests:[]};
 const get=s=>p.locator(s),shot=k=>p.screenshot({path:path.join(output,tag+'-'+k+'.png')});
 const at=async hash=>{await p.waitForFunction(hash=>location.hash===hash&&history.state.atlas.route===hash,hash);await p.waitForTimeout(200)};
 const snap=()=>p.evaluate(()=>({panel:document.querySelector('#ha-reading-panel').scrollTop,article:document.querySelector('#ha-column-view').scrollTop,list:document.querySelector('.explore-scroll').scrollTop,camera:history.state.atlas.camera,hash:location.hash,focus:document.activeElement.innerText?.slice(0,22),sheet:document.querySelector('#hengduan-atlas').dataset.sheet}));
 const press=async(s,hash)=>{
   let el=get(s);
   await el.evaluate(node=>{
     window.count={down:0,click:0};const c=new AbortController();
     document.addEventListener('pointerdown',e=>{if(e.isTrusted&&node.contains(e.target))window.count.down++},{capture:true,signal:c.signal});
     document.addEventListener('click',e=>{
       if(e.isTrusted&&node.contains(e.target))window.count.click++;
       Object.assign(window.count,{hash:location.hash,depth:history.state.atlas.depth,panel:document.querySelector('#ha-reading-panel').scrollTop,article:document.querySelector('#ha-column-view').scrollTop,list:document.querySelector('.explore-scroll').scrollTop,camera:history.state.atlas.camera});
     },{capture:true,signal:c.signal});window.stopCount=()=>c.abort();
   });
   if(mobile)await el.tap();else await el.click();
   if(hash)await at(hash);else await p.waitForTimeout(180);
   const data=await p.evaluate(()=>{window.stopCount();return window.count});
   report.events.push({s,...data});assert.equal(data.down,1,s+' pointerdown');assert.equal(data.click,1,s+' click');
   return data;
 };
 const back=async(depart,field)=>{
   await press('[data-primary-back]:visible',depart.hash);
   const restored=await snap();report.events.push({restored});
   assert(Math.abs(restored[field]-depart[field])<2,'restore '+field+' '+depart.hash);
   if(field==='panel')assert.deepEqual(restored.camera,depart.camera);
 };
 const read=async()=>{if(mobile)await press('button[data-mobile-view=reading]')};
 const core=async id=>{if(!flat)await get('#ha-scene>canvas[data-core=core-'+id+']').waitFor({state:'attached'})};
 p.on('pageerror',e=>report.errors.push(e.message));
 watchExternalRequests(p,base,report.requests);
 await p.addInitScript(flat=>{
    if(flat){const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t.includes('webgl')?null:orig.call(this,t,...args)}}
    for(const k of ['localStorage','sessionStorage'])Object.defineProperty(window,k,{get(){throw new DOMException('Denied','SecurityError')}});
 },flat);
 try{
   const response=await p.goto(base,{waitUntil:'domcontentloaded',timeout:60000});
   report.sha=await documentHash(response);
   output=path.join(root,report.sha.slice(0,16));fs.mkdirSync(output,{recursive:true});
   await get('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+(flat?'relief':'webgl')+']').waitFor({state:'attached'});
   if(mobile)await p.addStyleTag({content:'html{font-size:160%!important}'});
   const trigger='.head [data-mode=places]',journey='#trail=lixiao&filter=village';
   await press(trigger);await get('#atlas-explore input').fill('理小路 村庄');await at(journey);
   const list=await press('#atlas-explore [data-destination=zhuangfang]','#place=zhuangfang');await core('bipeng-gate');await shot('zhuangfang');await read();
   const village=await press('#ha-place-facts [data-trip-target=liangtaigou]','#place=liangtaigou');await core('liangtaigou');await read();
   const bend=await press('#ha-place-facts .trip-article','#topic=people&article=lixiao-road');await shot('story');
   await checkImageDecode(get('#ha-column-section-2 .field-photo img'),15000);
   const article=await press('#ha-column-section-2 [data-trip-target=lixiao-west]','#place=lixiao-west');assert(article.article>0);await core('lixiao-west');await shot('tunnel');
   await back(article,'article');await shot('article-back');await back(bend,'panel');await back(village,'panel');await back(list,'list');
   await press('#atlas-explore [data-dismiss]','#story=overview');await press(trigger,journey);
   await get('#atlas-explore [aria-current=true][data-destination=zhuangfang]').waitFor();
   assert.equal(await get('#atlas-explore input').inputValue(),'理小路 村庄');await shot('reopen');
   assert.deepEqual(report.errors,[]);assert.deepEqual(report.requests,[]);report.completed=true;
 }catch(e){report.failure=e.stack;console.error(tag,e.message.slice(0,420));await shot('failure').catch(()=>{})}
 finally{fs.writeFileSync(path.join(output,tag+'.json'),JSON.stringify(report,null,2));await p.close()}
 console.log(tag,report.completed?'passed':'failed');return report.completed;
}
(async()=>{const b=await launchAtlasBrowser();try{for(const a of [[1250,810,false,false,'dark'],[375,720,true,false,'light'],[667,320,true,true,'dark']])if(!await run(b,...a))process.exitCode=1}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
