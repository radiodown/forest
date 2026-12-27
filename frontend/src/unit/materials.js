import atlas from './finishes.json' with { type:'json' }
import details from './finishDetails.json' with { type:'json' }
import { boardSize } from '../plan/flooring.js'
import { finishURL, floorURL, panelURL, tileSize } from './finishes.js'
import { usesPlanProfile } from './types.js'
import { ceilingHeightFor, isTray } from '../plan/ceilingLayout.js'
import { openingSides } from '../plan/doors.js'
import { windowProfile } from '../plan/windowLayout.js'
import { photoLoader } from '../render/photoLoader.js'
import { daylightVolume } from './daylight.js'
import { lampMap } from './lampMap.js'
import { lampShader, lampSurroundings, lampUniforms } from '../decor/lampLight.js'
import { coverGlow, coverShader, coverSurface } from '../decor/coverShader.js'
import {
  Color, Data3DTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4,
  RedFormat, RepeatWrapping, ShaderMaterial, SRGBColorSpace, Vector3, Vector4,
} from 'three'

// The unit stays in mm, with +Z down the drawing and +Y up. Batch different
// finishes into one draw using an extra vertex attribute.
export const finish = {
  plain: 0, oak: 1, walnut: 2, linen: 3, wideOak: 4, stone: 5,
  light: 6, frosted: 7, metal: 8, mirror: 9, blackGlass: 10, wall: 11, sheet: 12, abs: 13,
  wallPanel: 14, cabinetGlass: 15, deviceGlass: 16,
  leaf: 17, stile: 18, satin: 19, entryDoor: 20, doorFilm: 21, windowPVC: 22,
  shelfX: 23, shelfZ: 24, applianceGlass: 25, backing: 26, vanityStone: 27,
  smoothPET: 28,
  ...Object.fromEntries(Object.keys(tileSize).map((name,i)=>[name,29+i])),
  porcelain:29+Object.keys(tileSize).length,
}

// Map the product carried by each vertex to its photograph, independently
// of the common grid used for stone and furniture. Floors use their own grid.
function photoSlots(sheet) {
  return sheet.codes.map((code,i)=>'case '+atlas.cells[code].index+': return '+i+'.;').join('\n    ')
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
  // Whether walls, doors or furniture fill the way between two plan points
  // in mm. Stop short of the far end, which lies on a solid surface.
  function blocked(from,to,margin) {
    // Runs for hundreds of lines per step of a walk, so avoid any arrays.
    const dx=to[0]-from[0], dy=to[1]-from[1], dz=to[2]-from[2]
    const length=Math.hypot(dx,dy,dz)
    for (let t=cell;t<length-margin;t+=cell*.8) {
      const s=t/length
      const x=Math.floor((from[0]+dx*s+offset[0])/spacing[0])
      const y=Math.floor((from[1]+dy*s+offset[1])/spacing[1])
      const z=Math.floor((from[2]+dz*s+offset[2])/spacing[2])
      if (data[(z*ny+y)*nx+x]) return true
    }
    return false
  }
  return {texture,update,blocked}
}

// Khronos Neutral removes the 4% reflectance that a PBR dielectric adds to
// its base colour. These finishes have none, so put it back beforehand.
// Otherwise dark finishes lose brightness and shift in hue.
export const toneMap = /* glsl */ `
  #ifdef TONE_MAPPING
    gl_FragColor.rgb+=.04/toneMappingExposure;
  #endif
  #include <tonemapping_fragment>
`

const vertexShader = /* glsl */ `
  attribute float surface, swatch;
  #ifndef USE_UV1
    attribute vec2 uv1;
  #endif
  varying vec3 tint, pos, N, viewDir;
  varying vec2 frontUV, edges;
  varying float kind, cellId, photoId, panelId;
  uniform float reflection;
  uniform float planWidth;
  uniform mat4 sunMatrix;
  varying vec3 sunSpot;
  #ifdef DECOR
    varying vec3 own, ownN;
  #endif
  float photoSlot(int id) {
    switch (id) {
      ${photoSlots(details.films)}
      ${photoSlots(details.papers)}
      default: return -1.;
    }
  }
  float panelSlot(int id) {
    switch (id) {
      ${photoSlots(details.panels)}
      default: return -1.;
    }
  }
  void main() {
    vec3 world = (modelMatrix * vec4(position,1.)).xyz;
    pos = world * .001;
    pos.x = mix(pos.x,planWidth-pos.x,reflection);
    N = mat3(modelMatrix) * normal;
    // Step off the surface, so that it does not shade itself.
    sunSpot = (sunMatrix*vec4(world+normalize(N)*14.,1.)).xyz;
    viewDir = cameraPosition - world;
    if (reflection > .5) {
      N.x *= -1.;
      viewDir.x *= -1.;
    }
    #ifdef DECOR
      own = position*.001;
      ownN = normal;
    #endif
    tint = color;
    frontUV = uv;
    edges = uv1;
    kind = surface;
    cellId = swatch;
    photoId = photoSlot(int(swatch));
    panelId = panelSlot(int(swatch));
    gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
  }
`

