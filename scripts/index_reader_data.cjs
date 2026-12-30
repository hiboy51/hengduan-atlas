#!/usr/bin/env node
// Run from the project root. Use --ref af41c7c for the pre-edit inventory.
// IDs identify source fields, not rendered occurrences. Arrays are zero-based
// except for keyed records (article, member, trail, reach and destination).
// Section maps keep their own keys. A reused reference is counted at its source.
const fs = require('node:fs');
const vm = require('node:vm');
const { execFileSync } = require('node:child_process');
const { parseArgs } = require('node:util');
const { values: { ref, check, output: file = 'dist/editorial/data.tsv' } } = parseArgs({ options: {
  ref: { type: 'string' }, check: { type: 'boolean' }, output: { type: 'string' }
}});
const header = 'id\t类别\t来源\t原文或模板\t状态';
const git = (...args) => execFileSync('git', args, {encoding:'utf8', maxBuffer:96*1024*1024});
const rev = ref && git('rev-parse','--verify','--end-of-options',ref+'^{commit}').trim();
const read = path => rev ? git('show',rev+':'+path) : fs.readFileSync(path,'utf8');
const rows = new Map();
const previous = fs.existsSync(file) ? fs.readFileSync(file,'utf8') : '';
const statuses = new Map();
if(previous){
  const [heading,...lines] = previous.trimEnd().split(/\r?\n/);
  if(heading !== header) throw Error('Unexpected TSV header');
  for(const line of lines){
    const cells = line.split('\t');
    if(cells.length !== 5) throw Error('Invalid TSV row: '+cells[0]);
    const state = cells.pop();
    statuses.set(cells.join('\t'),state);
  }
}
function escape(value){
  return String(value).replaceAll('\\','\\\\').replaceAll('\n','\\n').replaceAll('\r','\\r').replaceAll('\t','\\t');
}
function add(id,category,path,value){
  if(value == null || value === '') return;
  if(rows.has(id)) throw Error('Duplicate ID: '+id);
  if(!category || !['number','string'].includes(typeof value)) throw Error('Unexpected field: '+id);
  const key = [id,category,path,value].map(escape).join('\t');
  rows.set(id,key+'\t'+(statuses.get(key)||'未审'));
}

// Evaluate only the project's data declarations. No DOM or built files needed.
const content = rev ? git('ls-tree','--name-only',rev+':content').trim().split('\n') : fs.readdirSync('content');
const db = {}, files = {};
for(const path of [...content.sort().filter(f=>f.endsWith('.js')).map(f=>'content/'+f),
    'src/connections.js','data/imagery/photographs.js','data/terrain/landmark-elevations.js']){
  const code = read(path);
  const keys = [...code.matchAll(/^const (\w+)/gm)].map(m=>m[1]);
  const data = vm.runInNewContext(code+'\n;({'+keys+'})',{}, {filename:path,timeout:3000});
  for(const key of keys){
    if(key in db) throw Error('Duplicate data declaration: '+key);
    db[key] = data[key];
    files[key] = path;
  }
}
files.landmarkPhotographs = 'data/imagery/landmark-photos.json';
db.landmarkPhotographs = JSON.parse(read(files.landmarkPhotographs));
const entries = Object.entries;
const values = Object.values;
const usedSources = new Set(['officialPeak','climate','tiger','dryValley','people','ice',
  ...values(db.atlasArticles).flatMap(article=>article.references)]);
const roadMembers = new Set(values(db.travelGroups).filter(group=>group.road)
  .flatMap(group=>group.members.map(member=>member.place)));
const listed = id => db.peakElevations[id] || db.publishedLandmarkElevations[id];
const groupElevations = new Set();
const out = (id,category,value) => add(id,category,files[id.split('.')[0]],value);
function fields(id,item,labels){
  for(const [key,category] of entries(labels)) out(id+'.'+key,category,item[key]);
}
function strings(id,items,category){
  items?.forEach((text,index)=>out(id+'.'+index,category,text));
}
function sections(id,items,category){
  items.forEach(([heading,body],i)=>{
    const part = id+'.'+i;
    // renderAtlasArticle has a separate overview, with only one shared paragraph.
    const overview = id==='atlasArticles.overview.sections';
    out(part+'.0',(overview?'备用':category)+'·节题',heading);
    const label = (overview && i!==0?'备用':category)+'·正文';
    if(Array.isArray(body)) strings(part+'.1',body,label);
    else out(part+'.1',label,body);
  });
}
function links(id,list,category){
  list.forEach(([title],index)=>out(id+'.'+index+'.0',category,title));
}
for(const [key,chapter] of entries(db.chapters)){
  ['标签','篇名','导语','提示','按钮'].forEach((type,i)=>{
    // showStory forwards the old chapter keys to the column reader.
    const active = i===0 && db.atlasArticles[key] || i===4 && key==='relief';
    out('chapters.'+key+'.'+i,(active?'导览':'备用')+'·章节'+type,chapter[i]);
  });
}
for(const [key,item] of entries(db.exhibits)){
  const id='exhibits.'+key;
  fields(id,item,{deck:'备用·展页导语',watch:'备用·展页观察'});
  sections(id+'.blocks',item.blocks,'备用');
}
for(const [key,item] of entries(db.atlasArticles)){
  const id='atlasArticles.'+key;
  fields(id,item,{title:'导览·篇名',lead:'导览·导语'});
  sections(id+'.sections',item.sections,'导览');
}
for(const [key,[title]] of entries(db.sources))
  out('sources.'+key+'.0',usedSources.has(key)?'出处·导览与地标':'备用·出处',title);
