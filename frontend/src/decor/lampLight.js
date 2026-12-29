import {
  Color, Data3DTexture, DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, PerspectiveCamera,
  ShaderMaterial, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { windowProfile } from '../plan/windowLayout.js'
import { finish } from '../unit/materials.js'
import { sunLayer } from '../unit/sunlight.js'
import { cover } from './cover.js'

const rad=Math.PI/180, tile=1024
// How bright a room with its ceiling lights on is taken to be, in lux.
// This turns the published lumens of a lamp into the units of the shader.
const roomLux=82

// Colour of a white surface under light of this temperature, next to the
// ceiling lights of the home. After Tanner Helland's fit of the black body.
export function warmth(kelvin) {
  const t=kelvin/100
  const green=(99.47*Math.log(t)-161.12)/255, blue=(138.52*Math.log(t-10)-305.04)/255
  return new Color().setRGB(1,green,blue).lerp(new Color(1,1,1),.34)
}

// Up to `max` lamps, each with one depth map from its bulb, side by side in
// one texture. They are only drawn again when something has moved.
export const maxLamps=4
export function lampUniforms() {
  const each=make=>({value:Array.from({length:maxLamps},make)})
  return {
    houseLights:{value:1}, lampCount:{value:0}, roomExtent:{value:new Vector3(1,1,1)},
    lampAt:each(()=>new Vector3()), lampAim:each(()=>new Vector3()), lampTone:each(()=>new Vector3()),
    lampCone:each(()=>new Vector4()), lampMatrix:each(()=>new Matrix4()),
    lampShadow:{value:null}, lampBounce:{value:null},
    paneCount:{value:0}, paneAt:{value:Array.from({length:12},()=>new Vector3())},
    paneHalf:{value:Array.from({length:12},()=>new Vector3())},
  }
}

// The size of the home and its windows, which glossy furniture mirrors.
export function lampSurroundings(uniforms,plan) {
  uniforms.roomExtent.value.set(plan.width,ceilingHeightFor(plan),plan.height).multiplyScalar(.001)
  const panes=plan.geometry.openings.filter(o=>o.kind==='glass' && o.exterior).slice(0,12)
  uniforms.paneCount.value=panes.length
  panes.forEach((o,i)=>{
    const [bottom,top]=windowProfile(o,plan), mid=(o.start+o.end)/2, half=(o.end-o.start)/2
    uniforms.paneAt.value[i].set(o.vertical?o.axis:mid,(bottom+top)/2,o.vertical?mid:o.axis).multiplyScalar(.001)
    uniforms.paneHalf.value[i].set(o.vertical?0:half,(top-bottom)/2,o.vertical?half:0).multiplyScalar(.001)
  })
}

export function lampRig(renderer,uniforms) {
  let target=null, bounce=null, seen=null, revision, list=null
  const depth=new ShaderMaterial({
    side:DoubleSide,
    vertexShader:`attribute float surface; varying float kind;
      void main() { kind=surface; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying float kind;
      void main() { if (abs(kind-${finish.frosted}.)<.5 || abs(kind-${cover.bulb}.)<.5) discard; gl_FragColor=vec4(1.); }`,
  })
  const camera=new PerspectiveCamera()
  camera.layers.set(sunLayer)

  function update(scene,model,plan,lamps) {
    if (seen===model && revision===model.revision && list===lamps) return
    seen=model
    revision=model.revision
    list=lamps
    const shown=lamps.slice(0,maxLamps)
    uniforms.lampCount.value=shown.length
    if (!shown.length) return
    target??=(()=>{
      const next=new WebGLRenderTarget(tile*2,tile*2)
      next.depthTexture=new DepthTexture(tile*2,tile*2)
      next.depthTexture.compareFunction=LessEqualCompare
      next.depthTexture.magFilter=next.depthTexture.minFilter=LinearFilter
      return next
    })()
    const flip=x=>plan.mirrored ? plan.width-x : x, sign=plan.mirrored ? -1 : 1
    const previous=renderer.getRenderTarget(), {background,overrideMaterial}=scene
    scene.background=null
    scene.overrideMaterial=depth
    target.scissorTest=true
    shown.forEach((lamp,i)=>{
      const {at,aim,lumens,kelvin,inner,outer,near,on=true}=lamp
      const column=i%2, row=i>>1
      Object.assign(camera,{fov:Math.min(150,2*outer+8),aspect:1,near,far:9000})
      camera.updateProjectionMatrix()
      camera.up.set(Math.abs(aim[1])>.9 ? 1 : 0,Math.abs(aim[1])>.9 ? 0 : 1,0)
      camera.position.set(flip(at[0]),at[1],at[2])
      camera.lookAt(flip(at[0])+sign*aim[0],at[1]+aim[1],at[2]+aim[2])
      camera.updateMatrixWorld()
      target.viewport.set(column*tile,row*tile,tile,tile)
      target.scissor.copy(target.viewport)
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)
      uniforms.lampMatrix.value[i].multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
        .premultiply(new Matrix4().set(.25,0,0,.25+column*.5, 0,.25,0,.25+row*.5, 0,0,.5,.5, 0,0,0,1))
      uniforms.lampAt.value[i].set(...at).multiplyScalar(.001)
      uniforms.lampAim.value[i].set(...aim).normalize()
      // Candela along the axis of a beam that fades like a matt emitter.
      const candela=lumens/(Math.PI*Math.sin((inner+outer)/2*rad)**2)
      const tone=warmth(kelvin)
      uniforms.lampTone.value[i].set(tone.r,tone.g,tone.b).multiplyScalar(on ? candela/roomLux : 0)
      uniforms.lampCone.value[i].set(Math.cos(inner*rad),Math.cos(outer*rad),on ? 1 : 0,near*.001)
    })
    target.scissorTest=false
    renderer.setRenderTarget(previous)
    Object.assign(scene,{background,overrideMaterial})
    uniforms.lampShadow.value=target.depthTexture
    bounce??=bounceVolume(plan)
    bounce.bake(shown.filter(lamp=>lamp.on!==false),model.blocked,model.wallBlocked)
    uniforms.lampBounce.value=bounce.texture
  }
  return {update,release() {
    target?.depthTexture.dispose()
    target?.dispose()
    target=uniforms.lampShadow.value=null
    seen=null
  },dispose() {
    this.release()
    bounce?.texture.dispose()
    uniforms.lampBounce.value=null
    uniforms.lampCount.value=0
    depth.dispose()
  }}
}

