const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {checkWebArgs}=require('./atlas-web.cjs');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkReadingClick,checkImageDecode,checkViewport}=require('./check-interaction.cjs');
const base=new URL(checkWebArgs(process.argv.slice(2)));
const photos=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/imagery/landmark-photos.json'),'utf8'));
function content(name){
  const source=fs.readFileSync(path.join(__dirname,'../content/'+name+'.js'),'utf8');
  return JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/,''));
}
const referenceData=content('external-landmark-photos');
const readers=require('../content/source-reader.json');
const retired=require('../docs/material-review/reader-replacements-20261229.json').items;
const viewpoints=content('viewpoint-relations');
const plates=content('satellite-plates');
// Include the inline groups as well as the three catalogues. Otherwise
// standalone photos can mask missing checks for their group entrances.
const groupParts=fs.readFileSync(path.join(__dirname,'../src/map/groups.js'),'utf8').split('function groupMemberPoint(');
assert.equal(groupParts.length,2,'Cannot identify the landmark group catalogue');
const groups=require('node:vm').runInNewContext(groupParts[0]+'\nlandmarkGroups',{
  travelGroups:content('travel-groups'),otherPeakGroups:content('other-peak-groups'),GonggaGroup:content('gongga-group')
});
const timeout=25000;
const facts='#ha-place-facts';
const figures=facts+' .landmark-photo';
const refSelector='#ha-knowledge .article-references ul.external-photo-list';
const stone='yangtze-first-bend';

// Keep past entry points even when a place no longer has a verified photo.
const places=['gongga','seda','pearl','lijiang-black-dragon','yunrao-yala','balang-shengdu','yala','chola','dangling',
  'juli-platform','bing','zheduo-lookout','zimei-pass','maobiliang','yuzixi','ge-di-la-mu','minor-rock',stone,'nuorilang-lookout'];
const routes=new Map(places.map(id=>['#place='+id,id]));
for(const [group,ids] of Object.entries({
  yala:['yala','yunrao-yala','balang-shengdu'],
  gongga:['zhongshan','zesangla','lengga'],jiuzhai:['jiuzhai-pearl-shoal'],meili:['feilai'],
  'genie-south':['genie-eye','lenggu-new'],xindu:['waze','jiagenba','juli-platform'],
  zoige:['zoige-flower-lake','zoige-county','zoige-yellow-river-bend','zoige-observation','zoige-dazha-monastery'],
  sanjiangyuan:['sanjiang-maduo','zhaling','eling','tongtian-bridge','zhimenda','sanjiang-zaduo','sanjiang-angsai'],
})){
  for(const id of ids) routes.set('#group='+group+'&member='+id,id);
}
routes.set('#group=jiuzhai&member=jiuzhai-five-color&detail=1','jiuzhai-five-color');
routes.set('#place=yaha-pass&view=photo','yaha-pass');
routes.set('#group=gongga&member=yaha&view=photo','yaha-pass');

