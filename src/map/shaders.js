const terrainVertex=`
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec2 gradient;
    layout(location=2) in vec3 coreDelta;
    uniform float geometryMix;
    uniform mat4 projectionMatrix;
    uniform mat4 modelViewMatrix;
    uniform float exaggeration;
    out vec3 model;
    out vec2 grad;
    out float depth;
    void main(){
      model=position+vec3(0.0,coreDelta.x*geometryMix,0.0);
      grad=gradient+coreDelta.yz*geometryMix;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(model.x,model.y*exaggeration,model.z,1.0);
      depth=gl_Position.w;
    }`;
const terrainFragment=`
    precision highp float;
    uniform vec4 clipArea;
    uniform vec4 tint;
    uniform float exaggeration;
    uniform lowp sampler2D detailShade;
    uniform float shadeBlend;
    uniform float chapterWash;
    uniform float travelLod;
    uniform float contour;
    uniform float distanceHint;
    uniform float activeHeight;
    uniform float scanMode;
    uniform float softLight;
    uniform lowp sampler2D lighting;
    uniform lowp sampler2D baseLighting;
    uniform lowp sampler2D overviewRelief;
    uniform vec4 ridgeColorBounds;
    uniform vec4 regionalBounds;
    uniform float localBlend;
    uniform lowp sampler2D wideOptical;
    uniform lowp sampler2D baseOptical;
    uniform vec4 wideOpticalBounds;
    uniform vec4 baseOpticalBounds;
    uniform float photoMode;
    uniform vec4 surfaceBounds;
    uniform vec4 closeOpticalBounds;
    uniform sampler2D closeOptical;
    uniform sampler2D stationOptical;
    uniform vec4 stationOpticalBounds;
    uniform float hasStationOptical;
    uniform float hasCloseOptical;
    uniform sampler2D coreOptical;
    uniform vec4 coreOpticalBounds;
    uniform float coreMix;
    uniform float modelScene;
    uniform vec4 focusAxis;
    uniform vec4 focusTone;
    uniform float contextSurface;
    uniform float paperEdge;
    in vec3 model;
    in vec2 grad;
    in float depth;
    out vec4 result;
    vec3 elevation(float h, float slope){
      vec3 valley=vec3(.20,.43,.25);
      vec3 meadow=vec3(.55,.66,.35);
      vec3 upland=vec3(.76,.71,.47);
      vec3 tawny=vec3(.65,.48,.33);
      vec3 face=vec3(.43,.31,.24);
      vec3 frost=vec3(.94,.95,.94);
      vec3 c=mix(valley,meadow,smoothstep(.42,2.52,h));
      c=mix(c,upland,smoothstep(2.05,3.65,h));
      c=mix(c,tawny,smoothstep(3.55,4.78,h));
      c=mix(c,face,smoothstep(3.02,5.15,h)*smoothstep(.115,.7,slope)*.76);
      return mix(c,frost,smoothstep(4.80+slope*.30,5.70+slope*.36,h));
    }
    // Use world-space footprints for every image tier. We never stretch the
    // edge texels, and we leave the interior of each lens at native detail.
    float opticalPatchWeight(vec2 point,vec4 bounds,float feather){
      vec2 halfSize=(bounds.zw-bounds.xy)*.5;
      vec2 offset=point-(bounds.xy+halfSize);
      vec2 margin=halfSize-abs(offset);
      float edge=min(margin.x,margin.y);
      if(edge<=0.0) return 0.0;
      float radius=min(halfSize.x,halfSize.y)*.67;
      vec2 corner=abs(offset)-(halfSize-vec2(radius));
      float rounded=radius-length(max(corner,0.0))-min(max(corner.x,corner.y),0.0);
      // Even the largest negative edge perturbation is only 1.49 * .17.
      if(rounded>=1.26*feather && edge>=feather) return 1.0;
      float n=sin(dot(offset,vec2(.73,.51))/feather*4.7)
        +.49*sin(dot(offset,vec2(-.43,.89))/feather*8.6);
      return smoothstep(0.0,feather,rounded+n*feather*.17)*smoothstep(0.0,feather*.38,edge);
    }
    float luma(vec3 color){return dot(color,vec3(.2126,.7152,.0722));}
    float imageryFeather(vec4 bounds,float proportion,float minimum,float maximum){
      vec2 span=bounds.zw-bounds.xy;
      return clamp(min(span.x,span.y)*proportion,minimum,maximum);
    }
    vec3 opticalLowPass(sampler2D imagery,vec2 uv,vec4 bounds,float span){
      vec2 resolution=vec2(textureSize(imagery,0))/(bounds.zw-bounds.xy);
      return textureLod(imagery,uv,max(0.0,log2(span*max(resolution.x,resolution.y)))).rgb;
    }
    vec3 blendOpticalPatch(vec3 underlay,inout vec3 coarse,sampler2D imagery,
                           vec2 point,vec4 bounds,float feather,float amount,inout float coverage,
                           bool covered){
      vec2 uv=(point-bounds.xy)/(bounds.zw-bounds.xy);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      // Evaluate derivatives in uniform control flow, including at a seam.
      if(covered) return underlay;
      float weight=opticalPatchWeight(point,bounds,feather);
      if(weight==0.0||amount<=0.0) return underlay;
      float edge=1.0-weight;
      vec3 detail;
      if(travelLod>0.5){
        // Select a trilinear mip from the projected pixel footprint. Keep
        // the full mesh, source imagery, seam grading and canvas resolution.
        vec2 texels=vec2(textureSize(imagery,0));
        float span=max(length(dx*texels),length(dy*texels));
        detail=textureLod(imagery,uv,log2(max(span,.001))+.85*edge).rgb;
      }else{
        detail=textureGrad(imagery,uv,dx*exp2(.85*edge),dy*exp2(.85*edge)).rgb;
      }
      // In the overlap, match the coarse colour of both co-registered views.
      // Low-pass correction is gradually removed before the full-detail centre.
      vec3 low=opticalLowPass(imagery,uv,bounds,clamp(feather*.13,.24,2.8));
      // Fully covered pixels depend only on this image. Avoid tiny differences
      // in mix/pow rounding when hidden backdrop samples have been skipped.
      if(weight==1.0&&amount==1.0){
        coarse=low;
        coverage=1.0;
        return detail;
      }
      float correction=(1.0-smoothstep(.43,.98,weight))*.84*coverage;
      float difference=abs(luma(low)-luma(coarse));
      vec3 adjusted=detail+clamp(coarse-low,vec3(-.53),vec3(.53))*correction;
      // Suppress cloud/exposure contours at the patch edge, not at the centre.
      float splice=mix(weight,pow(weight,1.9),smoothstep(.10,.57,difference)*coverage)*amount;
      coarse=mix(coarse,low,splice);
      coverage=mix(coverage,1.0,splice);
      return mix(underlay,clamp(adjusted,0.0,1.0),splice);
    }
    void main(){
      if(tint.a>0.0){result=tint;return;}
      if(model.x>clipArea.x&&model.x<clipArea.z&&model.z>clipArea.y&&model.z<clipArea.w) discard;
      vec2 uv=clamp((model.xz-surfaceBounds.xy)/(surfaceBounds.zw-surfaceBounds.xy),.001,.999);
      vec3 modelColor=vec3(0.0);
      if(modelScene>0.0){
        vec2 local=(model.xz-ridgeColorBounds.xy)/(ridgeColorBounds.zw-ridgeColorBounds.xy);
        vec2 edge=min(local,1.0-local);
        float regionalMask=smoothstep(0.0,.057,min(edge.x,edge.y));
        vec2 cells=vec2(textureSize(overviewRelief,0));
        vec4 relief=texture(overviewRelief,(clamp(local,0.0,1.0)*(cells-1.0)+.5)/cells);
        float coverage=max(relief.r,max(relief.g,relief.b));
        vec3 rangeColor=relief.rgb/max(coverage,.001);
        float rangeWeight=smoothstep(.06,.68,coverage*regionalMask);
        if(focusTone.a>0.0){
          vec3 hue=focusTone.rgb/max(focusTone.r,max(focusTone.g,focusTone.b));
          rangeWeight*=mix(1.0,.39,smoothstep(.10,.25,distance(hue,rangeColor)));
        }
        // Elevation sets the paper colour. Warm NW light and cool reflected
        // light retain relief even where the seven range washes overlap.
        vec3 normal=normalize(vec3(-grad.x*exaggeration,1.0,-grad.y*exaggeration));
        vec3 light=normalize(vec3(-.80,.57,-.53));
        float sun=dot(normal,light);
        float crest=regionalMask*(relief.a-.49);
        vec3 paper=mix(vec3(.105,.260,.252),vec3(.30,.45,.38),smoothstep(.2,2.7,model.y));
        paper=mix(paper,vec3(.575,.618,.509),smoothstep(2.3,3.95,model.y));
        paper=mix(paper,vec3(.765,.704,.609),smoothstep(3.8,4.8,model.y));
        float alpine=smoothstep(4.65,5.65,model.y);
        paper=mix(paper,vec3(.975,.956,.86),alpine);
        vec3 pigment=mix(rangeColor,vec3(luma(rangeColor)),.21);
        float wash=rangeWeight*(focusTone.a>0.0?.69:.43)*(1.0-.78*alpine);
        wash*=mix(1.0,.18,chapterWash);
        vec3 base=mix(paper,pigment,wash);
        float shade=smoothstep(-.58,.85,sun);
        vec3 shadow=base*vec3(.47,.57,.62)+vec3(.025,.045,.054);
        vec3 lit=base*vec3(1.095,1.07,1.015)+vec3(.047,.04,.037);
        modelColor=mix(shadow,lit,shade)+crest*vec3(.235,.225,.19);
        // Retire the contour at scales too small to distinguish adjacent lines.
        float contourZ=model.y*.8;
        float footprint=max(.002,fwidth(contourZ));
        float ink=1.0-smoothstep(.0,footprint*.95,abs(fract(contourZ+.5)-.5));
        ink*=(1.0-smoothstep(.09,.29,footprint))*smoothstep(.3,1.2,model.y);
        modelColor=mix(modelColor,vec3(.16,.24,.195),.13*ink);
        modelColor=mix(vec3(.10,.245,.26),modelColor,smoothstep(.01,.12,model.y));
        if(shadeBlend>0.0){
          vec2 size=vec2(textureSize(detailShade,0));
          float rock=texture(detailShade,(clamp(local,0.0,1.0)*(size-1.0)+.5)/size).r-.502;
          float reliefWeight=shadeBlend*regionalMask;
          modelColor+=rock*reliefWeight*vec3(.49,.452,.393);
        }
        if(modelScene>=1.0){result=vec4(modelColor,1.0);return;}
      }
      vec2 baseUV=clamp((model.xz-regionalBounds.xy)/(regionalBounds.zw-regionalBounds.xy),.001,.999);
      vec2 coverage=min(model.xz-regionalBounds.xy,regionalBounds.zw-model.xz);
      float regionalCoverage=smoothstep(0.0,31.0,min(coverage.x,coverage.y));
      vec3 terrain=localBlend<-.5?texture(baseLighting,baseUV).rgb:texture(lighting,uv).rgb;
      if(contextSurface>.5) terrain=mix(vec3(0.0,0.0,.5),terrain,regionalCoverage);
      if(localBlend>.5){
        vec2 distanceToEdge=min(model.xz-surfaceBounds.xy,surfaceBounds.zw-model.xz);
        float edge=smoothstep(.15,3.2,min(distanceToEdge.x,distanceToEdge.y));
        terrain=mix(texture(baseLighting,baseUV).rgb,terrain,edge);
      }
      float slope=length(grad);
      vec3 n=normalize(vec3(-grad.x*exaggeration,1.0,-grad.y*exaggeration));
      vec3 key=normalize(mix(vec3(-.63,.51,-.57),vec3(-.40,.84,-.36),softLight));
      float sun=max(0.0,dot(n,key));
      float angle=key.y/max(.01,length(key.xz));
      float horizon=tan(terrain.r*1.19)*exaggeration;
      float visibility=1.0-smoothstep(angle-mix(.09,.17,softLight),angle+mix(.19,.32,softLight),horizon);
      float fill=max(0.0,dot(n,normalize(vec3(.5,.65,.45))))*.16;
      float occlusion=1.0-terrain.g*mix(.64,.35,softLight);
      float ridges=mix(.87,1.12,terrain.b);
      float lightingAmount=(mix(.41,.61,softLight)+sun*visibility*mix(.78,.54,softLight)+fill)*occlusion*ridges;
      vec3 color=elevation(model.y,slope)*lightingAmount;
      color+=vec3(.026,.045,.066)*(1.0-visibility)*(1.0-softLight*.55);
      vec3 peripheral=mix(vec3(.13,.23,.28),vec3(.37,.43,.45),smoothstep(.25,5.4,model.y))*(.67+.47*sun);
      if(contextSurface>.5) color=mix(peripheral,color,regionalCoverage);
      if(photoMode>.5&&scanMode<.5){
        vec3 normal=normalize(vec3(-grad.x*min(exaggeration,3.3),1.0,-grad.y*min(exaggeration,3.3)));
        float sun=max(0.0,dot(normal,normalize(vec3(-.77,.49,-.36))));
        float reliefLight=.66+.48*sun;
        vec3 reliefTint=mix(vec3(.013,.025,.032),vec3(.033,.025,.014),sun);
        // Uncovered geography is still opaque relief, never an extended edge texel.
        vec3 natural=clamp((color-reliefTint)/reliefLight,0.0,1.0);
        vec3 coarse=natural;
        float coverage=0.0;
        float closeFeather=imageryFeather(closeOpticalBounds,.29,3.1,12.0);
        bool covered=hasCloseOptical==1.0&&opticalPatchWeight(model.xz,closeOpticalBounds,closeFeather)==1.0;
        if(wideOpticalBounds.z>wideOpticalBounds.x){
          natural=blendOpticalPatch(natural,coarse,wideOptical,model.xz,wideOpticalBounds,
            imageryFeather(wideOpticalBounds,.08,40.0,150.0),1.0,coverage,covered);
        }
        if(photoMode>1.5){
          natural=blendOpticalPatch(natural,coarse,baseOptical,model.xz,baseOpticalBounds,
            imageryFeather(baseOpticalBounds,.16,55.0,135.0),1.0,coverage,covered);
        }
        if(hasStationOptical>0.0){
          natural=blendOpticalPatch(natural,coarse,stationOptical,model.xz,stationOpticalBounds,
            imageryFeather(stationOpticalBounds,.29,3.1,12.0),hasStationOptical,coverage,covered);
        }
        if(hasCloseOptical>0.0){
          natural=blendOpticalPatch(natural,coarse,closeOptical,model.xz,closeOpticalBounds,
            closeFeather,hasCloseOptical,coverage,false);
        }
        if(coreMix>0.0){
          natural=blendOpticalPatch(natural,coarse,coreOptical,model.xz,coreOpticalBounds,
            imageryFeather(coreOpticalBounds,.31,.78,2.55),coreMix,coverage,false);
        }
        vec3 graded=mix(natural,vec3(luma(natural)),.09*coverage);
        color=graded*reliefLight+reliefTint;
      }
      if(paperEdge>.5&&scanMode<.5&&photoMode<.5){
        float border=min(min(uv.x,1.0-uv.x),min(uv.y,1.0-uv.y));
        float strength=smoothstep(0.0,.062,border);
        vec3 paper=vec3(.92,.885,.808)*mix(.82,1.03,occlusion*(.45+.55*sun));
        color=mix(paper,color,strength);
      }
      if(scanMode>0.5){
        float level=model.y/.22;
        float width=clamp(fwidth(level)*.72,.01,.20);
        float line=1.0-smoothstep(width,width*2.65,abs(fract(level+.5)-.5));
        vec3 bathy=mix(vec3(.08,.20,.32),vec3(.32,.68,.65),smoothstep(.5,5.8,model.y));
        color=bathy*(.56+.61*sun*(.5+.5*visibility))+line*vec3(.11,.32,.27)*occlusion;
      }
      if(contour>0.0){
        float level=model.y/contour;
        float width=clamp(fwidth(level)*.8,.009,.25);
        float line=1.0-smoothstep(width,width*2.4,abs(fract(level+.5)-.5));
        color=mix(color,vec3(.85,.91,.86),line*.32);
      }
      if(activeHeight>0.0){
        float band=1.0-smoothstep(.055,.13,abs(model.y-activeHeight));
        color=mix(color,vec3(.96,.71,.42),band*.78);
      }
      if(focusTone.a>0.0){
        vec2 axis=focusAxis.zw-focusAxis.xy;
        vec2 offset=model.xz-focusAxis.xy;
        float t=clamp(dot(offset,axis)/max(dot(axis,axis),.001),0.0,1.0);
        float distanceToAxis=length(offset-t*axis);
        float attention=1.0-smoothstep(21.0,173.0,distanceToAxis);
        float luma=dot(color,vec3(.2126,.7152,.0722));
        color=mix(mix(vec3(luma),color,.80)*.89,color,attention);
        color=mix(color,focusTone.rgb*(.55+.49*luma),attention*.065);
      }
      float haze=clamp((depth/distanceHint-.65)*.28,0.0,.38);
      vec3 mist=scanMode>.5?vec3(.29,.46,.49):(photoMode>.5?vec3(.42,.51,.55):vec3(.71,.67,.575));
      color=mix(color,mist,haze*(photoMode>.5?.45:.61));
      result=vec4(mix(color,modelColor,modelScene),1.0);
    }`;
