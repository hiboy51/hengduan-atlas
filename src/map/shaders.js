const terrainVertex=`
    precision highp float;
    layout(location=0) in vec3 position;
    layout(location=1) in vec2 gradient;
    layout(location=2) in vec3 coreDelta;
    uniform float coreMix;
    uniform mat4 projectionMatrix;
    uniform mat4 modelViewMatrix;
    uniform float exaggeration;
    out vec3 model;
    out vec2 grad;
    out float depth;
    void main(){
      model=position+vec3(0.0,coreDelta.x*coreMix,0.0);
      grad=gradient+coreDelta.yz*coreMix;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(model.x,model.y*exaggeration,model.z,1.0);
      depth=gl_Position.w;
    }`;
const terrainFragment=`
    precision highp float;
    uniform vec4 clipArea;
    uniform vec4 tint;
    uniform float exaggeration;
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
    void main(){
      if(tint.a>0.0){result=tint;return;}
      if(model.x>clipArea.x&&model.x<clipArea.z&&model.z>clipArea.y&&model.z<clipArea.w) discard;
      vec2 uv=clamp((model.xz-surfaceBounds.xy)/(surfaceBounds.zw-surfaceBounds.xy),.001,.999);
      if(modelScene>.5){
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
        vec3 normal=normalize(vec3(-grad.x*exaggeration,1.0,-grad.y*exaggeration));
        vec3 keyLight=normalize(vec3(-.83,.48,-.28));
        vec3 fillLight=normalize(vec3(.35,.80,.48));
        float sun=max(0.0,dot(normal,keyLight));
        float fill=max(0.0,dot(normal,fillLight));
        vec3 lowland=vec3(.16,.27,.29);
        vec3 midland=vec3(.35,.42,.40);
        vec3 highland=vec3(.65,.60,.49);
        vec3 base=mix(lowland,midland,smoothstep(.38,3.25,model.y));
        base=mix(base,highland,smoothstep(2.75,5.95,model.y));
        float crest=smoothstep(.22,.81,relief.a);
        base*=mix(1.0,mix(.79,1.16,crest),regionalMask);
        base=mix(base,vec3(.10,.21,.23),1.0-smoothstep(.0,.08,model.y));
        float ridgeTint=rangeWeight*(focusTone.a>0.0?.81:.71);
        vec3 color=mix(base,rangeColor,ridgeTint)*(.54+.55*sun+.10*fill);
        color+=sun*vec3(.046,.026,.010)+(1.0-sun)*vec3(.008,.019,.024);
        result=vec4(color,1.0);
        return;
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
        vec2 wideUV=(model.xz-wideOpticalBounds.xy)/(wideOpticalBounds.zw-wideOpticalBounds.xy);
        vec3 natural=texture(wideOptical,clamp(wideUV,0.0,1.0)).rgb;
        if(photoMode>1.5){
          vec2 fineUV=(model.xz-baseOpticalBounds.xy)/(baseOpticalBounds.zw-baseOpticalBounds.xy);
          vec2 fineEdge=min(model.xz-baseOpticalBounds.xy,baseOpticalBounds.zw-model.xz);
          float detailWeight=smoothstep(5.0,110.0,min(fineEdge.x,fineEdge.y));
          vec3 detailPhoto=texture(baseOptical,clamp(fineUV,0.0,1.0)).rgb;
          natural=mix(natural,detailPhoto,detailWeight);
        }
        if(hasCloseOptical>.5){
          vec2 closeUV=(model.xz-closeOpticalBounds.xy)/(closeOpticalBounds.zw-closeOpticalBounds.xy);
          vec2 edge=min(closeUV,1.0-closeUV);
          vec2 span=closeOpticalBounds.zw-closeOpticalBounds.xy;
          vec2 edgeKm=edge*span;
          float feather=clamp(min(span.x,span.y)*.18,2.7,6.0);
          float weight=smoothstep(.1,feather,min(edgeKm.x,edgeKm.y));
          vec3 localColor=texture(closeOptical,clamp(closeUV,0.0,1.0)).rgb;
          natural=mix(natural,localColor,weight);
        }
        if(coreMix>0.0){
          vec2 span=coreOpticalBounds.zw-coreOpticalBounds.xy;
          vec2 coreUV=(model.xz-coreOpticalBounds.xy)/span;
          vec2 edge=min(coreUV,1.0-coreUV)*span;
          float weight=smoothstep(0.0,1.15,min(edge.x,edge.y))*coreMix;
          natural=mix(natural,texture(coreOptical,clamp(coreUV,0.0,1.0)).rgb,weight);
        }
        vec3 normal=normalize(vec3(-grad.x*min(exaggeration,3.3),1.0,-grad.y*min(exaggeration,3.3)));
        float sun=max(0.0,dot(normal,normalize(vec3(-.77,.49,-.36))));
        float reliefLight=.66+.48*sun;
        vec3 graded=mix(natural,vec3(dot(natural,vec3(.2126,.7152,.0722))),.09);
        color=graded*reliefLight+mix(vec3(.013,.025,.032),vec3(.033,.025,.014),sun);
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
      result=vec4(color,1.0);
    }`;
