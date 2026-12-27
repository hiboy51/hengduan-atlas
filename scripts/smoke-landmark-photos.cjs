const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {createHash}=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkReadingClick,checkImageDecode}=require('./check-interaction.cjs');
const base=new URL(process.argv[2]||'http://127.0.0.1:8765/web/');
const photos=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/imagery/landmark-photos.json'),'utf8'));
function content(name){
  const source=fs.readFileSync(path.join(__dirname,'../content/'+name+'.js'),'utf8');
  return JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/,''));
}
const referenceData=content('external-landmark-photos');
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
const refSelector=facts+' .external-photo-references';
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
const destinations=new Set([...Object.keys(photos).filter(key=>!articlePhotos.has(key)).map(key=>key.replace(/-view$/,'')),...Object.keys(referenceData)]);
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
const files=Object.fromEntries(Object.keys(photos).map(key=>{
  const bytes=fs.readFileSync(path.join(__dirname,'../data/imagery/landmark-photos',key+'.webp'));
  const digest=createHash('sha256').update(bytes).digest('hex').slice(0,12);
  return [key,{web:'tiles/photo-'+key+'-'+digest+'.webp',offline:'data:image/webp;base64,'+bytes.toString('base64')}];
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
async function checkPhoto(page,key,kind,offline){
  const article=articlePhotos.get(key);
  const data=article?{...photos[key],caption:article.caption}:photos[key];
  const figure=article?page.locator(article.selector).nth(article.index):
    page.locator(figures+'[data-photo-kind="'+kind+'"]');
  const img=figure.locator('button img');
  await img.scrollIntoViewIfNeeded({timeout});
  await checkImageDecode(img,timeout);
  assert.deepEqual(await img.evaluate(image=>[image.alt,image.naturalWidth,image.naturalHeight]),
    [data.alt,data.width,data.height],key);
  const file=await img.getAttribute('src');
  assert.ok(file===files[key][offline?'offline':'web'],key+' loaded the wrong file');
  const caption=figure.locator('figcaption');
  const text=await caption.textContent();
  assert.ok(text.includes(data.caption)&&text.includes(data.takenOn)&&!text.includes('。。'),key+' caption');
  assert.equal(text.includes('裁切缩图'),Boolean(data.crop),key);
  if(article)assert.equal(await caption.locator('.photo-role').count(),0,key);
  else assert.match(await caption.locator('.photo-role').textContent(),
    kind==='observation'?/^观景实拍$/:kind==='both'?/^景点与观景实拍$/:/^(景点|地标)实拍$/,key);
  assert.deepEqual(await caption.locator('a').evaluateAll(links=>links.map(link=>[link.getAttribute('href'),link.textContent])),
    [[data.url,data.author+' · 原图与出处'],[data.licenseUrl,data.license]],key);
  const hash=new URL(page.url()).hash;
  await figure.locator('button').click({timeout});
  const dialog=page.locator('#ha-media[open]');
  await dialog.waitFor({timeout});
  await checkImageDecode(dialog.locator('img'),timeout);
  assert.ok(await dialog.locator('img').getAttribute('src')===file,key+' dialog shows another photo');
  assert.equal(await dialog.locator('img').getAttribute('alt'),data.alt,key);
  assert.equal(await dialog.locator('.media-caption').textContent(),
    data.caption+' · '+data.author+' · 拍摄于 '+data.takenOn+(data.crop?' · 裁切缩图':''),key);
  assert.equal(await dialog.locator('.media-link').getAttribute('href'),data.url,key);
  assert.equal(await dialog.locator('.media-license').getAttribute('href'),data.licenseUrl,key);
  assert.equal(await dialog.locator('.media-license').textContent(),data.license,key);
  assert.equal(new URL(page.url()).hash,hash,'Opening a photograph must not move the map');
  await dialog.getByRole('button',{name:'关闭大图',exact:true}).click({timeout});
  await dialog.waitFor({state:'detached',timeout});
  assert.equal(new URL(page.url()).hash,hash,'Closing a photograph must not move the map');
}
async function checkArticlePhoto(page,key,source,offline=false){
  const {topic,id}=articlePhotos.get(key);
  const route='#topic='+topic+'&article='+id;
  await page.goto(new URL(route,source).href,{waitUntil:'commit',timeout});
  await page.waitForFunction(({route,topic,id})=>{
    const state=history.state?.atlas;
    return location.hash===route&&state?.route===route&&state.topic===topic&&state.article===id&&
      document.querySelector('#hengduan-atlas:not([data-atlas-loading]) #ha-column-view:not([hidden])');
  },{route,topic,id},{timeout});
  await checkPhoto(page,key,'article',offline);
}
async function checkCards(page,id,coverage,offline=false){
  const place=photos[id],view=photos[id+'-view'];
  const both=place&&(place.alsoObservation||place.url===view?.url);
  const expected=both?[[id,'both']]:[[id,'place'],[id+'-view','observation']].filter(([key])=>photos[key]);
  const kinds=expected.map(([,kind])=>kind);
  const refs=referenceData[id]||[];
  assert.deepEqual(await page.locator(figures).evaluateAll(items=>items.map(el=>el.dataset.photoKind)),kinds,id);
  assert.equal(await page.locator(facts+' figure.photo').count(),expected.length,id+' unexpected placeholder');
  for(const [key,kind] of expected){
    await checkPhoto(page,key,kind,offline);
    coverage?.photos.add(key);
  }
  const box=page.locator(refSelector);
  assert.equal(await box.count(),Number(refs.length>0),id+' missing or empty external card');
  assert.equal(await box.locator('img,iframe,video,picture,embed,object').count(),0,id+' must not embed external media');
  if(!refs.length) return;
  await box.scrollIntoViewIfNeeded({timeout});
  assert.ok(await box.evaluate(el=>el.clientWidth>0&&el.scrollWidth<=el.clientWidth+1),id+' external link overflows');
  assert.equal(await box.locator('li').count(),refs.length,id);
  assert.deepEqual(await box.locator('a').evaluateAll(links=>links.map(link=>[
    link.getAttribute('href'),link.target,link.rel,link.dataset.referenceRole,
    link.querySelector('span')?.textContent,link.querySelector('small')?.textContent
  ])),refs.map(ref=>[ref.url,'_blank','noopener noreferrer',ref.role,ref.title,
    (ref.role==='both'?'地点与观景照':ref.role==='observation'?'观景照':'地点照')+' · '+ref.source+' · '+ref.takenOn.replace('/',' 至 ')]),id);
  refs.forEach((ref,i)=>coverage?.links.add(id+'/'+i));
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
    for(const [width,height] of [[320,700],[1378,950]]){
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
        await checkArticlePhoto(page,id,base);
        coverage.photos.add(id);
        healthy(id);
      }
      assert.deepEqual(coverage.photos,new Set(Object.keys(photos)));
      assert.deepEqual(coverage.links,new Set(Object.entries(referenceData).flatMap(([id,list])=>list.map((_,i)=>id+'/'+i))));
      if(!mobile) await checkExternalClick(page);
      healthy('external navigation');
      await page.close();
      console.log('Verified',routes.size+articlePhotos.size,'routes,',coverage.photos.size,'photos and',coverage.links.size,'references at',width+'px.');
    }
    const offline=await browser.newPage({viewport:{width:1280,height:860},reducedMotion:'reduce'});
    const healthy=monitor(offline,'null');
    const local=pathToFileURL(path.join(__dirname,'../dist/index.html'));
    for(const id of ['gongga','yunrao-yala','hailuo','feilai',stone,'balang-shengdu']){
      local.hash='place='+id;
      await offline.goto(local.href,{waitUntil:'commit',timeout});
      await destination(offline,local.hash);
      await checkCards(offline,id,null,true);
      healthy('offline '+id);
    }
    for(const id of articlePhotos.keys()){
      await checkArticlePhoto(offline,id,local,true);
      healthy('offline article '+id);
    }
    await offline.close();
    console.log('Verified embedded photos, original links and missing photos in the offline file.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
