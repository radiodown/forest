import atlas from './finishes.json' with { type:'json' }
import { tileSize } from './finishes.js'
import { usesPlanProfile } from './types.js'
import {
  Data3DTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter,
  RedFormat, RepeatWrapping, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3, Vector4,
} from 'three'

// The unit stays in mm, with +Z down the drawing and +Y up. Batch different
// finishes into one draw using an extra vertex attribute.
export const finish = {
  plain: 0, oak: 1, walnut: 2, linen: 3, wideOak: 4, stone: 5,
  light: 6, frosted: 7, metal: 8, mirror: 9, rug: 10, wall: 11, sheet: 12, abs: 13,
  wallPanel: 14, cabinetGlass: 15, screen: 16,
  ...Object.fromEntries(Object.keys(tileSize).map((name,i)=>[name,17+i])),
}

function noiseMap() {
  const size = 256
  const noise = new Uint8Array(size*size)
  let seed = 84
  for (let i=0; i<noise.length; i++) {
    seed = Math.imul(seed,1664525) + 1013904223 | 0
    noise[i] = seed >>> 24
  }
  const texture = new DataTexture(noise,size,size,RedFormat)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}

// Occupancy at several scales gives contact shading on floors, walls and
// furniture without a screen-space postprocess or loading a baked image.
// Only rebuild on a layer change, never as the camera moves.
const cell = 50
const offset = [400,400,400]
function occupancy(dims,spacing) {
  const [nx,ny,nz] = dims
  const data = new Uint8Array(nx*ny*nz)
  const texture = new Data3DTexture(data,nx,ny,nz)
  texture.format = RedFormat
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.generateMipmaps = true
  function fill(min,max) {
    const from = min.map((p,i)=>Math.max(0,Math.round((p+offset[i])/spacing[i])))
    const to = max.map((p,i)=>Math.min(dims[i],Math.round((p+offset[i])/spacing[i])))
    for (let z=from[2];z<to[2];z++) for (let y=from[1];y<to[1];y++) {
      const row = (z*ny+y)*nx
      data.fill(255,row+from[0],row+to[0])
    }
  }
  function update(groups) {
    data.fill(0)
    for (const group of groups) if (group.visible)
      for (const [min,max] of group.userData.occluders) fill(min,max)
    texture.needsUpdate = true
  }
  return {texture,update}
}

