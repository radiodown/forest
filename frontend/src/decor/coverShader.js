import { cover } from './cover.js'

// Upholstery, wood, metal and plastic of the furniture. The coordinates
// belong to the piece, so a pattern stays put when it is moved or turned.
export const coverShader=/* glsl */ `
  varying vec3 own, ownN;
  uniform int paneCount;
  uniform vec3 paneAt[12], paneHalf[12];
  // Smooth waves without the creases of a linear filter.
  float waves(vec2 at) {
    vec2 i=floor(at), f=fract(at);
    f=f*f*f*(f*(f*6.-15.)+10.);
    return textureLod(grain,(i+f+.5)/256.,0.).r-.5;
  }
  vec3 waves(vec3 q) { return vec3(waves(q.zy+7.),waves(q.xz+31.),waves(q.xy+53.)); }
  // The windows of the home as a surface of this roughness mirrors them.
  // The shadow grid tells whether a wall is in the way.
  float paneGlint(vec3 p,vec3 n,vec3 r,float blur) {
    float best=0.;
    // Above the piece itself, or a long top would be in its own way.
    vec3 from=p+.12*n;
    for (int i=0;i<paneCount;i++) {
      vec3 h=paneHalf[i], d=paneAt[i]-p, q=r;
      if (h.x==0.) { d=d.zyx; q=q.zyx; h=h.zyx; }
      if (d.z*q.z<=0.) continue;
      float t=d.z/q.z;
      // A clear mirror would show how the walls cut up a window far away.
      float clear=blur<.015 ? 1.-smoothstep(4.6,6.,t) : 1.;
      if (t>9. || clear<=0.) continue;
      vec2 miss=abs(t*q.xy-d.xy)-h.xy;
      float edge=blur*(.25+t);
      float hit=1.-smoothstep(-edge,edge,max(miss.x,miss.y));
      if (hit<=max(.02,best)) continue;
      float open=1.;
      // In steps that no wall fits between, finer at first for the uprights
      // of a shelf. Cushions are too round for that. Each step takes its
      // share, so that an edge fades. What is just before the window counts
      // less and less, as its frame is not in the way.
      float far=t-.30, stride=max(.15,far/30.);
      for (float s=blur>.22 ? .40 : .09;s<far && open>.02;s+=s<.40 ? .09 : stride)
        open*=1.-smoothstep(.22,.92,occupied(from+r*s,s<.40 ? 1. : 1.8))*min(1.,(far-s)*2.5);
      best=max(best,hit*open*clear);
    }
    return best;
  }
  float cloth(vec2 q) {
    // Two crossing yarns with uneven thickness.
    float a=noise(q*vec2(2300.,310.)), b=noise(q*vec2(290.,2200.)+37.);
    return .5*(a+b)-.5;
  }
  float triplanar(vec3 q,vec3 w,int mode) {
    if (mode==0) return cloth(q.zy)*w.x+cloth(q.xz)*w.y+cloth(q.xy)*w.z;
    return noise(q.zy*620.)*w.x+noise(q.xz*620.)*w.y+noise(q.xy*620.)*w.z-.5;
  }
  // Boards of slightly different tone with fine pores and slow rings.
  vec3 timber(vec3 tone,vec2 q) {
    float board=floor(q.x/.112);
    float a=textureLod(grain,vec2(board+.5,17.5)/256.,0.).r, b=textureLod(grain,vec2(board+.5,91.5)/256.,0.).r;
    vec2 at=vec2(fract(q.x/.112)-.5,q.y+b*7.);
    float bend=noise(vec2(at.y*3.1,board*13.+at.x*2.))*.5+noise(vec2(at.y*9.,board*7.+at.x*5.))*.2;
    float ring=sin((at.x*(5.+7.*a)+bend*4.6+b*6.)*6.2832);
    float vein=smoothstep(.35,1.,ring);
    float pore=noise(vec2(q.x*2100.,q.y*46.))-.5;
    float fibre=noise(vec2(q.x*610.,q.y*11.))-.5;
    vec3 wood=tone*(1.+.13*(a-.5)+.16*fibre+.13*pore);
    return mix(wood,wood*vec3(.83,.765,.68),vein*(.34+.42*b));
  }
  // A room as a polished tube shows it: dark floor, bright walls with a
  // window on one side, and a pale ceiling.
  vec3 chrome(vec3 r,vec3 tone,vec3 around) {
    float sky=smoothstep(-.06,.10,r.y), high=smoothstep(.42,.75,r.y);
    float side=.5+.5*sin(atan(r.z,r.x)*2.+.7);
    vec3 room=mix(vec3(.24,.21,.18),mix(vec3(.30,.30,.30),vec3(.74,.75,.76),side*side),sky);
    room=mix(room,vec3(.72,.71,.70),high);
    room*=1.-.55*exp(-90.*r.y*r.y);
    return tone*room*around;
  }
`
export const coverSurface=/* glsl */ `
    vec3 weight=pow(abs(normalize(ownN)),vec3(5.));
    weight/=weight.x+weight.y+weight.z;
    float rim=1.-abs(dot(eye,n));
    float gloss=0., rough=0., mirrorShare=0.;
    bool shiny=false;
    if (k==${cover.fabric} || k==${cover.cord}) {
      // Mixed yarns up close, a soft pile that catches the light at the edge.
      float weave=triplanar(own,weight,0);
      float slub=noise(own.zy*vec2(210.,700.))*weight.x+noise(own.xz*vec2(700.,210.))*weight.y+noise(own.xy*vec2(700.,210.))*weight.z-.5;
      n=normalize(n+.26*waves(own*6.)+.17*waves(own*15.+3.));
      base*=1.+.62*weave+.24*slub+.07*waves(own.xz*5.+own.y*3.);
      base+=base*.34*pow(rim,2.6);
      if (k==${cover.cord}) {
        // Corduroy, 9 mm from rib to rib. They lie across a seat, and stand
        // upright on a part whose u is 1. Too fine from afar to draw.
        vec3 side=abs(ownN);
        float across=(frontUV.x>.5 ? side.x>max(side.y,side.z) ? own.z : own.x : side.y>max(side.x,side.z) ? own.z : own.y)/.009;
        float ridge=.5+.5*cos(6.2832*across);
        base*=1.+(.42*sqrt(ridge)-.27)*(1.-smoothstep(.20,.60,fwidth(across)));
      }
    } else if (k==${cover.pile}) {
      // Tufts of yarn that lean every way, darker in between.
      float tuft=noise(own.xz*170.)*.6+noise(own.xz*390.)*.4-.5;
      n=normalize(n+.55*waves(own*31.)+.30*waves(own*9.));
      base*=1.+1.05*tuft+.10*waves(own.xz*2.3);
      base+=base*.30*pow(rim,2.);
    } else if (k==${cover.leather}) {
      float grainy=triplanar(own,weight,1);
      n=normalize(n+.075*waves(own*5.)+.045*waves(own*13.+3.));
      base*=1.+.34*grainy;
      base+=.030*pow(rim,2.)+.018*smoothstep(.2,1.,n.y);
      luster=.03;
      gloss=.10;
      rough=.27;
      mirrorShare=(.058+.34*pow(rim,4.))*(1.+.9*grainy);
    } else if (k==${cover.timber}) {
      base=timber(tint,frontUV);
      luster=.03;
      gloss=.04;
      rough=.20;
      mirrorShare=.030+.35*pow(rim,4.);
    } else if (k==${cover.polished}) {
      shiny=true;
      gloss=.8;
      rough=.02;
      mirrorShare=.70;
    } else if (k==${cover.mirror}) {
      gloss=.25;
      rough=.01;
      mirrorShare=.75;
    } else if (k==${cover.glass}) {
      // Black glass over a screen or in a door.
      gloss=.30;
      rough=.012;
      mirrorShare=.055+.70*pow(rim,4.);
    } else if (k==${cover.satin}) {
      vec3 r=reflect(-eye,n);
      base*=.50+.34*smoothstep(-.6,.6,r.y);
      luster=.03;
      gloss=.30;
      rough=.13;
      mirrorShare=.30;
    } else if (k==${cover.matte}) {
      base*=1.+.10*triplanar(own,weight,1);
      base+=.045*pow(rim,3.);
      luster=.03;
      gloss=.05;
      rough=.17;
      mirrorShare=.035+.40*pow(rim,4.);
    } else if (k==${cover.rubber}) {
      gloss=.03;
    } else if (k==${cover.ribs}) {
      // Upright ribs of plastic around a cylinder, 6.2 mm from one to the
      // next. u runs along its girth. Too fine from afar to draw.
      float across=frontUV.x/.0062;
      base*=1.+.46*cos(6.2832*across)*(1.-smoothstep(.22,.62,fwidth(across)));
      base+=.03*pow(rim,3.);
      gloss=.05;
      rough=.20;
      mirrorShare=.02;
    }
`
// edges.y holds the number of the lamp that a bulb belongs to.
export const coverGlow=/* glsl */ `
    if (shiny) lit=chrome(reflect(-eye,n),tint,min(vec3(1.25),light*1.02))*(.45+.55*edges.x)+sheen;
    if (k==${cover.mirror} || k==${cover.glass}) {
      // A plain room of 3 m in front of the glass: floor, walls and ceiling
      // where they would appear, without what stands in it.
      vec3 r=reflect(-eye,n);
      float far=3.2/max(.05,length(r.xz)), high=p.y+r.y*far;
      vec3 room=mix(vec3(.60,.585,.56),vec3(.80,.795,.78),smoothstep(-.02,.04,high));
      room*=1.-.22*exp(-abs(high)*7.);
      room=mix(room,vec3(.86,.855,.84),smoothstep(roomExtent.y-.05,roomExtent.y+.05,high));
      room*=min(vec3(1.1),light)*(.6+.4*edges.x);
      if (k==${cover.mirror}) lit=tint*room+sheen;
      else lit+=room*(.022+.50*pow(rim,5.));
    }
    if (mirrorShare>0. && skyAmount>.02)
      lit+=vec3(1.62,1.68,1.76)*skyAmount*mirrorShare*(.3+.7*edges.x)*paneGlint(p,n,reflect(-eye,n),rough);
    if (k==${cover.bulb} || k==${cover.reflector}) {
      int own=int(edges.y+.5);
      vec3 tone=lampTone[min(own,3)];
      tone/=max(.001,max(tone.r,tone.g));
      if (own<lampCount && lampCone[own].z>.5) lit=k==${cover.bulb} ? tone*7. : base*tone*(.12+.80*edges.x)+.2*lit;
    }
`
