import { hasShowroom } from './types.js'
import { roomAt } from './movement.js'
import { PlaneGeometry } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { mirrorBounds } from './bathroom.js'

export function reflectiveSurfaces(plan) {
  const mirrors=plan.fittings.filter(f=>f.item[0]==='basin').map(({item})=>{
    const [,x,z]=item
    return {...mirrorBounds(item,!hasShowroom(plan.key)),room:roomAt(plan,x,z)}
  })
  const living=plan.rooms.find(r=>r.room==='거실')
  const window=plan.expanded && plan.geometry.openings.find(o=>
    o.exterior && !o.vertical && o.kind==='glass' && o.axis>living.y &&
    o.start<living.x && o.end>living.x && o.end-o.start>=1600)
  const flip=x=>plan.mirrored ? plan.width-x : x
  return (eye,vanity)=>{
    const room=roomAt(plan,eye.x,eye.z)
    if (vanity && room?.startsWith('욕실')) {
      let nearest, distance=Infinity
      for (const m of mirrors) {
        if (m.room!==room) continue
        const {front,side,transposed,start,width,bottom,height}=m
        const center=start+width/2
        const depth=((transposed?eye.z:eye.x)-front)*side
        const offset=(transposed?eye.x:eye.z)-center
        const d=Math.hypot(depth,offset)
        if (depth<=0 || d>=distance) continue
        distance=d
        nearest={mirror:true,width:width-4,height:height-4,y:bottom+height/2,
          x:flip(transposed?center:front+side),z:transposed?front+side:center,
          angle:transposed?(side>0?0:Math.PI):(plan.mirrored?-1:1)*side*Math.PI/2}
      }
      return nearest
    }
    if (room==='거실' && window) return {
      x:flip((window.start+window.end)/2),z:window.axis-15,y:1200,
      width:window.end-window.start-20,height:2190,angle:Math.PI,
    }
  }
}

// Only the surface in the occupied room reflects. Reuse a single small
// render target and keep the diffuse base if float targets aren't supported.
export function reflection(scene,renderer,plan) {
  if (!renderer.extensions.has('EXT_color_buffer_float')) return null
  const shader = Reflector.ReflectorShader
  const pane = new Reflector(new PlaneGeometry(1,1),{
    textureWidth:768,textureHeight:512,multisample:0,
    shader:{
      uniforms:{...shader.uniforms,opacity:{value:1}},
      vertexShader:shader.vertexShader,
      fragmentShader:`
        uniform float opacity;
        uniform vec3 color;
        uniform sampler2D tDiffuse;
        varying vec4 vUv;
        void main() {
          gl_FragColor=vec4(texture2DProj(tDiffuse,vUv).rgb*color,opacity);
          #include <colorspace_fragment>
        }
      `,
    },
  })
  pane.material.transparent=true
  let activeSurface=reflectiveSurfaces(plan)
  scene.add(pane)
  function update(eye,inside,vanity) {
    pane.visible=false
    if (!inside) return
    const hit=activeSurface(eye,vanity)
    if (!hit) return
    pane.position.set(hit.x,hit.y,hit.z)
    pane.scale.set(hit.width,hit.height,1)
    pane.rotation.y=hit.angle
    pane.material.uniforms.color.value.set(hit.mirror?'#f3fafb':'#9caeb0')
    pane.material.uniforms.opacity.value=hit.mirror ? .94 : .52
    pane.visible=true
  }
  return {update,setPlan(next){ activeSurface=reflectiveSurfaces(next) },
    dispose(){ pane.geometry.dispose(); pane.dispose() }}
}
