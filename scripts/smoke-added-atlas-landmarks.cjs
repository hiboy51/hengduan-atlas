// Verify the three new groups and the two new standalone locations.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const base=new URL(process.argv[2]||'http://127.0.0.1:8813/web/');
const timeout=23000;
const groups=[
  ['xindu','close-xindu-group','新都桥',6,'juli-platform','juli-observation'],
  ['zoige','close-zoige-group','若尔盖草原与湿地',5,'zoige-flower-lake','core-zoige-flower-lake'],
  ['sanjiangyuan','close-sanjiangyuan-group','三江源 · 东部源区',7,'zhaling','core-zhaling']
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
    for(const [id,area,title,count,member,high] of groups){
     const hash='#group='+id;
     await ready(p,hash);
     await p.waitForFunction(area=>document.querySelector('#ha-scene > canvas')?.dataset.imagery===area,area,{timeout});
     await p.locator('[data-group-marker]:visible').first().waitFor({timeout});
     const visible=await p.locator('[data-group-marker]:visible').count();
     assert.ok(visible>=2,id+' did not frame multiple group labels at '+width+'px');
     console.log(width,id,visible,'visible map labels');
     await reading(p);assert.equal(await p.locator('#ha-title').textContent(),title);
     assert.equal(await p.locator('.group-elevations dt a').count(),count,id);
     await p.locator('.group-elevations dt a[href="'+hash+'&member='+member+'"]').click({timeout});
     await p.waitForFunction(m=>new URLSearchParams(location.hash.slice(1)).get('member')===m,member,{timeout});
     await reading(p);
     const drill=p.locator('#ha-action');
     if(high==='juli-observation'){
      assert.equal(await drill.textContent(),'观景视角');
      await drill.click({timeout});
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
      await p.waitForURL('**/#group=xindu&member=juli-platform',{timeout});
     }else if(high){
      assert.equal(await drill.textContent(),'进入高清近景');
      await drill.click({timeout});
      await p.waitForFunction(k=>document.querySelector('#ha-scene > canvas')?.dataset.core===k,high,{timeout});
      await p.goBack({waitUntil:'commit',timeout});
      await p.waitForFunction(()=>!new URLSearchParams(location.hash.slice(1)).has('detail'),null,{timeout});
     }else{
      assert.equal(await drill.textContent(),'聚焦所在源区');
      assert.ok(!await p.locator('#ha-scene > canvas').getAttribute('data-core'));
     }
    }
    await ready(p,'#group=zoige&member=zoige-observation');
    await p.waitForFunction(()=>{
     const s=document.querySelector('#ha-scene'),o=s.querySelector('.group-overlay');
     return s.dataset.scenic==='true'&&!o.hidden&&getComputedStyle(o.querySelector('line')).visibility==='visible'&&
       ['zoige-observation','zoige-yellow-river-bend'].every(id=>!o.querySelector('[data-group-marker="'+id+'"]')?.hidden);
    },null,{timeout});
    for(const id of ['sanjiang-maduo','zhaling','eling','tongtian-bridge','zhimenda','sanjiang-zaduo','sanjiang-angsai']){
     await p.evaluate(key=>location.hash='group=sanjiangyuan&member='+key+'&detail=1',id);
     await p.waitForFunction(key=>document.querySelector('#ha-scene > canvas')?.dataset.core==='core-'+key,id,{timeout});
    }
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
