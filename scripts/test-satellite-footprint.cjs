// node scripts/test-satellite-footprint.cjs http://127.0.0.1:8936/web/
// Probe production shader functions with the actual streamed catalogue and
// routes. No test hook, synthetic imagery or extra download in the shipped app.
const assert=require('node:assert/strict');
const {launchAtlasBrowser}=require('./atlas-browser.cjs');
const {checkWebArgs,documentHash}=require('./atlas-web.cjs');
const {checkViewport}=require('./check-interaction.cjs');
const base=checkWebArgs(process.argv.slice(2));

// The projected markers and the imagery must use the same ground distances.
// Compare both rectangular orientations against a direct nearest-point scan.
function checkDistances(){
  for(const [w,h,dx,dz] of [[17,8,.1,.14],[7,21,.18,.09]]){
    const sites=[[0,h-1],[w-1,0],[1,3],[4,2],[4,5]];
    const grid=new Float32Array(w*h).fill(1);
    for(const [x,z] of sites) grid[z*w+x]=0;
    surveyDistances(grid,w,h,dx,dz);
    for(let z=0;z<h;z++) for(let x=0;x<w;x++){
      const expected=Math.min(1,...sites.map(([u,v])=>((u-x)*dx)**2+((v-z)*dz)**2));
      if(Math.abs(grid[z*w+x]-expected)>1e-6) throw Error('Invalid ground distance at '+[x,z]);
    }
  }
}

// Run inside the intercepted atlas.js. Check the live bindings separately
// from the isolated shader probe so that an omitted uniform also fails.
function snapshotMasks(){
  const live=rendererCache.get(canvas);
  const current=live.terrain.get(live.detail.id).material.uniforms;
  return {
    survey:current.surveyMode.value,
    close:current.surveyMask.value===live.detail.footprint?.texture,
    station:current.hasStationMask.value===1&&!!current.stationMask.value,
    core:current.hasCoreMask.value===1&&!!current.coreMask.value
  };
}

