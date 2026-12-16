/* @include-line data/vectors/provincial-boundaries.js */

// Depth-tested so a hidden slope stays hidden. Expand in CSS pixels, not
// WebGL lineWidth (typically one device pixel) or terrain kilometres.
function updateProvinceLayer(view,detail,blend,exaggeration,distance){
  const visible=blend>.015;
  if(!view.provinceLayer&&!visible) return 0;
  if(!view.provinceLayer){
    const layer=new T.Group();
    const material=new T.RawShaderMaterial({
      glslVersion:T.GLSL3,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
      uniforms:{atlasMask:{value:view.mask.texture},maskBounds:{value:view.mask.bounds},
        strength:{value:0},bounds:{value:areaBounds(region)},viewport:{value:new Float32Array([1,1])},dashSpan:{value:9}},
      vertexShader:`
        precision highp float;
        uniform mat4 modelViewMatrix, projectionMatrix;
        uniform vec2 viewport;
        in vec3 position, behind, ahead;
        in float chainDistance, ribbonSide;
        out float walk, across;
        out vec2 mapPoint;
        vec2 screen(vec4 point){return point.xy/max(point.w,.001)*viewport*.5;}
        void main(){
          walk=chainDistance;
          across=ribbonSide;
          mapPoint=position.xz;
          vec4 point=projectionMatrix*modelViewMatrix*vec4(position,1.);
          vec4 first=projectionMatrix*modelViewMatrix*vec4(behind,1.);
          vec4 last=projectionMatrix*modelViewMatrix*vec4(ahead,1.);
          vec2 tangent=screen(last.w>.001?last:point)-screen(first.w>.001?first:point);
          vec2 normal=vec2(-tangent.y,tangent.x)/max(length(tangent),.001);
          point.xy+=normal*ribbonSide*3.5/viewport*point.w;
          // Small depth offset to clear the terrain's polygon offset, not a
          // screen overlay: terrain between the camera and line still occludes it.
          point.z-=point.w*.0000011;
          gl_Position=point;
        }
      `,
      fragmentShader:`
        precision highp float;
        uniform float strength, dashSpan;
        uniform vec4 bounds, maskBounds;
        uniform sampler2D atlasMask;
        in float walk, across;
        in vec2 mapPoint;
        out vec4 result;
        void main(){
          float pixel=fwidth(walk)/dashSpan;
          float phase=fract(walk/dashSpan+.12);
          float feather=clamp(pixel*.5,.025,.19);
          float dash=smoothstep(0.,feather,phase)*(1.-smoothstep(.66-feather,.66,phase));
          // Subpixel dashes are averaged, not alternately shown and dropped.
          dash=mix(dash,.58,smoothstep(.24,.78,pixel));
          float outer=1.-smoothstep(.70,1.,abs(across));
          float inner=(1.-smoothstep(.29,.63,abs(across)))*dash;
          vec2 distanceFromEdge=min(mapPoint-bounds.xy,bounds.zw-mapPoint);
          float crop=smoothstep(0.,10.,min(distanceFromEdge.x,distanceFromEdge.y));
          float zone=texture(atlasMask,(mapPoint-maskBounds.xy)/(maskBounds.zw-maskBounds.xy)).r;
          result=vec4(mix(vec3(.15,.19,.17),vec3(.87,.83,.72),inner*.99),
            strength*crop*zone*max(.47*outer,.91*inner));
        }
      `
    });
    view.graph.add(layer);
    view.provinceLayer={layer,material,area:null};
  }
  const entry=view.provinceLayer;
  entry.layer.visible=visible;
  if(!visible) return 0;
  if(entry.area!==detail){
    for(const item of [...entry.layer.children]){
      item.geometry.dispose();
      entry.layer.remove(item);
    }
    const context=getOverviewContext();
    for(const path of provincialBoundaries.paths){
      const pathSamples=[];
      let distance=0,previous=null;
      function sample(x,z){
        if(previous) distance+=Math.hypot(x-previous[0],z-previous[1]);
        const onDetail=detail!==region&&inArea(detail,x,z)&&
          Math.min(x-detail.x0,detail.x1-x,z-detail.z0,detail.z1-z)>.22;
        const height=onDetail?triangleHeight(detail,x,z)*.001:overviewVectorHeight(context,x,z);
        pathSamples.push([x,height+.105,z,distance]);
        previous=[x,z];
      }
      for(let i=1;i<path.length;i++){
        const [x,z]=world(...path[i-1]),[nextX,nextZ]=world(...path[i]);
        const steps=Math.max(1,Math.ceil(Math.hypot(nextX-x,nextZ-z)/.75));
        for(let j=0;j<steps;j++) sample(x+(nextX-x)*j/steps,z+(nextZ-z)*j/steps);
      }
      sample(...world(...path.at(-1)));
      const position=[],behind=[],ahead=[],chain=[],side=[],faces=[];
      pathSamples.forEach(([x,y,z,walk],i)=>{
        const first=pathSamples[Math.max(0,i-1)],last=pathSamples[Math.min(i+1,pathSamples.length-1)];
        for(const edge of [-1,1]){
          position.push(x,y,z);
          behind.push(first[0],first[1],first[2]);ahead.push(last[0],last[1],last[2]);
          chain.push(walk);side.push(edge);
        }
        if(i){const v=i*2;faces.push(v-2,v-1,v,v-1,v+1,v);}
      });
      const geometry=new T.BufferGeometry();
      for(const [name,values] of Object.entries({position,behind,ahead,chainDistance:chain,ribbonSide:side})){
        geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(values),name==='chainDistance'||name==='ribbonSide'?1:3));
      }
      geometry.setIndex(faces);
      const ribbon=new T.Mesh(geometry,entry.material);
      ribbon.renderOrder=1;
      entry.layer.add(ribbon);
    }
    entry.area=detail;
  }
  entry.layer.scale.y=exaggeration;
  const {uniforms}=entry.material;
  uniforms.strength.value=.93*blend;
  uniforms.viewport.value[0]=view.size[0];
  uniforms.viewport.value[1]=view.size[1];
  uniforms.dashSpan.value=clamp(9*2*distance*Math.tan(view.camera.fov*Math.PI/360)/view.size[1],.18,19);
  return entry.layer.children.length;
}

