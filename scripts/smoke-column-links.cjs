// node scripts/smoke-column-links.cjs [Debug URL or file:///.../index.html]
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkImageDecode}=require('./check-interaction.cjs');
const base=process.argv[2]||'http://127.0.0.1:8890/';
// Chromium can evict the single-file atlas from its response cache before it
// finishes loading. Hash that file from disk and keep the HTTP response check.
async function documentHash(response){
  const hash=createHash('sha256');
  const url=new URL(response.url());
  if(url.protocol==='file:'){
    url.hash='';
    assert.equal(url.href,new URL(base).href);
    for await(const chunk of fs.createReadStream(url))hash.update(chunk);
  }else hash.update(await response.body());
  return hash.digest('hex');
}
const library=require('node:vm').runInNewContext(fs.readFileSync('content/column-library.js','utf8')+'\ncolumnLibrary');
const column=(topic,id,part)=>'#topic='+topic+(id?'&article='+id:'')+(part?'&section='+part:'');
const luorong='#group=yading&member=luorong&detail=1';

// Frozen inventory from 466e94b. A string target keeps section numbers. Arrays
// give separate destinations for the whole article, section 1 and section 2.
// Keep these expectations independent of readingDestination and the live index.
const directories={ranges:'ranges',rivers:'rivers',climate:'ranges',ice:'ice',wetlands:'wetlands',
  life:'life',people:'people',conservation:'rivers'};
const oldArticles=[
  ['ranges','what-is-hengduan',Array(3).fill(column('wetlands','lakes-and-pools',3))],
  ['ranges','mountains-rise-rivers-cut',Array(3).fill(column('rivers','river-capture-evidence',4))],
  ['ranges','siguniang-ridge','ranges'],
  ['rivers','tiger-leaping-gorge','people'],
  ['rivers','river-capture-evidence','rivers'],
  ['rivers','lancang-confluence',[3,2,3].map(n=>column('rivers','jiegu-valleys',n))],
  ['rivers','jiegu-valleys','rivers',3],
  ['climate','mountain-slope-climate',Array(3).fill('#place=tiger')],
  ['climate','how-to-read-snowline',[1,1,2].map(n=>column('ice','hailuogou-monitoring',n))],
  ['ice','hailuogou-monitoring','ice'],
  ['ice','glacial-landforms',Array(3).fill(column('ice','hailuogou-monitoring',1))],
  ['wetlands','five-flower-water','wetlands'],
  ['wetlands','lakes-and-pools','wetlands'],
  ['wetlands','seasonal-wetlands','life'],
  ['wetlands','muge-lakes',['#place=muge','#place=qisehai','#place=muge']],
  ['wetlands','cuopu-sisters','wetlands'],
  ['wetlands','lugu-shores','wetlands'],
  ['life','mountain-biodiversity',Array(3).fill(column('life','pedicularis-buzz',1))],
  ['life','forest-line-observations','ice'],
  ['life','yading-meadows',[luorong,luorong,'#place=chonggu']],
  ['people','anatomy-of-a-pass',Array(3).fill(column('people','banda-road',3))],
  ['people','banda-road','people'],
  ['people','salt-and-caravan-valleys','crafts'],
  ['people','lixiao-road','people',3],
  ['people','nujiang-villages','people',3],
  ['conservation','parallel-rivers-protection',Array(3).fill('#story=rivers')],
  ['conservation','mountain-flood-chain','rivers'],
];
const routes=Object.entries(directories).map(([from,to])=>[column(from),column(to)]);
for(const [from,id,to,count=2] of oldArticles){
  for(let n=0;n<=count;n++)routes.push([column(from,id,n),Array.isArray(to)?to[n]:column(to,id,n)]);
}
assert.equal(new Set(oldArticles.map(row=>row[1])).size,27);
assert.equal(new Set(routes.map(row=>row[0])).size,8+27+57);
const invalid=[
  [column('__proto__','lancang-confluence'),'#story=overview'],
  [column('life','forest-line-observations','0'),column('ice','forest-line-observations')],
  [column('people','salt-and-caravan-valleys','99'),column('crafts','salt-and-caravan-valleys')],
  [column('climate','missing'),column('ranges')],
];
const names={tiger:'虎跳峡',qisehai:'七色海',muge:'木格措',chonggu:'冲古草甸',luorong:'洛绒牛场',cizhong:'茨中村','baizha-village':'白扎村'};

// The current salt article links to Baizha. Keep Cizhong as a separate
// article-to-map round trip so the new recommendation cannot hide a regression.
const readings=[
  {cold:column('rivers','lancang-confluence',2),path:[column('rivers','jiegu-valleys',3),
    column('crafts','salt-and-caravan-valleys'),column('crafts','baizha-monkeys')],place:'baizha-village',area:'close-baizha'},
  {cold:column('crafts','cizhong-wine-labels'),path:[column('crafts','cizhong-wine-labels')],place:'cizhong',area:'close-cizhong'}
];

