// Full-resolution terrain, batched in small rectangles. Include both ends of
// the HD height blend and all extra boundary vertices in each bounding box.
function terrainBlock(vertices,deltas,stride,left,top,right,bottom,extra,end,start,count){
  let low=Infinity,high=-Infinity;
  function height(i){
    const y=vertices[i*5+1],raised=deltas?y+deltas[i*3]:y;
    low=Math.min(low,y,raised);
    high=Math.max(high,y,raised);
  }
  for(let row=top;row<=bottom;row++){
    for(let i=row*stride+left,last=row*stride+right;i<=last;i++) height(i);
  }
  for(let i=extra;i<end;i++) height(i);
  const a=(top*stride+left)*5,b=(bottom*stride+right)*5;
  // Five metres of slack also cover float rounding near shared tile edges.
  return {start,count,x0:vertices[a]-.005,x1:vertices[b]+.005,
    z0:vertices[a+2]-.005,z1:vertices[b+2]+.005,y0:low-.005,y1:high+.005};
}

function terrainClipPlanes(camera,exaggeration){
  const m=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements;
  const planes=[];
  // WebGL's homogeneous clip inequalities are w +/- x,y,z >= 0.
  for(let axis=0;axis<3;axis++) for(const sign of [-1,1]){
    planes.push({x:m[3]+sign*m[axis],y:(m[7]+sign*m[axis+4])*exaggeration,
      z:m[11]+sign*m[axis+8],w:m[15]+sign*m[axis+12]});
  }
  return planes;
}

function selectTerrainBlocks(tile,planes){
  const geometry=tile.mesh.geometry;
  geometry.clearGroups();
  let run;
  blocks:for(const b of tile.blocks){
    // Leave overlap between terrain layers to the existing per-pixel shader.
    for(const p of planes){
      // Cull only when the box's furthest corner misses the same plane.
      if(p.x*(p.x<0?b.x0:b.x1)+p.y*(p.y<0?b.y0:b.y1)+p.z*(p.z<0?b.z0:b.z1)+p.w<0) continue blocks;
    }
    if(run&&run.start+run.count===b.start) run.count+=b.count;
    else{
      geometry.addGroup(b.start,b.count,0);
      run=geometry.groups.at(-1);
    }
  }
  tile.mesh.visible=Boolean(run);
}
