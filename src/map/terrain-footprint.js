// A narrow sheet has little spare coverage at one or two stops. A feather
// sized for those stops exposes four straight edges everywhere else. Build
// one ground-space footprint for all routes sharing the sheet, irrespective
// of the current selection. Keep separate lines separate across survey gaps.
function surveyLines(area){
  if(area.parent&&corePins.has(area.id)) return corePins.get(area.id);
  const lines=[],pins=[];
  for(const [id,point] of Object.entries(geographicPlaces)){
    if(closeupForPlace[id]===area.id) pins.push([point]);
  }
  for(const [id,group] of Object.entries(landmarkGroups)){
    for(const member of group.members){
      if(group.area===area.id||member.area===area.id||(!member.place&&'core-'+member.id===area.id))
        pins.push([groupMemberPoint(member)]);
    }
    if(group.area!==area.id) continue;
    const route=scenicRoads[id]?.map(part=>part.line)||roadOverlays[id]?.approach;
    if(route) lines.push(...route);
    if(roadOverlays[id]?.old) lines.push(roadOverlays[id].old);
  }
  for(const [id,view] of Object.entries(viewpointRelations)){
    if(view.stationArea===area.id) pins.push([geographicPlaces[id]]);
    if(view.area!==area.id) continue;
    const point=geographicPlaces[id],target=view.point||geographicPlaces[view.target];
    if(view.surroundArea) lines.push([point,target]);
    else{
      if(!view.stationArea) pins.push([point]);
      pins.push([target]);
    }
  }
  return lines.concat(pins);
}

function imageFootprint(area){
  const asset=satelliteData[area.id];
  if(!asset||!isLocalTile(area.id)) return null;
  const lines=surveyLines(area);
  if(!lines.length) return null;
  // Keep a full-width dissolve on ordinary sheets. Only the actual pin
  // neighbourhood needs stronger coverage when it lies within that band.
  const corridor=Boolean(asset.featherKm);
  const short=Math.min(area.x1-area.x0,area.z1-area.z0);
  const feather=area.parent?clamp(short*.31,.78,2.55):clamp(short*.285,2.55,22);
  const protect=corridor?lines:lines.filter(line=>line.some(point=>{
    const [x,z]=world(...point);
    const margin=Math.min(x-area.x0,area.x1-x,z-area.z0,area.z1-z);
    return margin>0&&margin<feather*1.5;
  }));
  if(!protect.length) return null;
  return surveyFootprint(area,protect,corridor);
}

function footprintTexture(footprint){
  if(!footprint) return null;
  if(!footprint.texture){
    const tex=footprint.texture=new T.DataTexture(footprint.bytes,footprint.w,footprint.h,T.RGBAFormat);
    tex.minFilter=tex.magFilter=T.LinearFilter;
    tex.needsUpdate=true;
  }
  return footprint.texture;
}

// The nearest source in each row, followed by the nearest row in each
// column, gives the squared Euclidean distance at every texel. Keep just
// the intervals where each parabola wins. Work scales with field area,
// rather than road vertex count times the area of a full-width brush.
function surveyDistances(squared,w,h,dx,dz){
  const size=Math.max(w,h);
  const site=new Int32Array(size),cost=new Float32Array(size),start=new Float64Array(size);
  function pass(lines,length,offset,stride,step){
    const scale=step*step;
    for(let line=0;line<lines;line++){
      const base=line*offset;
      let last=-1;
      for(let i=0;i<length;i++){
        const d=squared[base+i*stride];
        if(d>=1) continue;
        let cross;
        while(last>=0){
          const j=site[last];
          cross=(i+j)*.5+(d-cost[last])/(2*scale*(i-j));
          if(cross>start[last]) break;
          last--;
        }
        last++;
        start[last]=last?cross:-Infinity;
        site[last]=i;
        cost[last]=d;
      }
      if(last<0) continue;
      let k=0;
      for(let i=0;i<length;i++){
        while(k<last&&start[k+1]<=i) k++;
        const d=i-site[k];
        squared[base+i*stride]=Math.min(1,cost[k]+d*d*scale);
      }
    }
  }
  pass(h,w,w,1,dx);
  pass(w,h,1,w,dz);
}

function surveyFootprint(area,lines,corridor){
  const width=area.x1-area.x0,height=area.z1-area.z0;
  const short=Math.min(width,height),step=short/(corridor?112:80);
  const w=1+Math.ceil(width/step),h=1+Math.ceil(height/step);
  const dx=width/(w-1),dz=height/(h-1);
  const squared=new Float32Array(w*h).fill(1);
  const radius=short*.45;
  function mark(x,z){
    if(x<=0||x>=width||z<=0||z>=height) return;
    squared[Math.round(z/dz)*w+Math.round(x/dx)]=0;
  }
  for(const line of lines){
    let previous;
    for(const point of line){
      const [x,z]=world(...point);
      const [a,b]=previous||[x,z];
      const steps=Math.max(1,Math.ceil(2*Math.hypot(x-a,z-b)/step));
      for(let i=1;i<=steps;i++) mark(a+(x-a)*i/steps-area.x0,b+(z-b)*i/steps-area.z0);
      previous=[x,z];
    }
  }
  surveyDistances(squared,w,h,dx/radius,dz/radius);
  // Centre samples on the first and last texels. The outer ring is exactly
  // zero even at a grazing angle. Use the same field for the image and DEM.
  const bytes=new Uint8Array(4*w*h);
  for(let row=1;row<h-1;row++) for(let col=1;col<w-1;col++){
    const i=row*w+col;
    // A pin near the boundary should merge inward into the clear interior,
    // not be surrounded by a second ring of blur. Towards the boundary,
    // progress through the available ground between sample and image edge.
    const edge=Math.min(col*dx,width-col*dx,row*dz,height-row*dz);
    const d=Math.sqrt(squared[i]),distance=d*radius;
    const progress=Math.max(d,distance/(edge+distance));
    const t=Math.min(1,(1-progress)/(corridor?.74:.5));
    bytes[i*4]=Math.round(255*t*t*(3-2*t));
  }
  return {w,h,dx,dz,bytes,corridor};
}

function surveyWeight(area,x,z){
  const {w,h,dx,dz,bytes}=area.footprint;
  const u=clamp((x-area.x0)/dx,0,w-1),v=clamp((z-area.z0)/dz,0,h-1);
  const col=Math.min(w-2,Math.floor(u)),row=Math.min(h-2,Math.floor(v));
  const a=(row*w+col)*4,b=a+w*4,fx=u-col,fz=v-row;
  return ((bytes[a]*(1-fx)+bytes[a+4]*fx)*(1-fz)+(bytes[b]*(1-fx)+bytes[b+4]*fx)*fz)/255;
}