for(const [key,[title]] of entries(db.columnSources))
  out('columnSources.'+key+'.0','出处·专题',title);
for(const [key,topic] of entries(db.columnLibrary)){
  const root='columnLibrary.'+key;
  out(root+'.title','专题·栏目',topic.title);
  for(const article of topic.articles){
    const id=root+'.articles.'+article.id;
    fields(id,article,{title:'专题·篇名',summary:'专题·简介兼导语',lead:'专题·导语'});
    sections(id+'.sections',article.sections,'专题');
    for(const [section,photo] of entries(article.fieldPhotos||{}))
      out(id+'.fieldPhotos.'+section+'.caption','专题·实拍图注',photo.caption);
    if(article.fieldProfile) fields(id+'.fieldProfile',article.fieldProfile,
      {caption:'图表·剖面图题',legend:'图表·剖面图例'});
    if(article.angquFigure){
      const figure=article.angquFigure;
      fields(id+'.angquFigure',figure,{caption:'图表·路线图题',description:'图表·路线图读屏'});
      figure.stations.forEach((station,i)=>out(id+'.angquFigure.stations.'+i+'.3','图表·站名',station[3]));
    }
    const chart=article.fieldChart;
    if(chart){
      fields(id+'.fieldChart',chart,{caption:'图表·图题',note:'图表·注释',sourceLabel:'出处·图表'});
      chart.observations.forEach(([label,value,error],i)=>{
        const point=id+'.fieldChart.observations.'+i;
        out(point+'.0','图表·标签',typeof label==='number'?label+' 年':label);
        out(point+'.1','读数·图表',value.toFixed(chart.decimals)+(error==null?'':' ± '+error.toFixed(chart.decimals)));
      });
    }
  }
}
for(const [key,range] of entries(db.mountainRanges)){
  const id='mountainRanges.'+key;
  fields(id,range,{name:'山系·名称',segment:'山系·岭段',lead:'山系·导语',placeAction:'备用·山系按钮'});
  sections(id+'.sections',range.sections,'山系');
  links(id+'.anchors',range.anchors,'地图·山系参照点');
  links(id+'.links',range.links,'出处·山系');
  if(range.focus){
    fields(id+'.focus',range.focus,{name:'山系·分段名',parent:'山系·上级名称',caption:'山系·分段说明',lead:'山系·分段导语'});
    sections(id+'.focus.sections',range.focus.sections,'山系');
  }
}
for(const [kind,items] of entries(db.geographyIndexLabels))
  for(const [key,list] of entries(items)) list.forEach((item,i)=>
    out(['geographyIndexLabels',kind,key,i,'label'].join('.'),'地图·山河地标',item.label));
for(const reach of db.riverReaches){
  const id='riverReaches.'+reach.from;
  fields(id,reach,{title:'河段·篇名',name:'河段·河名',lead:'河段·导语'});
  strings(id+'.labels',reach.labels,'河段·端点');
}
for(const [key,[label,symbol]] of entries(db.types)){
  out('types.'+key+'.0','地标·分类',label);
  out('types.'+key+'.1','地图·地标符号',symbol);
}
for(const [key,place] of entries(db.places)){
  out('places.'+key+'.0','地标·名称',place[0]);
  out('places.'+key+'.4',db.geoPlaceNarrative[key]?'备用·地标正文':'地标·正文',place[4]);
}
for(const [key,text] of entries(db.geoPlaceNarrative)) out('geoPlaceNarrative.'+key,'地标·正文',text);
for(const [key,item] of entries(db.catalogAdditions)){
  const id='catalogAdditions.'+key;
  fields(id,item,{name:'地标·名称',description:'地标·正文',travelRole:'地标·沿途用途',
    formerName:'检索·地标曾用名',backgroundLabel:'出处·地理资料',travelLabel:'出处·游线资料'});
  strings(id+'.aliases',item.aliases,'检索·地标别名');
}
for(const [key,[name,basin,note]] of entries(db.landmarkGeography)){
  const id='landmarkGeography.'+key;
  out(id+'.0','地标·所属地理单元',name);
  out(id+'.1','地标·位置与水系',basin);
  out(id+'.2',db.peakElevations[key]&&!roadMembers.has(key)?'备用·地标说明':'地标·位置说明',note);
}
for(const [key,item] of entries(db.viewpointRelations))
  fields('viewpointRelations.'+key,item,{label:'观景·站位',subject:'观景·目标',explanation:'观景·说明'});
