/* @include-line content/peak-elevations.js */
/* @include-line content/published-landmark-elevations.js */
/* @include-line data/terrain/landmark-elevations.js */

const gridElevationSources={
  copernicus:['Copernicus','https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM'],
  mapzen:['Mapzen','https://registry.opendata.aws/terrain-tiles/']
};

function listedElevation(id){
  if(peakElevations[id]){
    const [metres,source,url,official]=peakElevations[id];
    return {metres,source,url,official,label:'海拔',method:'published'};
  }
  const published=publishedLandmarkElevations[id];
  return published?{...published,method:'published'}:null;
}
function gridElevation(id,kind){
  const sample=sampledLandmarkElevations[id];
  if(!sample) return null;
  const [metres,step,provider]=sample;
  const [name,url]=gridElevationSources[provider];
  const label=id==='jiesi'?'乡驻地旁谷底海拔':
    id==='xiaozhongdian'?'镇街图钉处海拔':
    id==='zhonggu'?'村内图钉处海拔':
    ['lixiao-east','lixiao-west'].includes(id)?'洞口附近地表海拔':
    ['chola-east','chola-west','baima1-se','baima1-nw','dulong-se','dulong-nw'].includes(id)?'隧道接线处地表海拔':
    ['nujiang-bridge','zhubalong-bridge','zhubalong-south'].includes(id)?'桥址图钉处地表海拔':
    {peak:'峰顶附近海拔',ice:'冰川图钉处海拔',pass:'垭口附近海拔',
    lake:'湖泊图钉处海拔',viewpoint:'观景点海拔'}[kind]||'图钉处海拔';
  return {metres,label,source:name+' · '+step+' 米高程网格',url,approximate:true,method:'grid'};
}
function formatLandmarkElevation(elevation){
  return (elevation.approximate?'约 ':'')+elevation.metres+' 米';
}
function elevationFigure(elevation){
  const {source,url,official,label,method}=elevation;
  const info=document.createElement('div');
  info.className='summit-elevation';
  info.dataset.elevationMethod=method;
  const caption=document.createElement('span');
  caption.textContent=label||'海拔';
  const value=document.createElement('strong');
  value.textContent=formatLandmarkElevation(elevation);
  info.append(caption,value);
  if(url){
    const year=source.match(/20[0-9]{2}/)?.[0];
    const citation=sourceReference(url,official&&year?year+' 年公告':source);
    citation.title=source;
    info.append(citation);
  }
  return info;
}
