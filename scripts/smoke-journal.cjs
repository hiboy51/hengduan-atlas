const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkImageDecode,pressFrom,checkViewport}=require('./check-interaction.cjs');
const data=(file,binding)=>vm.runInNewContext(fs.readFileSync('content/'+file+'.js','utf8')+'\n'+binding);
const library=data('column-library','columnLibrary');
const references=data('external-landmark-photos','landmarkExternalPhotos');
const illustrations=data('column-photo-links','columnPhotoLinks');
const satellitePlates=data('satellite-plates','satellitePlates');
const observations=vm.runInNewContext(fs.readFileSync('src/connections.js','utf8')+'\narticleObservations');
const publications=require('../data/text-sources.json');
const readerPages=require('../content/source-reader.json');
const inPrint=url=>/^(sichuan|ganzi|ent|liangshan)\.scol\.com\.cn$/.test(new URL(url).hostname);
const {checkWebArgs}=require('./atlas-web.cjs');
const base=checkWebArgs(process.argv.slice(2));
const routes=new Map(Object.entries(library).flatMap(([topic,{articles}])=>
  articles.map(article=>[article.id,'#topic='+topic+'&article='+article.id])));
// These sections used to require scrolling through a long gallery. Check
// the rendered sections even when their reference disappears from the data.
const oldSections=new Map([
  ['nujiang-villages/3','https://www.cthks.com/20261220/162384'],
  ['benzilan-flood-silt/1','https://cthks.com/20261214/161690'],
  ['xiaojin-stitches/1','https://www.scjyxw.com/szjy/aba/20250325/1000010000410245.html']
]);