function group(id,item){
  fields(id,item,{title:id==='GonggaGroup'?'备用·群景标题':'群景·标题',lead:'群景·导语',shortName:'群景·短名',road:'群景·路号'});
  strings(id+'.aliases',item.aliases,'检索·群景别名');
  links(id+'.sources',item.sources,'出处·群景');
  if(item.itinerary) links(id+'.itinerary',item.itinerary,'群景·行程');
  for(const member of item.members){
    const key=member.place||member.id;
    const path=id+'.members.'+(member.id||member.place);
    fields(path,member,{label:'群景·成员名',section:'群景·分段',mapLabel:'地图·群景标注',note:'群景·成员正文',
      observe:'群景·观察',positionLabel:'海拔·取样位置',elevationLabel:'出处·群景海拔',
      elevationSourceLabel:'出处·群景海拔',elevationCaption:'海拔·群景标注'});
    strings(path+'.aliases',member.aliases,'检索·成员别名');
    if(member.elevation!=null){
      if(!member.place) groupElevations.add(key);
      out(path+'.elevation',listed(key)?'备用·群景海拔':'读数·群景海拔',
        (member.elevationApproximate?'约 ':'')+member.elevation+' 米');
    }
  }
}
group('GonggaGroup',db.GonggaGroup);
for(const root of ['otherPeakGroups','travelGroups'])
  for(const [key,item] of entries(db[root])) group(root+'.'+key,item);
for(const trail of db.travelTrails){
  const id='travelTrails.'+trail.key;
  out(id+'.title','游线·名称',trail.title);
  trail.terms.forEach((name,i)=>{if(i) out(id+'.terms.'+i,'检索·游线别名',name);});
  const captions=new Set(Array.from(trail.stops.values(),stop=>stop.caption));
  strings(id+'.parts',[...captions],'游线·分段');
}
for(const region of db.regionalTrails) out('regionalTrails.'+region.key+'.title','游线·地区',region.title);
for(const [key,name] of db.journeyGuide.destinations) out('journeyGuide.destinations.'+key+'.1','游线·经典目的地',name);
for(const [key,cue] of entries(db.journeyGuide.cues)) out('journeyGuide.cues.'+key,'游线·沿途观察',cue);
for(const [key,list] of entries(db.placeConnections))
  list.forEach(([target,label])=>out('placeConnections.'+key+'.'+target+'.1','关联·地标推荐',label));
for(const [key,observations] of entries(db.articleObservations))
  for(const [section,[,action,observation]] of entries(observations)){
    const id='articleObservations.'+key+'.'+section;
    out(id+'.1','关联·专题回图按钮',action);
    out(id+'.2','关联·地图观察',observation);
  }

for(const [key,[height,source]] of entries(db.peakElevations)){
  out('peakElevations.'+key+'.0','读数·山峰公布海拔',height+' 米');
  out('peakElevations.'+key+'.1','出处·山峰海拔',source);
}
for(const [key,item] of entries(db.publishedLandmarkElevations)){
  const id='publishedLandmarkElevations.'+key;
  out(id+'.metres','读数·地标公布海拔',(item.approximate?'约 ':'')+item.metres+' 米');
  fields(id,item,{label:'海拔·地标标注',source:'出处·地标海拔'});
}
// Keep the height together with its sampling precision and provider. The
// location-specific grid captions and common credits live in src/map/elevations.js.
const providers=vm.runInNewContext(read('src/map/elevations.js')+'\n;gridElevationSources');
for(const [key,[height,step,provider]] of entries(db.sampledLandmarkElevations)){
  const fallback=listed(key)||groupElevations.has(key);
  out('sampledLandmarkElevations.'+key,(fallback?'备用':'读数')+'·网格海拔',
    '约 '+height+' 米 · '+providers[provider][0]+' · '+step+' 米高程网格');
}
// Two standalone illustration files have no place page. Every display of
// these uses the caption from the article's fieldPhotos, not the manifest.
const articleOnly = new Set(['jiegu-valleys','lijiang-water']);
for(const root of ['landmarkPhotographs','photographs']){
  for(const [key,item] of entries(db[root])){
    const id=root+'.'+key;
    const kind=root==='photographs'&&key==='meili'?'备用':'内嵌实拍';
    const names={caption:'图注',alt:'替代文字',title:'原作标题',author:'作者',license:'许可',takenOn:'拍摄日期',frameAt:'截帧时刻'};
    for(const [field,label] of entries(names)){
      const section=field==='caption'&&articleOnly.has(key)?'备用':kind;
      out(id+'.'+field,section+'·'+label,item[field]);
    }
    strings(id+'.pair',item.pair,kind+'·并列图名');
  }
}
for(const root of ['landmarkExternalPhotos','columnPhotoLinks']){
  const kind=root==='landmarkExternalPhotos'?'地标外部实拍':'专题外部实拍';
  for(const [key,photos] of entries(db[root])){
    for(const [slot,item] of entries(photos)){
      const id=[root,key,slot].join('.');
      fields(id,item,{title:kind+'·图注',source:kind+'·署名',takenOn:kind+'·拍摄日期'});
      strings(id+'.pair',item.pair,kind+'·并列图名');
    }
  }
}

