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
  const uniforms={plate:{value:texture},regionMask:{value:null},maskBounds:{value:null},
    regional:{value:texture},nearProjection:{value:null},nearLift:{value:1},
    visibility:{value:1},lift:{value:1},focus:{value:1}};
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
      uniform sampler2D plate,regionMask,regional;
      uniform vec4 maskBounds;
      uniform float visibility,focus;
      out vec4 result;
      void main(){
        vec2 ll=vec2(60.,0.)+xy*vec2(88.,60.);
        vec2 edge=min(xy,1.-xy);
        float sheet=smoothstep(.002,.127,edge.x)*smoothstep(.003,.112,edge.y);
        float border=length((ll-vec2(104.,32.))/vec2(44.,29.));
        sheet*=1.-smoothstep(.75,1.22,border);
        vec3 paper=vec3(.91,.895,.805);
        vec3 land=texture(plate,xy).rgb;
        vec2 maskUV=(ground-maskBounds.xy)/(maskBounds.zw-maskBounds.xy);
        float wash=texture(regionMask,maskUV).r;
        vec3 shade=mix(land,vec3(dot(land,vec3(.27,.62,.11))),.21)*vec3(.90,.94,.96);
        vec3 accent=land*vec3(1.29,.77,.49)+vec3(.16,.04,.01);
        vec3 zone=mix(shade,accent,wash);
        zone=mix(zone,vec3(1.,.87,.52),.86*(1.-smoothstep(.03,.27,abs(wash-.52))));
        land=mix(land,zone,focus);
        vec3 farColor=mix(paper,land,sheet);
        // Reproject the completed regional drawing at its true terrain
        // coordinates. Fade its edges first as surrounding land enters.
        vec2 uv=arrival.xy/max(.001,arrival.w)*.5+.5;
        vec2 d=abs(uv-.5)*2.;
        // Match the regional paper wash outside the atlas mask, so that
        // the dissolve follows the valleys instead of the viewport sides.
        float outer=(1.-wash)*(1.-smoothstep(.0,.90,visibility));
        farColor=mix(farColor,vec3(.626,.666,.616)+.14*land,outer);
        float rim=length(d*d);
        float feather=smoothstep(0.,max(.001,1.22*sqrt(visibility)),1.-max(d.x,d.y));
        float weight=(1.-visibility)*feather*(1.-smoothstep(.37,1.15,rim)*smoothstep(0.,.15,visibility));
        vec3 local=texture(regional,uv).rgb;
        result=vec4(mix(farColor,local,weight),1.);
      }`
  });
  const graph=new T.Scene();
  graph.add(new T.Mesh(geometry,material));
  const lens=new T.PerspectiveCamera(terrainFov*180/Math.PI,1,1,65000);
  const point=new T.Vector3();
  const [cx,cz]=world(104.3,30);
  function cameraForFrame(view,t,w,h){
    const {camera:near,orbit}=view;
    const start=near.position.clone().sub(orbit.target);
    const distance=start.length();
    const caption=mapIntro.offsetHeight;
    const fit=Math.max(6810*h/w,5890*h/Math.max(h*.65,h-caption))/(2*Math.tan(terrainFov/2));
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
  let cached,projection;
  function release(){
    cached?.dispose();
    cached=projection=null;
    uniforms.regional.value=texture;
  }
  function paint(view,t,w,h){
    const {renderer,camera:near}=view;
    const matrix=near.projectionMatrix.clone().multiply(near.matrixWorldInverse);
    const {width,height}=renderer.domElement;
    if(locked()&&(!projection?.equals(matrix)||cached.image.width!==width||cached.image.height!==height)){
      const ready=mode==='intro'&&!cached;
      release();
      // Framebuffer-sized allocation with no JS-side pixel buffer or readback.
      cached=new T.DataTexture(null,width,height,T.RGBAFormat);
      cached.source.dataReady=false;
      cached.minFilter=cached.magFilter=T.LinearFilter;
      cached.needsUpdate=true;
      if(!ready)renderer.render(view.graph,near);
      renderer.copyFramebufferToTexture(cached);
      projection=matrix;
    }
    uniforms.regional.value=cached||texture;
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
