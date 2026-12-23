// Offline walkthrough of the actual built atlas. Reload for a new inventory after changing content.
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const out='dist/audit23';
const read=f=>fs.readFileSync(f,'utf8');
const section=(f,a,b)=>{
  const s=read(f),start=s.indexOf(a),end=s.indexOf(b,start);
  assert.ok(start>=0&&end>start,f+' '+a);
  return s.slice(start,end).replace(/\/\* @include(?:-line)? (\S+) \*\//g,(_,p)=>read(p)+'\n');
};
const idx=require('node:vm').runInNewContext([
  section('src/atlas.js','/* @include content/catalog.js','/* @include src/map/elevations.js'),
  read('content/landmark-geography.js'),
  read('content/viewpoint-relations.js'),
  section('src/map/groups.js','/* @include content/gongga-group.js','function groupMemberPoint'),
  section('src/map/groups.js','function groupLinksForPlace','function groupDeparture'),
  section('src/map/directory.js','const extraAliases','function groupDirectoryLink'),
  section('src/explore.js','const exploreEntries','function exploreSnapshot'),
  read('src/connections.js'),read('content/column-library.js'),read('content/external-landmark-photos.js'),
  '({places,types,catalogAdditions,landmarkGeography,viewpointRelations,exploreEntries,landmarkGroups,placeConnections,articleObservations,columnLibrary,landmarkExternalPhotos})'
].join('\n'),{category:{add(){}},Option:class{}});
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(out+'/all.json',JSON.stringify(idx));
// Ganzi and Aba, including boundary passes. The Sichuan/Yunnan lake is discussed separately.
const crops=new Set(JSON.parse(read(out+'/pixels/inventory.json')).map(p=>p.id));
const outside=new Set(('tiger bing salt kawagebo yulong shudu mingyong baishui haba mianzimu feilai yubeng lugu bitahai napa baima gawagapu baima-pass '+
  'yangtze-first-bend geili-pass balagezong dukzong baishuitai laomudeng ronglang-pass songzanlin benzilan old-lijiang shuhe lijiang-black-dragon lashihai dugong zhiziluo ugong naba fugong zhuka-village qamdo-town').split(' '));
const rows=idx.exploreEntries.filter(e=>e.member||e.group?!['sanjiangyuan','meili','yulong'].includes(e.id):!outside.has(e.id)).map(e=>{
  const id=e.group?'group-'+e.id:e.member?.id||e.id;
  const hash=e.group?'#group='+e.id:e.member?'#group='+e.id+'&member='+id+(e.member.target?'':'&detail=1'):'#place='+id;
  const view=idx.viewpointRelations[id];
  const owner=idx.catalogAdditions[id]?.sharedCore||id;
  const core=view?view.core||'':!e.member?.target&&crops.has(owner)?'core-'+owner:'';
  return {id,hash,name:e.name,kinds:e.kinds,group:e.member||e.group?e.id:null,core};
});
assert.equal(rows.length,new Set(rows.map(e=>e.id)).size);
fs.writeFileSync(out+'/scope.json',JSON.stringify(rows,null,2));
// Activate the actual buttons. This tests where they lead, not their touch target size.
async function checkLinks(page,width){
  const entries=new Map(rows.map(e=>[e.id,e]));
  const articles=Object.entries(idx.columnLibrary).flatMap(([topic,v])=>v.articles.map(a=>({...a,topic})));
  const targets=JSON.parse(read(out+'/'+width+'/frames.json'));
  const steps=[];
  async function visit(hash){
    await page.evaluate(h=>{location.hash=h},hash);
    await page.waitForFunction(h=>history.state?.atlas?.route===h&&location.hash===h,hash);
  }
  async function activate(hash,selector,target){
    await visit(hash);
    await page.locator(selector).evaluate(el=>el.click());
    await page.waitForFunction(h=>history.state?.atlas?.route===h&&location.hash===h,target);
    steps.push([hash,target]);
    if(steps.length%30===0) console.log(width,steps.length,'links');
  }
  for(const entry of targets){
    const hash=entries.get(entry.id).hash;
    for(const [id] of entry.links){
      await activate(hash,'#ha-place-facts [data-trip-target="'+id+'"]',entries.get(id).hash);
    }
    if(entry.article){
      const a=articles.find(a=>entry.article==='专题 · '+a.title);
      await activate(hash,'#ha-place-facts .trip-article,#ha-action:not([hidden])','#topic='+a.topic+'&article='+a.id);
    }
  }
  for(const a of articles){
    for(const [id] of Object.values(idx.articleObservations[a.id]||{})){
      if(entries.has(id))await activate('#topic='+a.topic+'&article='+a.id,'#ha-column-body [data-trip-target="'+id+'"]',entries.get(id).hash);
    }
  }
  fs.writeFileSync(out+'/'+width+'/links.json',JSON.stringify(steps));
  console.log(width,steps.length,'verified destinations');
}
async function scan(browser,width){
  const mobile=width===390,dir=out+'/'+width;
  fs.mkdirSync(dir,{recursive:true});
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',offline:true});
  const errors=[],results=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(10500);
  try{
    await page.goto(pathToFileURL(path.resolve('dist/index.html')).href,{waitUntil:'domcontentloaded',timeout:60000});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode=webgl]',{timeout:45000});
    if(process.argv.includes('--links')){
      await checkLinks(page,width);
      assert.deepEqual(errors,[]);
      return;
    }
    for(const {id,hash,core} of rows){
      await page.evaluate(h=>location.hash=h,hash);
      try{
        await page.waitForFunction(([h,expected])=>{
          const s=history.state?.atlas,c=document.querySelector('#ha-scene>canvas').dataset;
          return s?.route===h&&location.hash===h&&c.imagery&&(c.core||'')===expected&&
            Math.abs(+c.cameraZoom-s.camera.zoom)<.002&&Math.abs(+c.cameraPitch-s.camera.angle)<.002;
        },[hash,core]);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
        const r=await page.evaluate(()=>{
          const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
          const text=el=>el?.textContent.trim()||'';
          const c=q('#ha-scene>canvas').dataset;
          const article=all('#ha-place-facts .trip-article,#ha-action:not([hidden])').find(el=>text(el).startsWith('专题'));
          return {camera:history.state.atlas.camera,kind:text(q('#ha-map-kind')),area:c.imagery,core:c.core||'',station:c.stationImagery,
            title:text(q('#ha-title')),body:text(q('#ha-description')),article:text(article),
            rail:text(q('#ha-mobile-place-type')),stamp:text(q('#ha-image-scale')),grid:text(q('#ha-grid')),
            nearby:all('.related-places .nearby-landmark').map(el=>({
              name:text(el.querySelector('.nearby-name')),hash:el.hash
            })),
            photos:all('#ha-place-facts .landmark-photo').map(el=>({role:el.dataset.photoKind,caption:text(el.querySelector('figcaption')),alt:el.querySelector('img').alt})),
            external:all('#ha-place-facts a[data-reference-role]').map(el=>({role:el.dataset.referenceRole,url:el.href,label:text(el.querySelector('span'))})),
            links:all('#ha-place-facts [data-trip-target]').map(el=>[el.dataset.tripTarget,text(el)]),
            sight:all('.sight-distance').filter(el=>el.getClientRects().length).map(text),
            extra:text(q('#ha-knowledge')).slice(0,300)};
        });
        assert.ok(await canvas.evaluate(el=>el===document.querySelector('#ha-scene>canvas')));
        await page.screenshot({path:dir+'/'+id+'.jpg',quality:79,animations:'disabled'});
        results.push({id,...r});
        if(results.length%20===0) console.log(width,results.length,id,r.kind,r.area,r.core,r.camera.angle);
      }catch(e){
        console.error(width,id,e.message,await page.evaluate(()=>[location.hash,history.state?.atlas?.route,document.querySelector('#ha-scene>canvas').dataset.imagery]));
        errors.push(id);
      }
    }
    assert.deepEqual(errors,[]);
    fs.writeFileSync(dir+'/frames.json',JSON.stringify(results));
    console.log(width,results.length,'offline frames');
  }finally{await page.close()}
}
(async()=>{
  const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  try{for(const width of [390,1378])await scan(b,width)}
  finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