const fragmentShader = /* glsl */ `
  #include <common>
  #include <dithering_pars_fragment>
  varying vec3 tint, pos, N, viewDir;
  varying vec2 frontUV, edges;
  varying float kind, cellId, photoId, panelId;
  uniform highp sampler3D field;
  uniform highp sampler3D daylightField;
  uniform sampler2D lampField;
  uniform vec3 daylightSize;
  // The compiler drops a branch that can never run. Keep these constant, so
  // that the standard mode does not have to load the high-quality one.
  // roomLighting: inside the home, lit by the maps of daylight and lamps.
  #ifdef HIGH_QUALITY
    const bool highQuality=true;
    uniform bool roomLighting;
  #else
    const bool highQuality=false, roomLighting=false;
  #endif
  uniform float skyAmount;
  uniform highp sampler2DShadow sunMap;
  uniform vec3 sunDirection, sunColor;
  uniform float sunTexel;
  varying vec3 sunSpot;
  uniform sampler2D floorImage;
  uniform vec3 floorEye;
  uniform vec4 floorView;
  uniform float floorGloss;
  uniform sampler2D grain, samples, films, papers, floors, panels;
  uniform bool samplesReady, filmsReady, papersReady, floorsReady, panelsReady;
  // Display centre and half-width use the same unreflected metres as pos.
  uniform vec3 displayRun;
  uniform vec4 recess[2];
  uniform float ceilingY;
  uniform vec4 boxStrip[8];
  uniform vec4 kitchenStrip[6];
  uniform bool taskLightsOn;
  #if TASK_COUNT > 0
  uniform vec4 taskStrip[TASK_COUNT];
  uniform float taskHeight[TASK_COUNT];
  #endif
  uniform vec3 counterWindow[2], counterHalf[2];
  uniform float cabinetTop;
  uniform vec4 vanityStrip[4];
  uniform bool vanityOn;
  uniform int stripCount;
  uniform bool displayOn, displayVertical, bronzeGlass, seeThrough;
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
  // A light and dark lip on opposite sides of the grout. The two sides
  // cancel out at a distance instead of sparkling when the view moves.
  float tileBevel(vec2 at,vec2 span,float width) {
    vec2 pixel=fwidth(at);
    return joint(at-width,span,width*.76,pixel)-joint(at+width,span,width*.76,pixel);
  }
  uniform vec3 size, origin;
  uniform float front;
  uniform bool tower, shell;
  uniform vec3 windows[24];
  uniform int windowCount;
  uniform bool coveLight, cabinetLight;
  uniform bool controlsOn;
  #if CONTROL_COUNT > 0
  uniform vec3 controlCenter[CONTROL_COUNT],controlHalf[CONTROL_COUNT];
  #endif

  float noise(vec2 at) { return texture2D(grain,at/256.).r; }
  // Mirror the coordinates, not their derivatives. Keep a fixed inset to
  // prevent neighbouring photographs bleeding in or swimming as LOD changes.
  vec3 photo(sampler2D sheet,vec2 grid,vec2 q,float slotId) {
    float id=floor(slotId+.5);
    vec2 slot=vec2(mod(id,grid.x),floor(id/grid.x));
    vec2 st=1.-abs(mod(q,2.)-1.);
    vec2 scale=vec2(textureSize(sheet,0))/grid;
    vec2 inset=vec2(12.)/scale;
    vec2 at=(slot+mix(inset,1.-inset,st))/grid;
    float footprint=length(fwidth(q)*scale);
    vec2 grad=(1.-2.*inset)/grid*min(1.,8./max(.001,footprint));
    vec3 scan=textureGrad(sheet,at,dFdx(q)*grad,dFdy(q)*grad).rgb;
    return mix(scan,tint,smoothstep(6.,16.,footprint));
  }
  vec3 panelPhoto(vec2 q) {
    if (panelId<0. || !panelsReady) return tint;
    return photo(panels,vec2(${details.panels.columns}.,${details.panels.rows}.),q,panelId);
  }
  vec3 paper(vec2 uv) {
    if (photoId<0. || !papersReady) return tint;
    vec2 grid=vec2(${details.papers.columns}.,${details.papers.rows}.);
    // Two offset patches break up the mirrored weave. Bound local contrast
    // so the enlarged fabric threads cannot turn into rows of dark dots.
    vec3 a=photo(papers,grid,uv/.32,photoId);
    vec3 b=photo(papers,grid,uv/.253+vec2(.37,.61),photoId);
    // Use luminance for the weave so the scan's cast does not return
    // when approaching the wall. The tint also works before images load.
    float relief=clamp(dot(mix(a,b,.38)-tint,vec3(.2126,.7152,.0722)),-.10,.10);
    float fibre=noise(uv*vec2(540.,1750.))+noise(uv*vec2(1810.,475.))-1.;
    if (roomLighting) return tint+.56*relief+.026*fibre;
    return tint+.40*relief+.019*fibre;
  }
  // q follows the leaf from hinge to latch. A fine mip-filtered grain
  // supplies close-range detail below the resolution of the scan.
  vec3 film(vec2 q,bool grainOnly) {
    if (photoId<0.) return product(q.yx);
    if (!filmsReady) return tint;
    vec2 grid=vec2(${details.films.columns}.,${details.films.rows}.);
    vec3 scan=photo(films,grid,vec2(q.x,1.-q.y),photoId);
    if (grainOnly) {
      // Use the scan for grain only. Light the unlit tint once below,
      // without inheriting the green-yellow cast of the printed samples.
      scan=tint+dot(scan-tint,vec3(.2126,.7152,.0722));
    }
    float fibre=noise(q*vec2(1370.,165.))-.5;
    float pore=noise(q*vec2(2320.,1880.))-.5;
    return mix(tint,scan,.76)+.042*fibre+.018*pore;
  }
  float occupied(vec3 p, float level) {
    return textureLod(field,(p+origin)/size,level).r;
  }
  float ao(vec3 n) {
    float fine = occupied(pos+.065*n,0.5);
    float near = occupied(pos+.12*n,1.7);
    if (roomLighting) {
      // Only nearby geometry casts a contact shadow. Keep the grounding
      // under furniture stronger than the seams between walls and ceiling.
      float floorContact=max(n.y,0.)*(1.-smoothstep(.04,.24,pos.y));
      float strength=.34+.16*floorContact-.08*max(-n.y,0.);
      return 1.-strength*(1.-exp(-1.45*fine-.80*near));
    }
    float mid = occupied(pos+.24*n,2.8);
    float far = occupied(pos+.47*n,3.8);
    // Preserve contact at the floor, without adding several dark halos from
    // the same wall at coarser mip levels. Roll off smoothly in tight corners.
    float shade = dot(vec4(fine,near,mid,far),vec4(.54,.48,.34,.20));
    if (highQuality) return .39+.61*exp(-2.45*shade);
    return .50 + .50*exp(-2.25*shade);
  }
  float grainLines(vec2 q) {
    float warp = noise(q*vec2(1.8,5.));
    q.y += .036*warp+.007*sin(q.x*12.+warp*4.);
    return (noise(q*vec2(6.,190.))-.5)*.22 + (noise(q*vec2(3.,33.))-.5)*.25
         + (noise(q*vec2(22.,480.))-.5)*.12;
  }
  // One long board or four tile faces per cell. Gradients come from
  // continuous plan coordinates so a seam never samples a neighbouring cell.
  vec3 floorScan(vec2 st,vec2 continuous,vec2 extent,float faces,float face) {
    if (!floorsReady || cellId<0.) return tint;
    vec2 grid=vec2(${details.floors.columns}.*faces,${details.floors.rows}.);
    float id=floor(cellId+.5)*faces+face;
    vec2 slot=vec2(mod(id,grid.x),floor(id/grid.x));
    vec2 pixels=vec2(textureSize(floors,0))/grid;
    vec2 padding=vec2(12.)/pixels;
    vec2 uv=(slot+mix(padding,1.-padding,st))/grid;
    vec2 dx=dFdx(continuous)*extent, dy=dFdy(continuous)*extent;
    float footprint=max(length(dx*pixels),length(dy*pixels));
    vec2 scale=(1.-2.*padding)/grid*min(1.,8./max(.001,footprint));
    vec3 scan=textureGrad(floors,uv,dx*scale,dy*scale).rgb;
    return mix(scan,tint,smoothstep(9.,23.,footprint));
  }
  vec3 floorBoards(vec2 q,bool wide) {
    vec2 span=(wide?vec2(${boardSize.wideOak[1]}.,${boardSize.wideOak[0]}.)
                   :vec2(${boardSize.oak[1]}.,${boardSize.oak[0]}.))*.001;
    float row=floor(q.y/span.y);
    vec2 at=q-vec2(mod(row,3.)*span.x/3.,0.);
    vec2 plank=floor(at/span);
    vec2 uv=fract(at/span);
    float a=textureLod(grain,(plank+.5)/256.,0.).r;
    float b=textureLod(grain,(plank+vec2(37.5,83.5))/256.,0.).r;
    // A different strip of the same board for each plank. Flip length
    // and width independently without mirroring within a plank.
    float c=textureLod(grain,(plank+vec2(13.5,67.5))/256.,0.).r;
    vec2 signs=step(vec2(.5),vec2(a,b));
    vec2 crop=vec2(.58+.39*c,wide?.35:.31);
    vec2 shift=fract(vec2(b*5.31,a*3.67))*(1.-crop);
    vec2 strip=shift+mix(uv,1.-uv,signs)*crop;
    vec3 scan=floorScan(strip,q/span,crop,1.,0.);
    float relief=clamp(dot(scan-tint,vec3(.2126,.7152,.0722)),-.14,.14);
    vec3 wood=tint+relief*(wide?.72:.69);
    float seam=joint(at,span,.0011,fwidth(q));
    float fibres=grainLines(q);
    if (roomLighting) {
      // Preserve the specified tint and reveal the scan beneath the varnish.
      return (wood+.32*relief)*(.975+.158*(a-.5)+.37*fibres-.35*seam);
    }
    if (highQuality) return wood*(.975+.12*(a-.5)+.26*fibres-.30*seam);
    return wood*(.975+.104*(a-.5)+.15*fibres-.24*seam);
  }
  vec3 floorPaving(vec2 q,int k) {
    vec2 span=moduleSize(k);
    vec2 at=q/span;
    vec2 piece=floor(at);
    float variant=textureLod(grain,(piece+.5)/256.,0.).r;
    vec2 st=fract(at);
    if (fract(variant*4.)>.5) st=1.-st;
    vec3 scan=floorScan(st,at,vec2(1.),4.,min(3.,floor(variant*4.)));
    bool entry=k==${finish.entryTile};
    bool bath=k==${finish.bathTile};
    vec3 tile=mix(tint,scan,entry?.86:.72)*(.988+.024*variant);
    // Keep the bathroom's warmer illumination and use pale grout on
    // service balconies, as in the model homes.
    if (bath) tile*=vec3(.954,.787,.661);
    float width=entry?.0015:.0019;
    float jointLine=joint(q,span,width);
    if (highQuality) tile*=1.+.14*tileBevel(q,span,width*1.5)+.026*(noise(q*520.)-.5);
    vec3 grout=entry?tile*.76:mix(tile,vec3(.84,.81,.76),bath?.35:.62);
    return mix(tile,grout,jointLine);
  }
  float stone(vec2 uv) {
    float v = noise(uv*1.9)*.58 + noise(uv*7.)*.24 + noise(uv*24.)*.12 + noise(uv*100.)*.06;
    return .91 + v*.18 - .14*smoothstep(.46,.5,v)*(1.-smoothstep(.5,.54,v));
  }
  float falloff(vec3 d) { return 1./(1.+dot(d,d)); }
  // Intersect the reflected ray with the kitchen glazing. The blurred
  // rectangle follows the viewer without a second render of the kitchen.
  float counterGlint(vec3 ray) {
    float amount=0.;
    for (int i=0;i<2;i++) {
      vec3 span=counterHalf[i];
      if (span.y==0.) break;
      vec3 delta=counterWindow[i]-pos;
      vec3 r=span.z>0.?ray.zyx:ray;
      if (span.z>0.) delta=delta.zyx;
      if (delta.z*r.z>0.) {
        float t=abs(delta.z)/max(.03,abs(r.z));
        vec2 uv=abs(t*r.xy-delta.xy);
        vec2 edge=uv-vec2(span.x+span.z,span.y)+.065;
        float blur=.10+.055*t;
        float aperture=1.-smoothstep(-blur,blur,max(edge.x,edge.y));
        amount=max(amount,aperture*(.74+.26*smoothstep(.0,blur,uv.x))*(1.-smoothstep(3.5,5.,t)));
      }
    }
    return amount;
  }
  // Share of the sun that reaches this point through the windows.
  float sunshine() {
    if (any(greaterThan(abs(sunSpot-.5),vec3(.499)))) return 0.;
    float sum=0.;
    for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++)
      sum+=texture(sunMap,vec3(sunSpot.xy+vec2(i,j)*1.4*sunTexel,sunSpot.z));
    return sum/9.;
  }
  // The room mirrored in a satin floor. Only the camera that the picture was
  // made for may use it, not the ones behind mirrors and panes.
  vec3 floorMirror(vec2 bend,float spread) {
    // Whatever stands on the floor meets its image there, so the image is
    // sharp at its foot. This also keeps the blur from reaching past a wall
    // into the bright view behind it.
    float loose=1.-smoothstep(.03,.30,max(occupied(vec3(pos.x,.7,pos.z),3.6),occupied(vec3(pos.x,.3,pos.z),2.2)));
    spread*=loose;
    bend*=loose;
    vec2 at=gl_FragCoord.xy*floorView.xy;
    at.x=1.-at.x;
    vec3 sum=vec3(0.);
    float turn=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy+floorView.w,vec2(.06711056,.00583715))));
    for (int i=0;i<8;i++) {
      float angle=turn+2.39996*float(i), radius=sqrt((float(i)+.5)/8.);
      // Upright shapes smear along the line of sight on a real floor.
      vec2 tap=vec2(cos(angle)*.45,sin(angle)*1.5)*radius*spread*vec2(floorView.z,1.);
      sum+=min(textureLod(floorImage,clamp(at+bend+tap,.002,.998),1.5*loose).rgb,vec3(2.6));
    }
    return sum/8.;
  }
  #ifdef LAMPS
    ${lampShader}
  #endif
  #ifdef DECOR
    ${coverShader}
  #endif
  void main() {
    // Open the painted outer panes onto the scenery behind them.
    if (seeThrough && kind>6.5 && kind<7.5) discard;
    vec3 n = normalize(N);
    vec3 eye = normalize(viewDir);
    vec3 p = pos;
    float x=p.x, y=p.y, z=p.z;
    vec2 uv = abs(n.y)>.65?p.xz:vec2(abs(n.x)>.65?z:x,y);
    vec3 base = tint;
    float luster = .0;
    int k = int(kind+.5);
    #ifdef DECOR
    ${coverSurface}
    #else
    if (cellId>=0. && k==0) base=product(uv);
    if (k==${finish.wall}) {
      base=paper(uv);
    } else if (k==${finish.leaf}) {
      base=film(frontUV,true);
      // The 50 mm shadow grid is coarser than the clearance under a grip.
      // Keep these small contact shadows attached to the moving panel.
      if (edges.x+edges.y>0.) {
        vec2 lock=vec2(edges.y-82.,1000.*y-955.);
        float rose=1.-smoothstep(25.,49.,length(lock+vec2(0.,3.)));
        float grip=length(vec2(max(abs(lock.x-45.)-43.,0.),lock.y+29.));
        float bevel=1.-smoothstep(0.,22.,min(edges.x,edges.y));
        base*=1.-.29*rose-.105*(1.-smoothstep(0.,38.,grip))-.16*bevel;
      }
      luster=.045;
    } else if (k==${finish.stile} || k==${finish.doorFilm}) {
      vec2 grainUV=k==${finish.stile}?uv:uv.yx;
      base=film(grainUV/vec2(1.15,2.5),true);
      luster=.045;
    } else if (k==${finish.entryDoor}) {
      base*=1.+.36*grainLines(uv.yx)+.065*(noise(uv*420.)-.5);
      luster=.032;
    } else if (k==${finish.satin}) {
      // Broad window reflection and a fine brushed highlight on satin nickel.
      vec3 r=reflect(-eye,n);
      float band=dot(r,vec3(.24,.94,.24));
      base*=.53+.48*smoothstep(-.4,.4,band)+.52*exp(-44.*(band-.27)*(band-.27));
      base+=vec3(.22)*pow(1.-abs(dot(eye,n)),3.);
      luster=.22;
    } else if (k==${finish.shelfX} || k==${finish.shelfZ}) {
      // The scan grain runs along its second coordinate. Rotate the top
      // with each return of an L or U, including in a mirrored unit.
      vec2 board=abs(n.y)>.65?(k==${finish.shelfX}?p.zx:p.xz):uv.yx;
      base=film(board/vec2(1.15,2.5),true);
      luster=.045;
    } else if (k==${finish.vanityStone}) {
      // The top, front edge and mirror upstand share the long Z axis.
      vec2 slab=abs(n.y)>.65?p.zx:uv;
      vec3 scan=panelPhoto(slab/vec2(.82,.32));
      vec3 flecks=panelPhoto(slab/vec2(.51,.19)+vec2(.23,.56));
      base=mix(scan,flecks,.36)*vec3(1.,1.006,1.04)+.035*(noise(slab*850.)-.5);
      luster=.11;
    } else if (k==${finish.smoothPET}) {
      // Retain the solid-colour PET without magnifying the print screen.
      base=mix(tint,product(uv/vec2(.85,.38)),.08);
      luster=.05;
    } else if (k==${finish.sheet}) {
      // LPM cabinet doors have upright wood grain. Do not send the PET
      // or melamine samples through the PVC door-film lookup.
      base=panelId>=0.?panelPhoto(uv.yx/vec2(1.42,.71)):product(uv/vec2(1.12,.48));
      luster=.045;
    } else if (k==${finish.backing}) {
      // Two small fabric swatches show a close-up of the weave.
      base=panelId>=0.?panelPhoto(uv.yx/vec2(2.25,1.12)):
        mix(tint,product(uv/vec2(.32,.14)),.37);
      luster=.032;
    } else if (k==${finish.windowPVC}) {
      // Window films have a very low contrast under diffuse light. Keep
      // the colour of the film independent of the scan and of the room.
      // Negative values mark the unwrapped back of the frame.
      if (photoId>=0.) base=mix(tint,film(frontUV,true),.32*min(1.,1.+edges.x));
      float grazing=pow(max(0.,1.-abs(dot(eye,n))),4.);
      base+=vec3(.055)*grazing;
      // Local to the room-facing stile. The grip moves with its shadow.
      if (edges.x>0.) {
        float dx=abs(edges.x-.5);
        float grip=length(vec2(dx,max(abs(edges.y+.12)-.82,0.)));
        float plate=length(vec2(max(dx-.21,0.),max(abs(edges.y-.55)-.34,0.)));
        base*=1.-.19*(1.-smoothstep(.0,.45,grip))-.31*(1.-smoothstep(.0,.16,plate));
      }
      luster=.075;
    } else if (k==13) {
      base*=1.-.095*joint(uv,vec2(.6,1.2),.003);
      luster=.09;
    } else if (k==${finish.wallPanel}) {
      base=film(uv/vec2(1.15,2.5),true);
      base*=1.-.31*joint(uv,vec2(.91,2.8),.002);
      luster=.065;
    } else if (k==${finish.blackGlass}) {
      // A cool, dark reflection remains when planar reflections are off.
      vec3 r=reflect(-eye,n);
      base+=vec3(.022,.026,.033)*smoothstep(-.25,.55,r.y);
      luster=.052;
    } else if (k==${finish.applianceGlass}) {
      vec3 r=reflect(-eye,n);
      base+=.044*exp(-14.*pow(abs(r.y+.22*r.x),2.));
      luster=.19;
    } else if (k==${finish.cabinetGlass}) {
      // A broad highlight moves with the viewer on the glass doors.
      vec3 r=reflect(-eye,n);
      float sky=smoothstep(-.5,.55,r.y);
      float band=pow(max(0.,1.-abs(r.y+.24*(r.x+r.z)-.15)),9.);
      base=product(uv/vec2(2.2,.94))*(.58+.23*sky)+vec3(.14,.15,.16)*band;
      if (bronzeGlass) base=base*vec3(.30,.235,.186)+vec3(.054,.043,.028)*band;
      luster=.29;
    } else if (k==${finish.entryTile} || k==${finish.bathTile} || k==${finish.balconyTile}) {
      base=floorPaving(p.xz,k);
      luster=.07;
    } else if (k==${finish.porcelain}) {
      if (roomLighting) {
        base*=.84;
        luster=.17;
      }
    } else if (k>=${finish.bathWide}) {
      vec2 span=moduleSize(k);
      bool splash=k==${finish.backsplash} || (k>=${finish.kitchen1000} && k<=${finish.kitchen1200});
      bool slab=k>=${finish.slab1000};
      vec2 at=splash?uv-vec2(0.,.908):uv;
      vec2 piece=floor(at/span);
      // One clean face per module. Flip the long side for upright tiles
      // and sample slightly different portions on neighbouring pieces.
      vec2 st=at/span;
      if (span.y>span.x) st=st.yx;
      float variation=textureLod(grain,(piece+.5)/256.,0.).r;
      base=panelPhoto(st+vec2(variation,variation*.61)*.36);
      base*=.982+.036*variation;
      float seam=slab?.0015:.0025;
      bool bath=k==${finish.bathWide} || k==${finish.bathTall};
      if (bath) {
        // Soften the scan grain and warm the tile under the bathroom light.
        base=mix(tint,base,.60)*vec3(.90,.82,.76);
      }
      float jointTone=bath?.11:(slab?-.27:-.36);
      float rim=highQuality ? .13*tileBevel(at,span,seam*1.35) : .055*joint(at-.003,span,seam);
      if (roomLighting) {
        base+=.22*clamp(base-tint,vec3(-.1),vec3(.1));
        rim*=1.22;
      }
      base*=1.+jointTone*joint(at,span,seam)+rim;
      luster=slab?.14:.08;
    } else if (k==${finish.oak} || k==${finish.wideOak}) {
      base=floorBoards(p.xz,k==${finish.wideOak});
      luster=.06;
    } else if (k==2) {
      base *= 1.+grainLines(uv)*1.6;
      luster=.055;
    } else if (k==${finish.linen}) {
      base *= .8+.4*noise(uv*565.)+.09*(noise(uv*45.)-.5);
      base += vec3(.053)*pow(1.-abs(dot(eye,n)),3.);
    } else if (k==5) {
      base = cellId<0. ? base*stone(uv) : product(uv/vec2(.84,.36));
      luster=.12;
    } else if(k==${finish.metal}) {
      float band = sin(dot(reflect(-eye,n),vec3(2.,6.,1.)));
      base *= .63+.61*band*band;
      if (highQuality) base*=1.+.12*(noise(uv*vec2(24.,1200.))-.5);
      luster=.38;
    } else if(k==9) {
      base *= .88+.15*sin(uv.x*4.)+.09*sin((uv.x+uv.y)*2.4);
      luster=.3;
    }
    #endif
    vec3 light, sheen=vec3(0.);
    float ambientVisibility=ao(n);
    #ifdef DECOR
      // The room's grid is too coarse for the piece itself, which brings its
      // own shading. Keep only part of the grid, for the walls around it.
      ambientVisibility=mix(1.,ambientVisibility,.35)*(.24+.76*edges.x);
    #endif
    if (roomLighting) {
      // Sample slightly on the room side of a surface, away from the wall.
      vec4 incoming=texture(daylightField,(p+.16*n)/daylightSize);
      vec3 flux=(incoming.rgb*255.-128.)/127.;
      float energy=incoming.a*1.275;
      // Pale walls and the ceiling return light into rooms even when
      // their windows are small or behind a partition. Roll off only the
      // added daylight so the boards by a window retain their grain.
      float face=.97-.08*abs(n.y)+.063*n.x-.03*n.z;
      // Window visibility is already baked into the daylight field.
      // Occlude only the ambient fill, keeping window and lamp light intact.
      float interior=1.-smoothstep(.02,.42,energy);
      vec3 fill=mix(vec3(.70,.70,.708),vec3(.825,.818,.805),interior);
      vec3 night=vec3(.746,.70,.65);
      #ifdef LAMPS
        night*=mix(.07,1.,houseLights);
        fill*=mix(.80,1.,houseLights);
      #endif
      light=mix(night,fill,skyAmount)*face*ambientVisibility;
      float diffuse=skyAmount*(.44*energy+1.30*max(dot(flux,n),0.));
      float bounce=diffuse/(1.+1.05*diffuse);
      light+=mix(vec3(1.,.84,.66),vec3(1.,1.,1.02),skyAmount)
        *bounce*(1.16-.52*abs(n.y));
      float facing=dot(n,sunDirection);
      if (facing>0.) light+=sunColor*facing*sunshine()*.83;

      // Direct light follows the surface normal. A softer warm wash also
      // reaches the ceiling behind the panels and the tops of the walls.
      vec4 lamp=texture2D(lampField,(p.xz+.13*n.xz)/daylightSize.xz);
      #ifdef LAMPS
        lamp.ba*=houseLights;
      #endif
      vec2 toLamp=(lamp.rg*255.-128.)/32.;
      float drop=max(0.,ceilingY-y);
      vec3 direction=normalize(vec3(toLamp.x,drop+.14,toLamp.y));
      vec3 warm=mix(vec3(1.,.83,.62),vec3(1.,.90,.76),skyAmount);
      float pool=lamp.b*(.29+.62*max(0.,dot(n,direction)));
      float glow=lamp.a*smoothstep(.0,.21,lamp.b)*exp(-4.8*drop);
      // Keep the housing and diffuser legible against the ceiling wash.
      if (k==${finish.plain}) glow*=.48;
      light+=warm*((1.-.42*skyAmount)*pool+1.25*glow);
      // Broad satin highlights on boards, sharper on stone and fittings.
      // Perturb the reflection with the existing grain, without another map.
      if (luster>.01) {
        bool wood=k==${finish.oak} || k==${finish.wideOak};
        bool metal=k==${finish.metal} || k==${finish.satin};
        // Reserve headroom for the satin reflection on pale wood.
        if (wood) light*=mix(.82,.74,skyAmount);
        float relief=noise(uv*(wood?vec2(9.,185.):vec2(87.)))-.5;
        vec3 r=reflect(-eye,n);
        float align=max(0.,dot(r,flux)*inversesqrt(dot(flux,flux)+.0005));
        float highlight=pow(align,metal?28.:(wood?4.:10.));
        float edge=pow(1.-clamp(abs(dot(eye,n)),0.,1.),3.);
        #ifdef DECOR
          // Furniture mirrors the windows themselves instead.
          highlight=edge=0.;
        #endif
        sheen=vec3(.96,1.,1.06)*skyAmount*energy*luster*(.18+highlight*(2.8+3.*edge))
          *(1.+.38*relief);
        bool worktop=k==${finish.stone} || k==${finish.top1620} || k==${finish.top1600};
        if (worktop && n.y>.9) {
          float grain=noise(uv*160.)-.5;
          base*=1.+.13*grain+.105*(noise(uv*29.)-.5);
          float window=counterGlint(r)*smoothstep(.008,.085,energy);
          sheen+=vec3(.8,.91,1.)*skyAmount*window*(.244+.056*grain);
        }
        if (metal) {
          // A polished fitting picks up the dark floor, bright ceiling
          // and a thin highlight along its curved rim.
          base*=.56+.48*smoothstep(-.16,.19,r.y);
          sheen+=vec3(.22,.24,.26)*(edge+.65*pow(max(0.,r.y),16.));
          sheen+=warm*lamp.b*.75*pow(max(0.,dot(r,direction)),32.);
        }
        if (r.y>.12 && (worktop || metal || k>=${finish.bathWide})) {
          vec2 hit=p.xz+r.xz*(drop/r.y);
          float glint=texture2D(lampField,hit/daylightSize.xz).a;
          #ifdef LAMPS
            glint*=houseLights;
          #endif
          sheen+=warm*lamp.b*luster*glint*glint*3.3*smoothstep(.12,.32,r.y);
        }
        // The bevels already modelled on cabinet doors catch the light
        // while the broad faces keep a matte finish.
        if (k==${finish.sheet} || k==${finish.smoothPET}) {
          float bevel=1.-max(abs(n.y),max(abs(n.x),abs(n.z)));
          sheen+=warm*lamp.b*.25*smoothstep(.01,.26,bevel);
        }
      }
      #if TASK_COUNT > 0
      // Actual diffusers below the cabinets and hood. Use the brightest
      // strip at each point so a corner never receives two full washes.
      if (taskLightsOn && y>.81 && y<1.56) {
        float wash=0.;
        for (int i=0;i<TASK_COUNT;i++) {
          vec4 u=taskStrip[i];
          vec2 offset=clamp(p.xz,u.xy-u.zw,u.xy+u.zw)-p.xz;
          float gap=taskHeight[i]-y;
          float facing=dot(n,vec3(offset.x,gap,offset.y));
          float d2=dot(offset,offset);
          float spread=.12+.32*max(0.,gap);
          float weight=spread/(spread+d2*3.);
          wash=max(wash,weight*weight*smoothstep(.0,.12,facing)*smoothstep(-.015,.035,gap)/(1.+3.2*abs(gap)));
        }
        light+=vec3(1.,.79,.51)*wash*smoothstep(.81,.9,y)*1.62;
      }
      #endif
    } else {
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
      // Neutral daylight bounce lifts interior walls and ceilings. Retain
      // orientation and contact shadows, and leave headroom by the glazing.
      light = vec3(.95,.942,.93) * (.97+.07*n.y+.068*n.x+.038*n.z);
      light += vec3(.23,.255,.29)*day*(1.+n.z*sign(z-5.)*.55);
    }
    // The 113 mirror light washes the ledge and its stone upstand.
    if (k==${finish.vanityStone}) light+=vec3(.58,.56,.54)*(.63+.37*max(n.y,0.));
    if (!shell) light += vec3(.021,.023,.025)*max(.0,z-(tower?12.:7.))*max(0.,n.y);
    if (!roomLighting && cabinetLight) {
      float rearRun = front>9. ? smoothstep(6.55,6.67,x)*(1.-smoothstep(9.36,9.48,x))
        *(1.-smoothstep(.0,.36,z-.22)) : 0.;
      // Fade before the end face to avoid flicker across the cabinet side.
      vec2 run = front>9. ? vec2(.56,3.) : vec2(2.25,5.16);
      float sideRun = smoothstep(run.x,run.x+.12,z)*(1.-smoothstep(run.y-.18,run.y,z));
      float task = exp(-5.*abs(y-1.47))*(rearRun+sideRun*(1.-smoothstep(.0,.47,abs(x-6.85))));
      light += vec3(1.,.84,.61)*task*1.1;
    }
    if (coveLight) {
      // The tape faces up behind a lip. The bright band belongs to the
      // raised plane, with a much softer wash under the surrounding soffit.
      for (int i=0;i<2;i++) {
        vec4 c=recess[i];
        if (c.z==0.) break;
        vec2 edge=abs(p.xz-c.xy)-c.zw;
        float dist=max(edge.x,edge.y);
        if (dist>.95) continue;
        float bounce=smoothstep(0.,.07,y-ceilingY)*exp(-6.4*abs(dist+.065));
        vec3 strip=roomLighting?vec3(1.,.887,.72):vec3(.80,.91,1.);
        light+=strip*(2.05*bounce+.12*smoothstep(0.,.08,y-ceilingY));
        float spill=roomLighting?mix(.34,.16,skyAmount):.10;
        light+=vec3(1.,.89,.74)*spill*exp(-3.*max(0.,dist));
      }
      if (y>1.35) for (int i=0;i<8;i++) {
        vec4 run=boxStrip[i];
        if (run.z==0. && run.w==0.) break;
        float d=length(clamp(p.xz,run.xy,run.zw)-p.xz);
        light+=vec3(1.,.83,.63)*1.5*exp(-9.*d-6.*abs(y-ceilingY+.02));
      }
    }
    // The upper tape faces the ceiling. Use the nearest lit run so
    // corners do not get twice the light and the hood stays clear.
    if (stripCount>0 && (y>cabinetTop || (!roomLighting && y>.81 && y<1.47))) {
      float distance2=1.;
      for (int i=0;i<6;i++) {
        if (i>=stripCount) break;
        vec4 u=kitchenStrip[i];
        vec2 v=clamp(p.xz,u.xy,u.zw)-p.xz;
        distance2=min(distance2,dot(v,v));
      }
      if (y>cabinetTop) {
        float gap=ceilingY-cabinetTop;
        float spread=.15+.42*gap;
        float wash=exp(-distance2/(spread*spread))*smoothstep(0.,gap,y-cabinetTop);
        // The wall catches softer reflected light than the ceiling.
        float bounce=k==${finish.metal} ? .08 : .38;
        light+=vec3(1.,.93,.82)*wash*max(-n.y,bounce)*4.8;
      } else {
        float d=sqrt(distance2);
        float task=exp(-4.*d-3.4*abs(1.42-y))*(1.-smoothstep(.45,.8,d))
          *smoothstep(.81,.91,y)*(1.-smoothstep(1.45,1.47,y));
        light+=vec3(1.,.84,.63)*1.14*task;
      }
    }
    // Warm white indirect mode. Limit the spill to the tiled recess
    // between the stone ledge and the underside of the mirror cabinet.
    if (vanityOn && y>1.0 && y<1.32) for (int i=0;i<4;i++) {
      vec4 run=vanityStrip[i];
      if (run.z==0.) break;
      // Signed half sizes encode which side of the wall faces the room.
      vec2 delta=p.xz-run.xy;
      vec2 halfSize=abs(run.zw);
      float depth=halfSize.x<halfSize.y?delta.x*sign(run.z):delta.y*sign(run.w);
      if (depth<-.125) continue;
      float d=length(max(abs(delta)-halfSize,vec2(0.)));
      light+=vec3(1.,.80,.59)*2.6*exp(-7.*d-6.*abs(1.29-y))*smoothstep(1.,1.06,y);
    }
    if (displayOn) {
      vec2 uvCase = displayVertical ? p.zx : p.xz;
      float side = abs(uvCase.x-displayRun.x);
      // The lit niche faces positive X or Z. Its stone backing is 70 mm
      // behind the strip and separates it from the pantry in the next room.
      float depth = uvCase.y-displayRun.y;
      if (side<displayRun.z+.18 && depth>-.07 && depth<.68 && y>.67 && y<2.39) {
        float band = max(0.,side-displayRun.z+.035);
        float span = exp(-band*18.-abs(depth)*4.);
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
    #ifdef LAMPS
      #ifndef DECOR
        float gloss=luster*.8;
      #endif
      // Dim the standard room before adding the light from placed lamps.
      if (!roomLighting) light*=mix(.05,1.,max(houseLights,skyAmount));
      light+=lampLight(p,n,eye,gloss,sheen)*mix(1.,ambientVisibility,.5);
    #endif
    float spec = pow(max(dot(reflect(-eye,n),normalize(vec3(.12,.43,.9))),0.),7.);
    vec3 lit = base*light+vec3(.03+spec)*luster+sheen;
    if (!roomLighting) lit*=ambientVisibility;
    else if (floorGloss>0. && n.y>.9 && y<.03 && distance(cameraPosition,floorEye)<1.) {
      bool wood=k==${finish.oak} || k==${finish.wideOak};
      bool tiled=k==${finish.entryTile} || k==${finish.bathTile} || k==${finish.balconyTile};
      if (wood || tiled) {
        // Varnish follows the grain a little, and boards never lie quite flat.
        vec2 bend=vec2(noise(uv*vec2(5.,70.))-.5,noise(uv*vec2(3.,41.)+.37)-.5)*(wood ? .0075 : .003);
        float fresnel=.035+.47*pow(1.-clamp(dot(eye,n),0.,1.),3.2);
        float sheet=floorGloss*(wood ? 1. : .8)*fresnel;
        lit=mix(lit,floorMirror(bend,wood ? .024 : .011),sheet);
      }
    }
    // Housings are thinner than a 50 mm cell of the occupancy field.
    // Only shade the finished wall surface immediately behind each one.
    #if CONTROL_COUNT > 0
    if (controlsOn && y>1.1 && y<1.62 && abs(n.y)<.01) {
      for (int i=0;i<CONTROL_COUNT;i++) {
        vec3 delta=abs(p-controlCenter[i]);
        if (any(greaterThan(delta,controlHalf[i]+.05)) || dot(delta,abs(n))>.001) continue;
        vec3 gap=max(delta-controlHalf[i],vec3(0.));
        lit*=1.-.55*exp(-length(gap)*134.);
        break;
      }
    }
    #endif
    #ifdef LAMPS
      if (k==6) lit=base*mix(light,vec3(6.),houseLights);
    #else
    if (k==6) lit=base*6.;
    #endif
    #ifdef DECOR
    ${coverGlow}
    #endif
    if (k==${finish.deviceGlass}) {
      // The display emits its own light. A soft highlight moves across both
      // the black border and the illuminated markings as the viewer passes.
      vec3 r=reflect(-eye,n);
      float edge=pow(1.-abs(dot(eye,n)),4.);
      float band=r.y+.36*(r.x+r.z)+.13;
      float sky=.002+.018*exp(-20.*band*band)+.16*edge;
      lit=base*(1.-.55*edge)+sky*vec3(.82,.91,1.);
    }
    if (k==7) {
      float haze = smoothstep(.06,1.94,y);
      lit = mix(vec3(.64,.73,.72),vec3(2.,2.06,2.1),haze);
      lit *= (.82+.18*ambientVisibility);
    }
    gl_FragColor = vec4(lit,1.);
    ${toneMap}
    #include <colorspace_fragment>
    #include <dithering_fragment>
  }
`