// What the lit floor, table or wall sends back into the room. The spots
// where the beams land become soft sources, and the shadow grid of the room
// keeps their light on this side of a wall. Colour in rgb, strength in a.
function bounceVolume(plan) {
  const height=ceilingHeightFor(plan)
  const nx=Math.ceil(plan.width/220), nz=Math.ceil(plan.height/220), ny=7
  const data=new Uint8Array(nx*ny*nz*4)
  const texture=new Data3DTexture(data,nx,ny,nz)
  texture.magFilter=texture.minFilter=LinearFilter
  function bake(lamps,blocked,wallBlocked) {
    data.fill(0)
    const spots=[]
    for (const {at,aim,lumens,kelvin,outer} of lamps) {
      const tone=warmth(kelvin), [ax,ay,az]=aim
      // Seven beams: the axis and a ring half way to the edge of the cone.
      const side=Math.abs(ay)>.9 ? [1,0,0] : [0,1,0]
      const u=[ay*side[2]-az*side[1],az*side[0]-ax*side[2],ax*side[1]-ay*side[0]]
      const n=Math.hypot(...u)
      for (let q=0;q<3;q++) u[q]/=n
      const v=[ay*u[2]-az*u[1],az*u[0]-ax*u[2],ax*u[1]-ay*u[0]]
      for (let i=0;i<7;i++) {
        const angle=i/6*Math.PI*2, wide=i===6 ? 0 : Math.tan(outer*.55*rad)
        const d=[0,1,2].map(q=>aim[q]+wide*(Math.cos(angle)*u[q]+Math.sin(angle)*v[q]))
        const l=Math.hypot(...d)
        for (let q=0;q<3;q++) d[q]/=l
        let far=180
        const to=k=>[at[0]+d[0]*k,at[1]+d[1]*k,at[2]+d[2]*k]
        // Skip the shade, but still check for a wall next to the bulb.
        let previous=at
        while (far<6000) {
          const end=to(far)
          if (end[1]<=0 || end[1]>=height || wallBlocked(previous,end) || blocked(to(far-60),end,0)) break
          previous=end
          far+=60
        }
        const spot=to(far-150)
        if (far===180 && wallBlocked(at,spot)) continue
        spots.push({at:spot,power:lumens/7*.42/roomLux/Math.PI,tone})
      }
    }
    const from=[0,0,0]
    for (let z=0;z<nz;z++) for (let y=0;y<ny;y++) for (let x=0;x<nx;x++) {
      from[0]=(x+.5)*plan.width/nx
      from[1]=(y+.5)*height/ny
      from[2]=(z+.5)*plan.height/nz
      let r=0,g=0,b=0
      for (const {at,power,tone} of spots) {
        const d2=((at[0]-from[0])**2+(at[1]-from[1])**2+(at[2]-from[2])**2)*1e-6
        if (d2>42 || wallBlocked(from,at)) continue
        const e=power/(d2+.55)*(1-d2/42)*(d2>.05 && blocked(from,at,120) ? .10 : 1)
        r+=e*tone.r; g+=e*tone.g; b+=e*tone.b
      }
      const i=4*((z*ny+y)*nx+x), k=255/Math.max(1,r,g,b)
      data[i]=r*k
      data[i+1]=g*k
      data[i+2]=b*k
      data[i+3]=255
    }
    texture.needsUpdate=true
  }
  return {texture,bake}
}

