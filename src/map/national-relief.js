// The national surface shares the atlas coordinates and renderer. At the join
// the two elevation meshes are seen through exactly the same perspective lens.
function nationalSurface(image,samples){
  const width=221,rows=151,position=[],uvs=[],indices=[];
  for(let j=0;j<rows;j++)for(let i=0;i<width;i++){
    const n=j*width+i;
    const [x,z]=world(60+i*.4,60-j*.4);
    position.push(x,samples[n]*.032,z);
    uvs.push((i*8+.5)/1761,1-(j*8+.5)/1201);
    if(i&&j)indices.push(n-width-1,n-1,n,n,n-width,n-width-1);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(position),3));
  geometry.setAttribute('uv',new T.BufferAttribute(new Float32Array(uvs),2));
  geometry.setIndex(indices);
  const texture=new T.Texture(image);
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.needsUpdate=true;
  const overscan=1.75;
  const uniforms={plate:{value:texture},regionMask:{value:null},maskBounds:{value:null},
    surroundings:{value:texture},bounds:{value:areaBounds(getOverviewContext())},
    regional:{value:texture},nearProjection:{value:null},nearLift:{value:1},
    visibility:{value:1},lift:{value:1},focus:{value:1},night:{value:false}};
  const material=new T.RawShaderMaterial({
    uniforms,glslVersion:T.GLSL3,depthWrite:true,
    vertexShader:`
      precision highp float;
      in vec3 position;
      in vec2 uv;
      uniform float lift,nearLift;
      uniform mat4 nearProjection;
      uniform mat4 projectionMatrix,modelViewMatrix;
      out vec2 xy,ground;
      out vec4 arrival;
      void main(){
        xy=uv;
        ground=position.xz;
        arrival=nearProjection*vec4(position.x,position.y*nearLift,position.z,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,position.y*lift,position.z,1.);
      }`,
    fragmentShader:`
      precision highp float;
      in vec2 xy,ground;
      in vec4 arrival;
      uniform sampler2D plate,regionMask,regional,surroundings;
      uniform vec4 maskBounds,bounds;
      uniform float visibility,focus;
      uniform bool night;
      out vec4 result;
      void main(){
        // The plate already follows the land and coast. Match its paper
        // exactly, including the area outside the finite texture.
        vec3 land=texture(plate,xy).rgb;
        if(night)land*=vec3(.165,.333,.518);
        vec2 maskUV=(ground-maskBounds.xy)/(maskBounds.zw-maskBounds.xy);
        float wash=texture(regionMask,maskUV).r;
        vec3 accent=night?land*vec3(1.8,1.1,.57)+vec3(.48,.22,.02)
                         :land*vec3(1.29,.77,.49)+vec3(.16,.04,.01);
        vec3 zone=mix(land,accent,wash);
        zone=mix(zone,vec3(1.,.87,.52),.86*(1.-smoothstep(.03,.27,abs(wash-.52))));
        vec3 farColor=mix(land,zone,focus);
        if(visibility>=1.){result=vec4(farColor,1.);return;}
        // The border belongs to the national plate. Let it recede with
        // that plate, even outside the extent of the regional terrain.
        float outer=(1.-wash)*(1.-smoothstep(.0,.90,visibility));
        vec3 paper=vec3(.626,.666,.616)+.14*mix(vec3(.56,.65,.54),land,smoothstep(.0,.3,visibility));
        if(night)paper=vec3(.067,.161,.255);
        farColor=mix(farColor,paper,outer);

        // Both captures share the same eye. Blend to the country on the
        // wider footprint, beyond the screen edges of the arriving view.
        vec2 p=arrival.xy/max(.001,arrival.w);
        vec4 wide=texture(surroundings,.5+p*(.5/${overscan}));
        vec2 margin=min(ground-bounds.xy,bounds.zw-ground);
        float extent=smoothstep(5.,180.,min(margin.x,margin.y));
        float apron=1.-smoothstep(mix(1.42,.30,smoothstep(0.,.22,visibility)),${overscan}-.05,length(p));
        vec3 nearby=mix(farColor,wide.rgb,extent*apron*wide.a);
        // Only the sampling resolution changes across this inner seam.
        // Restore the native image all the way to its corners on landing.
        vec2 inside=max(vec2(0.),1.-p*p);
        float detail=smoothstep(0.,max(.00001,1.22*sqrt(visibility)),inside.x*inside.y);
        vec3 local=texture(regional,.5+.5*p).rgb;
        result=vec4(mix(mix(nearby,local,detail),farColor,visibility),1.);
      }`
  });
  const graph=new T.Scene();
  graph.add(new T.Mesh(geometry,material));
  const lens=new T.PerspectiveCamera(terrainFov*180/Math.PI,1,1,65000);
  const point=new T.Vector3();
  const [cx,cz]=world(104.3,28.9);
  function cameraForFrame(view,t,w,h){
    const {camera:near,orbit}=view;
    const start=near.position.clone().sub(orbit.target);
    const distance=start.length();
    const caption=mapIntro.offsetHeight;
    const fit=Math.max(6810*h/w,6320*h/Math.max(h*.65,h-caption))/(2*Math.tan(terrainFov/2));
    const radius=distance*(fit/distance)**t;
    const pitch= Math.acos(clamp(start.y/distance,-1,1))*(1-t);
    const yaw=Math.atan2(start.x,start.z)*(1-t);
    // Pan at the speed of the changing footprint. A linear world-space pan
    // would drag the destination sideways fastest when closest to it.
    const shift=fit>distance?(radius-distance)/(fit-distance):t;
    const centre=orbit.target.clone().lerp(point.set(cx,0,cz),shift);
    lens.aspect=w/h;
    lens.near=radius*.03;
    lens.setViewOffset(w,h,0,-caption*t/2,w,h);
    lens.position.set(Math.sin(pitch)*Math.sin(yaw),Math.cos(pitch),Math.sin(pitch)*Math.cos(yaw))
      .multiplyScalar(radius).add(centre);
    lens.lookAt(centre);
    lens.updateMatrixWorld();
    return lens;
  }
  // Keep a GPU-only colour attachment for the short flight. Reproject it
  // onto the 3D relief instead of redrawing the full 616 × 557 mesh per frame.
  let cached,surroundings,projection;
  function release(){
    cached?.dispose();
    surroundings?.dispose();
    cached=surroundings=projection=null;
    uniforms.regional.value=uniforms.surroundings.value=texture;
  }
  function capture(renderer,w,h){
    const frame=new T.DataTexture(null,w,h,T.RGBAFormat);
    frame.source.dataReady=false;
    frame.minFilter=frame.magFilter=T.LinearFilter;
    frame.needsUpdate=true;
    renderer.copyFramebufferToTexture(frame);
    return frame;
  }
  function captureSurroundings(view,width,height){
    const {renderer,camera:near}=view;
    const wide=near.clone();
    for(const i of [0,5,8,9])wide.projectionMatrix.elements[i]/=overscan;
    const tiles=[...view.terrain.values()].filter(tile=>tile.mesh.visible);
    const select=camera=>{
      const planes=terrainClipPlanes(camera,vertical);
      for(const tile of tiles)selectTerrainBlocks(tile,planes);
    };
    // A single low resolution pass on the existing drawing buffer. Never
    // resize the canvas or trade away pixels in the native destination.
    const scale=Math.min(.75,768/Math.max(width,height));
    const w=Math.max(1,Math.floor(width*scale)),h=Math.max(1,Math.floor(height*scale));
    const ratio=renderer.getPixelRatio();
    try{
      select(wide);
      renderer.setViewport(0,0,w/ratio,h/ratio);
      renderer.render(view.graph,wide);
      return capture(renderer,w,h);
    }finally{
      renderer.setViewport(0,0,view.size[0],view.size[1]);
      select(near);
    }
  }
  function paint(view,t,w,h){
    const {renderer,camera:near}=view;
    const matrix=near.projectionMatrix.clone().multiply(near.matrixWorldInverse);
    const {width,height}=renderer.domElement;
    const night=nightTerrain();
    if(locked()&&(uniforms.night.value!==night||!projection?.equals(matrix)||cached.image.width!==width||cached.image.height!==height)){
      const ready=mode==='intro'&&!cached;
      release();
      if(!ready)renderer.render(view.graph,near);
      cached=capture(renderer,width,height);
      surroundings=captureSurroundings(view,width,height);
      projection=matrix;
    }
    uniforms.night.value=night;
    uniforms.regional.value=cached||texture;
    uniforms.surroundings.value=surroundings||texture;
    uniforms.nearProjection.value=matrix;
    uniforms.nearLift.value=vertical;
    uniforms.regionMask.value=view.mask.texture;
    uniforms.maskBounds.value=view.mask.bounds;
    uniforms.visibility.value=fade(.001,.49,t);
    uniforms.focus.value=fade(.48,.90,t);
    uniforms.lift.value=vertical+(10-vertical)*t;
    renderer.render(graph,lens);
    return (lon,lat)=>{
      const [x,z]=world(lon,lat);
      point.set(x,0,z).project(lens);
      return [(point.x+1)*w/2,(1-point.y)*h/2];
    };
  }
  return {cameraForFrame,paint,release};
}