// The photographs and grain are the same for every plan and option. The
// viewer loads them once and owns them. Each material refers to the same
// uniform objects, so a sheet that arrives late reaches all of them.
export function finishSheets(onReady) {
  const uniforms={
    samples:{value:null}, samplesReady:{value:false},
    films:{value:null}, filmsReady:{value:false},
    papers:{value:null}, papersReady:{value:false},
    floors:{value:null}, floorsReady:{value:false},
    panels:{value:null}, panelsReady:{value:false},
    grain:{value:noiseMap()},
    seeThrough:{value:false},skyAmount:{value:1},...lampUniforms(),
    // Set by sunlight.js and reflections.js in the high-quality mode.
    sunMap:{value:null},sunMatrix:{value:new Matrix4()},sunTexel:{value:0},
    sunDirection:{value:new Vector3()},sunColor:{value:new Color(0,0,0)},
    floorImage:{value:null},floorEye:{value:new Vector3()},floorView:{value:new Vector4()},floorGloss:{value:0},
  }
  let disposed=false
  if (typeof document!=='undefined') {
    const loader=photoLoader()
    function load(name,url,{width,height}) {
      loader.load(url,texture=>{
        if (disposed) return texture.dispose()
        // Never interpret a cached sheet using another layout. Its own
        // product tints remain available if a photo is missing or stale.
        if (texture.image.width!==width || texture.image.height!==height) {
          texture.dispose()
          return
        }
        texture.colorSpace=SRGBColorSpace
        texture.flipY=false
        // Floors and long walls are mostly seen at a glancing angle.
        if (name!=='samples') texture.anisotropy=8
        uniforms[name].value=texture
        uniforms[name+'Ready'].value=true
        onReady?.()
      })
    }
    load('floors',floorURL,details.floors)
    load('samples',finishURL,{width:atlas.columns*384,height:atlas.rows*160})
    load('films',new URL('./door-films.jpg',import.meta.url).href,details.films)
    load('papers',new URL('./wallpapers.jpg',import.meta.url).href,details.papers)
    load('panels',panelURL,details.panels)
  }
  return {uniforms,dispose() {
    disposed=true
    for (const name of ['samples','films','papers','floors','panels','grain']) uniforms[name].value?.dispose()
  }}
}

