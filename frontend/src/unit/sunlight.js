import {
  DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, OrthographicCamera, ShaderMaterial, Vector3,
  WebGLRenderTarget,
} from 'three'
import { windowProfile } from '../plan/windowLayout.js'
import { ceilingHeightFor } from '../plan/ceilingLayout.js'
import { finish } from './materials.js'

const rad=Math.PI/180
// Opaque parts of the home are also on this layer, glass is not.
export const sunLayer=3

// Towards the sun in the axes of the viewer. Undefined at night, or while
// another tower shades the home.
export function sunVector(sun) {
  if (!sun?.clear) return
  const h=sun.altitude*rad, [x,z]=sun.direction
  return new Vector3(x*Math.cos(h),Math.sin(h),z*Math.cos(h)).normalize()
}

// Where the sun through each window lands on the floor, in plan mm. These
// pools light the walls and the ceiling around them once more.
export function sunPools(plan,direction) {
  if (!direction || direction.y<.03) return []
  const x=plan.mirrored ? -direction.x : direction.x, {y,z}=direction
  return plan.geometry.openings.flatMap(o=>{
    if (o.kind!=='glass' || !o.exterior) return []
    const out=o.vertical ? Math.sign(o.axis-plan.width/2) : Math.sign(o.axis-plan.height/2)
    const facing=out*(o.vertical ? x : z)
    if (facing<=.05) return []
    const [bottom,top]=windowProfile(o,plan), mid=(o.start+o.end)/2
    const reach=(bottom+top)/2/y
    const at=o.vertical ? [o.axis-x*reach,mid-z*reach] : [mid-x*reach,o.axis-z*reach]
    if (at[0]<0 || at[1]<0 || at[0]>plan.width || at[1]>plan.height) return []
    return [{x:at[0],z:at[1],strength:facing*(o.end-o.start)*(top-bottom)*1e-6}]
  })
}

// The sun moves with the date and time only, and the home with its doors and
// furniture. One depth map from the direction of the sun therefore lasts
// until the model changes, however far the visitor walks.
export function sunShadow(renderer,uniforms,direction) {
  const size=Math.min(2048,renderer.capabilities.maxTextureSize)
  const target=new WebGLRenderTarget(size,size)
  target.depthTexture=new DepthTexture(size,size)
  target.depthTexture.compareFunction=LessEqualCompare
  target.depthTexture.magFilter=target.depthTexture.minFilter=LinearFilter
  const material=new ShaderMaterial({
    side:DoubleSide,
    vertexShader:`attribute float surface; varying float kind;
      void main() { kind=surface; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    // The painted panes of the outer windows let the sun in.
    fragmentShader:`varying float kind;
      void main() { if (abs(kind-${finish.frosted}.)<.5) discard; gl_FragColor=vec4(1.); }`,
  })
  const camera=new OrthographicCamera()
  camera.layers.set(sunLayer)
  const toMap=new Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
  let model, revision
  function frame(plan) {
    const height=ceilingHeightFor(plan)+300
    camera.position.set(plan.width/2,0,plan.height/2).addScaledVector(direction,40000)
    camera.lookAt(plan.width/2,0,plan.height/2)
    camera.updateMatrixWorld()
    const low=new Vector3(Infinity,Infinity,Infinity), high=low.clone().negate(), corner=new Vector3()
    for (const x of [-400,plan.width+400]) for (const y of [-200,height]) for (const z of [-400,plan.height+400]) {
      corner.set(x,y,z).applyMatrix4(camera.matrixWorldInverse)
      low.min(corner)
      high.max(corner)
    }
    Object.assign(camera,{left:low.x,right:high.x,bottom:low.y,top:high.y,near:-high.z-100,far:-low.z+100})
    camera.updateProjectionMatrix()
    uniforms.sunMatrix.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).premultiply(toMap)
    uniforms.sunTexel.value=1/size
  }
  return {
    update(scene,next,plan) {
      if (model===next && revision===next.revision) return
      model=next
      revision=next.revision
      frame(plan)
      const previous=renderer.getRenderTarget(), {background,overrideMaterial}=scene
      scene.background=null
      scene.overrideMaterial=material
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene,camera)
      renderer.setRenderTarget(previous)
      Object.assign(scene,{background,overrideMaterial})
      uniforms.sunMap.value=target.depthTexture
    },
    dispose() {
      uniforms.sunMap.value=null
      target.depthTexture.dispose()
      target.dispose()
      material.dispose()
    },
  }
}