async function verify(page,hash,depth=0,restoring=false){
  await page.waitForFunction(expected=>location.hash===expected&&history.state?.atlas?.route===expected,hash);
  const param=new URLSearchParams(hash.slice(1));
  const topic=param.get('topic'),id=param.get('article'),part=param.get('section');
  const actual=await page.evaluate(()=>{
    const el=s=>document.querySelector(s);
    const {map,depth,topic,article}=history.state.atlas;
    const reader=el('#ha-column-view');
    if(reader.hidden)return {depth,map,heading:el('#ha-title').textContent};
    if(!el('.column-library').hidden)return {depth,topic,article,heading:el('#ha-column-library-title').textContent,
      entries:[...document.querySelectorAll('#ha-column-articles a')].map(a=>a.hash),
      current:el('.column-library-topics [aria-current]')?.dataset.column};
    const current=el('#ha-column-outline [aria-current]')?.dataset.section||null;
    const rect=current&&el('#ha-column-section-'+current+' h2').getBoundingClientRect();
    return {depth,topic,article,current,heading:el('#ha-column-title').textContent,
      body:[...document.querySelectorAll('#ha-column-body .column-section')].map(section=>
        [section.querySelector('h2').textContent,...[...section.querySelectorAll(':scope > p')].map(p=>p.textContent)]),
      visible:rect&&rect.top>=el('.journal-tools').getBoundingClientRect().bottom-1&&rect.top<reader.getBoundingClientRect().bottom,
      scroll:reader.scrollTop};
  });
  assert.equal(actual.depth,depth,hash);
  if(topic){
    assert.equal(actual.topic,topic,hash);
    assert.equal(actual.article,id,hash);
    const {articles,title}=library[topic];
    if(id){
      const article=articles.find(item=>item.id===id);
      assert.equal(actual.heading,article.title,hash);
      assert.deepEqual(actual.body,Array.from(article.sections,([h,text])=>[h,...[text].flat()]),hash);
      assert.equal(actual.current,part,hash);
      if(part&&!restoring)assert.ok(actual.visible,'Section heading outside the reader '+hash);
      if(!part&&!restoring)assert.equal(actual.scroll,0,hash);
    }else{
      assert.equal(actual.heading,title,hash);
      assert.equal(actual.current,topic,hash);
      assert.deepEqual(actual.entries,Array.from(articles,item=>column(topic,item.id)),hash);
    }
  }else if(param.has('story')){
    assert.equal(actual.map.mode,'story');
    assert.equal(actual.map.story,param.get('story'));
    assert.ok(await page.locator('[data-story="'+param.get('story')+'"][aria-pressed=true]').count());
  }else{
    const place=param.get('place')||param.get('member');
    assert.equal(actual.map.mode,'places');
    if(param.has('group')){
      assert.equal(actual.map.group,param.get('group'));
      assert.equal(actual.map.groupMember,place);
      assert.equal(actual.map.groupDetail,true);
    }else assert.equal(actual.map.place,place);
    assert.ok(actual.heading.includes(names[place]),hash+' '+actual.heading);
  }
  return {hash,heading:actual.heading,depth,scroll:actual.scroll};
}

