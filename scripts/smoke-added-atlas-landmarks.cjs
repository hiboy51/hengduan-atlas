// Verify the whole published member list, including standalone destinations
// added to an existing group in later data batches.
const fs=require('node:fs'),path=require('node:path');
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../content/travel-groups.js'),'utf8')
  .replace(/^const travelGroups\s*=\s*/,'').trim().replace(/;$/,''));
const {launchAtlasBrowser}=require('./atlas-browser.cjs'),assert=require('node:assert/strict');
const {checkMapClick,checkReadingClick}=require('./check-interaction.cjs');
const base=new URL(process.argv[2]||'http://127.0.0.1:8813/web/');
const timeout=23000;
const groups=[
  ['xindu','close-xindu-group','新都桥','juli-platform','juli-observation'],
  ['zoige','close-zoige-group','若尔盖草原与湿地','zoige-flower-lake','core-zoige-flower-lake'],
  ['sanjiangyuan','close-sanjiangyuan-group','三江源 · 东部源区','zhaling','core-zhaling']
];
async function ready(p,hash){
  await p.goto(new URL(hash,base).href,{waitUntil:'commit',timeout});
  await p.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
}
async function reading(p){
  const open=p.locator('button[data-mobile-view=reading]');
  if(await open.isVisible()&&await open.getAttribute('aria-pressed')!=='true')await checkReadingClick(p,timeout);
}
// The core can resolve before the surrounding scene is even requested.
// Count each target download or layer only once. Nothing else, including a
// redraw of the regional fallback, can renew the original idle deadline.
async function checkSourceLayers(page,width,id,hash,errors){
  const progress=await page.evaluateHandle(hash=>{
    const start=performance.now();
    location.hash=hash;
    return {start,last:start,ms:{}};
  },hash);
  try{
    await page.waitForFunction(({hash,id,progress,timeout})=>{
      const now=performance.now();
      const selected=location.hash===hash&&history.state?.atlas?.route===hash;
      const {core,imagery}=document.querySelector('#ha-scene > canvas')?.dataset||{};
      const mark=(name,at)=>{
        if(!Object.hasOwn(progress.ms,name)){
          progress.ms[name]=Math.round(at-progress.start);
          progress.last=Math.max(progress.last,at);
        }
      };
      // Process completion timestamps before judging an overdue poll. A
      // blocked renderer can report two downloads on a single callback.
      if(selected){
        const responses=performance.getEntriesByType('resource')
          .filter(r=>r.startTime>=progress.start&&r.responseEnd&&r.responseStatus>=200&&r.responseStatus<300)
          .sort((a,b)=>a.responseEnd-b.responseEnd);
        for(const r of responses){
          if(r.responseEnd-progress.last>timeout)break;
          const tile=r.name.match(/\/tiles\/(core|close-context)-([\w-]+)-[0-9a-f]{12}\.json$/);
          if(tile?.[2]===id)mark(tile[1]+'-response',r.responseEnd);
        }
      }
      if(now-progress.last>timeout)throw new Error('No target layer progress for '+id);
      if(!selected)return false;
      if(core==='core-'+id)mark('core',now);
      if(imagery==='close-context-'+id)mark('imagery',now);
      return core==='core-'+id&&imagery==='close-context-'+id;
    },{hash,id,progress,timeout},{timeout:timeout*2,polling:100});
    console.log(width,id,'target layers (ms)',await progress.evaluate(p=>p.ms));
  }catch(error){
    const state=await Promise.race([progress.evaluate(p=>({hash:location.hash,route:history.state?.atlas?.route,
      layers:{...document.querySelector('#ha-scene > canvas')?.dataset},ms:p.ms})).catch(()=>null),
      new Promise(resolve=>setTimeout(resolve,2000,null))]);
    console.error('Source area layers did not settle',JSON.stringify({width,id,state,errors}));
    throw error;
  }finally{await progress.dispose();}
}
(async()=>{
  const b=await launchAtlasBrowser();
  try{
   for(const width of [320,1378]){
    const p=await b.newPage({viewport:{width,height:840},hasTouch:width===320,isMobile:width===320,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    for(const [id,area,title,member,high] of groups){
     const hash='#group='+id;
     await ready(p,hash);
     await p.waitForFunction(area=>document.querySelector('#ha-scene > canvas')?.dataset.imagery===area,area,{timeout,polling:100});
     await p.locator('[data-group-marker]:visible').first().waitFor({timeout});
     const visible=await p.locator('[data-group-marker]:visible').count();
     assert.ok(visible>=2,id+' did not frame multiple group labels at '+width+'px');
     console.log(width,id,visible,'visible map labels');
     await reading(p);assert.equal(await p.locator('#ha-title').textContent(),title);
     const rows=await p.locator('.group-elevations dt a').evaluateAll(links=>links.map(a=>{
       const params=new URLSearchParams(a.hash.slice(1));
       return params.get('place')||params.get('member');
     }));
     assert.deepEqual(rows,catalog[id].members.map(m=>m.place||m.id),id+' group list');
     if(id==='zoige') assert.equal(await p.locator('.group-elevations a[href="#place=tangke"]').count(),1);
     const target=high==='juli-observation'?'#place=juli-platform':hash+'&member='+member+'&detail=1';
     await p.locator('.group-elevations dt a[href="'+target+'"]').click({timeout});
     if(high==='juli-observation'){
      await p.waitForURL('**/#place=juli-platform',{timeout});
      await p.waitForFunction(()=>{
       const s=document.querySelector('#ha-scene'),c=s.querySelector('canvas');
       const g=s.querySelector('.viewpoint-graphic');
       return s.dataset.scenic==='true'&&c.dataset.imagery==='close-gongga-group'&&c.dataset.stationImagery==='close-xindu-group'&&
         !g.hidden&&getComputedStyle(g.querySelector('line')).visibility==='visible'&&
         [...g.querySelectorAll('.viewpoint-marker')].every(node=>!node.hidden);
      },null,{timeout,polling:100});
      // This reverses the station and subject layers. Verify the switch
      // back to Xindu before timing the independently decoded HD texture.
      const station=p.getByRole('button',{name:'查看观景点',exact:true});
      await checkMapClick(station,'Juli station view',budget=>p.waitForFunction(area=>{
        const scene=document.querySelector('#ha-scene');
        const layer=scene.querySelector('canvas').dataset;
        return location.hash==='#place=juli-platform&view=photo'&&history.state?.atlas?.route===location.hash&&
          scene.querySelector('.viewpoint-controls button:last-child')?.getAttribute('aria-pressed')==='true'&&
          scene.querySelector('.viewpoint-graphic').hidden&&layer.terrain===area&&layer.imagery===area;
      },area,{timeout:budget,polling:100}),timeout);
      await p.waitForFunction(area=>{
        const layer=document.querySelector('#ha-scene > canvas').dataset;
        return location.hash==='#place=juli-platform&view=photo'&&history.state?.atlas?.route===location.hash&&
          layer.core==='core-juli-platform'&&
          layer.terrain===area&&layer.imagery===area;
      },area,{timeout,polling:100});
      await p.goBack({waitUntil:'commit',timeout});
      await p.waitForURL('**/#group=xindu',{timeout});
     }else if(high){
      await p.waitForURL('**/'+target,{timeout});
      await p.waitForFunction(k=>document.querySelector('#ha-scene > canvas')?.dataset.core===k,high,{timeout,polling:100});
      await p.goBack({waitUntil:'commit',timeout});
      await p.waitForFunction(()=>!new URLSearchParams(location.hash.slice(1)).has('detail'),null,{timeout,polling:100});
     }
    }
    await ready(p,'#group=zoige&member=zoige-observation');
    await p.waitForFunction(()=>{
     const s=document.querySelector('#ha-scene'),o=s.querySelector('.group-overlay');
     return s.dataset.scenic==='true'&&!o.hidden&&getComputedStyle(o.querySelector('line')).visibility==='visible'&&
       ['zoige-observation','zoige-yellow-river-bend'].every(id=>o.querySelector('[data-group-marker="'+id+'"]')?.hidden===false);
    },null,{timeout,polling:100});
    for(const id of ['sanjiang-maduo','zhaling','eling','tongtian-bridge','zhimenda','sanjiang-zaduo','sanjiang-angsai']){
     const hash='#group=sanjiangyuan&member='+id+'&detail=1';
     await checkSourceLayers(p,width,id,hash,errors);
     assert.ok(await p.locator('.place-locator').isVisible(),id+' locator');
     assert.ok(await p.locator('.closeup-anchor').isVisible(),id+' close-up pin');
    }
    await ready(p,'#group=yulong&member=blue-moon-valley&detail=1');
    await p.waitForFunction(()=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-blue-moon-valley',null,{timeout,polling:100});
    for(const [id,name] of [['dangling','党岭村'],['seda','色达 · 喇荣五明佛学院']]){
     await ready(p,'#place='+id);
     await p.waitForFunction(k=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-'+k,id,{timeout,polling:100});
     await reading(p);
     assert.equal(await p.locator('#ha-title').textContent(),name);
     assert.match(await p.locator('#ha-place-facts .summit-elevation').textContent(),/约.*米/);
    }
    assert.deepEqual(errors,[]);await p.close();
   }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