// Build.py exposes only the date and publisher for selected text sources.
// Reuse its domain rules and keep the full evidence and URLs in the ledger.
const ledger='data/text-sources.json';
const printed=JSON.parse(execFileSync('python3',['-B','-c',[
  'from scripts.source_readers import print_publisher',
  'import json,sys,subprocess,pathlib',
  'rev,path=sys.argv[1:]',
  'raw=subprocess.check_output(["git","show",rev+":"+path]) if rev else pathlib.Path(path).read_bytes()',
  'print(json.dumps([[url,print_publisher(url),row["published"]] for url,row in json.loads(raw).items() if print_publisher(url)]))'
].join('\n'),rev||'',ledger],{encoding:'utf8'}));
for(const [url,publisher,date] of printed){
  add('printedSources.'+new URL(url).hostname+'.'+url.split('/').at(-1),
    '出处·仅署名与日期',ledger,publisher+' · '+date);
}
function satellite(id,path,item){
  add(id+'.acquired','影像·采集日期',path,item.acquired);
  add(id+'.step','读数·影像网格',path,item.step+' 米');
}
for(const [key,item] of entries(db.satellitePlates)){
  const id='satellitePlates.'+key;
  out(id+'.caption','影像·卫星图注',item.caption);
  if(item.scene) satellite(id+'.scene',files.satellitePlates,item.scene);
}
// Follow atlas.js includes rather than indexing review manifests and old layers.
const includes=read('src/atlas.js').matchAll(/@include(?:-line)? (data\/(terrain|imagery)\/[\w-]+\.js)/g);
for(const [,path,kind] of includes){
  if(/\/(relief-light|photographs|landmark-photo-runtime|ridge-colors)\.js$/.test(path)) continue;
  const script=read(path);
  const declaration=script.match(/^const (\w+)\s*=\s*/);
  if(!declaration) throw Error('Unknown tile declaration: '+path);
  const data=JSON.parse(script.slice(declaration[0].length).trim().replace(/;$/,''));
  for(const [key,item] of entries(data)){
    const id=declaration[1]+'.'+key;
    if(kind==='imagery') satellite(id,path,item);
    else{
      add(id+'.label','地图·地形图幅名',path,item.label);
      add(id+'.step','读数·地形网格',path,item.step+' 米');
    }
  }
}
const rims='data/imagery/satellite-rims.json';
for(const [key,item] of entries(JSON.parse(read(rims)).tiles)) satellite('rimCredits.'+key,rims,item);

// Catch new literal copy not yet handled by the field lists. This is only a
// coverage guard. Equal strings and linked metadata still need manual review.
const indexed=new Set([...rows.values()].map(line=>line.split('\t')[3]));
function checkChinese(id,item){
  if(typeof item==='string'){
    if(!/^https?:/.test(item) && /\p{Script=Han}/u.test(item) && !indexed.has(escape(item)))
      throw Error('Unindexed Chinese text: '+id);
  }else if(item && typeof item==='object'){
    for(const [key,value] of entries(item)){
      if(key!=='dateEvidence' && key!=='src') checkChinese(id+'.'+key,value);
    }
  }
}
checkChinese('data',db);
const output=[header,...rows.values(),''].join('\n');
if(check){
  if(output!==previous) throw Error('Inventory differs from '+(ref||'working tree'));
}else{
  fs.mkdirSync(require('node:path').dirname(file),{recursive:true});
  fs.writeFileSync(file,output);
}
const counts={};
for(const row of rows.values()){
  const category=row.split('\t')[1].split('·')[0];
  counts[category]=(counts[category]||0)+1;
}
console.log(ref||'working tree',rows.size,counts);
