// Verify the whole published member list, including standalone destinations
// added to an existing group in later data batches.
const fs=require('node:fs'),path=require('node:path');
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../content/travel-groups.js'),'utf8')
  .replace(/^const travelGroups\s*=\s*/,'').trim().replace(/;$/,''));
const {chromium}=require('playwright'),assert=require('node:assert/strict');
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
  const open=p.locator('[data-mobile-view=reading]');
  if(await open.isVisible()&&await open.getAttribute('aria-pressed')!=='true')await open.click({timeout});
}
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{
   for(const width of [320,1378]){
    const p=await b.newPage({viewport:{width,height:840},hasTouch:width===320,isMobile:width===320,reducedMotion:'reduce'});
    const errors=[];p.on('pageerror',e=>errors.push(e.message));
    for(const [id,area,title,member,high] of groups){
     const hash='#group='+id;
     await ready(p,hash);
     await p.waitForFunction(area=>document.querySelector('#ha-scene > canvas')?.dataset.imagery===area,area,{timeout});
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
      },null,{timeout});
      await p.getByRole('button',{name:'查看观景点',exact:true}).click({timeout});
      await p.waitForFunction(()=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-juli-platform',null,{timeout});
      await p.goBack({waitUntil:'commit',timeout});
      await p.waitForURL('**/#group=xindu',{timeout});
     }else if(high){
      await p.waitForURL('**/'+target,{timeout});
      await p.waitForFunction(k=>document.querySelector('#ha-scene > canvas')?.dataset.core===k,high,{timeout});
      await p.goBack({waitUntil:'commit',timeout});
      await p.waitForFunction(()=>!new URLSearchParams(location.hash.slice(1)).has('detail'),null,{timeout});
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
     await p.evaluate(hash=>{location.hash=hash;},hash);
     await p.waitForFunction(({hash,key})=>{
      const c=document.querySelector('#ha-scene > canvas');
      return location.hash===hash&&history.state?.atlas?.route===hash&&
        c?.dataset.core==='core-'+key&&c.dataset.imagery==='close-context-'+key;
     },{hash,key:id},{timeout,polling:100}).catch(async error=>{
      const state=await p.evaluate(key=>{
       const c=document.querySelector('#ha-scene > canvas');
       const {mode,terrain,core,imagery}=c?.dataset||{};
       const layers=performance.getEntriesByType('resource')
        .filter(r=>['core-','close-context-'].some(prefix=>r.name.includes('/tiles/'+prefix+key+'-')))
        .map(r=>[r.name.split('/').pop(),Math.round(r.responseEnd)]);
       return {hash:location.hash,mode,terrain,core,imagery,layers};
      },id).catch(()=>null);
      console.error('Source area layers did not settle',{width,id,state,errors});
      throw error;
     });
     assert.ok(await p.locator('.place-locator').isVisible(),id+' locator');
     assert.ok(await p.locator('.closeup-anchor').isVisible(),id+' close-up pin');
    }
    await ready(p,'#group=yulong&member=blue-moon-valley&detail=1');
    await p.waitForFunction(()=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-blue-moon-valley',null,{timeout});
    for(const [id,name] of [['dangling','党岭村'],['seda','色达 · 喇荣五明佛学院']]){
     await ready(p,'#place='+id);
     await p.waitForFunction(k=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-'+k,id,{timeout});
     await reading(p);
     assert.equal(await p.locator('#ha-title').textContent(),name);
     assert.match(await p.locator('#ha-place-facts .summit-elevation').textContent(),/约.*米/);
    }
    assert.deepEqual(errors,[]);await p.close();
   }
  }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1;});
