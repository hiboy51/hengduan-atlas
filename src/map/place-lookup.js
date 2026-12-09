const placeLookupAliases={
  gongga:['木雅贡嘎','贡嘎雪山'],
  siguniang:['四姑娘山','幺妹峰'],
  kawagebo:['梅里雪山','卡瓦格博','卡瓦格博峰'],
  milk:['牛奶海'],
  shudu:['属都湖'],
  yulongcuo:['新路海','玉隆拉措','玉隆拉错'],
  bing:['怒江第一湾','丙中洛'],
  baishui:['白水1号冰川','白水一号冰川']
};
const regionLookupAliases={
  daxue:['大雪山脉'],
  qionglai:['邛崃山脉'],
  minshan:['岷山山脉'],
  shaluli:['沙鲁里山脉'],
  yunling:['芒康山','云岭','宁静山'],
  nu:['怒山','他念他翁山'],
  gaoligong:['伯舒拉岭','高黎贡山']
};
const riverLookupAliases={'40':['湄公河'],'146':['萨尔温江']};

function normalizeAtlasPlaceName(value){
  return String(value??'').normalize('NFKC').toLocaleLowerCase('zh-CN').replace(/[\p{P}\p{Z}\s]/gu,'');
}

function lookupAtlasPlace(query){
  const term=normalizeAtlasPlaceName(query);
  if(!term||term.length>80) return [];
  const results=[];
  function consider(entry,names){
    const lookupKeys=entry.previewOnly&&String(query).startsWith('preview-')?[entry.id]:[entry.name,...names];
    const keys=lookupKeys.map(normalizeAtlasPlaceName).filter(Boolean);
    const rank=keys.includes(term)?0:keys.some(key=>key.startsWith(term))?1:keys.some(key=>key.includes(term))?2:3;
    if(rank<3) results.push({...entry,rank});
  }
  for(const [id,[name,type]] of Object.entries(places)){
    const extra=catalogAdditions[id];
    const point=geographicPlaces[id];
    if(!point) continue;
    consider({
      kind:'place',id,name,type,point,
      region:landmarkGeography[id]?.[1]||'横断山区',
      source:extra?.source||peakElevations[id]?.[2]||null
    },[...name.split(/[·・]/),...(extra?.aliases||[]),...(placeLookupAliases[id]||[])]);
  }
  for(const [id,range] of Object.entries(mountainRanges)){
    consider({
      kind:'range',id,name:range.name,region:range.segment,point:range.label,
      source:range.links[0]?.[1]||null
    },regionLookupAliases[id]||[]);
  }
  for(const [id,name,info,point] of principalRivers){
    consider({kind:'river',id,name,region:info,point,source:null},riverLookupAliases[id]||[]);
  }
  const catalogNames=new Set(Object.values(places).flatMap(([name])=>
    [name,...name.split(/[·・]/)].map(normalizeAtlasPlaceName)));
  for(const [direction,,point,name] of researchAreaAnchors){
    if(catalogNames.has(normalizeAtlasPlaceName(name))) continue;
    consider({
      kind:'place',id:'preview-extent-'+direction,name,type:'region',previewOnly:true,point,
      region:'研究区'+direction+'参照点',source:sources.limits[1]
    },[]);
  }
  for(const [rangeId,range] of Object.entries(mountainRanges)){
    range.anchors.forEach(([name,lon,lat,type],index)=>{
      if(type!=='site'||catalogNames.has(normalizeAtlasPlaceName(name))) return;
      consider({
        kind:'place',id:'preview-'+rangeId+'-'+index,name,type:'site',previewOnly:true,
        point:[lon,lat],region:range.name+'代表岭段的参照点',source:range.links[0]?.[1]||null
      },[]);
    });
  }
  return results.sort((left,right)=>left.rank-right.rank||Number(Boolean(left.previewOnly))-Number(Boolean(right.previewOnly))||
      left.name.localeCompare(right.name,'zh-CN'))
    .slice(0,12)
    .map(({rank,...result})=>({...result,match:rank===0?'exact':'partial'}));
}
