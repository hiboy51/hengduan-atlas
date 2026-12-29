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
    uniform highp sampler2D detailShade;
    uniform float shadeBlend;
    uniform float localRelief;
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
    uniform sampler2D rimOptical;
    uniform vec4 rimBounds;
    uniform float rimMix;
    uniform float rimFeather;
    uniform float photoMode;
    uniform vec4 surfaceBounds;
    uniform vec4 closeOpticalBounds;
    uniform sampler2D closeOptical;
    uniform sampler2D stationOptical;
    uniform vec4 stationOpticalBounds;
    uniform float hasStationOptical;
    uniform lowp sampler2D stationMask;
    uniform float hasStationMask;
    uniform lowp sampler2D surveyMask;
    uniform float surveyMode;
    uniform lowp sampler2D coreMask;
    uniform float hasCoreMask;
    uniform vec2 closeLimit;
    uniform float coreLimit;
    uniform float hasCloseOptical;
    uniform sampler2D coreOptical;
    uniform vec4 coreOpticalBounds;
    uniform float coreMix;
    uniform float modelScene;
    uniform bool night;
    uniform lowp sampler2D atlasMask;
    uniform vec4 maskBounds;
    uniform vec4 ridgeBounds;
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
      // Phase is fixed to the ground, including during camera turns. Combine
      // the two side fades continuously instead of switching at the diagonal.
      if(edge>=1.38*feather) return 1.0;
      vec2 p=offset/feather;
      vec2 drift=.14*sin(vec2(2.2*p.y+1.1*p.x,2.6*p.x-.8*p.y))
        +.08*sin(vec2(4.6*p.y-2.1*p.x,5.3*p.x+2.8*p.y));
      float relief=.12*sin(model.y*3.4+p.x-p.y);
      vec2 width=feather*(1.04+drift+vec2(relief,-relief));
      vec2 sides=smoothstep(vec2(0.),width,margin);
      return sides.x*sides.y;
    }
    float localOpticalWeight(vec4 bounds,float feather,sampler2D mask,float mode){
      float base=opticalPatchWeight(model.xz,bounds,feather);
      if(mode==0.0||(mode>0.0&&base==1.0)||(mode<0.0&&base==0.0)) return base;
      vec2 size=vec2(textureSize(mask,0));
      vec2 point=(model.xz-bounds.xy)/(bounds.zw-bounds.xy);
      float w=textureLod(mask,(point*(size-1.)+.5)/size,0.0).r;
      // Break up the mid-transition along slopes without changing full
      // detail at a road or the zero-coverage ring around the source.
      w+=w*(1.-w)*.34*sin(3.4*model.y+model.x*.19-model.z*.28);
      return mode<0.?min(base,w):max(base,w);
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
                           vec2 point,vec4 bounds,float feather,float parentStep,float amount,inout float coverage,float weight,
                           bool covered){
      vec2 uv=(point-bounds.xy)/(bounds.zw-bounds.xy);
      vec2 dx=dFdx(uv),dy=dFdy(uv);
      // Evaluate derivatives in uniform control flow, including at a seam.
      if(covered) return underlay;
      if(weight<0.0) weight=opticalPatchWeight(point,bounds,feather);
      if(weight==0.0||amount<=0.0) return underlay;
      // Zoom cannot recover the missing spatial frequencies of the coarser
      // image. Converge on its ground resolution before the colour dissolves.
      vec2 texels=vec2(textureSize(imagery,0));
      float stepKm=(bounds.z-bounds.x)/texels.x;
      float gap=clamp(log2(max(1.0,parentStep/stepKm)),0.,5.5);
      float edge=1.0-weight;
      float lod=gap*edge*sqrt(edge);
      float span=max(.001,max(length(dx*texels),length(dy*texels)));
      vec3 detail;
      if(travelLod>0.5){
        detail=textureLod(imagery,uv,max(log2(span),lod)).rgb;
      }else{
        float filterScale=max(1.,exp2(lod)/max(1.,span));
        detail=textureGrad(imagery,uv,dx*filterScale,dy*filterScale).rgb;
      }
      vec3 low=opticalLowPass(imagery,uv,bounds,clamp(feather*.16,.24,2.8));
      if(weight==1.0&&amount==1.0){
        coarse=low;
        coverage=1.0;
        return detail;
      }
      // Keep colour and sharpness on different ramps. A narrow contrast
      // correction in the middle of a feather reads as a second border.
      vec3 shift=clamp(coarse-low,vec3(-.42),vec3(.42));
      vec3 adjusted=detail+shift*(.48*edge*coverage);
      float splice=weight*amount;
      coarse=mix(coarse,low,splice);
      coverage=mix(coverage,1.0,splice);
      return mix(underlay,clamp(adjusted,0.0,1.0),splice);
    }
    void main(){
      if(tint.a>0.0){result=tint;return;}
      // Discard covers all MSAA samples, even if the child's first row
      // covers only one corner of this pixel. Leave those pixels backed.
      if(clipArea.z>clipArea.x){
        vec2 inside=min(model.xz-clipArea.xy,clipArea.zw-model.xz);
        if(all(greaterThan(inside,.65*fwidth(model.xz)))) discard;
      }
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
        // The study area sets the visible edge. Texture bounds only guard
        // against sampling stretched edge texels on the neighbouring mesh.
        float zone=texture(atlasMask,(model.xz-maskBounds.xy)/(maskBounds.zw-maskBounds.xy)).r;
        // A local reach uses the fine DEM's own slopes, fading back to the
        // regional tint at the edge of the inset.
        vec2 inset=min(uv,1.-uv);
        float detail=localRelief*smoothstep(0.,.12,min(inset.x,inset.y));
        zone=max(zone,detail);
        float spine=0.,selected=0.;
        if(focusTone.a>0.0){
          vec3 hue=focusTone.rgb/max(focusTone.r,max(focusTone.g,focusTone.b));
          float own=1.-smoothstep(.045,.144,distance(hue,rangeColor));
          spine=texture(atlasMask,(model.xz-ridgeBounds.xy)/(ridgeBounds.zw-ridgeBounds.xy)).g;
          selected=max(own*rangeWeight,spine*.86);
          zone=max(zone,selected*focusTone.a);
        }
        // North-west light is fixed to the ground, including during a turn.
        // The first frame and the optional detail share a single palette.
        float rim=min(edge.x,edge.y);
        float interior=smoothstep(0.,.045,rim);
        float strength=.10+.90*zone;
        float sun=dot(normalize(vec3(grad,1.0)),vec3(.77,.57,.28));
        float crest=clamp(1.47*(relief.a-.47),-1.,1.)*regionalMask;
        float exposure=.49+1.38*(sun-.28)+.14*crest;
        float h=model.y;
        if(shadeBlend>0.0){
          vec2 size=vec2(textureSize(detailShade,0));
          vec3 field=texture(detailShade,(clamp(local,0.0,1.0)*(size-1.0)+.5)/size).rgb;
          // Only the colour ramp uses the low-frequency height tint. Profile
          // readings and the surface itself always come from the original DEM.
          float amount=shadeBlend*interior*(1.-detail);
          exposure=mix(exposure,(field.g-.17)/.66,amount);
          crest=mix(crest,clamp((field.r-field.g)/.14,-1.,1.),amount);
          h=mix(h,7.2*clamp(.5+(field.b-field.g)/.36,0.,1.),.76*amount);
        }
        float gain=mix(mix(1.13,1.35,interior*shadeBlend),.74,detail);
        float light=clamp(.50+gain*(exposure-.47)*strength,0.,1.);
        float high=smoothstep(3.18,4.78,h);
        float rock=smoothstep(4.18,5.58,h);
        float peak=smoothstep(5.0,5.75,h);

        float glint=smoothstep(.46,.78,light)*smoothstep(-.02,.51,crest);
        glint*=smoothstep(3.72,4.66,h)*(1.-.72*peak)*zone;
        if(night){
          // Keep the valleys in indigo. Pick out the exposed shoulders in
          // slate blue and reserve ice-blue light for the highest ridges.
          vec3 shadow=mix(vec3(.05,.126,.217),vec3(.076,.184,.287),high);
          vec3 lit=mix(vec3(.172,.342,.466),vec3(.251,.455,.586),high);
          shadow=mix(shadow,vec3(.202,.389,.52),rock);
          lit=mix(lit,vec3(.58,.811,.902),rock);
          modelColor=mix(shadow,lit,smoothstep(.12,.96,light));
          modelColor+=vec3(.094,.128,.139)*glint;
          modelColor=mix(modelColor,vec3(.706,.895,.956),smoothstep(.44,.94,crest)*glint*.54);
          modelColor=mix(modelColor,vec3(.85,.966,1.),peak*smoothstep(.19,.81,light)*.82);
        }else{
          // Jade valley, cool reflected sky on the shaded flanks, ivory summits.
          vec3 shadow=mix(vec3(.12,.315,.323),vec3(.18,.31,.39),smoothstep(.7,3.35,h));
          shadow=mix(shadow,vec3(.305,.415,.516),high);
          shadow=mix(shadow,vec3(.61,.753,.827),rock);
          vec3 lit=mix(vec3(.37,.66,.565),vec3(.684,.758,.561),smoothstep(.36,3.25,h));
          lit=mix(lit,vec3(.946,.803,.629),high);
          lit=mix(lit,vec3(1.,.987,.936),rock);
          modelColor=mix(shadow,lit,smoothstep(.148,.84,light));
          modelColor+=vec3(.213,.211,.197)*(light-.47);
          modelColor+=vec3(.031,.036,.045)*smoothstep(2.3,4.9,h);
          modelColor=mix(modelColor,vec3(.643,.779,.763),.14*(1.-smoothstep(.7,2.15,h)));
          modelColor=mix(modelColor,vec3(1.,.769,.435),glint*.82);
          modelColor=mix(modelColor,vec3(1.,.981,.91),peak*smoothstep(.17,.74,light)*.59);
        }
        vec3 pigment=mix(rangeColor,vec3(luma(rangeColor)),.21);
        float wash=rangeWeight*.105*(1.-peak)*(1.-chapterWash)*zone;
        modelColor=mix(modelColor,modelColor*mix(vec3(1.),pigment,.64)+pigment*.24,wash);
        float veil=clamp((depth/distanceHint-.89)*.36,0.,.31);
        modelColor=mix(modelColor,night?vec3(.067,.161,.255):vec3(.89,.865,.738),(1.-zone)*.59);
        if(focusTone.a>0.){
          // A print wash preserves the light-to-dark relief of the chosen
          // slopes. Keep snow lights legible and cool the surrounding hills.
          float grey=luma(modelColor);
          vec3 quiet=mix(modelColor,vec3(grey)*vec3(.90,1.,1.06),.47)*.84;
          vec3 ink=focusTone.rgb*vec3(1.08,1.02,1.);
          vec3 ridge=mix(modelColor,ink*(.18+.97*grey),(.54+.27*spine)*(1.-.69*peak));
          ridge+=vec3(.042,.039,.018)*spine*smoothstep(.38,.90,light);
          modelColor=mix(modelColor,mix(quiet,ridge,smoothstep(.04,.9,selected)),focusTone.a);
        }
        modelColor=mix(modelColor,night?vec3(.179,.331,.46):vec3(.96,.911,.78),veil);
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
        // The east end of a long route can have much less spare coverage.
        // Keep the broader fade along the two sides of the corridor.
        float eastLimit=max(closeLimit.y,(closeOpticalBounds.z-model.x)/1.5);
        float closeFeather=min(min(closeLimit.x,eastLimit),imageryFeather(closeOpticalBounds,.285,2.55,22.0));
        float closeWeight=localOpticalWeight(closeOpticalBounds,closeFeather,surveyMask,surveyMode);
        bool covered=hasCloseOptical==1.0&&closeWeight==1.0;
        if(wideOpticalBounds.z>wideOpticalBounds.x){
          natural=blendOpticalPatch(natural,coarse,wideOptical,model.xz,wideOpticalBounds,
            imageryFeather(wideOpticalBounds,.08,40.0,150.0),1.4,1.0,coverage,-1.,covered);
        }
        if(photoMode>1.5){
          natural=blendOpticalPatch(natural,coarse,baseOptical,model.xz,baseOpticalBounds,
            imageryFeather(baseOpticalBounds,.16,55.0,135.0),1.4,1.0,coverage,-1.,covered);
        }
        if(rimMix>0.0){
          vec2 coord=(model.xz-rimBounds.xy)/(rimBounds.zw-rimBounds.xy);
          vec2 dx=dFdx(coord),dy=dFdy(coord);
          if(!covered){
            float w=opticalPatchWeight(model.xz,rimBounds,rimFeather*1.24);
            if(w>0.){
              float scale=exp2((1.-w)*2.2);
              vec3 mid=textureGrad(rimOptical,coord,dx*scale,dy*scale).rgb;
              vec3 low=opticalLowPass(rimOptical,coord,rimBounds,1.2);
              // Avoid importing a bright cloud from the composite into a dark
              // valley. Use only co-located, unsaturated colour and texture.
              float baseLum=luma(natural);
              float bright=smoothstep(.07,.37,luma(low)-baseLum);
              float blend=rimMix*w*(1.-bright*.92);
              vec3 adjusted=mid+clamp(coarse-low,vec3(-.25),vec3(.25))*(.65-.37*w)*coverage;
              vec3 delta=adjusted-natural;
              float excess=max(luma(delta),0.);
              float limit=.075+.62*baseLum;
              vec3 transfer=delta*inversesqrt(1.+excess*excess/(limit*limit));
              natural=clamp(natural+blend*transfer,0.,1.);
              coarse=mix(coarse,low,blend);
              coverage=mix(coverage,1.,blend);
            }
          }
        }
        if(hasStationOptical>0.0){
          float feather=imageryFeather(stationOpticalBounds,.285,2.55,22.0);
          float weight=localOpticalWeight(stationOpticalBounds,feather,stationMask,hasStationMask);
          natural=blendOpticalPatch(natural,coarse,stationOptical,model.xz,stationOpticalBounds,
            feather,.46,hasStationOptical,coverage,weight,covered);
        }
        if(hasCloseOptical>0.0){
          natural=blendOpticalPatch(natural,coarse,closeOptical,model.xz,closeOpticalBounds,
            closeFeather,mix(.46,.10,rimMix),hasCloseOptical,coverage,closeWeight,false);
        }
        if(coreMix>0.0){
          float feather=imageryFeather(coreOpticalBounds,.31,.78,2.55);
          if(hasCoreMask==0.0) feather=min(coreLimit,feather);
          float weight=localOpticalWeight(coreOpticalBounds,feather,coreMask,hasCoreMask);
          natural=blendOpticalPatch(natural,coarse,coreOptical,model.xz,coreOpticalBounds,
            feather,.05,coreMix,coverage,weight,false);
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
      float haze=clamp((depth/distanceHint-.65)*.28,0.0,.38);
      vec3 mist=scanMode>.5?vec3(.29,.46,.49):(photoMode>.5?vec3(.42,.51,.55):vec3(.71,.67,.575));
      color=mix(color,mist,haze*(photoMode>.5?.45:.61));
      result=vec4(mix(color,modelColor,modelScene),1.0);
    }`;
