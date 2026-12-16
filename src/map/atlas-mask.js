// Approximate display perimeter, clockwise from Riwoqe. The towns follow
// sources.limits §1. Keep the four published atlas anchors. This envelope
// only controls relief fading, never labels, measurements or inclusion.
const edgeTowns=[
  [96.60,31.21],[97.18,31.14],[98.58,31.81],[102.22,31.90],researchAreaAnchors[0][2],
  [104.68,32.94],[104.47,31.62],researchAreaAnchors[3][2],[102.76,30.06],
  [103.64,28.23],[103.30,26.41],[103.26,25.56],researchAreaAnchors[2][2],
  [100.52,25.04],[99.17,25.11],researchAreaAnchors[1][2],[97.47,28.66]
];
const maskSize=160;
function metricBounds(points,padding){
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  return [Math.min(...xs)-padding,Math.min(...zs)-padding,
          Math.max(...xs)+padding,Math.max(...zs)+padding];
}
function smoothBand(lo,hi,value){
  const t=clamp((value-lo)/(hi-lo),0,1);
  return t*t*(3-2*t);
}
// Compute signed distance in the atlas projection (km). One coarse field
// covers the full perimeter. A second, local field follows the selected
// curved trace, including the two ends, independently of the current view.
function paintDistance(bytes,channel,points,padding,closed){
  const bounds=metricBounds(points,padding);
  const [west,north,east,south]=bounds;
  const segments=points.slice(closed?0:1).map((b,i)=>{
    const [x,z]=points[closed?(i+points.length-1)%points.length:i];
    const dx=b[0]-x,dz=b[1]-z;
    return {x,z,dx,dz,inverse:1/Math.max(.00001,dx*dx+dz*dz)};
  });
  for(let row=0;row<maskSize;row++){
    const z=north+(south-north)*(row+.5)/maskSize;
    for(let col=0;col<maskSize;col++){
      const x=west+(east-west)*(col+.5)/maskSize;
      let inside=false,best=padding*padding;
      for(const s of segments){
        const u=x-s.x,v=z-s.z;
        if(closed&&(s.z>z)!==(s.z+s.dz>z)&&u<s.dx*v/s.dz) inside=!inside;
        const t=clamp((u*s.dx+v*s.dz)*s.inverse,0,1);
        const a=u-t*s.dx,b=v-t*s.dz;
        best=Math.min(best,a*a+b*b);
      }
      const km=Math.sqrt(best);
      const i=(row*maskSize+col)*4+channel;
      bytes[i]=Math.round(255*(closed?smoothBand(-93,48,inside?km:-km):1-smoothBand(2,26,km)));
    }
  }
  return bounds;
}
function atlasMaskFor(holder,range){
  if(!holder.mask){
    const bytes=new Uint8Array(maskSize*maskSize*4);
    const bounds=paintDistance(bytes,0,edgeTowns.map(point=>world(...point)),128,true);
    holder.mask={bytes,bounds,ridgeBounds:noClip};
  }
  const mask=holder.mask;
  if(range&&mask.range!==range){
    mask.ridgeBounds=paintDistance(mask.bytes,1,range.trace.map(point=>world(...point)),32,false);
    mask.range=range;
    if(mask.texture) mask.texture.needsUpdate=true;
  }
  return mask;
}
// Canvas fallback samples the same two channels, using their respective bounds.
function flatMaskSample(bytes,channel,bounds,x,z){
  const u=clamp((x-bounds[0])/(bounds[2]-bounds[0])*maskSize-.5,0,maskSize-1);
  const v=clamp((z-bounds[1])/(bounds[3]-bounds[1])*maskSize-.5,0,maskSize-1);
  const col=Math.min(maskSize-2,Math.floor(u)),row=Math.min(maskSize-2,Math.floor(v));
  const i=(row*maskSize+col)*4+channel,j=i+maskSize*4;
  const a=bytes[i]+(u-col)*(bytes[i+4]-bytes[i]),b=bytes[j]+(u-col)*(bytes[j+4]-bytes[j]);
  return (a+(v-row)*(b-a))/255;
}