// Independent transcriptions of Figshare v2 (A5:A10, M5:M10) and Hou et al.
// (section 3.3, Figure 5). The latter gives means, with no numeric error column.
const series={
  // Che et al., text following Fig. 5. July volumes in 10,000 cubic metres.
  'midui-depths':{
    labels:['2010 年','2021 年'],values:['113','497'],title:/蓄水量.*万立方米/,
    scale:['0','100','200','300','400','500'],source:'https://www.sciencedirect.com/science/article/pii/S2214581826010025'
  },
  // Zhao et al., Table 2, Md in µm. This is a downstream series, not depths in Table 3.
  'benzilan-flood-silt':{
    labels:['奔子栏','夺通村','江东村','塔城','石鼓镇'],values:['54.21','41.00','52.47','35.51','27.05'],
    title:/中值粒径.*微米/,scale:['0','10','20','30','40','50','60'],version:'3.0',
    source:'https://www.cjxb.ac.cn/cn/article/doi/10.14027/j.issn.1000-0550.2022.145?viewType=HTML'
  },
  'baishuitai-layers':{
    labels:['1510 年','1511 年','1512 年','1513 年','1514 年','1515 年'],values:['14','12','5','15','10','15'],
    title:/白层.*毫米/,scale:['0','3','6','9','12','15'],source:'https://doi.org/10.6084/m9.figshare.25249030.v2'
  },
  'bipeng-streams':{
    labels:['9—10 月','积雪期','融雪期','生长初期','生长期'],values:['1.79','1.37','1.22','1.32','1.43'],
    title:/有机碳.*比/,scale:['0','0.5','1','1.5','2'],reference:1,
    source:'https://www.frontiersin.org/journals/ecology-and-evolution/articles/10.3389/fevo.2023.1093448/full'
  }
};
async function checkProfiles(view){
  const chart=view.locator('#ha-column-section-1 .sight-comparison');
  assert.deepEqual(await chart.locator('strong').allTextContents(),['子梅垭口 → 龙山','雅哈垭口 → 龙山']);
  const notes=await chart.locator('small').allTextContents();
  assert.match(notes[0],/1\.6 米.*2\.5 倍/);
  assert.match(notes[1],/10\.2 公里.*低于.*140 米/);
  assert.match(notes[2],/22\.1 公里.*高出.*200 米/);
  assert.match(await chart.locator('a').textContent(),/90 米网格/);
  const rows=await chart.locator('svg').evaluateAll(plots=>plots.map(svg=>{
    const trace=svg.querySelector('polyline').points;
    const line=svg.querySelector('.saddle-profile-cross');
    const x=svg.querySelector('circle:not(.saddle-profile-pass)').cx.baseVal.value;
    const {x1,x2,y1,y2}=line;
    const length=x2.baseVal.value-x1.baseVal.value;
    const gap=Array.from(trace,p=>p.y-y1.baseVal.value-(y2.baseVal.value-y1.baseVal.value)*(p.x-x1.baseVal.value)/length);
    const index=Array.from(trace,p=>p.x).indexOf(x);
    return {n:trace.length,width:svg.getBoundingClientRect().width,length,delta:gap[index],
      visible:line.getBoundingClientRect().width>0&&getComputedStyle(line).stroke!=='none'};
  }));
  assert.deepEqual(rows.map(t=>t.n),[195,283]);
  assert.ok(rows.every(t=>t.visible&&t.width>140&&Math.abs(t.width-rows[0].width)<1));
  assert.ok(Math.abs(rows[0].length/rows[1].length-17.4/25.3)<.005);
  assert.ok(rows[0].delta>3&&rows[1].delta<-4,'Ridge should cross the line only from Yaha');
}
async function checkSeries(view,id){
  const {labels,values,title,scale,source,reference,version='4.0'}=series[id];
  const chart=view.locator('#ha-column-section-2 .field-chart');
  assert.match(await chart.locator('figcaption').textContent(),title);
  assert.deepEqual(await chart.locator('.field-scale span').allTextContents(),scale);
  assert.equal(await chart.locator('a').first().getAttribute('href'),source);
  const license=chart.locator('a[rel~=noopener][href="https://creativecommons.org/licenses/by/'+version+'/"]');
  assert.equal(await license.count(),1);
  assert.equal(await license.textContent(),'CC BY '+version);
  const rows=await chart.locator('.field-track').evaluateAll(tracks=>tracks.map(track=>{
    const bounds=track.getBoundingClientRect(),marker=track.querySelector('i')?.getBoundingClientRect();
    return {
      label:track.parentElement.querySelector('strong').textContent,
      value:track.parentElement.querySelector('span').textContent,
      bar:parseFloat(getComputedStyle(track,'::before').width)/bounds.width,
      spread:getComputedStyle(track,'::after').content,
      marker:marker?(marker.x+marker.width/2-bounds.x)/bounds.width:null
    };
  }));
  assert.deepEqual(rows.map(r=>r.label),labels,id);
  assert.deepEqual(rows.map(r=>r.value),values,id);
  const max=Number(scale.at(-1));
  for(const row of rows){
    assert.ok(Math.abs(row.bar-Number(row.value)/max)<.001,id+' '+row.label);
    assert.equal(row.spread,'none',id);
    if(reference)assert.ok(Math.abs(row.marker-reference/max)<.001,id);
    else assert.equal(row.marker,null,id);
  }
}

async function checkChart(view){
  // PeerJ 2025, table 1. Years since retreat, mean Oe thickness (cm), SD.
  const samples=[[15,.8,.1],[35,1.1,.2],[45,1.4,.2],[57,1.8,.3],[85,2.3,.9],[125,3.6,.8]];
  const chart=view.locator('#ha-column-section-3 .field-chart');
  assert.match(await chart.locator('figcaption').textContent(),/中度分解有机层厚度.*厘米/);
  assert.match(await chart.locator('small').textContent(),/3 个样方.*均值.*标准差/);
  assert.deepEqual(await chart.locator('.field-scale span').allTextContents(),['0','1','2','3','4','5']);
  const refs=chart.locator('a');
  assert.deepEqual(await refs.evaluateAll(links=>links.map(link=>link.href)),[
    'https://pmc.ncbi.nlm.nih.gov/articles/PMC11789653/','https://creativecommons.org/licenses/by/4.0/'
  ]);
  assert.match(await refs.first().innerText(),/Yang、Luo、Shu、Hu、Tang、Li.*PeerJ.*表 1 重绘/);
  assert.equal(await refs.last().innerText(),'CC BY 4.0');
  const rows=await chart.locator('.field-track').evaluateAll(nodes=>nodes.map(node=>{
    const bar=getComputedStyle(node,'::before'),error=getComputedStyle(node,'::after');
    const fraction=v=>parseFloat(v)/node.getBoundingClientRect().width;
    return [node.parentNode.querySelector('strong').textContent,node.parentNode.querySelector('span').textContent,
      fraction(bar.width),fraction(error.left),fraction(error.width),node.clientHeight];
  }));
  assert.equal(rows.length,samples.length);
  for(const [i,[age,mean,sigma]] of samples.entries()){
    const [date,number,bar,left,span,height]=rows[i];
    assert.equal(date,age+' 年');
    assert.equal(number,mean.toFixed(1)+' ± '+sigma.toFixed(1));
    assert.ok(height>0&&Math.abs(bar-mean/5)<.001&&Math.abs(left-(mean-sigma)/5)<.001&&Math.abs(span-2*sigma/5)<.001,
      'Check the common zero baseline and ±1 SD for '+age+' years: '+rows[i]);
  }
}