// Everything the surface shader needs for lamps and furniture. Only
// compiled into a home that is being decorated.
export const lampShader=/* glsl */ `
  uniform float houseLights;
  uniform int lampCount;
  uniform float reflection, planWidth;
  uniform vec3 roomExtent;
  uniform vec3 lampAt[${maxLamps}], lampAim[${maxLamps}], lampTone[${maxLamps}];
  uniform vec4 lampCone[${maxLamps}];
  uniform mat4 lampMatrix[${maxLamps}];
  uniform highp sampler2DShadow lampShadow;
  uniform highp sampler3D lampBounce;
  float lampReach(int i,vec3 p,vec3 n) {
    // The maps are made in the axes of the viewer, in mm.
    vec3 w=p+.006*n;
    w.x=mix(w.x,planWidth-w.x,reflection);
    vec4 q=lampMatrix[i]*vec4(w*1000.,1.);
    if (q.w<=0.) return 1.;
    vec3 at=q.xyz/q.w;
    vec2 low=vec2(float(i-(i/2)*2),float(i/2))*.5;
    float turn=6.2832*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float sum=0.;
    for (int j=0;j<10;j++) {
      float a=turn+2.39996*float(j), r=sqrt((float(j)+.5)/10.)*.0032;
      vec2 tap=clamp(at.xy+vec2(cos(a),sin(a))*r,low+.001,low+.499);
      sum+=texture(lampShadow,vec3(tap,at.z-.00012));
    }
    return sum*.1;
  }
  vec3 lampLight(vec3 p,vec3 n,vec3 eye,float gloss,inout vec3 shine) {
    vec3 sum=vec3(0.);
    bool washed=false;
    for (int i=0;i<lampCount;i++) {
      if (lampCone[i].z<.5) continue;
      washed=washed || lampAim[i].y>.5;
      vec3 way=lampAt[i]-p;
      float d2=dot(way,way);
      vec3 l=way*inversesqrt(d2);
      float c=dot(-l,lampAim[i]);
      if (c<=lampCone[i].y) continue;
      float facing=dot(n,l);
      if (facing<=0.) continue;
      // A close wall can be inside the shadow camera's near plane.
      if (d2<.36 && shadowed(p+.016*n,lampAt[i])) continue;
      float beam=smoothstep(lampCone[i].y,lampCone[i].x,c)*mix(.55,1.,c);
      vec3 e=lampTone[i]*beam/(d2+.09)*lampReach(i,p,n);
      sum+=e*facing;
      if (gloss>.0) shine+=e*gloss*pow(max(0.,dot(reflect(-eye,n),l)),mix(14.,60.,gloss));
    }
    vec3 back=texture(lampBounce,(p+.12*n)/roomExtent).rgb;
    // Eyes that are used to daylight hardly notice a lamp.
    float adapted=mix(1.,.34,skyAmount);
    // Close to the bulb the eye gives way before the picture burns out.
    sum/=1.+.13*max(sum.r,sum.b);
    sum+=back*(.86+.14*n.y);
    // An uplighter close to the ceiling would wash out its own colour.
    float most=max(sum.r,sum.b);
    if (washed && most>.7) sum*=(.7+.34*(1.-exp((.7-most)/.34)))/most;
    return sum*adapted;
  }
`