const vertexShader = /* glsl */ `
  attribute float surface, swatch;
  varying vec3 tint, pos, N, viewDir;
  varying vec2 frontUV;
  varying float kind, cellId;
  uniform float reflection;
  uniform float planWidth;
  void main() {
    vec3 world = (modelMatrix * vec4(position,1.)).xyz;
    pos = world * .001;
    pos.x = mix(pos.x,planWidth-pos.x,reflection);
    N = mat3(modelMatrix) * normal;
    viewDir = cameraPosition - world;
    if (reflection > .5) {
      N.x *= -1.;
      viewDir.x *= -1.;
    }
    tint = color;
    frontUV = vec2(mix(uv.x,1.-uv.x,reflection),1.-uv.y);
    kind = surface;
    cellId = swatch;
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 tint, pos, N, viewDir;
  varying vec2 frontUV;
  varying float kind, cellId;
  uniform highp sampler3D field;
  uniform sampler2D grain, samples;
  uniform bool samplesReady;
  // Display centre and half-width use the same unreflected metres as pos.
  uniform vec3 displayRun;
  uniform vec4 recess[2];
  uniform vec4 kitchenStrip[6];
  uniform int stripCount;
  uniform bool displayOn, displayVertical, bronzeGlass;
  uniform int displayStyle;
  // Mirror within one cell and clamp the mip level before it can bleed
  // into the adjacent sample. Fall back to its mean sRGB in distant views.
  vec3 sampleProduct(vec2 q,vec2 footprint) {
    if (cellId<0. || !samplesReady) return tint;
    vec2 grid=vec2(${atlas.columns}.,${atlas.rows}.);
    float id=floor(cellId+.5);
    vec2 slot=vec2(mod(id,grid.x),floor(id/grid.x));
    vec2 uv=1.-abs(mod(q,2.)-1.);
    vec2 pixels=vec2(textureSize(samples,0))/grid;
    float lod=max(0.,log2(max(.001,length(footprint*pixels))));
    vec2 margin=vec2(exp2(min(4.,lod+1.)))/pixels;
    vec2 at=(slot+mix(margin,1.-margin,uv))/grid;
    return mix(textureLod(samples,at,min(lod,3.)).rgb,tint,smoothstep(2.5,5.,lod));
  }
  vec3 product(vec2 q) { return sampleProduct(q,fwidth(q)); }
  vec2 moduleSize(int k) {
    ${Object.entries(tileSize).map(([name,[w,h]])=>
      `if(k==${finish[name]}) return vec2(${w}.,${h}.)*.001;`).join('\n    ')}
    return vec2(.6);
  }
  float joint(vec2 uv,vec2 span,float width,vec2 footprint) {
    vec2 d=abs(fract(uv/span+.5)-.5)*span;
    vec2 pixel=max(footprint,vec2(.0001));
    vec2 line=(1.-smoothstep(vec2(0.),pixel*.7+width,d))*min(vec2(1.),width*2./pixel);
    return max(line.x,line.y);
  }
  float joint(vec2 uv,vec2 span,float width) { return joint(uv,span,width,fwidth(uv)); }
  uniform vec3 size, origin;
  uniform float front;
  uniform bool tower, shell;
  uniform vec3 windows[24];
  uniform int windowCount;
  uniform bool coveLight, cabinetLight, floorLamp, headLight;
  uniform float bedsideScale;

  float noise(vec2 at) { return texture2D(grain,at/256.).r; }
  float occupied(vec3 p, float level) {
    return textureLod(field,(p+origin)/size,level).r;
  }
  float ao(vec3 n) {
    float fine = occupied(pos+.065*n,0.5);
    float near = occupied(pos+.12*n,1.7);
    float mid = occupied(pos+.24*n,2.8);
    float far = occupied(pos+.47*n,3.8);
    // Preserve contact at the floor, without adding several dark halos from
    // the same wall at coarser mip levels. Roll off smoothly in tight corners.
    float shade = dot(vec4(fine,near,mid,far),vec4(.54,.48,.34,.20));
    return .50 + .50*exp(-2.25*shade);
  }
  float grainLines(vec2 q) {
    float warp = noise(q*vec2(1.8,5.));
    q.y += .036*warp+.007*sin(q.x*12.+warp*4.);
    return (noise(q*vec2(6.,190.))-.5)*.22 + (noise(q*vec2(3.,33.))-.5)*.25
         + (noise(q*vec2(22.,480.))-.5)*.12;
  }
  float stone(vec2 uv) {
    float v = noise(uv*1.9)*.58 + noise(uv*7.)*.24 + noise(uv*24.)*.12 + noise(uv*100.)*.06;
    return .91 + v*.18 - .14*smoothstep(.46,.5,v)*(1.-smoothstep(.5,.54,v));
  }
  float falloff(vec3 d) { return 1./(1.+dot(d,d)); }
  void main() {
    vec3 n = normalize(N);
    vec3 eye = normalize(viewDir);
    vec3 p = pos;
    float x=p.x, y=p.y, z=p.z;
    vec2 uv = abs(n.y)>.65?p.xz:vec2(abs(n.x)>.65?z:x,y);
    vec3 base = tint;
    float luster = .0;
    int k = int(kind+.5);
    if (cellId>=0. && k==0) base=product(uv);
    if (k==11) {
      base=product(uv/vec2(.29,.124));
    } else if (k==12) {
      base=product(uv/vec2(1.12,.48));
      luster=.045;
    } else if (k==13) {
      base*=1.-.095*joint(uv,vec2(.6,1.2),.003);
      luster=.09;
    } else if (k==${finish.wallPanel}) {
      base=product(uv.yx/vec2(1.28,.55));
      base*=1.-.31*joint(uv,vec2(.91,2.8),.002);
      luster=.065;
    } else if (k==${finish.cabinetGlass}) {
      // A broad highlight moves with the viewer on the glass doors.
      vec3 r=reflect(-eye,n);
      float sky=smoothstep(-.5,.55,r.y);
      float band=pow(max(0.,1.-abs(r.y+.24*(r.x+r.z)-.15)),9.);
      base=product(uv/vec2(2.2,.94))*(.58+.23*sky)+vec3(.14,.15,.16)*band;
      if (bronzeGlass) base=base*vec3(.30,.235,.186)+vec3(.054,.043,.028)*band;
      luster=.29;
    } else if (k==${finish.screen}) {
      base=sampleProduct(frontUV,min(fwidth(frontUV),vec2(.015,.032)));
    } else if (k>=${finish.entryTile}) {
      vec2 span=moduleSize(k);
      bool splash=k==${finish.backsplash} || (k>=${finish.kitchen1000} && k<=${finish.kitchen1200});
      bool slab=k>=${finish.slab1000};
      vec2 at=splash?uv-vec2(0.,.908):uv;
      vec2 piece=floor(at/span);
      // Vary the vein position between tiles, without blurring their joints.
      vec2 st=uv/(slab?vec2(2.7,1.16):vec2(1.18,.52));
      float variation=textureLod(grain,(piece+.5)/256.,0.).r;
      base=sampleProduct(st+vec2(variation,variation*.61),fwidth(st));
      base*=.982+.036*variation;
      float seam=slab?.0015:.0025;
      base*=1.-(slab?.27:.36)*joint(at,span,seam)+.055*joint(at-.003,span,seam);
      luster=slab?.14:.08;
    } else if (k==1 || k==${finish.wideOak}) {
      vec2 q=p.zx;
      // Paid wide flooring, catalogue p. 41. The base module is estimated.
      bool wide=k==${finish.wideOak};
      vec2 span=wide?vec2(1.215,.161):vec2(.9,.095);
      float row=floor(q.y/span.y);
      vec2 stagger=vec2(row*span.x*.352,0.);
      vec2 tile=floor((q+stagger)/span);
      vec2 scale=vec2(.82,.26)/span;
      base=sampleProduct((q+stagger)*scale+vec2(0.,row*.671),fwidth(q)*scale);
      float tone=textureLod(grain,(tile+.5)/256.,0.).r;
      float seam=joint(q+stagger,span,.0016,fwidth(q));
      base *= .945+.11*tone+.24*grainLines(q)-.27*seam;
      luster=.06;
    } else if (k==2) {
      base *= 1.+grainLines(uv)*1.6;
      luster=.055;
    } else if (k==3 || k==10) {
      base *= .8+.4*noise(uv*565.)+.09*(noise(uv*45.)-.5);
      base += k==10 ? vec3(0.) : vec3(.053)*pow(1.-abs(dot(eye,n)),3.);
    } else if (k==5) {
      base = cellId<0. ? base*stone(uv) : product(uv/vec2(.84,.36));
      luster=.12;
    } else if(k==8) {
      float band = sin(dot(reflect(-eye,n),vec3(2.,6.,1.)));
      base *= .63+.61*band*band;
      luster=.38;
    } else if(k==9) {
      base *= .88+.15*sin(uv.x*4.)+.09*sin((uv.x+uv.y)*2.4);
      luster=.3;
    }
    // 84B also gets daylight through the return of the living-room glazing.
    float center = tower ? (front>14. ? 6.19 : 5.53) : 8.22;
    float windowLight = falloff(vec3((x-center)*.55,(z-front)*.72,(y-1.45)*.44));
    float kitchen = tower ? falloff(vec3((x-10.5)*.72,(z-8.95)*.56,(y-1.2)*.65))
      : falloff(vec3((x-8.25)*.55,z*.64,(y-1.2)*.65));
    float bedroom = tower ? falloff(vec3((x-2.65)*.55,(z-14.)*.84,y-.85))
      : falloff(vec3((x-12.1)*.55,(z-9.0)*.84,y-.85));
    float day = max(windowLight,max(kitchen,bedroom));
    if (tower) {
      day=max(day,falloff(vec3((x-8.2)*.75,(z-2.9)*.41,y-1.4)));
      day=max(day,falloff(vec3((x-8.55)*.8,(z-12.8)*.66,y-1.4)));
    }
    if (shell) {
      day=0.;
      for (int i=0;i<24;i++) {
        if (i>=windowCount) break;
        vec3 w=windows[i];
        day=max(day,falloff(vec3((x-w.x)/w.z,(z-w.y)*.58,(y-1.25)*.65)));
      }
    }
    vec3 light = vec3(.87,.825,.77) * (.91+.19*n.y+.075*n.x+.04*n.z);
    light += vec3(.27,.31,.36)*day*(1.+n.z*sign(z-5.)*.6);
    if (!shell) light += vec3(.06,.065,.07)*max(.0,z-(tower?12.:7.))*max(0.,n.y);
    float living = smoothstep(5.68,6.7,z)*(1.-smoothstep(front-.12,front,z));
    float rim = min(abs(x-6.17),abs(x-10.33));
    float strip = living*exp(-6.*abs(2.38-y)-4.*rim);
    float cove = max(abs(x-8.25)-1.54,abs(z-(front+6.47)*.5)-(front-7.28)*.5);
    float led = exp(-13.*abs(cove)-8.*abs(2.43-y));
    float rearRun = front>9. ? smoothstep(6.55,6.67,x)*(1.-smoothstep(9.36,9.48,x))
      *(1.-smoothstep(.0,.36,z-.22)) : 0.;
    // Fade before the end face. A hard cutoff at z=3 flickered across
    // the cabinet side because that entire surface lies on the threshold.
    vec2 run = front>9. ? vec2(.56,3.) : vec2(2.25,5.16);
    float sideRun = smoothstep(run.x,run.x+.12,z)*(1.-smoothstep(run.y-.18,run.y,z));
    float task = exp(-5.*abs(y-1.47))*(rearRun+sideRun*(1.-smoothstep(.0,.47,abs(x-6.85))));
    float lamp = falloff(vec3((x-6.54)*3.7,(z-front+.55)*3.7,(y-1.54)*3.5));
    if (cabinetLight) light += vec3(1.,.84,.61)*task*1.1;
    for (int i=0;i<2;i++) {
      vec4 c=recess[i];
      if (c.z==0.) break;
      vec2 edge=abs(p.xz-c.xy)-c.zw;
      float dist=max(edge.x,edge.y);
      if (dist<.86) {
        float rimGlow=exp(-6.*abs(dist)-6.*abs(2.41-y));
        light+=vec3(1.,.86,.67)*(1.1*rimGlow+.18*exp(-3.*max(0.,dist)));
      }
    }
    if (y>.81 && y<1.60) for (int i=0;i<6;i++) {
      if (i>=stripCount) break;
      vec4 u=kitchenStrip[i];
      vec2 v=clamp(p.xz,u.xy,u.zw)-p.xz;
      light+=vec3(1.,.84,.63)*1.14*exp(-4.*length(v)-3.4*abs(1.42-y));
    }
    if (displayOn) {
      vec2 uvCase = displayVertical ? p.zx : p.xz;
      float side = abs(uvCase.x-displayRun.x);
      float back = abs(uvCase.y-displayRun.y);
      if (side<displayRun.z+.18 && back<.68 && y>.67 && y<2.39) {
        float band = max(0.,side-displayRun.z+.035);
        float span = exp(-band*18.-back*4.);
        float gap = abs(y-1.50);
        if (displayStyle==0) gap=min(gap,min(abs(y-1.87),abs(y-2.30)));
        else {
          gap=min(gap,min(abs(y-1.77),abs(y-2.03)));
          if (displayStyle==1) gap=min(gap,abs(y-2.30));
        }
        light += vec3(1.,.81,.53)*span*(.52+1.95*exp(-gap*8.))
          * smoothstep(.67,.86,y)*(1.-smoothstep(2.31,2.39,y));
      }
    }
    if (floorLamp) light += vec3(1.,.81,.56)*lamp*1.55;
    if (bedsideScale>0.) {
      vec3 bulb=vec3(14.137-.287*bedsideScale, .84*bedsideScale,5.72);
      light += vec3(1.,.81,.56)*falloff((pos-bulb)*3.)*1.42;
    }
    if (headLight) {
      float head = exp(-5.*abs(x-14.1)-6.*abs(y-2.16))*step(5.36,z)*step(z,8.56);
      light += vec3(1.,.81,.56)*head;
    }
    if (coveLight) {
      light += vec3(1.,.84,.61)*strip*1.2;
      light += vec3(.89,.94,1.)*led*2.;
      if (y>2.49) light+=vec3(.62,.64,.72);
    }
    float spec = pow(max(dot(reflect(-eye,n),normalize(vec3(.12,.43,.9))),0.),7.);
    vec3 lit = (base*light+vec3(.03+spec)*luster)*ao(n);
    if (coveLight && y>2.49) lit += vec3(.32,.31,.30);
    if (k==6) lit=base*1.24;
    if (k==${finish.screen}) lit=base*.87+vec3(.012)*pow(1.-abs(dot(eye,n)),2.);
    // A little exposure headroom keeps the grain in the light worktops.
    if (k!=6) lit=min(lit,vec3(.81))+.19*(1.-exp(-max(lit-.81,vec3(0.))/.19));
    if (k==7) {
      float haze = smoothstep(.06,1.94,y);
      lit = mix(vec3(.64,.73,.72),vec3(1.,1.04,1.07),haze);
      lit *= (.82+.18*ao(n));
    }
    gl_FragColor = vec4(lit,1.);
    #include <colorspace_fragment>
  }
`