function drawFlatProvinceLayer(ctx,area,x,y,w,h,scale,mask){
  ctx.save();
  ctx.beginPath();
  ctx.rect(x,y,w,h);
  ctx.clip();
  ctx.beginPath();
  for(const path of provincialBoundaries.paths){
    for(const [i,point] of path.entries()){
      const [gx,gz]=world(...point);
      const px=x+w*(gx-area.x0)/(area.x1-area.x0);
      const py=y+h*(gz-area.z0)/(area.z1-area.z0);
      if(i) ctx.lineTo(px,py);else ctx.moveTo(px,py);
    }
  }
  ctx.lineJoin='round';
  ctx.lineWidth=3*scale;
  ctx.strokeStyle='rgba(36,46,41,.55)';
  ctx.stroke();
  ctx.lineWidth=1.65*scale;
  ctx.strokeStyle='rgba(225,216,188,.89)';
  ctx.setLineDash([6*scale,3*scale]);
  ctx.stroke();
  if(!mask.alpha){
    const alpha=mask.alpha=document.createElement('canvas');
    alpha.width=alpha.height=maskSize;
    const dest=alpha.getContext('2d'),image=dest.createImageData(maskSize,maskSize);
    for(let i=0;i<image.data.length;i+=4) image.data[i+3]=mask.bytes[i];
    dest.putImageData(image,0,0);
  }
  const [x0,z0,x1,z1]=mask.bounds;
  const sx=w/(area.x1-area.x0),sy=h/(area.z1-area.z0);
  ctx.globalCompositeOperation='destination-in';
  ctx.drawImage(mask.alpha,x+(x0-area.x0)*sx,y+(z0-area.z0)*sy,(x1-x0)*sx,(z1-z0)*sy);
  ctx.restore();
}