async function check(browser,width,out,reading=null){
  const flat=!reading;
  const mobile=width<760,viewport={width,height:mobile?740:900};
  const mode=flat?'relief':'webgl',prefix=out+'/'+width+'-'+mode+(flat?'':'-'+reading.place);
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  const log=row=>fs.appendFileSync(prefix+'.jsonl',JSON.stringify(row)+'\n');
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(flat?6000:18000);
  // Evaluation and response.body() have no Playwright default timeout.
  let step,timer;
  const begin=(label,ms=flat?12000:45000)=>{
    step=label;
    clearTimeout(timer);
    timer=setTimeout(()=>{
      log({step,failure:'Exceeded '+ms+' ms'});
      page.close().catch(()=>{});
    },ms);
  };
  const done=record=>{assert.deepEqual(errors,[]);log({step,...record})};
  const input=async locator=>{
    const capture=await locator.evaluateHandle(node=>{
      const events={downs:0,clicks:0},controller=new AbortController();
      const options={capture:true,signal:controller.signal};
      node.addEventListener('pointerdown',e=>{if(e.isTrusted)events.downs++},options);
      node.addEventListener('click',e=>{
        if(!e.isTrusted)return;
        events.clicks++;
        events.y=document.querySelector('#ha-column-view').scrollTop;
        events.hash=location.hash;
        events.camera=history.state.atlas.camera;
      },options);
      return {events,controller};
    });
    try{
      if(mobile)await locator.tap();
      else await locator.click();
      const trace=await capture.evaluate(({events,controller})=>{controller.abort();return events});
      assert.equal(trace.downs,1,step);
      assert.equal(trace.clicks,1,step);
      return trace;
    }finally{await capture.dispose()}
  };
  try{
    begin('open',65000);
    if(flat)await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){return /^webgl/.test(type)?null:get.call(this,type,...args)};
    });
    const cold=flat?routes[0][0]:reading.cold;
    const response=await page.goto(base+cold,{waitUntil:'domcontentloaded',timeout:30000});
    const canvas=await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading]) #ha-scene>canvas[data-mode='+mode+']',{timeout:30000});
    const sha256=await documentHash(response);
    done({base,viewport,cold,sha256,runtime:await page.locator('script[src]').evaluateAll(nodes=>nodes.map(n=>n.src))});
    if(flat){
      for(const [from,to] of [...routes,...invalid]){
        begin(from+' → '+to);
        if(from!==cold)await page.evaluate(hash=>{location.hash=hash},from);
        done(await verify(page,to));
      }
      begin('recover from missing article');
      const first=column('ranges','siguniang-ridge');
      await input(page.locator('#ha-column-articles a[href="'+first+'"]'));
      done(await verify(page,first,1));
      await input(page.locator('.journal-tools [data-primary-back]'));
      done(await verify(page,column('ranges')));
      console.log(width,'8 directories, 27 articles, 57 sections, 4 invalid URLs and recovery passed');
      return;
    }
    const {place,area}=reading;
    const path=[...reading.path,'#place='+place];
    const history=[];
    for(const [depth,hash] of path.entries()){
      begin('open '+hash);
      const record=await verify(page,hash,depth);
      if(hash==='#place='+place){
        await page.waitForFunction(({place,area})=>{
          const {camera}=history.state.atlas;
          const view=document.querySelector('#ha-scene>canvas').dataset;
          return view.core==='core-'+place&&view.imagery===area&&view.terrain===area&&
            view.cameraZoom===camera.zoom.toFixed(3)&&view.cameraPitch===camera.angle.toFixed(3);
        },{place,area});
        await page.locator('.closeup-anchor:not([hidden])').waitFor();
        done(record);
        await page.screenshot({path:prefix+'-map.png'});
        break;
      }
      if(mobile){
        if(!depth)await input(page.locator('.journal-tools button[aria-expanded=false]'));
        assert.equal(await page.locator('.journal-tools button:last-child').getAttribute('aria-expanded'),'true',hash);
      }
      const cover=page.locator('#ha-column-cover img');
      if(await cover.count())await checkImageDecode(cover,12000);
      const next=path[depth+1];
      const link=page.locator(next.startsWith('#place')?'#ha-column-section-1 [data-trip-target="'+place+'"]':
        '#ha-column-related-articles a[href="'+next+'"]');
      await link.evaluate(node=>node.scrollIntoView({block:'center',behavior:'instant'}));
      await page.screenshot({path:prefix+'-'+depth+'.png'});
      const exit=await input(link);
      assert.equal(exit.hash,hash);
      assert.ok(exit.y>0,'No scroll at '+hash);
      history.push(exit);
      done({...record,exit});
    }
    while(history.length){
      const {hash,y,camera}=history.pop();
      begin('back '+hash);
      await input(page.locator('[data-primary-back]:visible'));
      const record=await verify(page,hash,history.length,true);
      await page.waitForFunction(({y,mobile})=>Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2&&
        document.querySelector('#hengduan-atlas').hasAttribute('data-long-read')===mobile,{y,mobile});
      const restored=await page.evaluate(()=>({scroll:document.querySelector('#ha-column-view').scrollTop,camera:history.state.atlas.camera}));
      assert.deepEqual(restored.camera,camera);
      assert.ok(Math.abs(restored.scroll-y)<2);
      done({...record,restored});
    }
    assert.ok(await canvas.evaluate(node=>node===document.querySelector('#ha-scene>canvas')));
    console.log(width,cold,'→',place,'close-up and',reading.path.length,'returns passed');
  }catch(error){
    log({step,url:page.url(),errors,failure:error.stack});
    await page.screenshot({path:prefix+'-failure.png',timeout:4000}).catch(()=>{});
    console.error(width,mode,step,page.url(),errors);
    throw error;
  }finally{clearTimeout(timer);await page.close()}
}

(async()=>{
  fs.mkdirSync('dist/columns/legacy',{recursive:true});
  const out=fs.mkdtempSync('dist/columns/legacy/run-');
  console.log('Logs:',out);
  const browser=await launchAtlasBrowser();
  try{for(const reading of [null,...readings])for(const width of [360,1378])await check(browser,width,out,reading)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
