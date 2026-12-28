// Inventory the same coordinates, routes and layer precedence as the offline atlas.
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {runInNewContext} = require('node:vm');

const project = path.resolve(__dirname, '..');
const output = path.join(project, 'dist/coverage-audit');
const read = file => fs.readFileSync(path.join(project, file), 'utf8');
function literal(file) {
  const source = read(file);
  return JSON.parse(source.slice(source.indexOf('=')+1).trim().replace(/;$/,''));
}
const expand = source => source.replace(/\/\* @include(?:-line)? (\S+) \*\//g, (_, file) => read(file) + '\n');
function section(file, from, to) {
  const source = read(file);
  const start = source.indexOf(from);
  const end = source.indexOf(to, start + from.length);
  assert.ok(start >= 0 && end > start, `Missing source boundary in ${file}: ${from} … ${to}`);
  return expand(source.slice(start, end));
}

const atlas = 'src/atlas.js';
const terrainFile = 'src/map/terrain.js';
const groupsFile = 'src/map/groups.js';
const review = JSON.parse(read('data/imagery/scene-review.json'));
const inspectPixels = process.argv.includes('--pixels');
const pixelBuffers = new Map();

function webpSize(bytes) {
  if (bytes.toString('ascii',0,4) !== 'RIFF' || bytes.toString('ascii',8,12) !== 'WEBP') return null;
  const type = bytes.toString('ascii',12,16);
  if (type === 'VP8X') return [bytes.readUIntLE(24,3)+1,bytes.readUIntLE(27,3)+1];
  if (type === 'VP8L' && bytes[20] === 0x2f) {
    const packed = bytes.readUInt32LE(21);
    return [(packed&0x3fff)+1, ((packed>>>14)&0x3fff)+1];
  }
  if (type === 'VP8 ' && bytes.toString('hex',23,26) === '9d012a') {
    return [bytes.readUInt16LE(26)&0x3fff, bytes.readUInt16LE(28)&0x3fff];
  }
  return null;
}

function assets(prefix, value) {
  return Object.fromEntries([...read(atlas).matchAll(/\/\* @include-line (\S+) \*\//g)]
    .map(([, file]) => file).filter(file => file.startsWith(prefix))
    .flatMap(file => {
      const [name, literal] = read(file).split(/=(.*)/s);
      if (!literal || !literal.trim().startsWith('{')) return [];
      let index;
      try {
        index = JSON.parse(literal.trim().replace(/;$/, ''));
      } catch (error) {
        if (literal.includes('"' + value + '":')) throw Error(file, {cause:error});
        return [];
      }
      if (!Object.values(index).some(entry => entry?.[value])) return [];
      const manifest = Object.fromEntries(Object.entries(index).map(([id, item]) => {
        const {[value]: payload, ...attrs} = item;
        const meta = {...attrs, inline: Boolean(payload), file};
        if (payload && value === 'image') {
          const raw = Buffer.from(payload.split(',')[1] || '', 'base64');
          meta.webpSize = webpSize(raw);
          if (inspectPixels) pixelBuffers.set(id,raw);
          if (review[id]) {
            const {sha256, ...details} = review[id];
            meta.review = details;
            meta.checksumMatches = createHash('sha256').update(raw).digest('hex') === sha256;
          }
        }
        return [id, meta];
      }));
      return [[name.trim().replace(/^const\s+/, ''), manifest]];
    }));
}

const runtime = runInNewContext([
  section(atlas, '/* @include content/catalog.js', '/* @include src/map/elevations.js'),
  read('content/landmark-geography.js'),
  read('content/viewpoint-relations.js'),
  section(atlas, 'for(const [elevation,imagery]', '/* @include-line data/terrain/ridge-colors.js'),
  section(terrainFile, 'const areaForPlace=', '/* @include-line data/terrain/satellite-rims.js'),
  section(terrainFile, 'const latitudeScale=', 'function decodeLayerBytes'),
  section(terrainFile, 'function terrainZoomLimit', 'function drawTerrain'),
  section(atlas, 'const geographicPlaces=', 'chapters.overview[7]'),
  section(atlas, 'const rizeFraming=', 'function flyToCloseup'),
  section(atlas, 'function placeLocalArea', 'function setPlaceScope'),
  section(atlas, 'function locatorPoint', 'function initializePlaceLocator'),
  section(groupsFile, '/* @include content/gongga-group.js', 'function modeButton'),
  section(groupsFile, 'function groupMemberRoute', 'function activateGroupMarker'),
  section(groupsFile, 'function geographyOfGroup', 'function openLandmarkGroup'),
  section('src/map/saddle.js', 'function passViewFor', 'function setPassView'),
  read('content/saddle-data.js'),
  read('content/peak-elevations.js'),
  read('content/published-landmark-elevations.js'),
  section('src/map/elevations.js', 'const gridElevationSources=', 'function formatLandmarkElevation'),
  read('data/terrain/landmark-elevations.js'),
  `let state={mode:'places'}, compactSection={matches:false};
  function setMode(group, member, mobile){
    const selected=landmarkGroups[group].members.find(item=>item.id===member);
    state={mode:'places',group,groupMember:member,groupDetail:Boolean(member),
      area:selected?.area||landmarkGroups[group].area};
    compactSection.matches=mobile;
  }
  function groupSelection(group,member,mobile){
    setMode(group,member,mobile);
    const selected=selectedGroupMember();
    const zoom=groupPose(group,selected,Boolean(selected),false).values[2];
    return member?{core:groupDetailCore(selected),locator:Boolean(groupCloseup()),zoom}:{zoom};
  }
  function routeForMember(group,member){
    setMode(group,member.id,false);
    return groupMemberRoute(member);
  }
  ({places,geographicPlaces,landmarkGroups,landmarkGeography,viewpointRelations,
    demSource,satelliteData,catalogAdditions,closeupForPlace,areaForPlace,detailElevation,locatorPoint,
    groupMemberPoint,groupSelection,routeForMember,placeLocalArea,placeCoreKey,placeCamera,lakePose,passViewFor,
    sampledLandmarkElevations,listedElevation,gridElevation})`
].join('\n'), {
  ...assets('data/terrain/', 'height'),
  ...assets('data/imagery/', 'image'),
  iceSource: literal('data/vectors/glaciers.js'),
  category: {add() {}},
  URLSearchParams,
  clamp: (value, min, max) => Math.max(min, Math.min(max, value))
});

const {places, geographicPlaces, landmarkGroups, viewpointRelations, demSource, satelliteData} = runtime;
const overview = literal('data/terrain/context.js');
demSource['overview-context'] = {
  bounds:[overview.longitude[0],overview.latitude.at(-1),overview.longitude.at(-1),overview.latitude[0]],
  w:overview.longitude.length,h:overview.latitude.length,
  source:'mapzen',inline:Boolean(overview.height),file:'data/terrain/context.js'
};
const locator = read('src/index.html').match(/class="place-locator"[^>]*>\s*<svg viewBox="([^"]+)"[^>]*>[\s\S]*?class="locator-dot" r="([^"]+)"/);
assert.ok(locator, 'Missing locator view box or point radius');
const [left, top, width, height] = locator[1].split(' ').map(Number);
const radius = Number(locator[2]);
const [right, bottom] = [left + width, top + height];
const degree = 111320;
const expectedCoverage = new Set();
function inside(bounds, point) {
  if (!bounds || !point) return false;
  return point[0] >= bounds[0] && point[0] <= bounds[2] && point[1] >= bounds[1] && point[1] <= bounds[3];
}
function includesBounds(outer, inner) {
  return outer && inner && inside(outer, inner.slice(0, 2)) && inside(outer, inner.slice(2));
}
function locatorState(point) {
  const [x,y] = runtime.locatorPoint(point);
  const bounds = [left,top,right,bottom];
  const status = !inside(bounds,[x,y]) ? '中心出界' :
    inside([left+radius,top+radius,right-radius,bottom-radius],[x,y]) ? '完整' : '圆点裁切';
  return {xy:[x,y],status};
}
function coverage(id, point) {
  if (!id) return null;
  const dem = demSource[id], optical = satelliteData[id];
  if (dem || optical) expectedCoverage.add(id);
  const footprint = bounds => point ? {contains:inside(bounds,point)} : {};
  return {
    id, terrain:dem&&{...dem, ...footprint(dem.bounds)},
    optical:optical&&{...optical, ...footprint(optical.bounds),
      computedSpacing:[(optical.bounds[2]-optical.bounds[0])*degree*Math.cos((optical.bounds[1]+optical.bounds[3])*Math.PI/360)/optical.w,
        (optical.bounds[3]-optical.bounds[1])*degree/optical.h].map(value=>Math.round(value*10)/10)}
  };
}
function usable(layer) {
  return layer?.terrain?.inline && layer.terrain.contains && layer.optical?.inline && layer.optical.contains;
}
function nearRoute(id, point) {
  const expectedArea = runtime.closeupForPlace[id] || runtime.areaForPlace[id];
  const area = runtime.placeLocalArea(id);
  const coreId = runtime.placeCoreKey(id);
  const core = coverage(coreId,point);
  const eligibleCore = runtime.detailElevation[coreId]?.parent === area && usable(core);
  const base = coverage(area,point);
  const preferred = runtime.placeCamera(id)[2];
  const zoom = area === 'regional' ? Math.min(preferred,7.5) :
    places[id][1] === 'lake' && eligibleCore ? runtime.lakePose(id,point,preferred).values[2] : preferred;
  const chosen = zoom < 8 && area === 'regional' ? coverage('overview-context',point) :
    eligibleCore && zoom > 106 ? core : base;
  return {expectedArea,area,zoom,base,core,eligibleCore:Boolean(eligibleCore),chosen};
}
function scenicRoute(relation, station, subject) {
  const base = coverage(relation.area, subject);
  const stationLayer = coverage(relation.stationArea || relation.area, station);
  return {
    area:relation.area, target:relation.target, point:subject, regional:Boolean(relation.regional),
    source:relation.source, base, stationLayer, preferredZoom:relation.zoom,
    core:relation.core ? coverage(relation.core,subject) : null,
    coreContainsStation:relation.core ? usable(coverage(relation.core,station)) : null
  };
}
function elevation(id, kind, point) {
  const sample = runtime.sampledLandmarkElevations[id];
  return {
    printed:runtime.listedElevation(id) || runtime.gridElevation(id,kind),
    grid:sample && {metres:sample[0], step:sample[1], source:sample[2], id:sample[3],
      contains:inside(demSource[sample[3]]?.bounds,point)}
  };
}
const middleRatio = (middle, core) => middle?.optical?.step && core?.optical?.step
  ? Math.round(middle.optical.step/core.optical.step*10)/10 : null;

const placesRows = Object.entries(places).map(([id,[label,kind]]) => {
  const point = geographicPlaces[id];
  assert.ok(point, 'Missing coordinate for ' + id);
  const relation = viewpointRelations[id];
  const pass = runtime.passViewFor(id);
  const scenic = relation && scenicRoute(relation,point,relation.point || geographicPlaces[relation.target]);
  return {
    id,label,kind,point,geography:runtime.landmarkGeography[id],route:'#place='+id,
    memberships:Object.entries(landmarkGroups).filter(([,group])=>group.members.some(member=>member.place===id)).map(([group])=>group),
    regional:inside(demSource.regional.bounds,point),locator:locatorState(point),
    elevation:elevation(id,kind,point),near:nearRoute(id,point),
    defaultView:pass === 'viewpoint' || (!pass && scenic) ? '观景关系' : pass === 'saddle' ? '垭口地形' : '站位近景',
    scenic
  };
});
const placeById = new Map(placesRows.map(row=>[row.id,row]));
const groups = Object.entries(landmarkGroups).map(([id,group])=>{
  const points = group.members.map(runtime.groupMemberPoint);
  const center = [0,1].map(axis => (Math.min(...points.map(point=>point[axis])) + Math.max(...points.map(point=>point[axis])))/2);
  const area = coverage(group.area,center);
  const overview = {desktop:runtime.groupSelection(id,null,false).zoom,mobile:runtime.groupSelection(id,null,true).zoom};
  const members = group.members.map(member=>{
    const point = runtime.groupMemberPoint(member);
    const place = placeById.get(member.place);
    const base = coverage(group.area,point);
    const memberArea = coverage(member.area || group.area,point);
    const selection = runtime.groupSelection(id,member.id,false);
    const target = group.members.find(item=>item.id===member.target);
    const relation = viewpointRelations[member.place];
    const core = coverage('core-'+(member.place||member.id),point);
    const scenic = target && scenicRoute({...relation,area:group.area,target:member.target},point,runtime.groupMemberPoint(target));
    return {
      id:member.id,label:member.label,kind:member.kind,place:member.place,point,
      regional:inside(demSource.regional.bounds,point),locator:locatorState(point),
      route:runtime.routeForMember(id,member), groupArea:base, memberArea,groupCore:core,selection,scenic,
      seenCore:place?.near.eligibleCore ? place.near.core : selection.core && usable(core) && selection.zoom>106 ? core : null,
      elevation:elevation(member.place||member.id,member.kind,point),
      defaultView:place?.defaultView || (scenic ? '观景关系' : group.regionalScale ? '区域落点' : '站位近景')
    };
  });
  return {id,label:group.title,route:'#group='+id,regionalScale:Boolean(group.regionalScale),center,area,overview,members};
});
coverage('regional');
coverage('overview-context');
const layerRows = [...expectedCoverage].sort().map(id=>{
  const {terrain,optical} = coverage(id);
  const parent = terrain?.parent;
  const findings = [];
  if (!optical?.inline || !terrain?.inline && id!=='overview-context') findings.push('缺图幅');
  if (optical && !optical.webpSize?.every((size,i)=>size===[optical.w,optical.h][i])) findings.push('WebP 尺寸不符');
  if (terrain && optical && terrain.bounds.join()!==optical.bounds.join() && !['regional','overview-context'].includes(id)) findings.push('DEM 与影像边界不同');
  if (parent && (!includesBounds(demSource[parent]?.bounds,terrain.bounds) || !includesBounds(satelliteData[parent]?.bounds,optical?.bounds))) findings.push('核心超出中景边界');
  if (optical?.checksumMatches===false) findings.push('图幅校验值不符');
  if (optical?.rendering==='reflectance' && !optical.review) findings.push('缺反射率图幅审查');
  if (optical?.acquired && !optical.source) findings.push('有日期、无产品链接');
  if (optical?.acquired && optical.source?.includes('sentinel-2-l2a/items/') &&
      !optical.source.includes('_'+optical.acquired.replaceAll('-','')+'_')) findings.push('影像日期与产品号不符');
  if (id.startsWith('close-')&&!optical?.source) findings.push('中景缺逐幅来源');
  if (id.startsWith('core-') && optical?.computedSpacing.some(step=>Math.abs(step-optical.step)>.25)) findings.push('核心标称与水平像元间距不符');
  return {id,terrain,optical,findings};
});
const inventory = {locator:{bounds:[left,top,right,bottom],radius},places:placesRows,groups,layers:layerRows};
fs.mkdirSync(output,{recursive:true});
function write(name, body) {
  fs.writeFileSync(path.join(output,name),body+'\n');
}
write('inventory.json',JSON.stringify(inventory,null,2));

const csvCell = value => '"'+String(value??'').replaceAll('"','""')+'"';
const csv = (head, rows) => [head,...rows].map(row=>row.map(csvCell).join(',')).join('\n');
const numberPair = point => point?.map(value=>Number(value.toFixed(5))).join(' / ');
const demInfo = layer => layer?.terrain && [layer.terrain.id,layer.terrain.step,layer.terrain.source||'mapzen'].filter(Boolean).join(' ');
const step = layer => layer?.optical?.step;
const rasterDate = layer => layer?.optical?.acquired||layer?.optical?.mosaic;
const displayedElevation = row => row.elevation.printed?.metres;
const elevationMethod = row => row.elevation.printed?.method;

write('groups.csv',csv(
  ['组 ID','名称','路由','范围','成员数','中心经纬度','组中景','光学米/像素','DEM 网格','影像日期或合成','影像来源','组中景 DEM/影像覆盖数','桌面初始缩放','手机初始缩放','成员独立中景数'],
  groups.map(g=>[g.id,g.label,g.route,g.regionalScale?'区域':'局部',g.members.length,numberPair(g.center),g.area.id,step(g.area),
    demInfo(g.area),rasterDate(g.area),g.area.optical?.source,
    g.members.filter(m=>usable(m.groupArea)).length,Math.round(g.overview.desktop*100)/100,
    Math.round(g.overview.mobile*100)/100,g.members.filter(m=>m.memberArea.id!==g.area.id).length])
));
write('places.csv',csv(
  ['地标 ID','名称','类别','路由','所属组','经纬度','地区','主区 DEM 内','定位小图 xy','定位小图状态','默认场景','站位中景','站位中景光学米/像素',
    '站位 DEM','站位核心','核心实际 parent','核心光学米/像素','核心 DEM','核心来源','核心日期','中景到核心倍数',
    '观景目标','观景主图','观景站位图','观景站位在其图幅内','观景目标在主图内','观景核心',
    '显示海拔','海拔口径','海拔网格','海拔来源'],
  placesRows.map(p=>[p.id,p.label,p.kind,p.route,p.memberships.join(' / '),numberPair(p.point),p.geography?.slice(0,2).join(' / '),
    p.regional,numberPair(p.locator.xy),p.locator.status,p.defaultView,p.near.base.id,step(p.near.base),demInfo(p.near.base),
    p.near.core.id,p.near.core.terrain?.parent,step(p.near.core),demInfo(p.near.core),p.near.core.optical?.source,
    rasterDate(p.near.core),middleRatio(p.near.base,p.near.core),p.scenic?.target||numberPair(p.scenic?.point),
    p.scenic?.base.id,p.scenic?.stationLayer.id,p.scenic?.stationLayer.optical?.contains,p.scenic?.base.optical?.contains,
    p.scenic?.core?.id,displayedElevation(p),elevationMethod(p),p.elevation.grid?.id,p.elevation.printed?.source])
));
const memberRows = groups.flatMap(group=>group.members.map(member=>({group,member})));
write('members.csv',csv(
  ['组 ID','地标 ID','独立站位 ID','名称','类别','点击路由','默认场景','经纬度','主区 DEM 内','定位小图 xy','定位小图状态',
    '组中景','组中景光学米/像素','位于组影像内','成员中景','成员中景光学米/像素','成员中景 DEM','核心 parent','独立站位可达核心',
    '核心光学米/像素','核心 DEM','核心日期','核心影像来源','组中景到成员中景倍数','近景中景到核心倍数',
    '观景目标','观景主图','观景站位图','观景来源','显示海拔','海拔口径','海拔网格','海拔来源'],
  memberRows.map(({group,member:m})=>{
    const near = placeById.get(m.place)?.near;
    return [group.id,m.id,m.place,m.label,m.kind,m.route,m.defaultView,numberPair(m.point),m.regional,numberPair(m.locator.xy),
      m.locator.status,m.groupArea.id,step(m.groupArea),m.groupArea.optical?.contains,(near?.base||m.memberArea).id,
      step(near?.base||m.memberArea),demInfo(near?.base||m.memberArea),m.groupCore.terrain?.parent,m.seenCore?.id,
      step(m.seenCore),demInfo(m.seenCore),rasterDate(m.seenCore),m.seenCore?.optical?.source,
      middleRatio(m.groupArea,near?.base||m.memberArea),middleRatio(near?.base||m.memberArea,m.seenCore),
      m.scenic?.target,m.scenic?.base.id,m.scenic?.stationLayer.id,m.scenic?.source,
      displayedElevation(m),elevationMethod(m),m.elevation.grid?.id,m.elevation.printed?.source];
  })
));
write('layers.csv',csv(
  ['图层 ID','类别','DEM 来源','DEM 网格米','DEM 边界','影像来源','拍摄日','合成','标称影像米/像素','由地理范围算得影像米/像素',
    'WebP 实际像素','parent','影像边界','DEM 文件','影像文件','清单审查','校验值匹配','中心云比例','中心阴影比例','中心雪比例','发现'],
  layerRows.map(l=>[l.id,l.id.split('-')[0],l.terrain?.source||(l.terrain?'mapzen':null),l.terrain?.step,l.terrain?.bounds.join(' / '),
    l.optical?.source,l.optical?.acquired,l.optical?.mosaic,l.optical?.step,numberPair(coverage(l.id).optical?.computedSpacing),
    l.optical?.webpSize?.join(' × '),l.terrain?.parent,l.optical?.bounds.join(' / '),l.terrain?.file,l.optical?.file,
    l.optical?.review?.scene,l.optical?.checksumMatches,l.optical?.review?.center_clouds,l.optical?.review?.center_shadow,
    l.optical?.review?.center_snow,l.findings.join('、')])
));

function brightness(gray, width, [left,top,right,bottom]) {
  let light = 0, dark = 0;
  for (let y=top; y<bottom; y++) {
    for (let x=left; x<right; x++) {
      const value = gray[y*width+x];
      if (value>=248) light++;
      if (value<=5) dark++;
    }
  }
  const percent = count => Math.round(count/(right-left)/(bottom-top)*10000)/100;
  return [percent(light),percent(dark)];
}
let pixelSummary = [];
if (inspectPixels) {
  const rowPoints = new Map([
    ...placesRows.map(p=>['core-'+p.id,p.point]),
    ...memberRows.map(({member:m})=>['core-'+(m.place||m.id),m.point])
  ]);
  const pixelRows = layerRows.filter(l=>l.optical?.inline).map(({id,optical})=>{
    const [w,h] = optical.webpSize;
    const result = spawnSync('magick',['WEBP:-','-colorspace','Gray','-depth','8','GRAY:-'],{
      input:pixelBuffers.get(id),maxBuffer:w*h+1024
    });
    if (result.error || result.status!==0 || result.stdout.length!==w*h) {
      throw Error('Unable to decode '+id+' with ImageMagick', {cause:result.error||result.stderr?.toString()});
    }
    const full = brightness(result.stdout,w,[0,0,w,h]);
    const point = rowPoints.get(id);
    if (!point || !inside(optical.bounds,point)) return [id,...full];
    const [west,south,east,north] = optical.bounds;
    const x = Math.round((point[0]-west)/(east-west)*w);
    const y = Math.round((north-point[1])/(north-south)*h);
    const radius = Math.round(500/optical.step);
    const center = brightness(result.stdout,w,[Math.max(0,x-radius),Math.max(0,y-radius),Math.min(w,x+radius),Math.min(h,y+radius)]);
    return [id,...full,...center];
  });
  write('pixels.csv',csv(['影像','全幅亮部 ≥248 %','全幅暗部 ≤5 %','针位附近约 1 km 亮部 %','针位附近约 1 km 暗部 %'],pixelRows));
  pixelSummary = [
    {title:'近景底图亮部最高',index:1,limit:3,include:id=>id.startsWith('close-')},
    {title:'核心针位暗部最高',index:4,limit:3,include:id=>id.startsWith('core-')}
  ].map(({title,index,limit,include})=>{
    const extremes = pixelRows.filter(row=>include(row[0])&&row.length>index)
      .sort((a,b)=>b[index]-a[index]).slice(0,limit);
    return '- '+title+'。'+extremes.map(row=>'\x60'+row[0]+'\x60 '+row[index]+'%').join('、')+'。';
  });
}

const outOfLocator = [
  ...placesRows.filter(p=>p.locator.status!=='完整').map(p=>({name:p.label,...p.locator})),
  ...memberRows.filter(({member})=>member.locator.status!=='完整').map(({group,member})=>({
    name:group.label+' / '+member.label,exposed:member.place||member.selection.locator,...member.locator
  }))
];
const unmatched = memberRows.filter(({member})=>!member.seenCore && member.defaultView!=='观景关系');
const relationships = memberRows.filter(({member})=>!member.seenCore && member.defaultView==='观景关系');
const unbounded = memberRows.filter(({member})=>!usable(member.groupArea)||!usable(member.memberArea));
const unavailable = placesRows.filter(p=>!p.near.eligibleCore||!usable(p.near.base));
const layerFindings = layerRows.filter(l=>l.findings.length);
const outsideStation = placesRows.filter(p=>p.scenic&&!p.scenic.stationLayer.optical?.contains);
const groupTable = [
  '| 群景 | 组中景 | 光学约米/像素 | DEM 约米 | 成员 | 独立中景 |',
  '| --- | --- | ---: | ---: | ---: | ---: |',
  ...groups.map(g=>`| ${g.label} | \`${g.area.id}\` | ${step(g.area)} | ${g.area.terrain?.step||'—'} | ${g.members.length} | ${g.members.filter(m=>m.groupArea.id!==m.memberArea.id).length} |`)
];
write('README.md',[
  '# 图集地理覆盖与卫星图层清单',
  '',
  `本轮包括 ${groups.length} 组群景、${memberRows.length} 条组成员记录和 ${placesRows.length} 个独立地标路由。组成员与独立地标可能指向同一处。`,
  '',
  '- [群景中景表](groups.csv)、[组成员表](members.csv)、[独立地标表](places.csv)、[逐幅影像与地形表](layers.csv)、[完整数据](inventory.json)。',
  '- 用 `node scripts/audit_atlas_coverage.cjs` 重新生成。近景以图层可用、相机到达时为准，实际加载与视域衔接需看桌面和手机成品。',
  '- 表中同时记录组总览中景、成员单独中景或独立站位图层和约 10 米光学核心。光学像元、DEM 网格和图钉海拔按各自来源列出。部分站位海拔来自公开资料，网格值在地标位置采样并标为约值。',
  '- 影像测量核对实际 WebP 文件头、图幅地理范围、拍摄日期和已有像素质量记录。云雪与阴影只保留源文件有记录的字段，实际纹理宜打开成图复核。',
  inspectPixels?'- [成图像素统计](pixels.csv)已按交付的图像解码。亮雪、深色水面与山影都可能影响读数。':'- 有 ImageMagick 时可加 `--pixels`，从交付 WebP 解码计算全幅和核心点位的亮、暗像素比例。',
  '',
  '## 覆盖结果',
  '',
  `- 组成员超出组或成员中景范围 ${unbounded.length} 条。${unbounded.map(({group,member})=>group.id+'/'+member.id).join('、')}`,
  `- 站位中景或核心缺失、未落在对应图幅 ${unavailable.length} 个。${unavailable.map(p=>p.id).join('、')}`,
  `- 无核心的普通组员 ${unmatched.length} 条。${unmatched.map(({group,member:m})=>group.label+' / '+m.label+'（'+step(m.memberArea)+' 米）').join('、')}`,
  `- 从组内直接打开且无核心的观景关系 ${relationships.length} 条。${relationships.map(({group,member})=>group.label+' / '+member.label).join('、')}`,
  `- 定位圆点越出 SVG ${outOfLocator.length} 条。${outOfLocator.map(r=>r.name+' '+numberPair(r.xy)+' '+r.status+(r.exposed===false?'（该路由当前无小图）':'')).join('、')}`,
  `- 观景关系站位超出选中影像 ${outsideStation.length} 条。${outsideStation.map(p=>p.label+'（'+p.near.base.id+'）').join('、')}`,
  `- 超出主区 DEM 的目录地标 ${placesRows.filter(p=>!p.regional).length} 个，组成员 ${memberRows.filter(({member})=>!member.regional).length} 条。对应近景边界另列。`,
  ...layerFindings.map(l=>`- \`${l.id}\` ${l.findings.join('、')}。`),
  ...pixelSummary,
  '',
  ...groupTable
].join('\n'));
console.log(`${groups.length} groups, ${memberRows.length} group members, ${placesRows.length} standalone routes, ${layerRows.length} referenced layers.`);
console.log(`Coverage report: ${path.relative(project, output)}`);