export function surfaceMaterial(plan,sheets,{boxLights=[],kitchenLights,controls=[],ceilingLamps=[],taskLamps=[]}={}) {
  const tower=plan.key==='84B'
  const display=plan.fittings.find(f=>f.display)?.display
  const recess=[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]
  const boxStrip=Array.from({length:8},(_,i)=>new Vector4(...(boxLights[i]??[0,0,0,0])).multiplyScalar(.001))
  const kitchenStrip=Array.from({length:6},(_,i)=>new Vector4(...(kitchenLights?.strips[i]??[0,0,0,0])).multiplyScalar(.001))
  const vanityStrip=Array.from({length:4},()=>new Vector4())
  plan.installation.ceiling.filter(c=>c.kind==='sensor').forEach(({x,z,w,d,side},i)=>{
    vanityStrip[i].set(x,z,side*w/2,side*d/2).multiplyScalar(.001)
  })
  plan.installation.ceiling.filter(isTray).forEach(({x,z,w,d},i)=>recess[i].set(x,z,w/2,d/2).multiplyScalar(.001))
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
  const counterWindow=[new Vector3(),new Vector3()], counterHalf=[new Vector3(),new Vector3()]
  let count=0
  for (const o of plan.geometry.openings) {
    if (!o.exterior || o.kind!=='glass' || !openingSides(plan,o).some(s=>/주방$|조리대/.test(s.room))) continue
    const [sill,head]=windowProfile(o,plan), mid=(o.start+o.end)/2, w=o.end-o.start
    counterWindow[count].set(o.vertical?o.axis:mid,(sill+head)/2,o.vertical?mid:o.axis).multiplyScalar(.001)
    counterHalf[count].set(o.vertical?0:w,head-sill,o.vertical?w:0).multiplyScalar(.0005)
    if (++count===counterWindow.length) break
  }
  // Cap the longest texture axis for wide penthouses on mobile GPUs.
  const spacing=shell ? [Math.max(cell,Math.ceil((plan.width+900)/512)),cell,cell] : [cell,cell,cell]
  const dims=shell ? [Math.ceil((plan.width+900)/spacing[0]),64,Math.ceil((plan.height+900)/cell)]
    : tower?[232,64,328]:[304,64,224]
  const field = occupancy(dims,spacing)
  let daylight, ceilingLights, sunshine, dirty=true
  const controlCenter=[],controlHalf=[]
  for (const {face:{vertical,axis,side},device,u,offset} of controls) {
    const wall=axis+side*offset,half=device.width/2-2
    controlCenter.push(new Vector3(vertical?wall:u,device.elevation-4,vertical?u:wall).multiplyScalar(.001))
    controlHalf.push(new Vector3(vertical?0:half,device.height/2-2,vertical?half:0).multiplyScalar(.001))
  }
  const material = new ShaderMaterial({
    vertexColors:true, dithering:true, vertexShader, fragmentShader,
    defines:{CONTROL_COUNT:controls.length,TASK_COUNT:taskLamps.length},
    uniforms:{
      controlsOn:{value:false},controlCenter:{value:controlCenter},controlHalf:{value:controlHalf},
      ...sheets.uniforms, field:{ value:field.texture },
      roomLighting:{value:false},
      daylightField:{value:null},lampField:{value:null},daylightSize:{value:new Vector3(1,1,1)},
      size:{value:new Vector3(...dims.map((n,i)=>n*spacing[i]/1000))},
      origin:{value:new Vector3(...offset).multiplyScalar(.001)},
      shell:{value:shell},windows:{value:windows},windowCount:{value:windowCount},
      tower:{value:tower}, planWidth:{value:plan.width/1000},
      front:{value:tower?(plan.expanded?15.25:13.81):(plan.expanded?10.05:8.54)},
      coveLight:{value:false}, cabinetLight:{value:false},
      taskLightsOn:{value:false},
      taskStrip:{value:taskLamps.map(({x,z,w,d})=>new Vector4(x,z,w/2,d/2).multiplyScalar(.001))},
      taskHeight:{value:taskLamps.map(({y})=>y*.001)},
      counterWindow:{value:counterWindow},counterHalf:{value:counterHalf},
      ceilingY:{value:ceilingHeightFor(plan)*.001},
      recess:{value:recess},boxStrip:{value:boxStrip},kitchenStrip:{value:kitchenStrip},
      stripCount:{value:0},cabinetTop:{value:(kitchenLights?.top??0)*.001},
      vanityStrip:{value:vanityStrip},vanityOn:{value:false},
      bronzeGlass:{value:['99','113'].includes(plan.key)},
      displayOn:{value:false},displayRun:{value:displayRun},displayVertical:{value:!!display?.vertical},
      displayStyle:{value:['open','glass','flap'].indexOf(display?.style)},
      reflection:{value:plan.mirrored?1:0},
    },
  })
  // Movable furniture shares every input with the home around it.
  let furniture=null
  function decorate() {
    if (furniture) return furniture
    material.defines.LAMPS=1
    material.needsUpdate=true
    lampSurroundings(material.uniforms,plan)
    furniture=new ShaderMaterial({
      vertexColors:true, dithering:true, vertexShader, fragmentShader,
      defines:{...material.defines,DECOR:1},
    })
    furniture.uniforms=material.uniforms
    return furniture
  }
  return {
    material, decorate, blocked:field.blocked,
    update(groups) {
      field.update(groups)
      dirty=true
    },
    // pools: a new function whenever the light outside has changed.
    lighting(highQuality,inside,altitude,pools) {
      const {uniforms:u,defines}=material
      if (!!defines.HIGH_QUALITY!==!!highQuality) {
        defines.HIGH_QUALITY=!!highQuality
        material.needsUpdate=true
        if (furniture) {
          furniture.defines.HIGH_QUALITY=!!highQuality
          furniture.needsUpdate=true
        }
      }
      u.roomLighting.value=!!highQuality && inside
      if (daylight && (!highQuality || pools!==sunshine)) {
        daylight.texture.dispose()
        ceilingLights.texture.dispose()
        daylight=u.daylightField.value=null
        ceilingLights=u.lampField.value=null
        dirty=true
      }
      // Placed lamps respond to the sky in both modes. Keep the overhead view bright.
      u.skyAmount.value=inside ? Math.sqrt(Math.max(0,Math.sin(altitude*Math.PI/180))) : 1
      if (!highQuality || !inside) return
      if (!dirty) return
      daylight??=daylightVolume(plan,(sunshine=pools)?.())
      ceilingLights??=lampMap(plan,ceilingLamps)
      daylight.bake(field.blocked)
      ceilingLights.bake(field.blocked)
      u.daylightField.value=daylight.texture
      u.lampField.value=ceilingLights.texture
      u.daylightSize.value=daylight.extent
      dirty=false
    },
    dispose() {
      daylight?.texture.dispose()
      ceilingLights?.texture.dispose()
      field.texture.dispose()
      material.dispose()
      furniture?.dispose()
    },
  }
}
