        if (edition > .5) {
          // Same world coordinates, camera and regional mesh as the base plate.
          vec2 dims=vec2(textureSize(field,0));
          vec3 reliefData=texture(field,(clamp(local,0.,1.)*(dims-1.)+.5)/dims).rgb;
          float rim=min(edge.x,edge.y);
          float margin=smoothstep(.0,.115,rim);
          // Ease into a quiet wash on the lower-resolution surrounding mesh.
          // Use distance to the surveyed field, never the screen perimeter.
          float plate=smoothstep(-.09,.095,rim);
          float fade=1.-smoothstep(-.11,.105,rim);
          float h=mix(model.y,reliefData.b*7.2,margin*.82);
          float incidence=mix(.49+.13*(sun-.46),reliefData.g,margin);
          // Preserve the intensity of distant ridges as texture mipmaps converge.
          float d=clamp(.50+mix(.14,1.13,plate)*(incidence-.47),0.,1.);
          float roundness=smoothstep(.155,.82,d);
          float rockFace=smoothstep(4.18,5.60,h);
          float peak=smoothstep(4.95,5.67,h);
          float north=smoothstep(3.2,4.8,h);
          vec3 baseDark,baseLight;
          if(edition<1.5){
            // Luminous, cool valley floors. On the upper slopes shadows shift
            // toward mineral blue while the exposed faces catch warm light.
            baseDark=mix(vec3(.12,.315,.323),vec3(.202,.335,.404),smoothstep(.7,3.35,h));
            baseDark=mix(baseDark,vec3(.39,.48,.56),north);
            baseDark=mix(baseDark,vec3(.69,.81,.86),rockFace);
            baseLight=mix(vec3(.37,.66,.565),vec3(.684,.758,.561),smoothstep(.36,3.25,h));
            baseLight=mix(baseLight,vec3(.955,.796,.595),north);
            baseLight=mix(baseLight,vec3(1.,.987,.916),rockFace);
            float ink=smoothstep(2.3,4.9,h);
            modelColor=mix(baseDark,baseLight,roundness);
            modelColor+=vec3(.246,.24,.22)*(d-.47);
            modelColor+=vec3(.032,.034,.042)*ink;
            modelColor+=vec3(.114,.103,.073)*peak;
            modelColor=mix(modelColor,vec3(.643,.779,.763),.14*(1.-smoothstep(.7,2.15,h)));
          }else{
            // Indigo wash, with a narrow band of raking light above the valleys.
            baseDark=mix(vec3(.047,.160,.213),vec3(.087,.202,.28),smoothstep(.68,3.95,h));
            baseDark=mix(baseDark,vec3(.25,.388,.508),rockFace);
            baseLight=mix(vec3(.121,.303,.317),vec3(.277,.497,.568),smoothstep(.5,3.8,h));
            baseLight=mix(baseLight,vec3(.64,.748,.793),smoothstep(3.8,5.05,h));
            baseLight=mix(baseLight,vec3(1.,.943,.753),smoothstep(4.72,5.53,h));
            modelColor=mix(baseDark,baseLight,smoothstep(.15,.96,d));
            modelColor+=vec3(.15,.165,.185)*(d-.50);
            modelColor=mix(modelColor,vec3(1.,.762,.445),
                           smoothstep(.51,.84,d)*smoothstep(3.65,4.72,h)*.82);
            modelColor+=vec3(.32,.31,.296)*peak;
            // Retire fine copper contours before they collide at overview scale.
            float level=h*1.25,px=max(.001,fwidth(level));
            float edgeInk=1.-smoothstep(0.,px*.72,abs(fract(level+.5)-.5));
            modelColor=mix(modelColor,vec3(.98,.79,.49),edgeInk*plate*(1.-smoothstep(.065,.22,px))*.12);
          }
          // Use the existing ridge swatch only where a particular range is selected.
          float emphasis=focusTone.a>.5 ? .46 : (edition<1.5 ? .115 : .052);
          modelColor=mix(modelColor,modelColor*mix(vec3(1.),pigment, .64)+pigment*.24,
                         emphasis*rangeWeight*(1.-peak)*(1.-chapterWash));
          float veil=clamp((depth/distanceHint-.89)*.36,0.,.31);
          modelColor=mix(modelColor,edition<1.5?vec3(.89,.865,.738):vec3(.149,.25,.324),fade*(edition<1.5?.61:.72));
          modelColor=mix(modelColor,edition<1.5?vec3(.96,.911,.78):vec3(.36,.505,.608),veil);
        }