export function surfaceMaterial(plan,onReady) {
  const tower=plan.key==='84B'
  const display=plan.fittings.find(f=>f.display)?.display
  const recess=[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]
  const kitchenStrip=Array.from({length:6},()=>new Vector4())
  const coves=plan.installation?.ceiling.filter(c=>c.kind==='cove')??[]
  coves.forEach(({x,z,w,d},i)=>recess[i].set(x,z,w/2,d/2).multiplyScalar(.001))
  const upper=plan.selection?.kitchen && (!plan.spec?.terraces || plan.key==='152')
    ? plan.fittings.filter(f=>f.item[0]==='counter' && f.item[5]==='wall').slice(0,6):[]
  upper.forEach(({item:[,x,z,w,d,,front]},i)=>{
    const side=front==='left'||front==='right'||(!front && d>w)
    if (side) {
      const a=front==='left'?x+w-350:x+350
      kitchenStrip[i].set(a,z,a,z+d)
    } else {
      const b=front==='up'?z+d-350:z+350
      kitchenStrip[i].set(x,b,x+w,b)
    }
    kitchenStrip[i].multiplyScalar(.001)
  })
  const displayRun=new Vector3()
  if (display) {
    const {start,length,left,right,front,depth}=display
    const half=(length-left-right)/2
    displayRun.set(start+left+half,front-depth+70,half).multiplyScalar(.001)
  }
  const shell=usesPlanProfile(plan.key)
  const windows=plan.geometry.openings.filter(o=>o.exterior && o.kind==='glass').slice(0,24).map(o=>{
    const mid=(o.start+o.end)/2
    return new Vector3((o.vertical?o.axis:mid)/1000,(o.vertical?mid:o.axis)/1000,Math.max(1,(o.end-o.start)/1700))
  })
  const windowCount=windows.length
  while (windows.length<24) windows.push(new Vector3())
  // Cap the longest texture axis for wide penthouses on mobile GPUs.
  const spacing=shell ? [Math.max(cell,Math.ceil((plan.width+900)/512)),cell,cell] : [cell,cell,cell]
  const dims=shell ? [Math.ceil((plan.width+900)/spacing[0]),64,Math.ceil((plan.height+900)/cell)]
    : tower?[232,64,328]:[304,64,224]
  const field = occupancy(dims,spacing), grain = noiseMap()
  const material = new ShaderMaterial({
    vertexColors:true, vertexShader, fragmentShader,
    uniforms:{
      samples:{value:null}, samplesReady:{value:false},
      grain:{ value:grain }, field:{ value:field.texture },
      size:{value:new Vector3(...dims.map((n,i)=>n*spacing[i]/1000))},
      origin:{value:new Vector3(...offset).multiplyScalar(.001)},
      shell:{value:shell},windows:{value:windows},windowCount:{value:windowCount},
      tower:{value:tower}, planWidth:{value:plan.width/1000},
      front:{value:tower?(plan.expanded?15.25:13.81):(plan.expanded?10.05:8.54)},
      coveLight:{value:false}, cabinetLight:{value:false}, floorLamp:{value:false},
      recess:{value:recess},kitchenStrip:{value:kitchenStrip},stripCount:{value:upper.length},
      bronzeGlass:{value:['99','113'].includes(plan.key)},
      displayOn:{value:false},displayRun:{value:displayRun},displayVertical:{value:!!display?.vertical},
      displayStyle:{value:['open','glass','flap'].indexOf(display?.style)},
      headLight:{value:false}, bedsideScale:{value:0},
      reflection:{value:plan.mirrored?1:0},
    },
  })
  let disposed=false
  if (typeof document!=='undefined') {
    const url=new URL('./finishes.jpg',import.meta.url)
    new TextureLoader().load(url.href,texture=>{
      if (disposed) return texture.dispose()
      texture.colorSpace=SRGBColorSpace
      texture.flipY=false
      material.uniforms.samples.value=texture
      material.uniforms.samplesReady.value=true
      onReady?.()
    })
  }
  return {
    material, update:field.update,
    dispose() {
      disposed=true
      material.uniforms.samples.value?.dispose()
      grain.dispose()
      field.texture.dispose()
      material.dispose()
    },
  }
}