function auditFootprints(){
  const failures=[],sheets=[],counts={groups:0,pins:0,context:0,vertices:0,midpoints:0,targets:0,places:0,corePins:0};
  const gl=document.createElement('canvas').getContext('webgl2');
  const program=gl.createProgram();
  function add(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,'#version 300 es\nprecision highp float;\n'+source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  add(gl.VERTEX_SHADER,`
    layout(location=0) in vec2 ground;
    out vec3 model;
    uniform float width;
    void main(){
      model=vec3(ground.x,3.4,ground.y);
      gl_Position=vec4((float(gl_VertexID)+.5)*2./width-1.,0.,0.,1.);
      gl_PointSize=1.;
    }`);
  const weights=terrainFragment.slice(terrainFragment.indexOf('float opticalPatchWeight'),terrainFragment.indexOf('float luma'));
  add(gl.FRAGMENT_SHADER,`
    in vec3 model;
    uniform vec4 bounds;
    uniform sampler2D field;
    uniform float mode,feather,east;
    out vec4 color;
    ${weights}
    void main(){
      float f=min(feather,max(east,(bounds.z-model.x)/1.5));
      color=vec4(localOpticalWeight(bounds,f,field,mode),opticalPatchWeight(model.xz,bounds,f),0.,1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  for(const axis of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,axis,gl.CLAMP_TO_EDGE);
  for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,filter,gl.LINEAR);
  const uniform=name=>gl.getUniformLocation(program,name);
  const sites=new Map();
  function addSite(id,point,kind){
    if(!sites.has(id)) sites.set(id,[]);
    sites.get(id).push(world(...point));
    counts[kind]++;
  }
  for(const [id,g] of Object.entries(landmarkGroups)){
    counts.groups++;
    for(const member of g.members){
      addSite(g.area,groupMemberPoint(member),'pins');
      if(member.area) addSite(member.area,groupMemberPoint(member),'context');
      if(!member.place&&demSource['core-'+member.id]) addSite('core-'+member.id,member.point,'corePins');
    }
    const roads=scenicRoads[id]?.map(part=>part.line)||roadOverlays[id]?.approach||[];
    for(const line of roads.concat([roadOverlays[id]?.old||[]])){
      for(const [i,p] of line.entries()){
        addSite(g.area,p,'vertices');
        if(i) addSite(g.area,p.map((v,k)=>(v+line[i-1][k])/2),'midpoints');
      }
    }
  }
  for(const [id,view] of Object.entries(viewpointRelations)){
    addSite(view.stationArea||view.area,geographicPlaces[id],'targets');
    addSite(view.area,view.point||geographicPlaces[view.target],'targets');
  }
  for(const [id,point] of Object.entries(geographicPlaces)){
    addSite(closeupForPlace[id],point,'places');
    addSite(placeCoreKey(id),point,'corePins');
    const view=viewpointRelations[id];
    if(view?.core){
      addSite(view.core,point,'corePins');
      addSite(view.core,view.point||geographicPlaces[view.target],'corePins');
    }
  }
  for(const [id,points] of sites){
    const asset=satelliteData[id],spec=demSource[id];
    if(!asset||!spec){failures.push(id+' missing layer');continue;}
    const area={...spec,...regularGrid(id,spec)};
    const start=performance.now();
    const field=area.footprint=imageFootprint(area);
    const ms=performance.now()-start;
    const corridor=Boolean(asset.featherKm);
    if(corridor&&!field?.corridor) failures.push(id+' missing corridor');
    const span=Math.min(area.x1-area.x0,area.z1-area.z0);
    const feather=asset.featherKm??(spec.parent?clamp(span*.31,.78,2.55):clamp(span*.285,2.55,22));
    const protectedCount=points.length;
    // At identical distances from a sheet edge we expect the route, but
    // not the unused corners, to stay sharp. A uniform inset fails this.
    const offset=span*.14;
    for(const x of [area.x0+offset,area.x1-offset]) for(const z of [area.z0+offset,area.z1-offset])
      points.push([x,z]);
    for(let i=0;i<=16;i++){
      const x=area.x0+(area.x1-area.x0)*i/16,z=area.z0+(area.z1-area.z0)*i/16;
      points.push([x,area.z0],[x,area.z1],[area.x0,z],[area.x1,z]);
    }
    gl.canvas.width=points.length;gl.canvas.height=1;
    gl.viewport(0,0,points.length,1);
    gl.uniform1f(uniform('width'),points.length);
    gl.uniform1f(uniform('mode'),field?.corridor?-1:Number(!!field));
    gl.uniform1f(uniform('feather'),feather);
    gl.uniform1f(uniform('east'),asset.eastFeatherKm??feather);
    gl.uniform4fv(uniform('bounds'),areaBounds(area));
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,field?.w??1,field?.h??1,0,gl.RGBA,gl.UNSIGNED_BYTE,field?.bytes||new Uint8Array(4));
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points.flat()),gl.STREAM_DRAW);
    gl.drawArrays(gl.POINTS,0,points.length);
    const values=new Uint8Array(4*points.length);
    gl.readPixels(0,0,points.length,1,gl.RGBA,gl.UNSIGNED_BYTE,values);
    const weights=points.map((_,i)=>values[i*4]);
    const min=Math.min(...weights.slice(0,protectedCount));
    const corners=weights.slice(protectedCount,protectedCount+4);
    const unmasked=corners.map((_,i)=>values[(protectedCount+i)*4+1]);
    if(gl.getError()!==gl.NO_ERROR) failures.push(id+' invalid WebGL operation');
    if(min!==255) failures.push([id,'protected weight',min,coords(...points[weights.indexOf(min)])]);
    if(weights.slice(protectedCount+4).some(Boolean)) failures.push(id+' nonzero source boundary');
    if(corridor){
      if(Math.min(...corners)>32||!corners.some((v,i)=>unmasked[i]-v>120))
        failures.push([id,'rectangular extent',unmasked,corners]);
      const weakest=Math.min(...points.slice(0,protectedCount).map(p=>surveyWeight(area,...p)));
      if(weakest<.99999) failures.push([id,'terrain weight',weakest]);
    }
    sheets.push({id,protectedCount,min,unmasked,corners,mask:field?.bytes.length||0,ms:+ms.toFixed(2),corridor,bounds:asset.bounds,step:asset.step});
  }
  const missing=Object.keys(satelliteData).filter(id=>isLocalTile(id)&&!sites.has(id));
  return {counts,sheets,missing,failures};
}

(async()=>{
  const browser=await launchAtlasBrowser();
  try{await checkViewport(browser,1378,async()=>{
    const page=await browser.newPage({viewport:{width:1378,height:930},reducedMotion:'reduce'});
    await page.route('**/tiles/atlas-*.js',async route=>{
      const response=await route.fetch(),source=await response.text();
      const hook='function prepareGroupFlight(){';
      assert.ok(source.includes(hook),'Atlas launch hook missing');
      const probes=[auditFootprints,snapshotMasks,checkDistances].map(fn=>'window.'+fn.name+'='+fn.toString()+';\n').join('');
      await route.fulfill({response,body:source.replace(hook,probes+hook)});
    });
    const response=await page.goto(new URL('#group=road-g350',base).href);
    await page.waitForSelector('#ha-scene > canvas[data-imagery="close-road-g350"][data-regional-imagery="true"]');
    await page.evaluate(()=>window.checkDistances());
    const initial=await page.evaluate(()=>window.snapshotMasks());
    assert.ok(initial.close&&initial.survey===-1,'Visible route is missing its ground mask');
    const report=await page.evaluate(()=>window.auditFootprints());
    console.log(await documentHash(response),report.counts);
    assert.deepEqual(report.missing,[],'Unprobed sheets');
    console.log(report.sheets.reduce((n,s)=>n+s.protectedCount,0),'protected samples,',68*report.sheets.length,'boundary samples');
    for(const sheet of report.sheets.filter(s=>s.corridor||s.id==='close-lugu')) console.log(JSON.stringify(sheet));
    console.log(report.sheets.length,'sheets,',report.sheets.filter(s=>s.mask).length,'local masks,',report.sheets.reduce((n,s)=>n+s.mask,0),'bytes if all visited');
    assert.ok(report.sheets.filter(s=>s.corridor).length>=10,'Missing road or sightline sheet');
    assert.deepEqual(report.failures,[]);
    for(const [hash,selector,mask] of [
      ['#group=lugu-lake','[data-imagery="close-lugu"]','close'],
      ['#place=yuzixi','[data-imagery="close-yala"][data-station-imagery="close-xindu"]','station'],
      ['#place=botanic','[data-core="core-napa"][data-core-weight="1.000"]','core']
    ]){
      await page.goto(new URL(hash,base).href);
      await page.waitForSelector('#ha-scene > canvas'+selector);
      const actual=await page.evaluate(()=>window.snapshotMasks());
      assert.ok(actual[mask],hash+' missing '+mask+' mask');
      console.log(hash,mask,'mask bound');
    }
  },120000)}finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1});