async function check(browser,width){
  const remainingSections=new Set(oldSections.keys());
  const mobile=width<760;
  const page=await browser.newPage({viewport:{width,height:mobile?844:900},isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.goto(base+routes.get('zhimenda-fish'),{waitUntil:'domcontentloaded'});
  await page.waitForSelector('#hengduan-atlas:not([data-atlas-loading])');
  const view=page.locator('#ha-column-view');
  const press=node=>mobile?node.tap():node.click();
  const direct=view.locator('.journal-tools [data-primary-back]');
  const reach='#group=sanjiangyuan&member=zhimenda&detail=1';
  await direct.waitFor();
  assert.equal(await direct.getAttribute('aria-label'),'看直门达河段');
  await press(direct);
  await page.waitForFunction(hash=>location.hash===hash&&history.state?.atlas?.route===hash,reach);
  assert.equal(await page.evaluate(()=>history.state.atlas.map.groupMember),'zhimenda');
  let count=0,links=0,figures=0;
  for(const {articles} of Object.values(library))for(const article of articles){
    const {id,title,summary,sections,image,fieldChart,fieldProfile,fieldPhotos,fieldReferences,sources,related=[]}=article;
    await page.evaluate(hash=>location.hash=hash,routes.get(id));
    await page.waitForFunction(title=>document.querySelector('#ha-column-title').textContent===title,title);
    if(mobile&&!await page.locator('[data-long-read]').count())await press(page.locator('.journal-tools button:last-child'));
    await view.waitFor();
    if(id==='zhimenda-fish'||id==='chola-roadmen'){
      const label=id==='zhimenda-fish'?'看直门达河段':'看雀儿山隧道东端';
      assert.equal(await direct.getAttribute('aria-label'),label);
      assert.equal(await direct.innerText(),label);
      assert.ok(await direct.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    }
    assert.equal(await view.locator('#ha-column-deck').textContent(),summary,id);
    assert.deepEqual(await view.locator('.column-section>h2').allTextContents(),Array.from(sections,s=>s[0]),id);
    assert.deepEqual(await view.locator('.column-section>p').allTextContents(),Array.from(sections).flatMap(s=>s[1]),id);
    assert.equal(await view.locator('#ha-column-cover img').count(),image?1:0,id);
    for(const img of await view.locator('.photo img').all()){
      await img.scrollIntoViewIfNeeded();
      await checkImageDecode(img,18000);
    }
    assert.ok(await view.evaluate(el=>el.scrollWidth<=el.clientWidth+1),id);
    assert.equal(await view.locator('.field-photo img').count(),
      Object.values(fieldPhotos||{}).reduce((n,p)=>n+(p.compare||p.earlier?2:1),0),id);
    for(const [number,plate] of Object.entries(fieldPhotos||{})){
      if(plate.earlier){
        const manifest=JSON.parse(fs.readFileSync('data/imagery/landmark-photos.json','utf8'));
        const photos=view.locator('#ha-column-section-'+number+' .field-photo');
        assert.deepEqual(await photos.locator('.photo-credit a:first-child').evaluateAll(ns=>ns.map(n=>n.getAttribute('href'))),
          [manifest[plate.earlier].url,manifest[plate.key].url],id);
        assert.equal(manifest[plate.earlier].takenOn,manifest[plate.key].takenOn,id);
        assert.ok((await photos.last().textContent()).includes(plate.caption),id);
      }
      if(!satellitePlates[plate.satellite]?.file)continue;
      const shown=view.locator('#ha-column-section-'+number+' .field-photo');
      for(const [index,name] of [plate.satellite,plate.compare].filter(Boolean).entries()){
        const item=shown.nth(index),{caption,scene}=satellitePlates[name];
        const shot=item.locator('img');
        assert.deepEqual(await shot.evaluate(img=>[img.naturalWidth,img.naturalHeight]),[scene.w,scene.h],name);
        assert.equal(await item.locator('.photo-credit a').first().getAttribute('href'),scene.source,name);
        assert.ok((await item.textContent()).includes(caption)&&
          (await item.textContent()).includes(scene.acquired+' · '+scene.step+' 米'),name);
      }
    }
    const listed=view.locator('#ha-column-source a, .column-section .reader-photos a');
    const entries=await listed.evaluateAll(items=>items.map(a=>[a.querySelector('span')?.textContent||a.textContent,a.getAttribute('href')]));
    const urls=entries.map(([,url])=>url);
    assert.equal(new Set(urls).size,urls.length,id+' repeated source');
    const printable=[],expectedUrls=new Set();
    for(const [label,url] of sources){
      if(inPrint(url)){
        const publisher=label.includes('四川在线')?'':'四川在线 · ';
        printable.push(label+' · '+publisher+publications[url].published);
      }else{
        expectedUrls.add(url);
        assert.deepEqual(entries.find(entry=>entry[1]===url),[label,url],id);
      }
    }
    assert.deepEqual(await view.locator('#ha-column-source cite:not([href])').allTextContents(),printable,id+' printed credits');
    assert.ok(await listed.evaluateAll(items=>items.every(a=>a.target==='_blank'&&a.relList.contains('noopener')&&a.relList.contains('noreferrer'))));
    const more=view.locator('#ha-column-related-articles a');
    assert.deepEqual(await more.evaluateAll(els=>els.map(a=>a.hash)),Array.from(related,next=>routes.get(next)),id);
    assert.equal(await view.locator('.column-related').isVisible(),Boolean(related.length),id);
    links+=related.length;
    for(const fields of [fieldReferences,fieldPhotos,illustrations[id]]){
      for(const n of Object.keys(fields||{}))assert.ok(/^[1-9]\d*$/.test(n)&&Number(n)<=sections.length,id+' section '+n);
    }
    assert.doesNotMatch(await view.locator('#ha-column-body').textContent(),/。。/,id);
    assert.equal(await view.locator('.column-section .external-photo-list:not(.reader-photos), #ha-column-source [data-reader]').count(),0,id);
    const photoSources=view.locator('#ha-column-source .external-photo-list, .column-section .reader-photos');
    let expectedPhotoSources=0;
    const dialogLinks=await photoSources.locator('a[aria-haspopup=dialog]').evaluateAll(items=>items.map(a=>a.getAttribute('href')));
    assert.deepEqual(dialogLinks,urls.filter(url=>readerPages[url]),id+' originals in reader');
    for(let n=1;n<=sections.length;n++){
      const block=view.locator('#ha-column-section-'+n);
      const retired=oldSections.get(id+'/'+n);
      if(retired){
        remainingSections.delete(id+'/'+n);
        assert.equal(await block.count(),1,id+' former picture section');
        assert.equal(await block.locator('a[href^="'+retired+'"]').count(),0,id+' retired photo');
        assert.equal(await photoSources.locator('a[href^="'+retired+'"]').count(),0,id+' link fallback');
      }
      const expected=observations[id]?.[n];
      const rendered=await block.locator('[data-trip-target]').evaluateAll(nodes=>nodes.map(node=>node.dataset.tripTarget));
      assert.deepEqual(rendered,expected?[expected[0]]:[],id+' section '+n);
      if(expected)assert.equal(await block.locator('.map-observation p').textContent(),expected[2]);
      const reference=fieldReferences?.[n],illustration=illustrations[id]?.[n];
      const photos=reference?[...references[reference[0]].filter(p=>p.role===reference[1])]:[];
      if(reference)assert.ok(photos.length,id+' '+reference[0]);
      if(illustration){
        assert.equal(illustration.role,'illustration');
        assert.match(illustration.title,/第 \d+ 图/);
        photos.push(illustration);
        figures++;
      }
      assert.deepEqual(await block.locator('.reader-photos a[aria-haspopup=dialog]').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
        photos.filter(photo=>readerPages[photo.url]).map(photo=>photo.url),id+' direct photo in section '+n);
      expectedPhotoSources+=photos.length;
      const notes=photoSources.locator('small[data-section="'+n+'"]');
      assert.equal(await notes.count(),photos.length,id+' section '+n);
      for(const photo of photos){
        expectedUrls.add(photo.url);
        const note=notes.filter({hasText:photo.source+' · '+photo.takenOn.replace('/',' 至 ')});
        const matching=await note.evaluateAll(items=>items.map(n=>[n.dataset.referenceRole,n.parentElement.getAttribute('href'),n.parentElement.textContent]));
        assert.ok(matching.some(([role,url,text])=>role===photo.role&&url===photo.url&&text.includes(photo.title)),id+' '+photo.title);
      }
    }
    assert.deepEqual(new Set(urls),expectedUrls,id+' all sources');
    assert.equal(await photoSources.locator('small').count(),expectedPhotoSources,id+' photo sources');
    const hasChart=id==='forest-line-observations'||series[id]||id==='mountain-stations'||id==='angqu-detour';
    assert.equal(await view.locator('.field-chart').count(),hasChart?1:0,id);
    if(id==='angqu-detour'){
      const route=view.locator('#ha-column-section-2 .field-chart.field-route');
      assert.equal(await route.locator('svg circle').count(),5,id);
      assert.deepEqual(await route.locator('polyline').evaluateAll(lines=>
        lines.map(line=>[line.getAttribute('class'),line.points.length])),[['river',146],['road',135]],id);
      assert.deepEqual(await route.locator('text.station').allTextContents(),['甲桑卡乡','吉多乡','类乌齐镇','桑多镇','俄洛镇'],id);
    }
    if(id==='mountain-stations')await checkProfiles(view);
    if(series[id])await checkSeries(view,id);
    else if(fieldChart)await checkChart(view);
    if(fieldChart||fieldProfile||fieldPhotos||illustrations[id]){
      const figure=view.locator(fieldChart||fieldProfile?'.field-chart':illustrations[id]?'[data-reference-role=illustration]':'.field-photo').first();
      await figure.evaluate(el=>el.scrollIntoView({block:'center'}));
      await page.screenshot({path:'dist/'+id+width+'.jpg',quality:88});
    }
    if(id==='hailuogou-monitoring'){
      const link=view.locator('#ha-column-body [data-trip-target=hailuo]');
      await link.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
      const {scroll:y,depth}=await pressFrom(link,mobile,'#ha-column-view');
      assert.ok(y>0,'No scrolled departure from '+id);
      await page.waitForFunction(depth=>{
        const {atlas}=history.state,canvas=document.querySelector('#ha-scene>canvas').dataset;
        return location.hash==='#place=hailuo'&&atlas.depth===depth+1&&atlas.map.place==='hailuo'&&
          canvas.mode==='webgl'&&canvas.core==='core-hailuo'&&canvas.cameraZoom===atlas.camera.zoom.toFixed(3)&&
          canvas.cameraPitch===atlas.camera.angle.toFixed(3);
      },depth);
      await page.locator('.closeup-anchor:not([hidden])').waitFor();
      await press(page.locator('[data-primary-back]:visible'));
      await view.waitFor();
      await page.waitForFunction(({y,hash,depth})=>location.hash===hash&&history.state.atlas.depth===depth&&
        Math.abs(document.querySelector('#ha-column-view').scrollTop-y)<2,{y,hash:routes.get(id),depth});
    }
    count++;
  }
  assert.deepEqual([...remainingSections],[],'Unvisited sections with retired photographs');
  assert.deepEqual(errors,[]);
  console.log(width,count,'articles,',links,'further reading links and',figures,'illustration links passed');
  await page.close();
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{for(const width of [390,1350,320])await checkViewport(browser,width,check)}
  finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
