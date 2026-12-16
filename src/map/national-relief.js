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
    visibility:{value:1},lift:{value:1},focus:{value:1}};
  const material=new T.RawShaderMaterial({
    uniforms,glslVersion:T.GLSL3,transparent:true,side:T.DoubleSide,depthWrite:false,
    vertexShader:`
      precision highp float;
      in vec3 position;
      in vec2 uv;
      uniform float lift;
      uniform mat4 projectionMatrix,modelViewMatrix;
      out vec2 xy,ground;
      void main(){
        xy=uv;
        ground=position.xz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,position.y*lift,position.z,1.);
      }`,
    fragmentShader:`
      precision highp float;
      in vec2 xy,ground;
      uniform sampler2D plate,regionMask;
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
        result=vec4(mix(paper,land,sheet),visibility);
      }`
  });
  const graph=new T.Scene();
  graph.add(new T.Mesh(geometry,material));
  const lens=new T.PerspectiveCamera(terrainFov*180/Math.PI,1,1,65000);
  const point=new T.Vector3();
  const [cx,cz]=world(104.3,30);
  return function paint(view,t,w,h){
    const {renderer,camera:near,orbit}=view;
    const start=near.position.clone().sub(orbit.target);
    const distance=start.length();
    const caption=mapIntro.offsetHeight;
    const fit=Math.max(6810*h/w,5890*h/Math.max(h*.65,h-caption))/(2*Math.tan(terrainFov/2));
    const radius=distance*(fit/distance)**t;
    const pitch= Math.acos(clamp(start.y/distance,-1,1))*(1-t);
    const yaw=Math.atan2(start.x,start.z)*(1-t);
    const centre=orbit.target.clone().lerp(point.set(cx,0,cz),t);
    lens.aspect=w/h;
    lens.near=radius*.03;
    lens.setViewOffset(w,h,0,-caption*t/2,w,h);
    lens.position.set(Math.sin(pitch)*Math.sin(yaw),Math.cos(pitch),Math.sin(pitch)*Math.cos(yaw))
      .multiplyScalar(radius).add(centre);
    lens.lookAt(centre);
    lens.updateMatrixWorld();
    const mix=fade(.015,.22,t);
    uniforms.regionMask.value=view.mask.texture;
    uniforms.maskBounds.value=view.mask.bounds;
    uniforms.visibility.value=mix;
    uniforms.focus.value=fade(.50,.93,t);
    uniforms.lift.value=vertical+(10-vertical)*t;
    const auto=renderer.autoClear;
    if(mix<1){
      renderer.render(view.graph,lens);
      renderer.autoClear=false;
      renderer.clearDepth();
    }
    try{renderer.render(graph,lens)}finally{renderer.autoClear=auto}
    return (lon,lat)=>{
      const [x,z]=world(lon,lat);
      point.set(x,0,z).project(lens);
      return [(point.x+1)*w/2,(1-point.y)*h/2];
    };
  };
}