// Only an asset name has a -view suffix. The landmark jianziwan-bends-view
// is itself a destination with separate place and observation references.
// Dedicated covers and field photos must open in the actual article.
const library=require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../content/column-library.js'),'utf8')+'\ncolumnLibrary');
const articlePhotos=new Map();
for(const [topic,{articles}] of Object.entries(library)){
  for(const {id,fieldPhotos,image} of articles){
    if(image===id+'-cover'){
      articlePhotos.set(image,{topic,id,selector:'#ha-column-cover .photo',index:0,caption:photos[image].caption});
    }
    for(const [section,photo] of Object.entries(fieldPhotos||{})){
      if(photo.key!==id&&photo.earlier!==id)continue;
      assert.ok(!articlePhotos.has(id),'Unexpected duplicate dedicated photo '+id);
      const index=photo.earlier&&photo.key===id?1:0;
      const caption=photo.key===id?photo.caption:photos[id].caption;
      articlePhotos.set(id,{topic,id,selector:'#ha-column-section-'+section+' .field-photo',index,caption});
    }
  }
}
function photoStation(key){
  const main=key.replace(/--second$/,'');
  return Object.hasOwn(viewpoints,main)?main:main.replace(/-view$/,'');
}
const destinations=new Set([...Object.keys(photos).filter(key=>!articlePhotos.has(key)).map(photoStation),...Object.keys(referenceData)]);
// Keep both entrances when a stop has no photograph or its last link is retired.
for(const id of ['muge-junction','zhonggu','wolong-town','bamai']) destinations.add(id);
const rc6=require('../docs/material-review/reader-entry-20261229.json').records;
assert.equal(rc6.length,44);
for(const {use} of rc6)if(use.startsWith('use/external/'))destinations.add(use.split('/')[2]);
for(const {scope} of retired){
  const former=scope.match(/^(?:use\/)?external\/([^/]+)\//);
  if(former)destinations.add(former[1]);
}
// Do not derive the entire test inventory from today's photos. Dropping
// one retired source could silently remove two routes from this suite.
const withdrawals=retired.map(({scope,old})=>[scope,old]).sort();
assert.equal(withdrawals.length,81,'RC5 original-page withdrawals');
assert.equal(createHash('sha256').update(JSON.stringify(withdrawals)).digest('hex'),
  'dc42c3ecd7a46ad7ee5f9555a35bd00cf7107b3eefe258f16bbe57cb7e50fb5e','Changed RC5 withdrawal or duplicate use');
const groupOnly=new Set();
for(const [group,{members}] of Object.entries(groups)){
  assert.equal(new Set(members.map(member=>member.id)).size,members.length,'Duplicate group member: '+group);
  for(const member of members){
    const id=member.place||member.id;
    if(!member.place) groupOnly.add(id);
    const route='#group='+group+'&member='+member.id;
    if(routes.has(route)) assert.equal(routes.get(route),id,'Changed historical photo target '+route);
    if(destinations.has(id)) routes.set(route,id);
  }
}
for(const id of destinations) if(!groupOnly.has(id)) routes.set('#place='+id,id);
// Independent RC5 paths include group-only photos and member IDs that
// differ from the standalone landmark. Allow new entrances in addition.
function checkFormerEntrances(roster,total,places){
  const previous=new Map();
  for(const [group,items] of Object.entries(roster)){
    for(const item of items){
      const [id,place]=Array.isArray(item)?item:[item,item];
      const hash=group==='standalone'?'#place='+id:'#group='+group+'&member='+id;
      assert.equal(routes.get(hash),place,'Missing original photograph entrance '+hash);
      assert.ok(!previous.has(hash),'Duplicate original photograph entrance '+hash);
      previous.set(hash,place);
    }
  }
  assert.equal(previous.size,total);
  assert.equal(new Set(previous.values()).size,places);
}
checkFormerEntrances(require('./reader-former-entrances.json'),121,69);
checkFormerEntrances(require('./reader-rc6-entrances.json'),59,36);
routes.set('#group=yading&member=luorong&detail=1','luorong');
// Compare the recorded real-world visits with the current atlas catalogue.
// An audit of a standalone landmark cannot cover a second group entrance.
const ledger=path.join(__dirname,'../docs/material-review');
const audits=new Map();
for(const file of fs.readdirSync(ledger).filter(name=>/^reader-live-\d{8}[a-z]?\.json$/.test(name)).sort()){
  const report=JSON.parse(fs.readFileSync(path.join(ledger,file),'utf8'));
  for(const row of [...report.rows,...(report.additions||[])])audits.set(row.url,row);
}
for(const [id,references] of Object.entries(referenceData)){
  for(const {url,role} of references){
    if(!readers[url])continue;
    const uses=audits.get(url).routes.filter(r=>r.use.split('@')[0]==='use/external/'+id+'/'+role);
    const expected=[...routes].filter(([,target])=>target===id).map(([route])=>route);
    assert.deepEqual(uses.map(r=>r.entry).sort(),expected.sort(),'Missing or duplicate real photo visit at '+id+' '+role);
  }
}
const files=Object.fromEntries(Object.keys(photos).map(key=>{
  const bytes=fs.readFileSync(path.join(__dirname,'../data/imagery/landmark-photos',key+'.webp'));
  const digest=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  return [key,'tiles/photo-'+key+'-'+digest+'.webp'];
}));

function monitor(page,origin){
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('request',request=>{
    const url=new URL(request.url());
    if(/^https?:$/.test(url.protocol)&&url.origin!==origin) errors.push('Unexpected external request '+url.href);
  });
  page.on('response',response=>{
    if(response.status()>=400) errors.push(response.status()+' '+response.url());
  });
  return label=>assert.deepEqual(errors,[],label);
}
async function reading(page){
  const button=page.locator('button[data-mobile-view=reading]').filter({visible:true});
  if(await button.count()&&await button.getAttribute('aria-pressed')!=='true') await button.click({timeout});
  await page.locator('#ha-reading-panel').waitFor({timeout});
}
async function destination(page,route){
  const params=new URLSearchParams(route.slice(1));
  const expected=params.has('place')?{place:params.get('place')}:
    {group:params.get('group'),groupMember:params.get('member'),groupDetail:params.get('detail')==='1'};
  await page.waitForFunction(expected=>{
    const state=history.state?.atlas?.map;
    return state&&Object.entries(expected).every(([key,value])=>state[key]===value)&&
      document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-place-facts:not([hidden])');
  },expected,{timeout});
  await reading(page);
  await page.locator(facts).waitFor({timeout});
}
function photoNotes(key,data){
  const frame=data.sourceType==='peopo'?' · 视频截帧 '+data.frameAt:'';
  const disclosure=data.reportDisclosesAI?' · 原报道注明使用 AI 辅助，未说明具体环节':'';
  const thumbnail=frame+(data.crop?' · 裁切缩图':' · 缩图')+disclosure;
  const sourceLabel={publication:'转载自论文原图',unsplash:'转载自 Unsplash',flickr:'转载自 Flickr',
    peopo:'转载自 PeoPo《'+data.title+'》',commons:'转载自维基共享资源'}[data.sourceType||'commons'];
  assert.ok(sourceLabel,key+' unknown source');
  return {thumbnail,sourceLabel};
}
async function checkPhoto(page,key,kind){
  const article=articlePhotos.get(key);
  const data=article?{...photos[key],caption:article.caption}:photos[key];
  const figure=article?page.locator(article.selector).nth(article.index):
    page.locator(figures+'[data-photo-kind="'+kind+'"]');
  const preview=figure.locator(':scope > button:first-child');
  const img=preview.locator('img');
  await img.scrollIntoViewIfNeeded({timeout});
  await checkImageDecode(img,timeout);
  assert.deepEqual(await img.evaluate(image=>[image.alt,image.naturalWidth,image.naturalHeight]),
    [data.alt,data.width,data.height],key);
  const file=await img.getAttribute('src');
  assert.equal(file,files[key],key+' loaded the wrong file');
  const caption=figure.locator('figcaption');
  const text=await caption.textContent();
  assert.ok(text.includes(data.caption)&&!text.includes('。。'),key+' caption');
  const {thumbnail,sourceLabel}=photoNotes(key,data);
  assert.ok((await caption.locator('.photo-credit').textContent()).includes(' · '+data.takenOn+thumbnail),key+' credit');
  if(article)assert.equal(await caption.locator('.photo-role').count(),0,key);
  else{
    assert.equal(await figure.evaluate(el=>el.classList.contains('context-photo')),Boolean(data.context),key);
    assert.match(await caption.locator('.photo-role').textContent(),data.context?/^山景实拍$/:
      kind==='observation'?/^观景实拍$/:kind==='both'?/^景点与观景实拍$/:/^(景点|地标)实拍$/,key);
  }
  assert.deepEqual(await caption.locator('a').evaluateAll(links=>links.map(link=>[link.getAttribute('href'),link.textContent])),
    [[data.url,data.author+' · '+sourceLabel],[data.licenseUrl,data.license]],key);
  await showLocalPhoto(page,preview,key,data,file,thumbnail,sourceLabel);
}
async function showLocalPhoto(page,preview,key,data,file,thumbnail,sourceLabel){
  const hash=new URL(page.url()).hash;
  await preview.click({timeout});
  const dialog=page.locator('#ha-media[open]');
  await dialog.waitFor({timeout});
  await checkImageDecode(dialog.locator('img'),timeout);
  assert.ok(await dialog.locator('img').getAttribute('src')===file,key+' dialog shows another photo');
  assert.equal(await dialog.locator('img').getAttribute('alt'),data.alt,key);
  assert.equal(await dialog.locator('.media-caption').textContent(),
    data.caption+' · '+data.author+' · 拍摄于 '+data.takenOn+thumbnail,key);
  assert.equal(await dialog.locator('.media-link').getAttribute('href'),data.url,key);
  assert.equal(await dialog.locator('.media-link').textContent(),sourceLabel,key);
  assert.equal(await dialog.locator('.media-license').getAttribute('href'),data.licenseUrl,key);
  assert.equal(await dialog.locator('.media-license').textContent(),data.license,key);
  assert.equal(new URL(page.url()).hash,hash,'Opening a photograph must not move the map');
  await dialog.getByRole('button',{name:'关闭大图',exact:true}).click({timeout});
  await dialog.waitFor({state:'detached',timeout});
  assert.equal(new URL(page.url()).hash,hash,'Closing a photograph must not move the map');
}
async function checkArticlePhoto(page,key){
  const {topic,id}=articlePhotos.get(key);
  const route='#topic='+topic+'&article='+id;
  await page.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
  await page.waitForFunction(({route,topic,id})=>{
    const state=history.state?.atlas;
    return location.hash===route&&state?.route===route&&state.topic===topic&&state.article===id&&
      document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-column-view:not([hidden])');
  },{route,topic,id},{timeout});
  await checkPhoto(page,key,'article');
}
async function checkCards(page,id,coverage){
  const place=photos[id],view=Object.hasOwn(viewpoints,id+'-view')?null:photos[id+'-view'];
  const both=place&&(place.alsoObservation||place.url===view?.url);
  const expected=both?[[id,'both']]:[[id,'place'],[id+'-view','observation']].filter(([key])=>photos[key]);
  const kinds=expected.map(([,kind])=>kind);
  const refs=referenceData[id]||[];
  assert.deepEqual(await page.locator(figures).evaluateAll(items=>items.map(el=>el.dataset.photoKind)),kinds,id);
  assert.equal(await page.locator(facts+' figure.photo').count(),expected.length,id+' unexpected placeholder');
  for(const [key,kind] of expected){
    await checkPhoto(page,key,kind);
    coverage?.photos.add(key);
  }
  const second=photos[id+'--second'],pair=page.locator(facts+' .photo-pair');
  const alternate=second||refs.find(x=>x.pair);
  assert.equal(await pair.count(),Number(Boolean(alternate)),id+' album');
  if(alternate){
    assert.deepEqual(await pair.locator('.shot-label strong').allTextContents(),alternate.pair,id+' subjects');
    const metrics=await pair.evaluate(el=>{
      const [a,b]=Array.from(el.querySelectorAll('.shot-label'),n=>n.getBoundingClientRect());
      const credit=el.querySelector('.photo-credit').getBoundingClientRect();
      return Math.abs(a.y-b.y)<1&&Math.abs(a.height-b.height)<1&&Math.abs(a.width-b.width)<1&&
        Math.abs(a.right-b.left)<1&&a.height>=44&&a.bottom<=credit.top;
    });
    assert.ok(metrics,id+' direct photo choices must share the row before attribution');
    if(second){
      const action=pair.locator('.second-photo');
      const {thumbnail,sourceLabel}=photoNotes(id,second);
      await showLocalPhoto(page,action,id+'--second',second,files[id+'--second'],thumbnail,sourceLabel);
      coverage?.photos.add(id+'--second');
    }
  }
  const lead=page.locator(facts+' .reader-photos');
  const sources=page.locator(refSelector);
  assert.equal(await page.locator(facts+' .external-photo-list:not(.reader-photos), #ha-knowledge .article-references [data-reader]').count(),0,id);
  assert.equal(await page.locator(facts+' [data-reference-role], '+refSelector+' [data-reference-role]').count(),refs.length,id);
  await checkLinks(page,id,lead,refs.filter(item=>readers[item.url]),true);
  await checkLinks(page,id,sources,refs.filter(item=>!readers[item.url]),false);
  refs.forEach((ref,i)=>coverage?.links.add(id+'/'+i));
}
async function checkLinks(page,id,box,refs,direct){
  assert.equal(await box.count(),Number(refs.length>0),id+' missing or empty photo source list');
  assert.equal(await box.locator('img,iframe,video,picture,embed,object').count(),0,id+' must not embed external media');
  if(!refs.length)return;
  if(direct){
    assert.ok(await box.evaluate(n=>{
      const first=n.closest('.photo-pair')||n;
      return !n.closest('details')&&first.parentElement.id==='ha-place-facts'&&
        Array.from(first.parentNode.children).slice(0,Array.from(first.parentNode.children).indexOf(first))
          .every(other=>other.matches('figure.landmark-photo')||other.hidden);
    }),id+' reader must precede facts');
    assert.ok(await box.locator('a').evaluateAll(as=>as.every(a=>a.dataset.reader&&a.getBoundingClientRect().height>=44&&
      (a.closest('.photo-pair')?a.querySelector('.shot-label em')?.textContent==='原站照片':
        getComputedStyle(a,'::before').content.includes('看原文照片')))),id+' primary reader actions');
  }
  if(!direct&&new URLSearchParams(new URL(page.url()).hash.slice(1)).has('group')){
    const details=page.locator('#ha-knowledge details.group-references').filter({has:page.locator('ul.external-photo-list')});
    assert.equal(await details.count(),1,id+' group photo sources must share the references disclosure');
    assert.equal(await details.evaluate(el=>el.open),false,id+' group sources must start collapsed');
    await details.locator(':scope > summary').click({timeout});
    assert.equal(await details.evaluate(el=>el.open),true,id);
    if(id==='baizha-village'||id==='baizha-salt'){
      const report=details.locator('a[href="'+refs[0].url+'"]');
      const figures=await report.evaluateAll(links=>links.map(a=>a.textContent.match(/第 (\d+) 图/)?.[1]));
      assert.deepEqual(figures,id==='baizha-village'?['4']:['4','5'],id+' report figures');
    }
  }
  await box.scrollIntoViewIfNeeded({timeout});
  assert.ok(await box.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1),id+' external link overflows');
  assert.equal(await box.locator(':scope > li').count(),refs.length,id);
  assert.equal(await box.locator('a').count(),refs.length,id);
  assert.deepEqual(await box.locator(':scope > li > a[data-reference-role]').evaluateAll(links=>links.map(link=>[
    link.getAttribute('href'),link.target,link.rel,link.dataset.referenceRole,
    link.querySelector('span')?.textContent,link.querySelector('small')?.textContent,link.getAttribute('aria-haspopup')
  ])),refs.map(ref=>[ref.url,'_blank','noopener noreferrer',ref.role,ref.title,
    (ref.role==='both'?'地点与观景照':ref.role==='observation'?'观景照':'地点照')+' · '+ref.source+' · '+ref.takenOn.replace('/',' 至 '),
    readers[ref.url]?'dialog':null]),id);

}
async function checkOverview(page,mobile){
  const fetched=[];
  page.on('request',r=>{
    if(/\/tiles\/(photo-|scene-yangtze-first-bend-)/.test(r.url())) fetched.push(r.url());
  });
  await page.goto(new URL('#story=overview',base).href,{waitUntil:'commit',timeout});
  await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])',{timeout});
  if(mobile){
    assert.deepEqual(fetched,[],'Hidden overview must not request photos');
    await checkReadingClick(page);
  }
  const panorama=page.locator('.reading-header .plate figure.satellite-plate img');
  await checkImageDecode(panorama,timeout);
  const file=await panorama.getAttribute('src');
  assert.match(file,/^tiles\/scene-yangtze-first-bend-[0-9a-f]{12}\.webp$/);
  assert.deepEqual(fetched,[new URL(file,base).href],'Only the selected overview image loads');
  assert.equal(await panorama.getAttribute('alt'),plates[stone].caption+'（卫星图）');
  assert.ok(await panorama.evaluate(img=>Math.abs(img.clientHeight-img.clientWidth*img.naturalHeight/img.naturalWidth)<1));
  await page.locator('.plate [data-place=yangtze-first-bend]').click({timeout});
  await destination(page,'#place='+stone);
  assert.equal(new URL(page.url()).hash,'#place='+stone);
  assert.deepEqual(referenceData[stone].map(ref=>ref.role),['place','observation'],'Separate the aerial photo and the view from the observation deck');
  await checkCards(page,stone);
  await page.goBack({waitUntil:'commit'});
  await panorama.waitFor({state:'attached',timeout});
}
async function checkExternalClick(page){
  const original=new URL(referenceData[stone][0].url);
  original.hash='';
  let visits=0;
  await page.context().route(original.href,async route=>{
    visits++;await route.fulfill({contentType:'text/html',body:'<title>External original</title>'});
  });
  await page.goto(new URL('#place='+stone,base).href,{waitUntil:'commit',timeout});
  await destination(page,'#place='+stone);
  const link=page.locator(refSelector+' a[data-reference-role="place"]');
  await link.waitFor({timeout});
  assert.equal(visits,0,'Original should not fetch before clicking');
  const [tab]=await Promise.all([page.context().waitForEvent('page',{timeout}),link.click({timeout})]);
  await tab.waitForURL(original.href,{timeout});
  assert.equal(await tab.evaluate(()=>window.opener),null);
  assert.equal(new URL(page.url()).hash,'#place='+stone);
  assert.equal(visits,1);
  await tab.close();
}
(async()=>{
  const browser=await launchAtlasBrowser();
  try{
    for(const [width,height] of [[320,700],[1378,950]])await checkViewport(browser,width,async()=>{
      const mobile=width===320;
      const page=await browser.newPage({viewport:{width,height},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce'});
      const healthy=monitor(page,base.origin);
      const coverage={photos:new Set(),links:new Set()};
      await checkOverview(page,mobile);
      healthy('overview');
      const visited=new Map();
      for(const [route,id] of routes){
        await page.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
        await destination(page,route).catch(error=>{console.error('Failed to open',route,'at',page.url());throw error});
        await checkCards(page,id,coverage).catch(error=>{console.error('Photo check failed',width,route,id);throw error});
        healthy(route);
        assert.ok(!visited.has(route),'Repeated photo entrance '+route);
        visited.set(route,id);
        if(visited.size%50===0) console.log(width,'photo entrances',visited.size,'of',routes.size,route);
      }
      // An image seen in the standalone card cannot stand in for a group visit.
      for(const [group,{members}] of Object.entries(groups)){
        for(const member of members){
          const id=member.place||member.id;
          if(!destinations.has(id)) continue;
          const route='#group='+group+'&member='+member.id;
          assert.equal(visited.get(route),id,'Missing group photo entrance '+route);
        }
      }
      for(const id of articlePhotos.keys()){
        await checkArticlePhoto(page,id);
        coverage.photos.add(id);
        healthy(id);
      }
      assert.deepEqual(coverage.photos,new Set(Object.keys(photos)));
      assert.deepEqual(coverage.links,new Set(Object.entries(referenceData).flatMap(([id,list])=>list.map((_,i)=>id+'/'+i))));
      if(!mobile) await checkExternalClick(page);
      healthy('external navigation');
      await page.close();
      console.log('Verified',visited.size,'map routes and',articlePhotos.size,'article photos,',
        coverage.photos.size,'photos and',coverage.links.size,'references at',width+'px.');
    },900000);
    await checkViewport(browser,1280,async()=>{
      const desktop=await browser.newPage({viewport:{width:1280,height:860},reducedMotion:'reduce'});
      const healthy=monitor(desktop,base.origin);
      for(const id of ['gongga','yunrao-yala','hailuo','feilai',stone,'balang-shengdu','yulong']){
        const route='#place='+id;
        await desktop.goto(new URL(route,base).href,{waitUntil:'commit',timeout});
        await destination(desktop,route);
        await checkCards(desktop,id);
        healthy('1280px '+id);
      }
      for(const id of articlePhotos.keys()){
        await checkArticlePhoto(desktop,id);
        healthy('1280px article '+id);
      }
      await desktop.close();
      console.log('Verified photos, original links and missing photos at 1280px.');
    });
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
